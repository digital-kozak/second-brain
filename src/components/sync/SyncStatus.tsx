'use client'

import { useState, useEffect } from 'react'
import { useSyncStore, SYNC_INTERVALS } from '@/stores/sync'
import { formatTimeSince, formatTimeUntil, statusDotColor } from '@/lib/sync/poller'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Loader2, RefreshCw, WifiOff, AlertCircle, Check } from 'lucide-react'

interface SyncStatusProps {
  onSyncNow: () => void
}

export function SyncStatus({ onSyncNow }: SyncStatusProps) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const {
    isSyncing,
    lastSyncAt,
    nextSyncAt,
    autoSyncEnabled,
    syncInterval,
    isOnline,
    syncStatus,
    lastError,
    setAutoSync,
    setSyncInterval,
  } = useSyncStore()

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  const statusText = !mounted
    ? 'Loading...'
    : !isOnline
      ? 'Offline'
      : isSyncing
        ? 'Syncing…'
        : syncStatus === 'error'
          ? 'Sync failed'
          : `Synced ${formatTimeSince(lastSyncAt)}`

  const StatusIcon = () => {
    if (!mounted) return <div className="h-2 w-2 rounded-full bg-gray-300" />
    if (!isOnline) return <WifiOff className="h-3.5 w-3.5 text-yellow-500" />
    if (isSyncing) return <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
    if (syncStatus === 'error') return <AlertCircle className="h-3.5 w-3.5 text-red-500" />
    return <div className={`h-2 w-2 rounded-full ${statusDotColor(syncStatus)}`} />
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
            >
              <StatusIcon />
              <span className="hidden sm:inline text-xs">{statusText}</span>
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent><p>{statusText}</p></TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium">Sync Status</p>
          <p className="text-xs text-muted-foreground">
            {isOnline ? 'Connected' : 'Offline — will sync when back online'}
          </p>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => { if (!isSyncing && isOnline) onSyncNow() }}
          disabled={isSyncing || !isOnline}
          className="cursor-pointer"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Syncing…' : 'Sync Now'}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-sm">Auto-sync</span>
          <Switch checked={autoSyncEnabled} onCheckedChange={setAutoSync} />
        </div>

        {autoSyncEnabled && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs">Interval</DropdownMenuLabel>
            {SYNC_INTERVALS.map((opt) => (
              <DropdownMenuItem
                key={opt.value}
                onClick={() => setSyncInterval(opt.value)}
                className="cursor-pointer text-sm"
              >
                {syncInterval === opt.value
                  ? <Check className="mr-2 h-4 w-4" />
                  : <span className="mr-2 w-4" />}
                {opt.label}
              </DropdownMenuItem>
            ))}
          </>
        )}

        <DropdownMenuSeparator />

        <div className="px-2 py-1.5 text-xs text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>Last sync:</span>
            <span>{formatTimeSince(lastSyncAt)}</span>
          </div>
          {autoSyncEnabled && isOnline && (
            <div className="flex justify-between">
              <span>Next sync:</span>
              <span>{formatTimeUntil(nextSyncAt)}</span>
            </div>
          )}
        </div>

        {syncStatus === 'error' && lastError && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <p className="text-xs text-red-500 truncate">{lastError}</p>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
