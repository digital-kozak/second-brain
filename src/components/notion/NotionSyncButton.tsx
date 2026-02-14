'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription 
} from '@/components/ui/dialog'
import { 
  Cloud, 
  CloudOff, 
  RefreshCw, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  ArrowDownToLine
} from 'lucide-react'
import { 
  checkNotionConnection, 
  initiateNotionAuth, 
  syncAllToNotion,
  syncAllFromNotion,
  disconnectNotion 
} from '@/lib/notion/auth'
import { ConflictBadge, useConflictCount } from '@/components/conflict/ConflictBadge'
import { ConflictResolver } from '@/components/conflict/ConflictResolver'
import { CompactConflictList } from '@/components/conflict/ConflictList'
import { getPendingConflicts, ConflictRecord } from '@/lib/notion/conflicts'

export function NotionSyncButton() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [showConflictResolver, setShowConflictResolver] = useState(false)
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([])
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [importResult, setImportResult] = useState<{
    imported: number
    updated: number
    skipped: number
    errors: string[]
  } | null>(null)
  
  const { count: conflictCount, refresh: refreshConflictCount } = useConflictCount()

  useEffect(() => {
    checkConnection()
  }, [])

  const checkConnection = async () => {
    const connected = await checkNotionConnection()
    setIsConnected(connected)
  }
  
  const loadConflicts = useCallback(async () => {
    try {
      const pendingConflicts = await getPendingConflicts()
      setConflicts(pendingConflicts)
    } catch (error) {
      console.error('Failed to load conflicts:', error)
    }
  }, [])

  const handleConnect = async () => {
    await initiateNotionAuth()
  }

  const handleSyncToNotion = async () => {
    setIsSyncing(true)
    setImportResult(null)
    try {
      const result = await syncAllToNotion()
      if (result.failed > 0) {
        console.error('Sync errors:', result.errors)
      }
      setLastSync(new Date())
      await refreshConflictCount()
    } finally {
      setIsSyncing(false)
    }
  }

  const handleSyncFromNotion = async () => {
    setIsSyncing(true)
    setImportResult(null)
    try {
      const result = await syncAllFromNotion()
      setImportResult(result)
      if (result.errors.length > 0) {
        console.error('Import errors:', result.errors)
      }
      setLastSync(new Date())
      await refreshConflictCount()
    } finally {
      setIsSyncing(false)
    }
  }

  const handleDisconnect = async () => {
    await disconnectNotion()
    setIsConnected(false)
  }
  
  const handleOpenConflictResolver = async () => {
    await loadConflicts()
    setShowConflictResolver(true)
  }
  
  const handleConflictResolved = useCallback(async () => {
    await refreshConflictCount()
    await loadConflicts()
  }, [refreshConflictCount, loadConflicts])

  if (isConnected === null) {
    return (
      <Button variant="ghost" size="icon" className="h-8 w-8">
        <Loader2 className="h-4 w-4 animate-spin" />
      </Button>
    )
  }

  return (
    <>
      <Button 
        variant="ghost" 
        size="icon" 
        className="h-8 w-8 relative"
        onClick={() => setShowDialog(true)}
      >
        {isConnected ? (
          <Cloud className="h-4 w-4 text-green-500" />
        ) : (
          <CloudOff className="h-4 w-4 text-muted-foreground" />
        )}
        <ConflictBadge />
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Notion Sync</DialogTitle>
            <DialogDescription>
              Sync your notes with Notion for backup and access anywhere.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {isConnected ? (
              <>
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span>Connected to Notion</span>
                </div>
                
                {/* Conflict Alert */}
                <CompactConflictList 
                  count={conflictCount} 
                  onClick={() => {
                    setShowDialog(false)
                    handleOpenConflictResolver()
                  }} 
                />
                
                {lastSync && (
                  <p className="text-xs text-muted-foreground">
                    Last sync: {lastSync.toLocaleString()}
                  </p>
                )}

                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={handleSyncToNotion}
                    disabled={isSyncing}
                  >
                    {isSyncing ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Sync to Notion
                  </Button>
                  
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={handleSyncFromNotion}
                    disabled={isSyncing}
                  >
                    {isSyncing ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <ArrowDownToLine className="h-4 w-4 mr-2" />
                    )}
                    Import
                  </Button>
                </div>

                {/* Import Results */}
                {importResult && (
                  <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                    <div className="font-medium">Import Results</div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>New notes imported:</span>
                      <span className="font-medium text-green-600">{importResult.imported}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Existing notes updated:</span>
                      <span className="font-medium text-blue-600">{importResult.updated}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Skipped (up to date):</span>
                      <span className="font-medium">{importResult.skipped}</span>
                    </div>
                    {importResult.errors.length > 0 && (
                      <div className="text-red-500 text-xs mt-2">
                        {importResult.errors.length} error(s) - check console
                      </div>
                    )}
                  </div>
                )}

                <Button 
                  variant="ghost" 
                  className="w-full text-destructive"
                  onClick={handleDisconnect}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-sm">
                  <AlertCircle className="h-4 w-4 text-muted-foreground" />
                  <span>Not connected to Notion</span>
                </div>
                
                <Button 
                  className="w-full"
                  onClick={handleConnect}
                >
                  <Cloud className="h-4 w-4 mr-2" />
                  Connect to Notion
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      <ConflictResolver
        conflicts={conflicts}
        open={showConflictResolver}
        onOpenChange={setShowConflictResolver}
        onResolved={handleConflictResolved}
      />
    </>
  )
}
