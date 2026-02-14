import { Extension } from '@tiptap/core'
import Suggestion, { SuggestionOptions } from '@tiptap/suggestion'
import { TransclusionNote } from './transclusion'

export interface TransclusionSuggesterOptions {
  suggestion: Omit<SuggestionOptions<TransclusionNote>, 'editor'>
}

// FIX #4: Clean TypeScript types - no ugly casting
export const TransclusionSuggester = Extension.create<TransclusionSuggesterOptions>({
  name: 'transclusionSuggester',

  addOptions() {
    return {
      suggestion: {
        char: '!',
        items: () => [],
        command: () => {},
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      Suggestion<TransclusionNote>({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ]
  },
})
