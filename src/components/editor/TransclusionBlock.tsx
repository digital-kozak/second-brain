'use client'

import { NodeViewWrapper, NodeViewProps } from '@tiptap/react'
import DOMPurify from 'dompurify'
import { useMemo } from 'react'
import { TransclusionNote } from './extensions/transclusion'

// FIX #1: Sanitize content to prevent XSS
// FIX #2: This component is now used via ReactNodeViewRenderer
export function TransclusionBlock(props: NodeViewProps) {
  const { node, extension } = props
  const { id, title } = node.attrs
  
  // FIX #5: Get notes from extension options instead of storage
  const notes: TransclusionNote[] = (extension.options.notes as TransclusionNote[]) ?? []
  
  const foundNote = notes.find((note) => note.id === id)
  
  // Sanitize content to prevent XSS
  const sanitizedContent = useMemo(() => {
    if (!foundNote?.content) return ''
    return DOMPurify.sanitize(foundNote.content, {
      ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre'],
      ALLOWED_ATTR: ['class'],
    })
  }, [foundNote?.content])

  return (
    // FIX: Add contentEditable={false} to prevent editing inside the node view
    <NodeViewWrapper 
      className="transclusion-block-wrapper my-4 p-4 border-l-4 border-blue-500 bg-blue-50 rounded"
      contentEditable={false}
    >
      <div className="transclusion-header flex items-center gap-2 mb-2 text-sm text-blue-700 font-medium">
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          width="16" 
          height="16" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        >
          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
          <polyline points="16 6 12 2 8 6"/>
          <line x1="12" y1="2" x2="12" y2="15"/>
        </svg>
        <span>Transclusion: {title || 'Untitled'}</span>
      </div>
      
      {foundNote ? (
        <div 
          className="transclusion-content prose prose-sm max-w-none text-gray-800"
          // FIX #1: Use sanitized HTML instead of raw content
          dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        />
      ) : (
        <div className="transclusion-not-found text-sm text-gray-500 italic">
          Note not found: {title || id}
        </div>
      )}
    </NodeViewWrapper>
  )
}
