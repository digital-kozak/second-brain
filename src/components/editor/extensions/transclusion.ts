import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { TransclusionBlock } from '../TransclusionBlock'

export interface TransclusionNote {
  id: string
  title: string
  content: string
}

export interface TransclusionOptions {
  HTMLAttributes: Record<string, unknown>
  notes: TransclusionNote[]
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    transclusion: {
      setTransclusion: (id: string, title: string) => ReturnType
    }
  }
}

export const Transclusion = Node.create<TransclusionOptions>({
  name: 'transclusion',

  group: 'block',

  // Atom node - no editable content, renders as a single unit
  atom: true,

  draggable: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: 'transclusion-block',
      },
      notes: [],
    }
  },

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-transclusion-id'),
        renderHTML: (attributes) => ({
          'data-transclusion-id': attributes.id as string,
        }),
      },
      title: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-transclusion-title'),
        renderHTML: (attributes) => ({
          'data-transclusion-title': attributes.title as string,
        }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-transclusion-id]' }]
  },

  // FIX #3: No content hole since atom: true
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)]
  },

  addCommands() {
    return {
      setTransclusion:
        (id: string, title: string) =>
        ({ chain }) => {
          return chain()
            .insertContent({
              type: this.name,
              attrs: { id, title },
            })
            .run()
        },
    }
  },

  // FIX #2: Use ReactNodeViewRenderer with the React component
  addNodeView() {
    return ReactNodeViewRenderer(TransclusionBlock)
  },
})
