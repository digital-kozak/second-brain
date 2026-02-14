import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  getAllNotes,
  createNote,
  updateNote,
  deleteNote,
  getOrCreateDailyJournal,
  getAllTags,
  generateEmbeddingForNote,
  deleteEmbedding,
  generateMissingEmbeddings,
  type Note,
} from '@/lib/db/actions'
import {
  buildIndex,
  indexNote,
  removeFromIndex,
  updateIndex,
  searchNotes,
  extractTags,
  mergeTags,
} from '@/lib/search'

interface NotesState {
  // Data
  notes: Note[]
  selectedNoteId: string | null
  tags: string[]
  
  // UI State
  searchQuery: string
  activeView: 'all' | 'journal' | 'concept' | 'tag'
  activeTag: string | null
  isLoading: boolean
  isSearchReady: boolean
  error: string | null
  
  // Actions
  init: () => Promise<void>
  loadNotes: () => Promise<void>
  selectNote: (id: string | null) => void
  createNewNote: (title?: string) => Promise<Note | null>
  updateNoteContent: (id: string, content: string) => Promise<void>
  updateNoteTitle: (id: string, title: string) => Promise<void>
  deleteNoteById: (id: string) => Promise<void>
  search: (query: string) => Note[]
  setSearchQuery: (query: string) => void
  setActiveView: (view: 'all' | 'journal' | 'concept' | 'tag') => void
  setActiveTag: (tag: string | null) => void
  openDailyJournal: () => Promise<Note | null>
  getSelectedNote: () => Note | undefined
  getFilteredNotes: () => Note[]
  refreshTags: () => Promise<void>
  clearError: () => void
}

// Safe JSON parse with fallback
function safeParseTags(tagsJson: string | null): string[] {
  if (!tagsJson) return []
  try {
    const parsed = JSON.parse(tagsJson)
    if (Array.isArray(parsed)) return parsed
    return []
  } catch {
    return []
  }
}

