import { NextRequest } from 'next/server'
import { buildRAGContext, streamChat, getSourceTitles } from '@/lib/chat/rag'
import { chatMessageSchema } from '@/lib/validation'
import { checkRateLimit, getClientIP } from '@/lib/rate-limit'
import { isOllamaAvailable } from '@/lib/ollama/client'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  // Rate limiting
  const clientIP = getClientIP(req)
  const rateLimit = checkRateLimit(clientIP, { maxRequests: 30, windowMs: 60 * 1000 })
  
  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({ error: 'Rate limit exceeded', resetTime: rateLimit.resetTime }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    )
  }

  // Check Ollama availability before processing
  const ollamaAvailable = await isOllamaAvailable()
  if (!ollamaAvailable) {
    return new Response(
      JSON.stringify({ 
        error: 'AI service unavailable', 
        message: 'Ollama is not running. Please start Ollama first.' 
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    )
  }

  try {
    const body = await req.json()

    // Validate input with Zod
    const validationResult = chatMessageSchema.safeParse(body)
    if (!validationResult.success) {
      return new Response(
        JSON.stringify({ 
          error: 'Invalid input', 
          details: validationResult.error.format() 
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const { message } = validationResult.data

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
    
    // Determine appropriate status code
    let statusCode = 500
    if (errorMessage.includes('not available') || errorMessage.includes('not found')) {
      statusCode = 503 // Service Unavailable
    }
    
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: statusCode, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
