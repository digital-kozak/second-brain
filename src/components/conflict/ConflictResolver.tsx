'use client'

import { useState, useCallback } from 'react'
import DOMPurify from 'dompurify'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ConflictList } from './ConflictList'
import { DiffViewer } from './DiffViewer'
import { ConflictRecord } from '@/lib/notion/conflicts'
import {
  resolveConflictKeepLocal,
  resolveConflictKeepNotion,
  resolveConflictWithMerge,
} from '@/lib/notion/conflicts'
import { AlertTriangle, Check, Loader2, Monitor, Save, Cloud } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConflictResolverProps {
  conflicts: ConflictRecord[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onResolved: () => void
}

type ResolutionType = 'local' | 'notion' | 'merge' | null

export function ConflictResolver({
  conflicts,
  open,
  onOpenChange,
  onResolved,
}: ConflictResolverProps) {
  const [selectedConflict, setSelectedConflict] = useState<ConflictRecord | null>(
    conflicts[0] || null
  )
  const [resolution, setResolution] = useState<ResolutionType>(null)
  const [loading, setLoading] = useState(false)
  const [mergedContent, setMergedContent] = useState('')
  const [mergedTitle, setMergedTitle] = useState('')
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(new Set())

  // Reset when dialog opens
  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      if (newOpen) {
        setSelectedConflict(conflicts.find((c) => !resolvedIds.has(c.id)) || conflicts[0] || null)
        setResolution(null)
        setMergedContent('')
        setMergedTitle('')
      }
      onOpenChange(newOpen)
    },
    [conflicts, resolvedIds, onOpenChange]
  )

  const handleSelectConflict = useCallback((conflict: ConflictRecord) => {
    setSelectedConflict(conflict)
    setResolution(null)
    // Pre-populate merged content with local version
    setMergedContent(conflict.conflictData.localVersion.content)
    setMergedTitle(conflict.conflictData.localVersion.title)
  }, [])

  const handleResolve = async () => {
    if (!selectedConflict || !resolution) return

    setLoading(true)
    try {
      let success = false

      switch (resolution) {
        case 'local':
          success = await resolveConflictKeepLocal(selectedConflict.id)
          break
        case 'notion':
          success = await resolveConflictKeepNotion(selectedConflict.id, {
            title: selectedConflict.conflictData.notionVersion.title,
            content: selectedConflict.conflictData.notionVersion.content,
          })
          break
        case 'merge':
          success = await resolveConflictWithMerge(selectedConflict.id, {
            title: mergedTitle,
            content: mergedContent,
          })
          break
      }

      if (success) {
        setResolvedIds((prev) => new Set([...prev, selectedConflict.id]))

        // Move to next unresolved conflict
        const remaining = conflicts.filter((c) => !resolvedIds.has(c.id) && c.id !== selectedConflict.id)
        if (remaining.length > 0) {
          setSelectedConflict(remaining[0])
          setResolution(null)
        } else {
          // All resolved
          onResolved()
          onOpenChange(false)
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSkip = () => {
    const remaining = conflicts.filter((c) => c.id !== selectedConflict?.id && !resolvedIds.has(c.id))
    if (remaining.length > 0) {
      setSelectedConflict(remaining[0])
      setResolution(null)
    }
  }

  const remainingConflicts = conflicts.filter((c) => !resolvedIds.has(c.id))
  const progress = conflicts.length - remainingConflicts.length

  if (!selectedConflict) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Check className="h-5 w-5 text-green-500" />
              All Conflicts Resolved
            </DialogTitle>
            <DialogDescription>All conflicts have been successfully resolved.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Resolve Sync Conflicts
            </DialogTitle>
            <div className="text-sm text-muted-foreground">
              {progress + 1} of {conflicts.length}
            </div>
          </div>
          <DialogDescription>
            Choose which version to keep for each conflicting note. Changes will be synced to Notion.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex gap-4 min-h-0">
          {/* Conflict List Sidebar */}
          <div className="w-64 flex-shrink-0 border rounded-lg overflow-hidden">
            <div className="p-3 border-b bg-muted/50">
              <h4 className="font-medium text-sm">Conflicts ({remainingConflicts.length})</h4>
            </div>
            <ConflictList
              conflicts={remainingConflicts}
              onSelectConflict={handleSelectConflict}
              selectedId={selectedConflict.id}
              className="h-[calc(100%-44px)]"
            />
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0 flex flex-col">
            <Tabs defaultValue="diff" className="flex-1 flex flex-col">
              <TabsList className="w-fit">
                <TabsTrigger value="diff">Side-by-Side</TabsTrigger>
                <TabsTrigger value="local">Local Only</TabsTrigger>
                <TabsTrigger value="notion">Notion Only</TabsTrigger>
                <TabsTrigger value="merge">Edit Merge</TabsTrigger>
              </TabsList>

              <TabsContent value="diff" className="flex-1 min-h-0 mt-4">
                <DiffViewer
                  oldContent={selectedConflict.conflictData.localVersion.content}
                  newContent={selectedConflict.conflictData.notionVersion.content}
                  oldLabel={`Local (${new Date(selectedConflict.conflictData.localVersion.updatedAt).toLocaleString()})`}
                  newLabel={`Notion (${new Date(selectedConflict.conflictData.notionVersion.updatedAt).toLocaleString()})`}
                />
              </TabsContent>

              <TabsContent value="local" className="flex-1 min-h-0 mt-4">
                <ScrollArea className="h-[400px] border rounded-lg p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <Monitor className="h-4 w-4" />
                    Last updated:{' '}
                    {new Date(selectedConflict.conflictData.localVersion.updatedAt).toLocaleString()}
                  </div>
                  <h3 className="font-semibold mb-2">{selectedConflict.conflictData.localVersion.title}</h3>
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(selectedConflict.conflictData.localVersion.content),
                    }}
                  />
                </ScrollArea>
              </TabsContent>

              <TabsContent value="notion" className="flex-1 min-h-0 mt-4">
                <ScrollArea className="h-[400px] border rounded-lg p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <Cloud className="h-4 w-4" />
                    Last updated:{' '}
                    {new Date(selectedConflict.conflictData.notionVersion.updatedAt).toLocaleString()}
                  </div>
                  <h3 className="font-semibold mb-2">{selectedConflict.conflictData.notionVersion.title}</h3>
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(selectedConflict.conflictData.notionVersion.content),
                    }}
                  />
                </ScrollArea>
              </TabsContent>

              <TabsContent value="merge" className="flex-1 min-h-0 mt-4">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">Title</label>
                    <input
                      type="text"
                      value={mergedTitle}
                      onChange={(e) => setMergedTitle(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border rounded-md text-sm"
                      placeholder="Enter merged title..."
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-sm font-medium">Content</label>
                    <textarea
                      value={mergedContent}
                      onChange={(e) => setMergedContent(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border rounded-md text-sm font-mono h-[320px] resize-none"
                      placeholder="Enter merged content..."
                    />
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            {/* Action Buttons */}
            <div className="mt-4 pt-4 border-t">
              <p className="text-sm font-medium mb-3">Choose resolution:</p>
              <div className="flex gap-2">
                <Button
                  variant={resolution === 'local' ? 'default' : 'outline'}
                  onClick={() => setResolution('local')}
                  className={cn(
                    'flex-1',
                    resolution === 'local' && 'bg-blue-600 hover:bg-blue-700'
                  )}
                >
                  <Monitor className="h-4 w-4 mr-2" />
                  Keep Local
                </Button>

                <Button
                  variant={resolution === 'notion' ? 'default' : 'outline'}
                  onClick={() => setResolution('notion')}
                  className={cn(
                    'flex-1',
                    resolution === 'notion' && 'bg-green-600 hover:bg-green-700'
                  )}
                >
                  <Cloud className="h-4 w-4 mr-2" />
                  Keep Notion
                </Button>

                <Button
                  variant={resolution === 'merge' ? 'default' : 'outline'}
                  onClick={() => {
                    setResolution('merge')
                    if (!mergedContent) {
                      setMergedContent(selectedConflict.conflictData.localVersion.content)
                    }
                    if (!mergedTitle) {
                      setMergedTitle(selectedConflict.conflictData.localVersion.title)
                    }
                  }}
                  className={cn(
                    'flex-1',
                    resolution === 'merge' && 'bg-purple-600 hover:bg-purple-700'
                  )}
                >
                  <Save className="h-4 w-4 mr-2" />
                  Edit Merge
                </Button>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-shrink-0 mt-4 pt-4 border-t">
          <div className="flex justify-between w-full">
            <Button
              variant="ghost"
              onClick={handleSkip}
              disabled={remainingConflicts.length <= 1 || loading}
            >
              Skip for now
            </Button>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
                Cancel
              </Button>

              <Button onClick={handleResolve} disabled={!resolution || loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Resolving...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Resolve & Continue
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
