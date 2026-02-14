'use client'

import { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { GraphNodeData } from '@/lib/graph/builder'

const typeColors = {
  note: {
    border: '#3b82f6', // blue-500
    bg: '#eff6ff', // blue-50
    text: '#1e40af', // blue-800
  },
  journal: {
    border: '#10b981', // emerald-500
    bg: '#ecfdf5', // emerald-50
    text: '#065f46', // emerald-800
  },
  concept: {
    border: '#f59e0b', // amber-500
    bg: '#fffbeb', // amber-50
    text: '#92400e', // amber-800
  },
}

function NoteNodeComponent({ data, selected }: NodeProps<GraphNodeData>) {
  const colors = typeColors[data.type]

  return (
    <div
      className="px-3 py-2 rounded-lg border-2 shadow-sm min-w-[140px] max-w-[200px] transition-all duration-200"
      style={{
        borderColor: colors.border,
        backgroundColor: colors.bg,
        boxShadow: selected ? `0 0 0 3px ${colors.border}40` : undefined,
      }}
    >
      {/* Target handle (incoming links) */}
      <Handle
        type="target"
        position={Position.Top}
        style={{
          width: 8,
          height: 8,
          backgroundColor: colors.border,
          border: '2px solid white',
        }}
      />

      {/* Content */}
      <div className="flex flex-col gap-1">
        <p
          className="text-sm font-semibold truncate leading-tight"
          style={{ color: colors.text }}
          title={data.title}
        >
          {data.title}
        </p>
        <span
          className="text-[10px] uppercase tracking-wider font-medium"
          style={{ color: colors.text, opacity: 0.7 }}
        >
          {data.type}
        </span>
      </div>

      {/* Source handle (outgoing links) */}
      <Handle
        type="source"
        position={Position.Bottom}
        style={{
          width: 8,
          height: 8,
          backgroundColor: colors.border,
          border: '2px solid white',
        }}
      />
    </div>
  )
}

export const NoteNode = memo(NoteNodeComponent)
NoteNode.displayName = 'NoteNode'
