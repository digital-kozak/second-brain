'use server'

import { db } from './index'
import { notes, noteLinks, embeddings } from './schema'
import { eq, like, desc, and, or, lt, sql } from 'drizzle-orm'
import crypto from 'crypto'

// Generate UUID
function generateId(): string {
  return crypto.randomUUID()
}

// Types
export type Note = typeof notes.$inferSelect
export type NoteLink = typeof noteLinks.$inferSelect

// Get all notes
export async function getAllNotes(): Promise<Note[]> {
  return db.select().from(notes).orderBy(desc(notes.updatedAt)).all()
}

// Get note by ID
export async function getNoteById(id: string): Promise<Note | undefined> {
  return db.select().from(notes).where(eq(notes.id, id)).get()
}

// Get note by title
export async function getNoteByTitle(title: string): Promise<Note | undefined> {
  return db.select().from(notes).where(eq(notes.title, title)).get()
}

// Search notes
export async function searchNotes(query: string): Promise<Note[]> {
  const searchTerm = `%${query}%`
  return db
    .select()
    .from(notes)
    .where(
      or(
        like(notes.title, searchTerm),
        like(notes.content, searchTerm),
        like(notes.contentPlain, searchTerm)
      )
    )
    .orderBy(desc(notes.updatedAt))
    .all()
}

// Create note
export async function createNote(data: {
  title: string
  content?: string
  type?: 'note' | 'journal' | 'concept'
  tags?: string[]
}): Promise<Note> {
  const now = new Date()
  const id = generateId()
  
  const note = {
    id,
    title: data.title,
    content: data.content || '',
    contentPlain: stripHtml(data.content || ''),
    type: data.type || 'note',
    tags: JSON.stringify(data.tags || []),
    createdAt: now,
    updatedAt: now,
  }
  
  db.insert(notes).values(note).run()
  return getNoteById(id) as Promise<Note>
}


// Create note from Notion import
export async function createNoteFromNotion(data: {
  title: string
  content: string
  contentPlain: string
  type: 'note' | 'journal' | 'concept'
  tags: string[]
  notionId: string
}): Promise<Note> {
  const now = new Date()
  const id = generateId()

  const note = {
    id,
    notionId: data.notionId,
    title: data.title,
    content: data.content,
    contentPlain: data.contentPlain,
    type: data.type,
    tags: JSON.stringify(data.tags),
    createdAt: now,
    updatedAt: now,
  }

  db.insert(notes).values(note).run()
  return getNoteById(id) as Promise<Note>
}

// Update note from Notion import
export async function updateNoteFromNotion(
  id: string,
  data: {
    title: string
    content: string
    contentPlain: string
    type: 'note' | 'journal' | 'concept'
    tags: string[]
  }
): Promise<Note | undefined> {
  const existing = await getNoteById(id)
  if (!existing) return undefined

  db.update(notes).set({
    title: data.title,
    content: data.content,
    contentPlain: data.contentPlain,
    type: data.type,
    tags: JSON.stringify(data.tags),
    updatedAt: new Date(),
  }).where(eq(notes.id, id)).run()

  return getNoteById(id)
}
// Update note
export async function updateNote(
  id: string,
  data: Partial<{
    title: string
    content: string
    type: 'note' | 'journal' | 'concept'
    tags: string[]
  }>
): Promise<Note | undefined> {
  const existing = await getNoteById(id)
  if (!existing) return undefined
  
  const updates: Partial<typeof notes.$inferInsert> = {
    updatedAt: new Date(),
  }
  
  if (data.title !== undefined) updates.title = data.title
  if (data.content !== undefined) {
    updates.content = data.content
    updates.contentPlain = stripHtml(data.content)
  }
  if (data.type !== undefined) updates.type = data.type
  if (data.tags !== undefined) updates.tags = JSON.stringify(data.tags)
  
  db.update(notes).set(updates).where(eq(notes.id, id)).run()
  return getNoteById(id)
}

// Delete note
export async function deleteNote(id: string): Promise<boolean> {
  const result = db.delete(notes).where(eq(notes.id, id)).run()
  return result.changes > 0
}

// Get or create daily journal
export async function getOrCreateDailyJournal(): Promise<Note> {
  const today = new Date()
  const dateStr = today.toISOString().split('T')[0]
  const title = `Journal - ${today.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric' 
  })}`
  
  // Check if today's journal exists
  const existing = db
    .select()
    .from(notes)
    .where(
      and(
        eq(notes.type, 'journal'),
        like(notes.title, `%${dateStr}%`)
      )
    )
    .get()
  
  if (existing) return existing
  
  // Create new daily journal
  return createNote({
    title,
    content: `<h2>${today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h2><p></p>`,
    type: 'journal',
    tags: ['journal', 'daily'],
  })
}

