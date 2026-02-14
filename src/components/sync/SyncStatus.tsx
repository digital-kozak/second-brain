'use client'

import { useState } from 'react'
import { useSyncStore, SYNC_INTERVALS } from '@/stores/sync'
import {
  formatTimeSince,
  formatTimeUntil,
  getStatusColor,
} from '@/lib/sync/poller'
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
  onSyncNow?: () => void
}

export function SyncStatus({ onSyncNow }: SyncStatusProps) {
  const syncStore = useSyncStore()
  const [isOpen, setIsOpen] = useState(false)

  const {
    isSyncing,
    lastSyncAt,
    nextSyncAt,
    autoSyncEnabled,
    syncInterval,
    isOnline,
    syncStatus,
    lastError,
  } = syncStore

  const handleSyncNow = async () => {
    if (isSyncing || !onSyncNow) return
    await onSyncNow()
  }

  const handleToggleAutoSync = () => {
    syncStore.setAutoSync(!autoSyncEnabled)
  }

  const handleIntervalChange = (interval: number) => {
    syncStore.setSyncInterval(interval)
  }

  // Get display text based on state
  const getStatusText = () => {
    if (!isOnline) return 'Offline'
    if (isSyncing) return 'Syncing...'
    if (syncStatus === 'error') return 'Sync failed'
    return `Synced ${formatTimeSince(lastSyncAt)}`
  }

  // Get icon based on state
  const StatusIcon = () => {
    if (!isOnline) {
      return <WifiOff className="h-3.5 w-3.5 text-yellow-500" />
    }
    if (isSyncing) {
      return <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
    }
    if (syncStatus === 'error') {
      return <AlertCircle className="h-3.5 w-3.5 text-red-500" />
    }
    return <div className={`h-2 w-2 rounded-full ${getStatusColor(syncStatus)}`} />
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
              disabled={isSyncing && !onSyncNow}
            >
              <StatusIcon />
              <span className="hidden sm:inline text-xs">{getStatusText()}</span>
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>
          <p>Click to sync settings</p>
        </TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">Sync Status</p>
            <p className="text-xs text-muted-foreground">
              {isOnline ? 'Connected' : 'Offline - will sync when back online'}
            </p>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {/* Sync Now Button */}
        <DropdownMenuItem
          onClick={handleSyncNow}
          disabled={isSyncing || !isOnline}
          className="cursor-pointer"
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
          />
          {isSyncing ? 'Syncing...' : 'Sync Now'}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {/* Auto-sync Toggle */}
        <div className="px-2 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-sm">Auto-sync</span>
            <Switch
              checked={autoSyncEnabled}
              onCheckedChange={handleToggleAutoSync}
            />
          </div>
        </div>

        {/* Sync Interval (only show if auto-sync enabled) */}
        {autoSyncEnabled && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs">
              Sync Interval
            </DropdownMenuLabel>
            {SYNC_INTERVALS.map((interval) => (
              <DropdownMenuItem
                key={interval.value}
                onClick={() => handleIntervalChange(interval.value)}
                className="cursor-pointer text-sm"
              >
                <span className="mr-2">
                  {syncInterval === interval.value && (
                    <Check className="h-4 w-4" />
                  )}
                </span>
                {interval.label}
              </DropdownMenuItem>
            ))}
          </>
        )}

        <DropdownMenuSeparator />

        {/* Sync Times */}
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
          {autoSyncEnabled && !isOnline && (
            <div className="flex justify-between text-yellow-600">
              <span>Queued:</span>
              <span>Yes</span>
            </div>
          )}
        </div>

        {/* Error Message */}
        {syncStatus === 'error' && lastError && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <p className="text-xs text-red-500">{lastError}</p>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
