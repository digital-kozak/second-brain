import { ReactRenderer } from '@tiptap/react'
import { SuggestionOptions, SuggestionProps } from '@tiptap/suggestion'
import { TransclusionNote } from './transclusion'
import { TransclusionMenu, TransclusionMenuRef } from '../TransclusionMenu'

// Input rule regex to detect `![[` pattern
export const TRANSCLUSION_REGEX = /!\[\[([^\]]*)$/

export function createTransclusionSuggestion(
  notes: TransclusionNote[]
): Omit<SuggestionOptions<TransclusionNote>, 'editor'> {
  return {
    // FIX #8: Use single-char trigger '!' with inputRule approach
    // The suggestion plugin handles the '!' character, then we validate the pattern
    char: '!',
    items: ({ query }: { query: string }) => {
      // Filter notes by title match
      const filtered = notes.filter((note) =>
        note.title.toLowerCase().includes(query.toLowerCase())
      )
      return filtered.slice(0, 5)
    },
    allowSpaces: true,
    render: () => {
      let component: ReactRenderer<TransclusionMenuRef> | null = null
      let popup: HTMLDivElement | null = null

      return {
        onStart: (props: SuggestionProps<TransclusionNote>) => {
          // FIX #8: Validate that the trigger is actually `![[` not just `!`
          const { state } = props.editor
          const { from } = props.range
          const textBefore = state.doc.textBetween(Math.max(0, from - 3), from)
          
          if (!textBefore.endsWith('![') && !textBefore.endsWith('![[')) {
            // Not a transclusion pattern, hide the popup
            return
          }

          component = new ReactRenderer(TransclusionMenu, {
            props: {
              ...props,
              items: props.items ?? [],
            },
            editor: props.editor,
          })

          popup = document.createElement('div')
          // FIX #7: Use fixed positioning to account for scroll
          popup.style.position = 'fixed'
          popup.style.zIndex = '9999'
          document.body.appendChild(popup)

          if (component.element) {
            popup.appendChild(component.element)
          }

          const { view } = props.editor
          const coords = view.coordsAtPos(props.range.from)
          // FIX #7: Account for scroll position
          popup.style.left = `${coords.left}px`
          popup.style.top = `${coords.bottom + 4}px`
        },

        onUpdate: (props: SuggestionProps<TransclusionNote>) => {
          // FIX #8: Validate pattern on update too
          const { state } = props.editor
          const { from } = props.range
          const textBefore = state.doc.textBetween(Math.max(0, from - 3), from)
          
          if (!textBefore.endsWith('![') && !textBefore.endsWith('![[')) {
            popup?.remove()
            popup = null
            return
          }

          component?.updateProps({
            ...props,
            items: props.items ?? [],
          })

          if (popup) {
            const { view } = props.editor
            const coords = view.coordsAtPos(props.range.from)
            // FIX #7: Account for scroll position with fixed positioning
            popup.style.left = `${coords.left}px`
            popup.style.top = `${coords.bottom + 4}px`
          }
        },

        onKeyDown: (props: { event: KeyboardEvent }) => {
          if (props.event.key === 'Escape') {
            popup?.remove()
            component?.destroy()
            return true
          }
          return component?.ref?.onKeyDown(props.event) ?? false
        },

        onExit: () => {
          popup?.remove()
          component?.destroy()
        },
      }
    },
  }
}
