import { Mark, mergeAttributes } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'

export interface WikiLinkOptions {
  HTMLAttributes: Record<string, unknown>
  onWikiLinkClick?: (title: string) => void
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    wikiLink: {
      setWikiLink: (title: string) => ReturnType
    }
  }
}

export const WikiLink = Mark.create<WikiLinkOptions>({
  name: 'wikiLink',

  addOptions() {
    return {
      HTMLAttributes: {
        class: 'wiki-link',
      },
      onWikiLinkClick: undefined,
    }
  },

  addAttributes() {
    return {
      title: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-wiki-title'),
        renderHTML: (attributes) => ({
          'data-wiki-title': attributes.title as string,
        }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-wiki-title]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },

  addCommands() {
    return {
      setWikiLink:
        (title: string) =>
        ({ chain }) => {
          // Delete the trigger text `[[` and any query typed so far
          return chain()
            .insertContent({
              type: 'text',
              marks: [{ type: this.name, attrs: { title } }],
              text: `[[${title}]]`,
            })
            .run()
        },
    }
  },

  addProseMirrorPlugins() {
    const onWikiLinkClick = this.options.onWikiLinkClick
    return [
      new Plugin({
        key: new PluginKey('wikiLinkClick'),
        props: {
          handleClick(view, pos, event) {
            const target = event.target as HTMLElement
            if (target.classList.contains('wiki-link') && onWikiLinkClick) {
              const title = target.getAttribute('data-wiki-title')
              if (title) {
                onWikiLinkClick(title)
                return true
              }
            }
            return false
          },
        },
      }),
    ]
  },
})
