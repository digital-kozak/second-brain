import { db } from './index'
import { notes, noteLinks, embeddings } from './schema'
import { eq, like, desc, and, or, sql } from 'drizzle-orm'
import crypto from 'crypto'

// Types
export type Note = typeof notes.$inferSelect
export type NewNote = typeof notes.$inferInsert
export type NoteLink = typeof noteLinks.$inferSelect
export type Embedding = typeof embeddings.$inferSelect

// Generate UUID
function generateId(): string {
  return crypto.randomUUID()
}

// Get all notes
export function getAllNotes(): Note[] {
  return db.select().from(notes).orderBy(desc(notes.updatedAt)).all()
}

// Get note by ID
export function getNoteById(id: string): Note | undefined {
  return db.select().from(notes).where(eq(notes.id, id)).get()
}

// Get note by title (for wiki-links)
export function getNoteByTitle(title: string): Note | undefined {
  return db.select().from(notes).where(eq(notes.title, title)).get()
}

// Search notes by title/content
export function searchNotes(query: string): Note[] {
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
export function createNote(data: {
  title: string
  content?: string
  type?: 'note' | 'journal' | 'concept'
  tags?: string[]
}): Note {
  const now = new Date()
  const id = generateId()
  
  const note: NewNote = {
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
  return getNoteById(id)!
}

// Update note
export function updateNote(
  id: string,
  data: Partial<{
    title: string
    content: string
    type: 'note' | 'journal' | 'concept'
    tags: string[]
  }>
): Note | undefined {
  const existing = getNoteById(id)
  if (!existing) return undefined
  
  const updates: Partial<NewNote> = {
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
export function deleteNote(id: string): boolean {
  const result = db.delete(notes).where(eq(notes.id, id)).run()
  return result.changes > 0
}

// Get daily journal for today, or create if not exists
export function getOrCreateDailyJournal(): Note {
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

// Get all tags from all notes
export function getAllTags(): string[] {
  const allNotes = db.select({ tags: notes.tags }).from(notes).all()
  const tagSet = new Set<string>()
  
  for (const note of allNotes) {
    if (note.tags) {
      try {
        const parsed = JSON.parse(note.tags) as string[]
        parsed.forEach(tag => tagSet.add(tag))
      } catch {
        // Ignore invalid JSON
      }
    }
  }
  
  return Array.from(tagSet).sort()
}

// Get notes by tag
export function getNotesByTag(tag: string): Note[] {
  return db
    .select()
    .from(notes)
    .where(like(notes.tags, `%"${tag}"%`))
    .orderBy(desc(notes.updatedAt))
    .all()
}

// Note Links
export function createNoteLink(data: {
  sourceId: string
  targetId: string
  linkType: 'wiki' | 'transclusion' | 'block'
}): NoteLink {
  const id = generateId()
  const link = {
    id,
    sourceId: data.sourceId,
    targetId: data.targetId,
    linkType: data.linkType,
    createdAt: new Date(),
  }
  
  db.insert(noteLinks).values(link).run()
  return db.select().from(noteLinks).where(eq(noteLinks.id, id)).get()!
}

export function getLinksFromNote(sourceId: string): NoteLink[] {
  return db
    .select()
    .from(noteLinks)
    .where(eq(noteLinks.sourceId, sourceId))
    .all()
}

export function getLinksToNote(targetId: string): NoteLink[] {
  return db
    .select()
    .from(noteLinks)
    .where(eq(noteLinks.targetId, targetId))
    .all()
}

// Helper: Strip HTML for plain text search
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
