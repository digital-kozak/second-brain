/**
 * Semantic Search
 * Find notes by meaning using cosine similarity
 */

import { db } from '@/lib/db/index'
import { embeddings, notes } from '@/lib/db/schema'
import { eq, sql } from 'drizzle-orm'
import { generateEmbedding, isOllamaAvailable } from '@/lib/ollama/client'
import type { Note } from '@/lib/db/actions'

export interface SearchResult {
  note: Note
  score: number
}

export interface EmbeddingWithVector {
  noteId: string
  vector: number[]
  model: string
  dimensions: number
}

// Cache for embeddings with TTL
interface CacheEntry {
  data: EmbeddingWithVector[]
  timestamp: number
}

const EMBEDDINGS_CACHE_TTL = 5 * 60 * 1000 // 5 minutes
let embeddingsCache: CacheEntry | null = null

/**
 * Calculate cosine similarity between two vectors
 * Returns value between -1 and 1 (1 = identical)
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`)
  }
  
  let dotProduct = 0
  let normA = 0
  let normB = 0
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  
  const denominator = Math.sqrt(normA) * Math.sqrt(normB)
  
  if (denominator === 0) {
    return 0
  }
  
  return dotProduct / denominator
}

/**
 * Convert stored blob vector to number array
 */
function parseVector(vector: Buffer | Uint8Array | number[]): number[] {
  if (Array.isArray(vector)) {
    return vector
  }
  
  // Handle Buffer from SQLite blob
  const buffer = Buffer.from(vector)
  const floatArray = new Float32Array(
    buffer.buffer,
    buffer.byteOffset,
    buffer.byteLength / Float32Array.BYTES_PER_ELEMENT
  )
  return Array.from(floatArray)
}

/**
 * Get all embeddings with parsed vectors (with caching)
 */
export function getAllEmbeddingsWithVectors(): EmbeddingWithVector[] {
  // Check cache validity
  const now = Date.now()
  if (embeddingsCache && (now - embeddingsCache.timestamp) < EMBEDDINGS_CACHE_TTL) {
    return embeddingsCache.data
  }

  // Fetch from database with LIMIT 100
  const allEmbeddings = db.select().from(embeddings).limit(100).all()
  
  const result = allEmbeddings.map(e => ({
    noteId: e.noteId,
    vector: parseVector(e.vector as Buffer),
    model: e.model,
    dimensions: e.dimensions,
  }))

  // Update cache
  embeddingsCache = {
    data: result,
    timestamp: now,
  }
  
  return result
}

/**
 * Clear embeddings cache (call when embeddings are modified)
 */
export function clearEmbeddingsCache(): void {
  embeddingsCache = null
}

/**
 * Get embeddings for specific notes
 */
export function getEmbeddingsForNotes(noteIds: string[]): EmbeddingWithVector[] {
  if (noteIds.length === 0) return []
  
  // For multiple note IDs, we filter in memory
  // since Drizzle's SQLite driver has limited IN clause support
  const allEmbeddings = db.select().from(embeddings).limit(100).all()
  const idSet = new Set(noteIds)
  
  return allEmbeddings
    .filter(e => idSet.has(e.noteId))
    .map(e => ({
      noteId: e.noteId,
      vector: parseVector(e.vector as Buffer),
      model: e.model,
      dimensions: e.dimensions,
    }))
}

/**
 * Find similar notes based on semantic meaning
 * Returns notes sorted by similarity score (highest first)
 */
