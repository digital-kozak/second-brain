'use client'

import { useEffect, useRef, useCallback } from 'react'
import { useSyncStore } from '@/stores/sync'
import { syncAllFromNotion } from '@/lib/notion/auth'
import { checkNotionConnection } from '@/lib/notion/auth'

/**
 * Hook to initialize background sync polling.
 * Call this once in your root layout or AppLayout.
 */
export function useSyncPoller() {
  const syncStore = useSyncStore()
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const visibilityHandlerRef = useRef<(() => void) | null>(null)
  const onlineHandlerRef = useRef<(() => void) | null>(null)
  const offlineHandlerRef = useRef<(() => void) | null>(null)

  /**
   * Perform the actual sync operation
   */
  const performSync = useCallback(async () => {
    // Don't sync if already syncing
    if (syncStore.isSyncing) return

    // Don't sync if offline
    if (!syncStore.isOnline) {
      syncStore.markOffline()
      return
    }

    // Check if Notion is connected
    const isConnected = await checkNotionConnection()
    if (!isConnected) {
      // No connection to Notion, skip sync but don't show error
      // User might not have set up Notion yet
      return
    }

    syncStore.setSyncing(true)

    try {
      // Perform bidirectional sync (import from Notion)
      const result = await syncAllFromNotion()

      // Log any errors but don't fail the sync
      if (result.errors.length > 0) {
        console.warn('Sync completed with errors:', result.errors)
      }

      syncStore.markSynced()
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Sync failed'
      console.error('Background sync failed:', error)
      syncStore.markError(errorMessage)
    }
  }, [syncStore])

  /**
   * Sync immediately (useful for manual sync button)
   */
  const syncNow = useCallback(async () => {
    await performSync()
  }, [performSync])

  /**
   * Setup the polling interval
   */
  useEffect(() => {
    // Clear existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    // Only start polling if auto-sync is enabled
    if (syncStore.autoSyncEnabled && syncStore.isOnline) {
      // Set initial next sync time
      syncStore.resetNextSync()

      // Start the interval
      intervalRef.current = setInterval(() => {
        // Only sync if tab is visible
        if (document.visibilityState === 'visible') {
          performSync()
        }
      }, syncStore.syncInterval)
    }

    // Cleanup on unmount or when dependencies change
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [syncStore.autoSyncEnabled, syncStore.syncInterval, syncStore.isOnline, performSync, syncStore])

  /**
   * Handle visibility change - sync when user returns to tab
   */
  useEffect(() => {
    visibilityHandlerRef.current = () => {
      if (document.visibilityState === 'visible') {
        // User returned to the tab
        // Check if we should sync (been more than 30 seconds since last sync)
        const lastSync = syncStore.lastSyncAt
        const shouldSync =
          !lastSync ||
          Date.now() - lastSync.getTime() > 30000 // 30 seconds

        if (shouldSync && syncStore.autoSyncEnabled && syncStore.isOnline) {
          performSync()
        }
      }
    }

    document.addEventListener('visibilitychange', visibilityHandlerRef.current)

    return () => {
      if (visibilityHandlerRef.current) {
        document.removeEventListener('visibilitychange', visibilityHandlerRef.current)
      }
    }
  }, [performSync, syncStore])

  /**
   * Handle online/offline events
   */
  useEffect(() => {
    onlineHandlerRef.current = () => {
      const cameBackOnline = syncStore.markOnline()
      if (cameBackOnline && syncStore.autoSyncEnabled) {
        // Trigger sync when coming back online
        performSync()
      }
    }

    offlineHandlerRef.current = () => {
      syncStore.markOffline()
    }

    window.addEventListener('online', onlineHandlerRef.current)
    window.addEventListener('offline', offlineHandlerRef.current)

    return () => {
      if (onlineHandlerRef.current) {
        window.removeEventListener('online', onlineHandlerRef.current)
      }
      if (offlineHandlerRef.current) {
        window.removeEventListener('offline', offlineHandlerRef.current)
      }
    }
  }, [performSync, syncStore])

  return { syncNow }
}

/**
 * Format time since last sync for display
 */
export function formatTimeSince(date: Date | null): string {
  if (!date) return 'Never synced'

  const now = new Date()
  const diff = now.getTime() - date.getTime()

  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 0) return `${days}d ago`
  if (hours > 0) return `${hours}h ago`
  if (minutes > 0) return `${minutes}m ago`
  return 'Just now'
}

/**
 * Format time until next sync for display
 */
export function formatTimeUntil(date: Date | null): string {
  if (!date) return 'Not scheduled'

  const now = new Date()
  const diff = date.getTime() - now.getTime()

  if (diff <= 0) return 'Soon'

  const minutes = Math.floor(diff / 60000)
  const seconds = Math.floor((diff % 60000) / 1000)

  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

/**
 * Get status color for UI indicator
 */
export function getStatusColor(status: ReturnType<typeof useSyncStore.getState>['syncStatus']): string {
  switch (status) {
    case 'syncing':
      return 'bg-blue-500'
    case 'success':
      return 'bg-green-500'
    case 'error':
      return 'bg-red-500'
    case 'offline':
      return 'bg-yellow-500'
    case 'idle':
    default:
      return 'bg-gray-400'
  }
}