// Get all tags using SQL to extract unique tags directly
export async function getAllTags(): Promise<string[]> {
  // Use raw SQL to extract unique tags from JSON arrays
  // This avoids loading all notes into memory
  const result = db.run(sql`
    SELECT DISTINCT json_each.value as tag
    FROM notes, json_each(notes.tags)
    WHERE notes.tags IS NOT NULL AND notes.tags != ''
    ORDER BY tag
  `)
  
  // Parse results - the raw query returns rows with tag values
  const rows = db.all(sql`
    SELECT DISTINCT json_each.value as tag
    FROM notes, json_each(notes.tags)
    WHERE notes.tags IS NOT NULL AND notes.tags != ''
    ORDER BY tag
  `) as { tag: string }[]
  
  return rows.map(row => row.tag).filter(Boolean)
}

// Get notes by tag
export async function getNotesByTag(tag: string): Promise<Note[]> {
  return db
    .select()
    .from(notes)
    .where(like(notes.tags, `%"${tag}"%`))
    .orderBy(desc(notes.updatedAt))
    .all()
}

// Get all note links
export async function getAllNoteLinks(): Promise<NoteLink[]> {
  return db.select().from(noteLinks).all()
}

// Create note link
export async function createNoteLink(data: {
  sourceId: string
  targetId: string
  linkType?: string
}): Promise<NoteLink | undefined> {
  const now = new Date()
  const id = generateId()

  const link = {
    id,
    sourceId: data.sourceId,
    targetId: data.targetId,
    linkType: data.linkType || 'wiki',
    createdAt: now,
  }

  db.insert(noteLinks).values(link).run()
  return db.select().from(noteLinks).where(eq(noteLinks.id, id)).get() || undefined
}

// Delete note links for a source note
export async function deleteNoteLinksBySource(sourceId: string): Promise<boolean> {
  const result = db.delete(noteLinks).where(eq(noteLinks.sourceId, sourceId)).run()
  return result.changes > 0
}

// Get links for a specific note (outgoing)
export async function getNoteLinks(sourceId: string): Promise<NoteLink[]> {
  return db.select().from(noteLinks).where(eq(noteLinks.sourceId, sourceId)).all()
}

// Get backlinks for a specific note (incoming)
export async function getNoteBacklinks(targetId: string): Promise<NoteLink[]> {
  return db.select().from(noteLinks).where(eq(noteLinks.targetId, targetId)).all()
}

// Helper: Strip HTML
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ============================================================================
// EMBEDDINGS - Server actions for Ollama embedding management
// ============================================================================

import { generateEmbedding as generateOllamaEmbedding, isOllamaAvailable } from '@/lib/ollama/client'

export type Embedding = typeof embeddings.$inferSelect

const DEFAULT_EMBEDDING_MODEL = 'nomic-embed-text'

/**
 * Generate and store embedding for a note
 * Returns null if Ollama is not available
 */
export async function generateEmbeddingForNote(
  noteId: string,
  model: string = DEFAULT_EMBEDDING_MODEL
): Promise<Embedding | null> {
  // Check if Ollama is available
  const available = await isOllamaAvailable()
  if (!available) {
    console.warn('Ollama not available, skipping embedding generation')
    return null
  }

  // Get note content
  const note = await getNoteById(noteId)
  if (!note) {
    throw new Error(`Note not found: ${noteId}`)
  }

  // Combine title and content for embedding
  const textToEmbed = `${note.title}\n\n${note.contentPlain || stripHtml(note.content)}`

  // Generate embedding
  const vector = await generateOllamaEmbedding(textToEmbed, model)

  // Store embedding
  return storeEmbedding(noteId, vector, model)
}

/**
 * Store embedding for a note
 */
