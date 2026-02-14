'use client'

import { useMemo } from 'react'
import { diffLines, Change } from 'diff'
import { cn } from '@/lib/utils'

interface DiffViewerProps {
  oldContent: string
  newContent: string
  oldLabel?: string
  newLabel?: string
  className?: string
}

// Helper function to render diff parts
function renderDiffPart(part: Change, index: number) {
  if (part.added) {
    return (
      <div
        key={index}
        className="bg-green-100 dark:bg-green-900/30 text-green-900 dark:text-green-100 px-2 py-0.5 border-l-2 border-green-500"
      >
        <pre className="whitespace-pre-wrap font-mono text-sm">+ {part.value}</pre>
      </div>
    )
  }

  if (part.removed) {
    return (
      <div
        key={index}
        className="bg-red-100 dark:bg-red-900/30 text-red-900 dark:text-red-100 px-2 py-0.5 border-l-2 border-red-500"
      >
        <pre className="whitespace-pre-wrap font-mono text-sm">- {part.value}</pre>
      </div>
    )
  }

  return (
    <div key={index} className="px-2 py-0.5 text-muted-foreground">
      <pre className="whitespace-pre-wrap font-mono text-sm">  {part.value}</pre>
    </div>
  )
}

export function DiffViewer({
  oldContent,
  newContent,
  oldLabel = 'Local',
  newLabel = 'Notion',
  className,
}: DiffViewerProps) {
  // Memoize diff calculation for performance
  const diff = useMemo(() => diffLines(oldContent, newContent), [oldContent, newContent])

  return (
    <div className={cn('border rounded-lg overflow-hidden', className)}>
      <div className="grid grid-cols-2 border-b bg-muted/50">
        <div className="px-3 py-2 text-sm font-medium border-r">{oldLabel}</div>
        <div className="px-3 py-2 text-sm font-medium">{newLabel}</div>
      </div>
      <div className="grid grid-cols-2 divide-x">
        <div className="max-h-[400px] overflow-auto">
          {diff.map((part, index) =>
            part.added ? null : (
              <div
                key={index}
                className={cn(
                  'px-2 py-0.5',
                  part.removed && 'bg-red-100 dark:bg-red-900/30 text-red-900 dark:text-red-100'
                )}
              >
                <pre className="whitespace-pre-wrap font-mono text-sm">
                  {part.removed ? `- ${part.value}` : `  ${part.value}`}
                </pre>
              </div>
            )
          )}
        </div>
        <div className="max-h-[400px] overflow-auto">
          {diff.map((part, index) =>
            part.removed ? null : (
              <div
                key={index}
                className={cn(
                  'px-2 py-0.5',
                  part.added && 'bg-green-100 dark:bg-green-900/30 text-green-900 dark:text-green-100'
                )}
              >
                <pre className="whitespace-pre-wrap font-mono text-sm">
                  {part.added ? `+ ${part.value}` : `  ${part.value}`}
                </pre>
              </div>
            )
          )}</div>
      </div>
    </div>
  )
}

// Inline diff for compact display
export function InlineDiffViewer({
  oldContent,
  newContent,
  className,
}: Omit<DiffViewerProps, 'oldLabel' | 'newLabel'>) {
  // Memoize diff calculation for performance
  const diff = useMemo(() => diffLines(oldContent, newContent), [oldContent, newContent])

  return (
    <div className={cn('border rounded-lg overflow-hidden', className)}>
      <div className="max-h-[300px] overflow-auto">
        {diff.map((part, index) => renderDiffPart(part, index))}
      </div>
    </div>
  )
}

// Simple text diff highlighting
export function TextDiff({
  oldText,
  newText,
  className,
}: {
  oldText: string
  newText: string
  className?: string
}) {
  // Memoize diff calculation for performance
  const diff = useMemo(() => diffLines(oldText, newText), [oldText, newText])

  return (
    <div className={className}>
      {diff.map((part, index) => {
        if (part.added) {
          return (
            <ins
              key={index}
              className="bg-green-100 dark:bg-green-900/30 text-green-900 dark:text-green-100 no-underline px-1 rounded"
            >
              {part.value}
            </ins>
          )
        }

        if (part.removed) {
          return (
            <del
              key={index}
              className="bg-red-100 dark:bg-red-900/30 text-red-900 dark:text-red-100 no-underline px-1 rounded line-through"
            >
              {part.value}
            </del>
          )
        }

        return <span key={index}>{part.value}</span>
      })}
    </div>
  )
}
