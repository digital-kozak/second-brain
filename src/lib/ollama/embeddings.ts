/**
 * Embeddings management
 * Generate and store embeddings for notes
 */

import { db } from '@/lib/db/index'
import { embeddings, notes } from '@/lib/db/schema'
import { eq, sql } from 'drizzle-orm'
import {
  generateEmbedding,
  isOllamaAvailable,
  DEFAULT_MODEL,
} from './client'

// Re-export for convenience
export { isOllamaAvailable, generateEmbedding }

export type Embedding = typeof embeddings.$inferSelect
export type NewEmbedding = typeof embeddings.$inferInsert

/**
 * Get embedding for a note
 */
export function getEmbedding(noteId: string): Embedding | undefined {
  return db.select().from(embeddings).where(eq(embeddings.noteId, noteId)).get()
}

/**
 * Get all embeddings
 */
export function getAllEmbeddings(): Embedding[] {
  return db.select().from(embeddings).all()
}

/**
 * Get embeddings for specific notes
 */
export function getEmbeddingsForNotes(noteIds: string[]): Embedding[] {
  if (noteIds.length === 0) return []
  
  return db
    .select()
    .from(embeddings)
    .where(sql`${embeddings.noteId} IN ${noteIds}`)
    .all()
}

/**
 * Store embedding for a note
 */
export function storeEmbedding(
  noteId: string,
  vector: number[],
  model: string = DEFAULT_MODEL
): Embedding {
  const now = new Date()
  
  // Serialize vector as Float32Array for compact storage
  const vectorBuffer = new Float32Array(vector)
  
  const embedding: NewEmbedding = {
    noteId,
    vector: Buffer.from(vectorBuffer.buffer),
    model,
    dimensions: vector.length,
    createdAt: now,
  }
  
  // Upsert: delete existing then insert
  db.delete(embeddings).where(eq(embeddings.noteId, noteId)).run()
  db.insert(embeddings).values(embedding).run()
  
  return db
    .select()
    .from(embeddings)
    .where(eq(embeddings.noteId, noteId))
    .get()!
}

/**
 * Delete embedding for a note
 */
export function deleteEmbedding(noteId: string): boolean {
  const result = db.delete(embeddings).where(eq(embeddings.noteId, noteId)).run()
  return result.changes > 0
}

/**
 * Generate and store embedding for a note
 * Returns null if Ollama is not available
 */
export async function generateEmbeddingForNote(
  noteId: string,
  model: string = DEFAULT_MODEL
): Promise<Embedding | null> {
  // Check if Ollama is available
  const available = await isOllamaAvailable()
  if (!available) {
    console.warn('Ollama not available, skipping embedding generation')
    return null
  }
  
  // Get note content
  const note = db.select().from(notes).where(eq(notes.id, noteId)).get()
  if (!note) {
    throw new Error(`Note not found: ${noteId}`)
  }
  
  // Combine title and content for embedding
  const textToEmbed = `${note.title}\n\n${note.contentPlain || stripHtml(note.content)}`
  
  // Generate embedding
  const vector = await generateEmbedding(textToEmbed, model)
  
  // Store embedding
  return storeEmbedding(noteId, vector, model)
}

/**
 * Generate embeddings for all notes without embeddings
 * Returns count of generated embeddings
 */
export async function generateMissingEmbeddings(
  model: string = DEFAULT_MODEL
): Promise<number> {
  const available = await isOllamaAvailable()
  if (!available) {
    console.warn('Ollama not available, skipping batch embedding generation')
    return 0
  }
  
  // Find notes without embeddings
  const notesWithoutEmbeddings = db
    .select({ id: notes.id })
    .from(notes)
    .leftJoin(embeddings, eq(notes.id, embeddings.noteId))
    .where(sql`${embeddings.noteId} IS NULL`)
    .all()
  
  let count = 0
  for (const note of notesWithoutEmbeddings) {
    try {
      await generateEmbeddingForNote(note.id, model)
      count++
    } catch (err) {
      console.error(`Failed to generate embedding for note ${note.id}:`, err)
    }
  }
  
  return count
}

/**
 * Regenerate all embeddings (e.g., when changing models)
 */
export async function regenerateAllEmbeddings(
  model: string = DEFAULT_MODEL
): Promise<number> {
  const available = await isOllamaAvailable()
  if (!available) {
    console.warn('Ollama not available, skipping embedding regeneration')
    return 0
  }
  
  // Clear existing embeddings
  db.delete(embeddings).run()
  
  // Get all notes
  const allNotes = db.select({ id: notes.id }).from(notes).all()
  
  let count = 0
  for (const note of allNotes) {
    try {
      await generateEmbeddingForNote(note.id, model)
      count++
    } catch (err) {
      console.error(`Failed to generate embedding for note ${note.id}:`, err)
    }
  }
  
  return count
}

// Helper: Strip HTML
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
