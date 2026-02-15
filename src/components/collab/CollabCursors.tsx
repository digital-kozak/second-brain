'use client'

import { useEffect, useState, useRef } from 'react'
import { Editor } from '@tiptap/react'
import { UserAwareness } from './useYjs'

interface CollabCursor {
  user: UserAwareness
  position: { x: number; y: number }
}

interface CollabCursorsProps {
  editor: Editor | null
  users: UserAwareness[]
}

export function CollabCursors({ editor, users }: CollabCursorsProps) {
  const [cursors, setCursors] = useState<CollabCursor[]>([])
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!editor || !containerRef.current) return

    const updateCursors = () => {
      const newCursors: CollabCursor[] = []
      const container = containerRef.current
      if (!container) return

      users.forEach((user) => {
        if (!user.cursor) return

        try {
          // Get the DOM element at the cursor position
          const { anchor } = user.cursor
          const pos = editor.state.doc.resolve(anchor)
          
          // Try to find the DOM node at this position
          const view = editor.view
          const coords = view.coordsAtPos(anchor)
          
          if (coords) {
            const containerRect = container.getBoundingClientRect()
            newCursors.push({
              user,
              position: {
                x: coords.left - containerRect.left,
                y: coords.top - containerRect.top,
              },
            })
          }
        } catch (e) {
          // Position might be invalid, skip this cursor
        }
      })

      setCursors(newCursors)
    }

    // Update cursors on scroll and resize
    const handleScroll = () => updateCursors()
    const handleResize = () => updateCursors()

    const scrollContainer = editor.view.dom.closest('.overflow-auto')
    scrollContainer?.addEventListener('scroll', handleScroll)
    window.addEventListener('resize', handleResize)

    // Initial update and interval for position updates
    updateCursors()
    const interval = setInterval(updateCursors, 100)

    return () => {
      scrollContainer?.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleResize)
      clearInterval(interval)
    }
  }, [editor, users])

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 50 }}
    >
      {cursors.map((cursor) => (
        <div
          key={cursor.user.id}
          className="absolute transition-all duration-75 ease-out"
          style={{
            left: cursor.position.x,
            top: cursor.position.y,
          }}
        >
          <div className="relative">
            <CursorSvg color={cursor.user.color} />
            <span
              className="absolute left-3 top-3 px-1.5 py-0.5 rounded text-[10px] font-medium text-white whitespace-nowrap"
              style={{ backgroundColor: cursor.user.color }}
            >
              {cursor.user.name}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

function CursorSvg({ color }: { color: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M5.65376 12.3673H5.46026L5.31717 12.4976L0.500002 16.8829L0.500002 1.19177L11.7841 12.3673H5.65376Z"
        fill={color}
        stroke="white"
        strokeWidth="1"
      />
    </svg>
  )
}
