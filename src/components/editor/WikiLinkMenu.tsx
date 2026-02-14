'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
  useCallback,
} from 'react'
import { SuggestionProps } from '@tiptap/suggestion'
import { NoteItem } from './extensions/wiki-link-suggestion'

export interface WikiLinkMenuRef {
  onKeyDown: (event: KeyboardEvent) => boolean
}

interface WikiLinkMenuProps extends SuggestionProps<NoteItem> {
  items: NoteItem[]
}

export const WikiLinkMenu = forwardRef<WikiLinkMenuRef, WikiLinkMenuProps>(
  (props, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0)
    const { items, command } = props

    useEffect(() => {
      setSelectedIndex(0)
    }, [items])

    const selectItem = useCallback(
      (index: number) => {
        const item = items[index]
        if (item) {
          command(item)
        }
      },
      [items, command]
    )

    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'ArrowUp') {
          setSelectedIndex((prev) => (prev + items.length - 1) % items.length)
          return true
        }
        if (event.key === 'ArrowDown') {
          setSelectedIndex((prev) => (prev + 1) % items.length)
          return true
        }
        if (event.key === 'Enter') {
          selectItem(selectedIndex)
          return true
        }
        return false
      },
    }))

    if (!items.length) {
      return (
        <div className="rounded-md border bg-white p-2 shadow-md text-sm text-gray-500">
          No notes found
        </div>
      )
    }

    return (
      <div className="rounded-md border bg-white shadow-md overflow-hidden min-w-[200px]">
        {items.map((item, index) => (
          <button
            key={item.id}
            className={`block w-full text-left px-3 py-2 text-sm ${
              index === selectedIndex
                ? 'bg-blue-100 text-blue-900'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
            onClick={() => selectItem(index)}
          >
            {item.title}
          </button>
        ))}
      </div>
    )
  }
)

WikiLinkMenu.displayName = 'WikiLinkMenu'