export async function semanticSearch(
  query: string,
  limit: number = 5,
  minScore: number = 0.5
): Promise<SearchResult[]> {
  // Check if Ollama is available
  const available = await isOllamaAvailable()
  if (!available) {
    console.warn('Ollama not available, cannot perform semantic search')
    return []
  }
  
  // Generate query embedding
  const queryEmbedding = await generateEmbedding(query)
  
  // Get all stored embeddings (from cache or DB)
  const allEmbeddings = getAllEmbeddingsWithVectors()
  
  if (allEmbeddings.length === 0) {
    return []
  }
  
  // Calculate similarity scores
  const scored = allEmbeddings.map(e => ({
    noteId: e.noteId,
    score: cosineSimilarity(queryEmbedding, e.vector),
  }))
  
  // Filter by minimum score and sort by score descending
  const filtered = scored
    .filter(s => s.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
  
  // Fetch note details with LIMIT 50
  const noteIds = filtered.map(s => s.noteId)
  const noteResults = db
    .select()
    .from(notes)
    .limit(50)
    .all()
    .filter(n => noteIds.includes(n.id))
  
  // Create note lookup map
  const noteMap = new Map(noteResults.map(n => [n.id, n]))
  
  // Return results with scores
  return filtered
    .map(({ noteId, score }) => {
      const note = noteMap.get(noteId)
      return note ? { note, score } : null
    })
    .filter((result): result is SearchResult => result !== null)
}

/**
 * Find notes similar to a specific note
 */
export async function findSimilarNotes(
  noteId: string,
  limit: number = 5,
  minScore: number = 0.6
): Promise<SearchResult[]> {
  // Get embedding for the source note
  const sourceEmbedding = db
    .select()
    .from(embeddings)
    .where(eq(embeddings.noteId, noteId))
    .get()
  
  if (!sourceEmbedding) {
    console.warn(`No embedding found for note ${noteId}`)
    return []
  }
  
  const sourceVector = parseVector(sourceEmbedding.vector as Buffer)
  
  // Get all other embeddings (from cache or DB)
  const allEmbeddings = getAllEmbeddingsWithVectors().filter(e => e.noteId !== noteId)
  
  if (allEmbeddings.length === 0) {
    return []
  }
  
  // Calculate similarity scores
  const scored = allEmbeddings.map(e => ({
    noteId: e.noteId,
    score: cosineSimilarity(sourceVector, e.vector),
  }))
  
  // Filter by minimum score and sort by score descending
  const filtered = scored
    .filter(s => s.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
  
  // Fetch note details with LIMIT 50
  const noteIds = filtered.map(s => s.noteId)
  const noteResults = db
    .select()
    .from(notes)
    .limit(50)
    .all()
    .filter(n => noteIds.includes(n.id))
  
  // Create note lookup map
  const noteMap = new Map(noteResults.map(n => [n.id, n]))
  
  // Return results with scores
  return filtered
    .map(({ noteId, score }) => {
      const note = noteMap.get(noteId)
      return note ? { note, score } : null
    })
    .filter((result): result is SearchResult => result !== null)
}

/**
 * Hybrid search: combine semantic and text search
 * First tries semantic search, falls back to text search if Ollama unavailable
 */
export async function hybridSearch(
  query: string,
  limit: number = 5
): Promise<SearchResult[]> {
  // Try semantic search first
  const semanticResults = await semanticSearch(query, limit, 0.4)
  
  if (semanticResults.length > 0) {
    return semanticResults
  }
  
  // Fall back to text search with LIMIT 50
  const textResults = db
    .select()
    .from(notes)
    .limit(50)
    .all()
    .filter(n => {
      const lowerQuery = query.toLowerCase()
      return (
        n.title.toLowerCase().includes(lowerQuery) ||
        n.content?.toLowerCase().includes(lowerQuery) ||
        n.contentPlain?.toLowerCase().includes(lowerQuery)
      )
    })
    .slice(0, limit)
  
  return textResults.map(note => ({
    note,
    score: 0.5, // Default score for text matches
  }))
}

/**
 * Get embedding vector for a note
 */
export function getNoteEmbeddingVector(noteId: string): number[] | null {
  const embedding = db
    .select()
    .from(embeddings)
    .where(eq(embeddings.noteId, noteId))
    .get()
  
  if (!embedding) {
    return null
  }
  
  return parseVector(embedding.vector as Buffer)
}

/**
 * Calculate similarity matrix for a set of notes
 * Useful for graph layout algorithms
 */
export function calculateSimilarityMatrix(
  noteIds: string[]
): Map<string, Map<string, number>> {
  const embeddings = getEmbeddingsForNotes(noteIds)
  const matrix = new Map<string, Map<string, number>>()
  
  // Initialize matrix
  for (const e of embeddings) {
    matrix.set(e.noteId, new Map())
  }
  
  // Calculate pairwise similarities
  for (let i = 0; i < embeddings.length; i++) {
    for (let j = i + 1; j < embeddings.length; j++) {
      const a = embeddings[i]
      const b = embeddings[j]
      
      const similarity = cosineSimilarity(a.vector, b.vector)
      
      matrix.get(a.noteId)!.set(b.noteId, similarity)
      matrix.get(b.noteId)!.set(a.noteId, similarity)
    }
  }
  
  return matrix
}
