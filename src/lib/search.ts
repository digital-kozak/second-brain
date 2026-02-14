'use client'

import { type Note } from '@/lib/db/actions'

// Simple in-memory search index
const noteCache: Map<string, Note> = new Map()

// Initialize
export function initSearch() {
  noteCache.clear()
}

// Add note to index
export function indexNote(note: Note) {
  noteCache.set(note.id, note)
}

// Remove note from index
export function removeFromIndex(noteId: string) {
  noteCache.delete(noteId)
}

// Update note in index
export function updateIndex(note: Note) {
  noteCache.set(note.id, note)
}

// Full search across all fields
export function searchNotes(query: string): Note[] {
  if (!query.trim()) {
    return getAllIndexedNotes()
  }
  
  const lowerQuery = query.toLowerCase()
  const results: Note[] = []
  
  for (const note of noteCache.values()) {
    const matches = 
      note.title.toLowerCase().includes(lowerQuery) ||
      note.content?.toLowerCase().includes(lowerQuery) ||
      note.contentPlain?.toLowerCase().includes(lowerQuery) ||
      note.tags?.toLowerCase().includes(lowerQuery)
    
    if (matches) {
      results.push(note)
    }
  }
  
  // Sort by updatedAt (most recent first)
  return results.sort((a, b) => 
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  )
}

// Get all indexed notes
export function getAllIndexedNotes(): Note[] {
  return Array.from(noteCache.values()).sort((a, b) =>
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  )
}

// Build index from all notes
export function buildIndex(notes: Note[]) {
  noteCache.clear()
  for (const note of notes) {
    noteCache.set(note.id, note)
  }
}

// Extract hashtags from content
// Supports: unicode letters, numbers, hyphens, underscores
// Excludes: pure numeric tags (e.g., #123)
export function extractTags(content: string): string[] {
  const tagRegex = /#([-\p{L}\p{N}_]+)/gu
  const matches = content.match(tagRegex)
  if (!matches) return []
  
  // Remove # prefix, filter empty/pure numeric, deduplicate
  const tags = matches
    .map(tag => tag.slice(1).toLowerCase())
    .filter(tag => tag.length > 0 && !/^\d+$/.test(tag))
  
  return [...new Set(tags)]
}

// Merge extracted tags with existing tags
export function mergeTags(existing: string[], extracted: string[]): string[] {
  const merged = new Set([...existing, ...extracted])
  return Array.from(merged).sort()
}
