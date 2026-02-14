import { describe, it, expect } from 'vitest'
import { createTransclusionSuggestion } from '../components/editor/extensions/transclusion-suggestion'
import { TransclusionNote } from '../components/editor/extensions/transclusion'

const TEST_NOTES: TransclusionNote[] = [
  { id: '1', title: 'Getting Started', content: '<p>Welcome!</p>' },
  { id: '2', title: 'Daily Journal', content: '<p>Daily notes</p>' },
  { id: '3', title: 'Project Ideas', content: '<p>Projects</p>' },
  { id: '4', title: 'Meeting Notes', content: '<p>Meetings</p>' },
  { id: '5', title: 'Reading List', content: '<p>Books</p>' },
  { id: '6', title: 'Second Brain Architecture', content: '<p>Architecture</p>' },
  { id: '7', title: 'TipTap Extensions', content: '<p>Extensions</p>' },
  { id: '8', title: 'Knowledge Graph', content: '<p>Graph</p>' },
]

describe('transclusion-suggestion', () => {
  describe('items filter', () => {
    const suggestion = createTransclusionSuggestion(TEST_NOTES)
    
    it('should return all notes when query is empty', () => {
      const result = suggestion.items({ query: '' })
      expect(result).toHaveLength(5) // Limited to 5 items
    })
    
    it('should filter notes by title (case insensitive)', () => {
      const result = suggestion.items({ query: 'brain' })
      expect(result).toHaveLength(1)
      expect(result[0].title).toBe('Second Brain Architecture')
    })
    
    it('should filter notes with partial matches', () => {
      const result = suggestion.items({ query: 'note' })
      expect(result.length).toBeGreaterThanOrEqual(1)
      expect(result.some(n => n.title === 'Meeting Notes')).toBe(true)
    })
    
    it('should return empty array when no matches found', () => {
      const result = suggestion.items({ query: 'xyz123' })
      expect(result).toHaveLength(0)
    })
    
    it('should limit results to 5 items', () => {
      const result = suggestion.items({ query: '' })
      expect(result).toHaveLength(5)
    })
    
    it('should filter with uppercase query', () => {
      const result = suggestion.items({ query: 'PROJECT' })
      expect(result).toHaveLength(1)
      expect(result[0].title).toBe('Project Ideas')
    })
    
    it('should filter with mixed case query', () => {
      const result = suggestion.items({ query: 'TiPtAp' })
      expect(result).toHaveLength(1)
      expect(result[0].title).toBe('TipTap Extensions')
    })
  })
})
