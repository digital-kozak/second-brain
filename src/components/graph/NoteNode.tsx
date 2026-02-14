'use client'

import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'

const typeColors: Record<string, { border: string; bg: string; text: string }> = {
  note: { border: '#3b82f6', bg: '#eff6ff', text: '#1e40af' },
  journal: { border: '#10b981', bg: '#ecfdf5', text: '#065f46' },
  concept: { border: '#f59e0b', bg: '#fffbeb', text: '#92400e' },
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function NoteNodeComponent({ data, selected }: any) {
  const noteType = (data?.type as string) || 'note'
  const colors = typeColors[noteType] || typeColors.note
  const title = (data?.title as string) || 'Untitled'

  return (
    <div
      className="px-3 py-2 rounded-lg border-2 shadow-sm min-w-[140px] max-w-[200px] transition-all duration-200"
      style={{
        borderColor: colors.border,
        backgroundColor: colors.bg,
        boxShadow: selected ? `0 0 0 3px ${colors.border}40` : undefined,
      }}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{ width: 8, height: 8, backgroundColor: colors.border, border: '2px solid white' }}
      />
      <div className="flex flex-col gap-1">
        <p
          className="text-sm font-semibold truncate leading-tight"
          style={{ color: colors.text }}
          title={title}
        >
          {title}
        </p>
        <span
          className="text-[10px] uppercase tracking-wider font-medium"
          style={{ color: colors.text, opacity: 0.7 }}
        >
          {noteType}
        </span>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ width: 8, height: 8, backgroundColor: colors.border, border: '2px solid white' }}
      />
    </div>
  )
}

export const NoteNode = memo(NoteNodeComponent)
NoteNode.displayName = 'NoteNode'