export async function storeEmbedding(
  noteId: string,
  vector: number[],
  model: string = DEFAULT_EMBEDDING_MODEL
): Promise<Embedding> {
  const now = new Date()

  // Serialize vector as Float32Array for compact storage
  const vectorBuffer = new Float32Array(vector)

  const embedding = {
    noteId,
    vector: Buffer.from(vectorBuffer.buffer) as unknown as Buffer,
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
export async function deleteEmbedding(noteId: string): Promise<boolean> {
  const result = db.delete(embeddings).where(eq(embeddings.noteId, noteId)).run()
  return result.changes > 0
}

/**
 * Get embedding for a note
 */
export async function getEmbedding(noteId: string): Promise<Embedding | undefined> {
  return db.select().from(embeddings).where(eq(embeddings.noteId, noteId)).get()
}

/**
 * Get all embeddings
 */
export async function getAllEmbeddings(): Promise<Embedding[]> {
  return db.select().from(embeddings).all()
}

/**
 * Check if Ollama is available
 */
export async function checkOllamaAvailable(): Promise<boolean> {
  return isOllamaAvailable()
}

/**
 * Generate embeddings for all notes without embeddings
 * Returns count of generated embeddings
 */
export async function generateMissingEmbeddings(
  model: string = DEFAULT_EMBEDDING_MODEL
): Promise<number> {
  const available = await isOllamaAvailable()
  if (!available) {
    console.warn('Ollama not available, skipping batch embedding generation')
    return 0
  }

  // Find notes without embeddings
  const allNotes = await getAllNotes()
  const existingEmbeddings = await getAllEmbeddings()
  const embeddedNoteIds = new Set(existingEmbeddings.map(e => e.noteId))

  const notesWithoutEmbeddings = allNotes.filter(n => !embeddedNoteIds.has(n.id))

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

// ============================================================================
// COLLABORATION - Server actions for Yjs real-time collaboration
// ============================================================================

import { collabDocuments, collabSessions } from './schema'

export type CollabDocument = typeof collabDocuments.$inferSelect
export type CollabSession = typeof collabSessions.$inferSelect

/**
 * Get Yjs document state for a note
 */
export async function getCollabDocument(noteId: string): Promise<CollabDocument | undefined> {
  return db.select().from(collabDocuments).where(eq(collabDocuments.noteId, noteId)).get()
}

/**
 * Save Yjs document state
 */
export async function saveCollabDocument(
  noteId: string,
  ydocState: Uint8Array
): Promise<void> {
  const now = new Date()
  
  // Convert Uint8Array to Buffer for SQLite
  const buffer = Buffer.from(ydocState)
  
  // Upsert: try insert, on conflict update
  const existing = await getCollabDocument(noteId)
  if (existing) {
    db.update(collabDocuments)
      .set({ ydocState: buffer, updatedAt: now })
      .where(eq(collabDocuments.noteId, noteId))
      .run()
  } else {
    db.insert(collabDocuments)
      .values({ noteId, ydocState: buffer, updatedAt: now })
      .run()
  }
}

/**
 * Delete Yjs document state
 */
export async function deleteCollabDocument(noteId: string): Promise<boolean> {
  const result = db.delete(collabDocuments).where(eq(collabDocuments.noteId, noteId)).run()
  return result.changes > 0
}

/**
 * Get active sessions for a note
 */
export async function getCollabSessions(noteId: string): Promise<CollabSession[]> {
  // Clean up stale sessions first (older than 2 minutes)
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000)
  db.delete(collabSessions)
    .where(lt(collabSessions.lastSeenAt, twoMinutesAgo))
    .run()
  
  return db
    .select()
    .from(collabSessions)
    .where(eq(collabSessions.noteId, noteId))
    .all()
}

/**
 * Update or create a collaboration session
 */
export async function updateCollabSession(data: {
  id: string
  noteId: string
  userId: string
  userName: string
  userColor: string
  cursor?: { anchor: number; head: number } | null
}): Promise<void> {
  const now = new Date()
  
  const existing = db
    .select()
    .from(collabSessions)
    .where(eq(collabSessions.id, data.id))
    .get()
  
  const sessionData = {
    id: data.id,
    noteId: data.noteId,
    userId: data.userId,
    userName: data.userName,
    userColor: data.userColor,
    cursor: data.cursor ? JSON.stringify(data.cursor) : null,
    lastSeenAt: now,
  }
  
  if (existing) {
    db.update(collabSessions)
      .set(sessionData)
      .where(eq(collabSessions.id, data.id))
      .run()
  } else {
    db.insert(collabSessions).values(sessionData).run()
  }
}

/**
 * Remove a collaboration session
 */
export async function removeCollabSession(sessionId: string): Promise<boolean> {
  const result = db.delete(collabSessions).where(eq(collabSessions.id, sessionId)).run()
  return result.changes > 0
}

/**
 * Clean up all stale sessions
 */
export async function cleanupStaleSessions(): Promise<number> {
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000)
  const result = db
    .delete(collabSessions)
    .where(lt(collabSessions.lastSeenAt, twoMinutesAgo))
    .run()
  return result.changes || 0
}
