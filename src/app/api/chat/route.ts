import { NextRequest } from 'next/server'
import { buildRAGContext, streamChat, getSourceTitles } from '@/lib/chat/rag'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json()

    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Message is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Build RAG context from embeddings
    const { notes, contextText } = await buildRAGContext(message)
    const sourceTitles = getSourceTitles(notes)

    // Create streaming response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send source titles first (as a special message)
          const sourcesMessage = JSON.stringify({ type: 'sources', titles: sourceTitles })
          controller.enqueue(encoder.encode(`data: ${sourcesMessage}\n\n`))

          // Stream the chat response
          for await (const chunk of streamChat(message, contextText)) {
            const messageData = JSON.stringify({ type: 'chunk', content: chunk })
            controller.enqueue(encoder.encode(`data: ${messageData}\n\n`))
          }

          // Send completion signal
          const doneMessage = JSON.stringify({ type: 'done' })
          controller.enqueue(encoder.encode(`data: ${doneMessage}\n\n`))
          controller.close()
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          const errorData = JSON.stringify({ type: 'error', message: errorMessage })
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`))
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  } catch (error) {
    console.error('Chat API error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}