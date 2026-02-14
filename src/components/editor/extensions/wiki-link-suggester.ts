import { Extension } from '@tiptap/core'
import Suggestion, { SuggestionOptions } from '@tiptap/suggestion'
import { NoteItem } from './wiki-link-suggestion'

export interface WikiLinkSuggesterOptions {
  suggestion: Omit<SuggestionOptions<NoteItem>, 'editor'>
}

export const WikiLinkSuggester = Extension.create<WikiLinkSuggesterOptions>({
  name: 'wikiLinkSuggester',

  addOptions() {
    return {
      suggestion: {
        char: '[[',
        items: () => [],
        command: () => {},
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      Suggestion<NoteItem>({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ]
  },
})
