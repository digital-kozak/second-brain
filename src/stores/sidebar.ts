'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MIN_WIDTH = 200
const MAX_WIDTH = 500
const DEFAULT_WIDTH = 280

export type SidebarView = 'notes' | 'search' | 'graph' | 'tasks'

interface SidebarState {
  isOpen: boolean
  width: number
  activeView: SidebarView
  toggle: () => void
  setWidth: (width: number) => void
  setActiveView: (view: SidebarView) => void
  open: () => void
  close: () => void
}

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      isOpen: true,
      width: DEFAULT_WIDTH,
      activeView: 'notes',
      toggle: () => set((state) => ({ isOpen: !state.isOpen })),
      setWidth: (width: number) => {
        const clampedWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, width))
        set({ width: clampedWidth })
      },
      setActiveView: (view: SidebarView) => set({ activeView: view }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
    }),
    {
      name: 'sidebar-storage',
    }
  )
)
