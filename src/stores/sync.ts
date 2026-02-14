'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type SyncStatusType = 'idle' | 'syncing' | 'success' | 'error' | 'offline'

export const SYNC_INTERVALS = [
  { value: 60_000, label: '1 minute' },
  { value: 5 * 60_000, label: '5 minutes' },
  { value: 10 * 60_000, label: '10 minutes' },
  { value: 30 * 60_000, label: '30 minutes' },
  { value: 60 * 60_000, label: '1 hour' },
] as const

export const DEFAULT_SYNC_INTERVAL = 5 * 60_000

interface SyncState {
  isSyncing: boolean
  lastSyncAt: number | null
  nextSyncAt: number | null
  autoSyncEnabled: boolean
  syncInterval: number
  isOnline: boolean
  syncStatus: SyncStatusType
  lastError: string | null

  setSyncing: (syncing: boolean) => void
  markSynced: () => void
  markError: (error: string) => void
  markOffline: () => void
  markOnline: () => void
  setAutoSync: (enabled: boolean) => void
  setSyncInterval: (interval: number) => void
  resetNextSync: () => void
  clearError: () => void
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set, get) => ({
      isSyncing: false,
      lastSyncAt: null,
      nextSyncAt: null,
      autoSyncEnabled: true,
      syncInterval: DEFAULT_SYNC_INTERVAL,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      syncStatus: 'idle' as SyncStatusType,
      lastError: null,

      setSyncing: (syncing) =>
        set({ isSyncing: syncing, syncStatus: syncing ? 'syncing' : get().syncStatus }),

      markSynced: () => {
        const now = Date.now()
        set({
          isSyncing: false,
          lastSyncAt: now,
          nextSyncAt: now + get().syncInterval,
          syncStatus: 'success',
          lastError: null,
        })
      },

      markError: (error) =>
        set({ isSyncing: false, syncStatus: 'error', lastError: error }),

      markOffline: () =>
        set({ isOnline: false, syncStatus: 'offline' }),

      markOnline: () =>
        set({ isOnline: true, syncStatus: 'idle' }),

      setAutoSync: (enabled) => {
        set({ autoSyncEnabled: enabled })
        if (enabled) get().resetNextSync()
      },

      setSyncInterval: (interval) => {
        set({ syncInterval: interval })
        get().resetNextSync()
      },

      resetNextSync: () => {
        if (get().autoSyncEnabled) {
          set({ nextSyncAt: Date.now() + get().syncInterval })
        }
      },

      clearError: () =>
        set({ lastError: null, syncStatus: 'idle' }),
    }),
    {
      name: 'second-brain-sync',
      partialize: (state) => ({
        autoSyncEnabled: state.autoSyncEnabled,
        syncInterval: state.syncInterval,
        lastSyncAt: state.lastSyncAt,
      }),
    },
  ),
)
