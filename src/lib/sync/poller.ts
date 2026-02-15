'use client'

import { useEffect, useRef, useCallback } from 'react'
import { useSyncStore } from '@/stores/sync'
import {
  syncAllFromCurrentBackend,
  checkCurrentBackendConnection,
  type SyncBackendType,
} from '@/lib/sync/manager'

/**
 * Hook that drives background sync polling.
 * Mount once (e.g. in Header).
 */
export function useSyncPoller() {
  const {
    isOnline,
    autoSyncEnabled,
    syncInterval,
    isSyncing,
    setSyncing,
    markSynced,
    markError,
    markOffline,
    markOnline,
    resetNextSync,
    checkSyncTimeout,
  } = useSyncStore()

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const timeoutCheckRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const performSync = useCallback(async () => {
    if (useSyncStore.getState().isSyncing) return
    if (!navigator.onLine) { markOffline(); return }

    const { backend, connected } = await checkCurrentBackendConnection()
    if (!connected || backend === 'none') return // No backend configured or not connected — silent skip

    setSyncing(true)
    try {
      const result = await syncAllFromCurrentBackend()
      if (result.errors.length > 0) {
        console.warn('[sync] completed with errors', result.errors)
      }
      markSynced()
    } catch (err) {
      markError(err instanceof Error ? err.message : 'Sync failed')
    }
  }, [setSyncing, markSynced, markError, markOffline])

  // Interval poller
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    if (!autoSyncEnabled || !isOnline) return
    resetNextSync()

    intervalRef.current = setInterval(() => {
      if (document.visibilityState === 'visible') performSync()
    }, syncInterval)

    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [autoSyncEnabled, syncInterval, isOnline, performSync, resetNextSync])

  // Sync timeout checker - runs every 5 seconds to detect stuck syncs
  useEffect(() => {
    if (timeoutCheckRef.current) clearInterval(timeoutCheckRef.current)
    if (!isSyncing) return

    timeoutCheckRef.current = setInterval(() => {
      const didTimeout = checkSyncTimeout()
      if (didTimeout) {
        console.warn('[sync] Sync timed out after 30 seconds')
      }
    }, 5000)

    return () => { if (timeoutCheckRef.current) clearInterval(timeoutCheckRef.current) }
  }, [isSyncing, checkSyncTimeout])

  // Visibility change — sync when user returns to tab
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState !== 'visible') return
      if (!useSyncStore.getState().autoSyncEnabled) return
      if (!navigator.onLine) return
      const last = useSyncStore.getState().lastSyncAt
      if (!last || Date.now() - last > 30_000) performSync()
    }
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }, [performSync])

  // Online / offline events
  useEffect(() => {
    const goOnline = () => {
      const wasOffline = !useSyncStore.getState().isOnline
      markOnline()
      if (wasOffline && useSyncStore.getState().autoSyncEnabled) performSync()
    }
    const goOffline = () => markOffline()

    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [performSync, markOnline, markOffline])

  return { syncNow: performSync }
}

// ── Display helpers ─────────────────────────────────────────────

export function formatTimeSince(epochMs: number | null): string {
  if (!epochMs) return 'Never'
  const diff = Date.now() - epochMs
  const mins = Math.floor(diff / 60_000)
  const hrs  = Math.floor(mins / 60)
  const days = Math.floor(hrs / 24)
  if (days > 0)  return `${days}d ago`
  if (hrs > 0)   return `${hrs}h ago`
  if (mins > 0)  return `${mins}m ago`
  return 'Just now'
}

export function formatTimeUntil(epochMs: number | null): string {
  if (!epochMs) return '—'
  const diff = epochMs - Date.now()
  if (diff <= 0) return 'Soon'
  const mins = Math.floor(diff / 60_000)
  const secs = Math.floor((diff % 60_000) / 1000)
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

export function statusDotColor(status: string): string {
  switch (status) {
    case 'syncing':  return 'bg-blue-500'
    case 'success':  return 'bg-green-500'
    case 'error':    return 'bg-red-500'
    case 'offline':  return 'bg-yellow-500'
    default:         return 'bg-gray-400'
  }
}
