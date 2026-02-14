/**
 * Ollama API Client
 * Local embeddings via Ollama (http://localhost:11434)
 */

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434'
export const DEFAULT_MODEL = 'nomic-embed-text'
const MAX_CONTEXT_LENGTH = 8000

export interface OllamaEmbeddingResponse {
  embedding: number[]
}

export interface OllamaTagsResponse {
  models: Array<{
    name: string
    model: string
    modified_at: string
    size: number
    digest: string
    details: {
      format: string
      family: string
      families: string[]
      parameter_size: string
      quantization_level: string
    }
  }>
}

/**
 * Generate embedding for text using Ollama
 */
export async function generateEmbedding(
  text: string,
  model: string = DEFAULT_MODEL
): Promise<number[]> {
  // Truncate text to fit context window
  const truncatedText = text.slice(0, MAX_CONTEXT_LENGTH)

  const response = await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt: truncatedText,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Ollama API error: ${response.status} ${errorText}`)
  }

  const data: OllamaEmbeddingResponse = await response.json()
  return data.embedding
}

/**
 * Check if Ollama is available
 */
export async function isOllamaAvailable(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    })
    return response.ok
  } catch {
    return false
  }
}

/**
 * Get list of available models
 */
export async function getAvailableModels(): Promise<string[]> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    })

    if (!response.ok) {
      return []
    }

    const data: OllamaTagsResponse = await response.json()
    return data.models.map(m => m.name)
  } catch {
    return []
  }
}

/**
 * Check if a specific model is available
 */
export async function isModelAvailable(model: string): Promise<boolean> {
  const models = await getAvailableModels()
  return models.some(m => m === model || m.startsWith(`${model}:`))
}
