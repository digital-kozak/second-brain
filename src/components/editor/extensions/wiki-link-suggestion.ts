import { ReactRenderer } from '@tiptap/react'
import { SuggestionOptions, SuggestionProps } from '@tiptap/suggestion'
import { WikiLinkMenu, WikiLinkMenuRef } from '../WikiLinkMenu'

export interface NoteItem {
  id: string
  title: string
}

export function createWikiLinkSuggestion(
  notes: NoteItem[]
): Omit<SuggestionOptions<NoteItem>, 'editor'> {
  return {
    char: '[[',
    items: ({ query }: { query: string }) => {
      return notes.filter((note) =>
        note.title.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 5)
    },
    render: () => {
      let component: ReactRenderer<WikiLinkMenuRef> | null = null
      let popup: HTMLDivElement | null = null

      return {
        onStart: (props: SuggestionProps<NoteItem>) => {
          component = new ReactRenderer(WikiLinkMenu, {
            props: {
              ...props,
              items: props.items ?? [],
            },
            editor: props.editor,
          })

          popup = document.createElement('div')
          popup.style.position = 'absolute'
          popup.style.zIndex = '50'
          document.body.appendChild(popup)

          if (component.element) {
            popup.appendChild(component.element)
          }

          const { view } = props.editor
          const coords = view.coordsAtPos(props.range.from)
          popup.style.left = `${coords.left}px`
          popup.style.top = `${coords.bottom + 4}px`
        },

        onUpdate: (props: SuggestionProps<NoteItem>) => {
          component?.updateProps({
            ...props,
            items: props.items ?? [],
          })

          if (popup) {
            const { view } = props.editor
            const coords = view.coordsAtPos(props.range.from)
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
