'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ConflictRecord } from '@/lib/notion/conflicts'
import { FileText, AlertTriangle, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConflictListProps {
  conflicts: ConflictRecord[]
  onSelectConflict: (conflict: ConflictRecord) => void
  selectedId?: string
  className?: string
}

export function ConflictList({
  conflicts,
  onSelectConflict,
  selectedId,
  className,
}: ConflictListProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  if (conflicts.length === 0) {
    return (
      <div className={cn('flex flex-col items-center justify-center py-8 text-muted-foreground', className)}>
        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
          <FileText className="h-6 w-6" />
        </div>
        <p className="text-sm">No conflicts found</p>
        <p className="text-xs mt-1">Your notes are in sync with Notion</p>
      </div>
    )
  }

  const formatTime = (isoString: string) => {
    const date = new Date(isoString)
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  return (
    <ScrollArea className={cn('h-[300px]', className)}>
      <div className="space-y-1 p-1">
        {conflicts.map((conflict) => {
          const isSelected = selectedId === conflict.id
          const isHovered = hoveredId === conflict.id

          return (
            <button
              key={conflict.id}
              onClick={() => onSelectConflict(conflict)}
              onMouseEnter={() => setHoveredId(conflict.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={cn(
                'w-full text-left p-3 rounded-lg border transition-all duration-150',
                'flex items-start gap-3',
                isSelected && 'border-primary bg-primary/5',
                !isSelected && isHovered && 'border-muted-foreground/30 bg-muted/50',
                !isSelected && !isHovered && 'border-border bg-card'
              )}
            >
              <div className="flex-shrink-0 mt-0.5">
                <div className={cn(
                  'h-8 w-8 rounded-full flex items-center justify-center',
                  isSelected ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
                )}>
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm truncate">{conflict.noteTitle}</h4>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                  <span>Local: {formatTime(conflict.conflictData.localVersion.updatedAt)}</span>
                  <span>•</span>
                  <span>Notion: {formatTime(conflict.conflictData.notionVersion.updatedAt)}</span>
                </div>
              </div>

              <ChevronRight
                className={cn(
                  'h-4 w-4 text-muted-foreground flex-shrink-0 self-center transition-transform',
                  (isSelected || isHovered) && 'translate-x-0.5'
                )}
              />
            </button>
          )
        })}
      </div>
    </ScrollArea>
  )
}

// Compact version for small spaces
interface CompactConflictListProps {
  count: number
  onClick: () => void
  className?: string
}

export function CompactConflictList({ count, onClick, className }: CompactConflictListProps) {
  if (count === 0) return null

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className={cn(
        'w-full justify-between text-destructive border-destructive/30 hover:bg-destructive/10',
        className
      )}
    >
      <span className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4" />
        {count} {count === 1 ? 'conflict' : 'conflicts'} detected
      </span>
      <span className="text-xs">Resolve →</span>
    </Button>
  )
}