export const useNotesStore = create<NotesState>()(
  persist(
    (set, get) => ({
      // Initial state
      notes: [],
      selectedNoteId: null,
      tags: [],
      searchQuery: '',
      activeView: 'all',
      activeTag: null,
      isLoading: false,
      isSearchReady: false,
      error: null,
      
      // Initialize - load notes, build search index, generate missing embeddings
      init: async () => {
        set({ isLoading: true, error: null })
        try {
          const allNotes = await getAllNotes()
          buildIndex(allNotes)
          const allTags = await getAllTags()
          
          set({ 
            notes: allNotes, 
            tags: allTags,
            isSearchReady: true,
            selectedNoteId: get().selectedNoteId || (allNotes[0]?.id || null),
            isLoading: false,
          })
          
          // Generate missing embeddings in background (non-blocking)
          if (typeof window !== 'undefined') {
            generateMissingEmbeddings().then((count) => {
              if (count > 0) {
                console.log(`Generated ${count} missing embeddings`)
              }
            }).catch((err) => {
              console.warn('Failed to generate missing embeddings:', err)
            })
          }
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to initialize',
            isLoading: false,
          })
        }
      },
      
      // Load all notes from DB (with embedding generation)
      loadNotes: async () => {
        set({ isLoading: true, error: null })
        try {
          const allNotes = await getAllNotes()
          buildIndex(allNotes)
          const allTags = await getAllTags()
          
          set({ 
            notes: allNotes, 
            tags: allTags,
            isSearchReady: true,
            selectedNoteId: get().selectedNoteId || (allNotes[0]?.id || null),
            isLoading: false,
          })
          
          // Generate missing embeddings in background (non-blocking)
          if (typeof window !== 'undefined') {
            generateMissingEmbeddings().then((count) => {
              if (count > 0) {
                console.log(`Generated ${count} missing embeddings`)
              }
            }).catch((err) => {
              console.warn('Failed to generate missing embeddings:', err)
            })
          }
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to load notes',
            isLoading: false,
          })
        }
      },
      
      // Select a note
      selectNote: (id) => {
        set({ selectedNoteId: id })
      },
      
      // Create new note (with embedding generation)
      createNewNote: async (title) => {
        set({ isLoading: true, error: null })
        try {
          const newNote = await createNote({
            title: title || 'Untitled Note',
            content: '',
            type: 'note',
          })
          
          indexNote(newNote)
          
          set((state) => ({
            notes: [newNote, ...state.notes],
            selectedNoteId: newNote.id,
            isLoading: false,
          }))
          
          // Generate embedding in background for new note
          generateEmbeddingForNote(newNote.id).catch((err) => {
            console.warn('Failed to generate embedding for new note:', err)
          })
          
          return newNote
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to create note',
            isLoading: false,
          })
          return null
        }
      },
      
      // Update note content (with tag extraction and embedding generation)
      updateNoteContent: async (id, content) => {
        try {
          // Extract tags from content
          const extractedTags = extractTags(content)
          
          // Get current note to merge tags
          const currentNote = get().notes.find(n => n.id === id)
          let mergedTags: string[] = extractedTags
          
          if (currentNote?.tags) {
            const existingTags = safeParseTags(currentNote.tags)
            mergedTags = mergeTags(existingTags, extractedTags)
          }
          
          const updated = await updateNote(id, { 
            content,
            tags: mergedTags 
          })
          
          if (updated) {
            updateIndex(updated)
            set((state) => ({
              notes: state.notes.map((n) => (n.id === id ? updated : n)),
              tags: [...new Set([...state.tags, ...mergedTags])].sort(),
            }))
            
            // Generate embedding in background (non-blocking)
            generateEmbeddingForNote(id).catch((err) => {
              console.warn('Failed to generate embedding:', err)
            })
          }
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to update note'
          })
        }
      },
      
      // Update note title (with embedding regeneration)
      updateNoteTitle: async (id, title) => {
        try {
          const updated = await updateNote(id, { title })
          if (updated) {
            updateIndex(updated)
            set((state) => ({
              notes: state.notes.map((n) => (n.id === id ? updated : n)),
            }))
            
            // Regenerate embedding in background since title changed
            generateEmbeddingForNote(id).catch((err) => {
              console.warn('Failed to regenerate embedding:', err)
            })
          }
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to update title'
          })
        }
      },
      
      // Delete note (with embedding cleanup)
      deleteNoteById: async (id) => {
        try {
          const success = await deleteNote(id)
          if (success) {
            removeFromIndex(id)
            // Delete embedding for the note
            deleteEmbedding(id).catch((err) => {
              console.warn('Failed to delete embedding:', err)
            })
            set((state) => ({
              notes: state.notes.filter((n) => n.id !== id),
              selectedNoteId: state.selectedNoteId === id 
                ? state.notes.find((n) => n.id !== id)?.id || null 
                : state.selectedNoteId,
            }))
          }
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to delete note'
          })
        }
      },
      
      // Search notes using search index
      search: (query) => {
        if (!query.trim()) return get().notes
        return searchNotes(query)
      },
      
      // Set search query
      setSearchQuery: (query) => {
        set({ searchQuery: query })
      },
      
      // Set active view
      setActiveView: (view) => {
        set({ activeView: view, activeTag: null })
      },
      
      // Set active tag
      setActiveTag: (tag) => {
        set({ activeTag: tag, activeView: 'tag' })
      },
      
      // Open daily journal (with embedding generation)
      openDailyJournal: async () => {
        try {
          const journal = await getOrCreateDailyJournal()
          
          set((state) => {
            const exists = state.notes.find((n) => n.id === journal.id)
            const updatedNotes = exists 
              ? state.notes.map((n) => (n.id === journal.id ? journal : n))
              : [journal, ...state.notes]
            
            // Index the journal
            if (!exists) indexNote(journal)
            else updateIndex(journal)
            
            return {
              notes: updatedNotes,
              selectedNoteId: journal.id,
              activeView: 'journal',
            }
          })
          
          // Generate embedding for journal in background
          generateEmbeddingForNote(journal.id).catch((err) => {
            console.warn('Failed to generate embedding for journal:', err)
          })
          
          return journal
        } catch (err) {
          set({ 
            error: err instanceof Error ? err.message : 'Failed to open journal'
          })
          return null
        }
      },
      
      // Get currently selected note
      getSelectedNote: () => {
        const { selectedNoteId, notes } = get()
        return notes.find((n) => n.id === selectedNoteId)
      },
      
      // Get filtered notes based on view
      // Uses selector pattern to minimize re-renders
      getFilteredNotes: () => {
        const state = get()
        const { notes, activeView, activeTag, searchQuery } = state
        
        let filtered = notes
        
        // Apply view filter
        if (activeView === 'journal') {
          filtered = filtered.filter((n) => n.type === 'journal')
        } else if (activeView === 'concept') {
          filtered = filtered.filter((n) => n.type === 'concept')
        } else if (activeView === 'tag' && activeTag) {
          filtered = notes.filter(n => {
            if (!n.tags) return false
            const tags = safeParseTags(n.tags)
            return tags.includes(activeTag)
          })
        }
        
        // Apply search filter
        if (searchQuery.trim()) {
          const searchResults = searchNotes(searchQuery)
          const searchIds = new Set(searchResults.map(n => n.id))
          filtered = filtered.filter(n => searchIds.has(n.id))
        }
        
        return filtered
      },
      
      // Refresh tags list
      refreshTags: async () => {
        try {
          const tags = await getAllTags()
          set({ tags })
        } catch (err) {
          console.error('Failed to refresh tags:', err)
        }
      },
      
      // Clear error
      clearError: () => {
        set({ error: null })
      },
    }),
    {
      name: 'second-brain-ui',
      partialize: (state) => ({
        selectedNoteId: state.selectedNoteId,
        searchQuery: state.searchQuery,
        activeView: state.activeView,
        activeTag: state.activeTag,
      }),
    }
  )
)
