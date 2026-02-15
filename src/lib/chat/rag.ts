/**
 * RAG Pipeline - Retrieval Augmented Generation
 * Search embeddings for relevant notes and query Ollama with context
 */

import { db } from '@/lib/db/index'
import { embeddings, notes } from '@/lib/db/schema'
import { sql, eq, desc, and, inArray } from 'drizzle-orm'
import { generateEmbedding, isOllamaAvailable, DEFAULT_MODEL, getAvailableChatModel } from '@/lib/ollama/client'

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434'
const MAX_CONTEXT_LENGTH = 4000 // Characters from notes to include

export interface RelevantNote {
  id: string
  title: string
  content: string
  similarity: number
}

export interface RAGContext {
  notes: RelevantNote[]
  contextText: string
}

/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector dimension mismatch: ${a.length} vs ${b.length}`)
  }

  let dotProduct = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }

  if (normA === 0 || normB === 0) return 0

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}

/**
 * Deserialize vector from database buffer
 */
function deserializeVector(buffer: Buffer): number[] {
  const floatArray = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4)
  return Array.from(floatArray)
}

/**
 * Find relevant notes using cosine similarity search
 * Optionally pre-filter by note type before loading embeddings
 */
export async function findRelevantNotes(
  query: string,
  limit: number = 5,
  noteTypes?: ('note' | 'journal' | 'concept')[]
): Promise<RelevantNote[]> {
  // Check if Ollama is available
  const available = await isOllamaAvailable()
  if (!available) {
    throw new Error('Ollama is not available. Please start Ollama first.')
  }

  // Generate embedding for the query
  const queryVector = await generateEmbedding(query)

  // Build base query with LIMIT 20
  let baseQuery = db
    .select({
      noteId: embeddings.noteId,
      vector: embeddings.vector,
      title: notes.title,
      content: notes.contentPlain,
    })
    .from(embeddings)
    .innerJoin(notes, eq(embeddings.noteId, notes.id))
    .limit(20)

  // Pre-filter by note type if specified
  if (noteTypes && noteTypes.length > 0) {
    // SQLite IN clause workaround for Drizzle
    const conditions = noteTypes.map(type => eq(notes.type, type))
    if (conditions.length === 1) {
      baseQuery = baseQuery.where(conditions[0]) as typeof baseQuery
    } else if (conditions.length > 1) {
      // Combine with OR
      baseQuery = baseQuery.where(
        sql`${notes.type} IN (${sql.join(noteTypes.map(t => sql`${t}`), sql`, `)})`
      ) as typeof baseQuery
    }
  }

  const allEmbeddings = baseQuery.all()

  if (allEmbeddings.length === 0) {
    return []
  }

  // Calculate similarity for each embedding
  const scored = allEmbeddings.map((row) => {
    const noteVector = deserializeVector(row.vector as Buffer)
    const similarity = cosineSimilarity(queryVector, noteVector)
    return {
      id: row.noteId,
      title: row.title,
      content: row.content || '',
      similarity,
    }
  })

  // Sort by similarity (descending) and take top N
  scored.sort((a, b) => b.similarity - a.similarity)

  return scored.slice(0, limit)
}

/**
 * Build context string from relevant notes
 */
export function buildContext(notes: RelevantNote[]): string {
  if (notes.length === 0) {
    return 'No relevant notes found.'
  }

  let contextText = ''
  let totalLength = 0

  for (const note of notes) {
    const noteContent = `Note: ${note.title}\n${note.content}\n\n`
    
    // Check if adding this note would exceed context limit
    if (totalLength + noteContent.length > MAX_CONTEXT_LENGTH) {
      // Add truncated version if possible
      const remainingSpace = MAX_CONTEXT_LENGTH - totalLength
      if (remainingSpace > 100) {
        contextText += noteContent.slice(0, remainingSpace) + '...\n\n'
      }
      break
    }

    contextText += noteContent
    totalLength += noteContent.length
  }

  return contextText.trim()
}

/**
 * Build RAG context from query
 * Optionally filter by note type
 */
export async function buildRAGContext(
  query: string,
  noteTypes?: ('note' | 'journal' | 'concept')[]
): Promise<RAGContext> {
  const relevantNotes = await findRelevantNotes(query, 5, noteTypes)
  const contextText = buildContext(relevantNotes)

  return {
    notes: relevantNotes,
    contextText,
  }
}

/**
 * Build the prompt for Ollama with RAG context
 */
export function buildPrompt(query: string, context: string): string {
  return `You are a helpful assistant with access to the user's notes.

Context from user's notes:
${context}

User question: ${query}

Answer based on the context above. If the context doesn't contain the answer, say so. Be concise but thorough.`
}

/**
 * Stream chat completion from Ollama
 * Uses fallback models if the preferred model is not available
 */
export async function* streamChat(
  query: string,
  context: string
): AsyncGenerator<string, void, unknown> {
  // Check if Ollama is available first
  const available = await isOllamaAvailable()
  if (!available) {
    throw new Error('Ollama service is not available. Please ensure Ollama is running.')
  }

  // Get available chat model with fallback
  const chatModel = await getAvailableChatModel(process.env.OLLAMA_CHAT_MODEL)
  if (!chatModel) {
    throw new Error('No chat models available. Please pull a model with: ollama pull llama3.2')
  }

  const prompt = buildPrompt(query, context)

  const response = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: chatModel,
      prompt,
      stream: true,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    // Return specific error for model not found
    if (response.status === 404 || errorText.includes('not found')) {
      throw new Error(`Model '${chatModel}' not found. Please pull it with: ollama pull ${chatModel}`)
    }
    throw new Error(`Ollama API error: ${response.status} ${errorText}`)
  }

  if (!response.body) {
    throw new Error('No response body from Ollama')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value, { stream: true })
      const lines = chunk.split('\n').filter((line) => line.trim())

      for (const line of lines) {
        try {
          const data = JSON.parse(line)
          if (data.response) {
            yield data.response
          }
          if (data.done) {
            return
          }
        } catch {
          // Skip invalid JSON lines
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
}

/**
 * Get list of source note titles from context
 */
export function getSourceTitles(notes: RelevantNote[]): string[] {
  return notes.map((n) => n.title)
}
