'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error' | 'offline'

export const SYNC_INTERVALS = [
  { value: 60000, label: '1 minute' },
  { value: 5 * 60000, label: '5 minutes' },
  { value: 10 * 60000, label: '10 minutes' },
  { value: 30 * 60000, label: '30 minutes' },
  { value: 60 * 60000, label: '1 hour' },
] as const

export const DEFAULT_SYNC_INTERVAL = 5 * 60000 // 5 minutes

interface SyncState {
  // State
  isSyncing: boolean
  lastSyncAt: Date | null
  nextSyncAt: Date | null
  autoSyncEnabled: boolean
  syncInterval: number
  isOnline: boolean
  pendingChanges: number
  syncStatus: SyncStatus
  lastError: string | null

  // Actions
  setSyncing: (syncing: boolean) => void
  markSynced: () => void
  markError: (error: string) => void
  markOffline: () => void
  markOnline: () => void
  setAutoSync: (enabled: boolean) => void
  setSyncInterval: (interval: number) => void
  incrementPendingChanges: () => void
  clearPendingChanges: () => void
  resetNextSync: () => void
  clearError: () => void
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set, get) => ({
      // Initial state
      isSyncing: false,
      lastSyncAt: null,
      nextSyncAt: null,
      autoSyncEnabled: true,
      syncInterval: DEFAULT_SYNC_INTERVAL,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      pendingChanges: 0,
      syncStatus: 'idle',
      lastError: null,

      // Set syncing state
      setSyncing: (syncing) => {
        set({
          isSyncing: syncing,
          syncStatus: syncing ? 'syncing' : get().syncStatus,
        })
      },

      // Mark sync completed successfully
      markSynced: () => {
        const now = new Date()
        const nextSync = new Date(now.getTime() + get().syncInterval)
        set({
          isSyncing: false,
          lastSyncAt: now,
          nextSyncAt: nextSync,
          syncStatus: 'success',
          lastError: null,
          pendingChanges: 0,
        })
      },

      // Mark sync error
      markError: (error) => {
        set({
          isSyncing: false,
          syncStatus: 'error',
          lastError: error,
        })
      },

      // Mark offline
      markOffline: () => {
        set({
          isOnline: false,
          syncStatus: 'offline',
        })
      },

      // Mark online
      markOnline: () => {
        const wasOffline = !get().isOnline
        set({
          isOnline: true,
          syncStatus: 'idle',
        })
        // Return true if we just came back online (for triggering sync)
        return wasOffline
      },

      // Toggle auto-sync
      setAutoSync: (enabled) => {
        set({ autoSyncEnabled: enabled })
        if (enabled) {
          get().resetNextSync()
        }
      },

      // Set sync interval
      setSyncInterval: (interval) => {
        set({ syncInterval: interval })
        get().resetNextSync()
      },

      // Increment pending changes counter
      incrementPendingChanges: () => {
        set((state) => ({
          pendingChanges: state.pendingChanges + 1,
          syncStatus: state.syncStatus === 'success' ? 'idle' : state.syncStatus,
        }))
      },

      // Clear pending changes
      clearPendingChanges: () => {
        set({ pendingChanges: 0 })
      },

      // Reset next sync time based on current time + interval
      resetNextSync: () => {
        if (get().autoSyncEnabled) {
          set({
            nextSyncAt: new Date(Date.now() + get().syncInterval),
          })
        }
      },

      // Clear error
      clearError: () => {
        set({ lastError: null, syncStatus: 'idle' })
      },
    }),
    {
      name: 'second-brain-sync',
      partialize: (state) => ({
        autoSyncEnabled: state.autoSyncEnabled,
        syncInterval: state.syncInterval,
        lastSyncAt: state.lastSyncAt,
      }),
    }
  )
)
