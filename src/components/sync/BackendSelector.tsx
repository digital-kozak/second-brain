'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Loader2,
  FolderOpen,
  ExternalLink,
  Settings,
} from 'lucide-react'
import {
  getCurrentBackend,
  setCurrentBackend,
  checkBackendConnection,
  disconnectBackend,
  getAvailableBackends,
  getBackendMetadata,
  syncAllToCurrentBackend,
  syncAllFromCurrentBackend,
  type SyncBackendType,
  type SyncResult,
  type BackendMetadata,
} from '@/lib/sync/manager'
import { ConflictBadge, useConflictCount } from '@/components/conflict/ConflictBadge'
import { ConflictResolver } from '@/components/conflict/ConflictResolver'
import { CompactConflictList } from '@/components/conflict/ConflictList'
import { getPendingConflicts, type ConflictRecord } from '@/lib/notion/conflicts'

export function BackendSelector() {
  const [isOpen, setIsOpen] = useState(false)
  const [currentBackend, setCurrentBackend] = useState<SyncBackendType>('none')
  const [connectionStatus, setConnectionStatus] = useState<Record<SyncBackendType, boolean>>({
    none: true,
    notion: false,
    'google-drive': false,
    obsidian: false,
  })
  const [isLoading, setIsLoading] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [showConflictResolver, setShowConflictResolver] = useState(false)
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([])
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult | null>(null)
  const [vaultPath, setVaultPath] = useState('')

  const { count: conflictCount, refresh: refreshConflictCount } = useConflictCount()
  const [backendsList, setBackendsList] = useState<BackendMetadata[]>([])
  const [currentMetadata, setCurrentMetadata] = useState<BackendMetadata | null>(null)

  useEffect(() => {
    loadCurrentBackend()
    loadBackendsList()
  }, [])

  useEffect(() => {
    if (currentBackend) {
      getBackendMetadata(currentBackend).then(setCurrentMetadata)
    }
  }, [currentBackend])

  const loadBackendsList = async () => {
    const backends = await getAvailableBackends()
    setBackendsList(backends)
  }

  const loadCurrentBackend = async () => {
    const backend = await getCurrentBackend()
    setCurrentBackend(backend)
    await checkConnections()
  }

  const checkConnections = async () => {
    const statuses: Record<SyncBackendType, boolean> = {
      none: true,
      notion: false,
      'google-drive': false,
      obsidian: false,
    }

    const backends = await getAvailableBackends()
    for (const backend of backends) {
      statuses[backend.type] = await checkBackendConnection(backend.type)
    }

    setConnectionStatus(statuses)
  }

  const handleBackendChange = async (backend: SyncBackendType) => {
    setIsLoading(true)
    try {
      if (backend === 'none') {
        await disconnectBackend(currentBackend)
        await setCurrentBackend('none')
        setCurrentBackend('none')
      } else if (backend === 'notion') {
        // Initiate Notion OAuth
        const { initiateNotionAuth } = await import('@/lib/notion/auth')
        await initiateNotionAuth()
        return // Page will redirect
      } else if (backend === 'google-drive') {
        // Initiate Google Drive OAuth
        window.location.href = '/api/google-drive/auth'
        return // Page will redirect
      } else if (backend === 'obsidian') {
        // Just set the backend, user will configure path
        setCurrentBackend('obsidian')
      }
    } catch (error) {
      console.error('Failed to change backend:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSetVaultPath = async () => {
    if (!vaultPath) return

    setIsLoading(true)
    try {
      const response = await fetch('/api/obsidian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vaultPath }),
      })

      const result = await response.json()

      if (result.success) {
        await loadCurrentBackend()
        setVaultPath('')
      } else {
        alert(result.error || 'Failed to set vault path')
      }
    } catch (error) {
      console.error('Failed to set vault path:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisconnect = async () => {
    setIsLoading(true)
    try {
      await disconnectBackend(currentBackend)
      await setCurrentBackend('none')
      setCurrentBackend('none')
      await checkConnections()
    } catch (error) {
      console.error('Failed to disconnect:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSyncToRemote = async () => {
    setIsSyncing(true)
    setLastSyncResult(null)
    try {
      const result = await syncAllToCurrentBackend()
      setLastSyncResult(result)
      await refreshConflictCount()
    } catch (error) {
      console.error('Sync failed:', error)
    } finally {
      setIsSyncing(false)
    }
  }

  const handleSyncFromRemote = async () => {
    setIsSyncing(true)
    setLastSyncResult(null)
    try {
      const result = await syncAllFromCurrentBackend()
      setLastSyncResult(result)
      await refreshConflictCount()
    } catch (error) {
      console.error('Sync failed:', error)
    } finally {
      setIsSyncing(false)
    }
  }

  const handleOpenConflictResolver = useCallback(async () => {
    try {
      const pendingConflicts = await getPendingConflicts()
      setConflicts(pendingConflicts)
      setShowConflictResolver(true)
    } catch (error) {
      console.error('Failed to load conflicts:', error)
    }
  }, [])

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 relative"
        onClick={() => setIsOpen(true)}
      >
        {currentBackend === 'none' ? (
          <CloudOff className="h-4 w-4 text-muted-foreground" />
        ) : connectionStatus[currentBackend] ? (
          <Cloud className="h-4 w-4 text-green-500" />
        ) : (
          <AlertCircle className="h-4 w-4 text-yellow-500" />
        )}
        <ConflictBadge />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Sync Settings
            </DialogTitle>
            <DialogDescription>
              Choose where to sync your notes. You can use Notion, Google Drive, or a local Obsidian vault.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Backend Selection */}
            <div className="space-y-2">
              <Label>Sync Backend</Label>
              <Select
                value={currentBackend}
                onValueChange={handleBackendChange}
                disabled={isLoading}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {backendsList.map((backend) => (
                    <SelectItem key={backend.type} value={backend.type}>
                      <div className="flex items-center gap-2">
                        <span>{backend.name}</span>
                        {connectionStatus[backend.type] && backend.type !== 'none' && (
                          <CheckCircle className="h-3 w-3 text-green-500" />
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {currentMetadata?.description}
              </p>
            </div>

            {/* Backend-specific configuration */}
            {currentBackend === 'obsidian' && (
              <div className="space-y-2 border rounded-lg p-4 bg-muted/50">
                <Label>Obsidian Vault Path</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="/path/to/your/vault"
                    value={vaultPath}
                    onChange={(e) => setVaultPath(e.target.value)}
                  />
                  <Button
                    onClick={handleSetVaultPath}
                    disabled={!vaultPath || isLoading}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FolderOpen className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                {connectionStatus.obsidian ? (
                  <p className="text-xs text-green-600">✓ Vault connected</p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Enter the full path to your Obsidian vault folder
                  </p>
                )}
              </div>
            )}

            {/* Setup Instructions */}
            {currentMetadata?.setupInstructions && currentMetadata.setupInstructions.length > 0 && (
              <div className="space-y-2 text-sm">
                <Label>Setup Instructions</Label>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  {currentMetadata.setupInstructions.map((instruction, index) => (
                    <li key={index}>{instruction}</li>
                  ))}
                </ol>
              </div>
            )}

            {/* Connection Status */}
            {currentBackend !== 'none' && (
              <div className="flex items-center gap-2 text-sm border rounded-lg p-3">
                {connectionStatus[currentBackend] ? (
                  <>
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span>Connected to {currentMetadata?.name}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-yellow-500" />
                    <span>Not connected</span>
                  </>
                )}
              </div>
            )}

            {/* Conflict Alert */}
            {currentBackend !== 'none' && (
              <CompactConflictList
                count={conflictCount}
                onClick={() => {
                  setIsOpen(false)
                  handleOpenConflictResolver()
                }}
              />
            )}

            {/* Sync Actions */}
            {currentBackend !== 'none' && connectionStatus[currentBackend] && (
              <>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={handleSyncToRemote}
                    disabled={isSyncing}
                  >
                    {isSyncing ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Sync to {currentMetadata?.name}
                  </Button>

                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={handleSyncFromRemote}
                    disabled={isSyncing}
                  >
                    {isSyncing ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Cloud className="h-4 w-4 mr-2" />
                    )}
                    Import from {currentMetadata?.name}
                  </Button>
                </div>

                {/* Sync Results */}
                {lastSyncResult && (
                  <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                    <div className="font-medium">Sync Results</div>
                    {lastSyncResult.imported !== undefined && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Imported:</span>
                        <span className="font-medium text-green-600">{lastSyncResult.imported}</span>
                      </div>
                    )}
                    {lastSyncResult.updated !== undefined && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Updated:</span>
                        <span className="font-medium text-blue-600">{lastSyncResult.updated}</span>
                      </div>
                    )}
                    {lastSyncResult.skipped !== undefined && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Skipped:</span>
                        <span className="font-medium">{lastSyncResult.skipped}</span>
                      </div>
                    )}
                    {lastSyncResult.failed !== undefined && lastSyncResult.failed > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Failed:</span>
                        <span className="font-medium text-red-600">{lastSyncResult.failed}</span>
                      </div>
                    )}
                    {lastSyncResult.errors.length > 0 && (
                      <div className="text-red-500 text-xs mt-2">
                        {lastSyncResult.errors.length} error(s) - check console
                      </div>
                    )}
                  </div>
                )}

                <Button
                  variant="ghost"
                  className="w-full text-destructive"
                  onClick={handleDisconnect}
                  disabled={isLoading}
                >
                  Disconnect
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
        onResolved={refreshConflictCount}
      />
    </>
  )
}
