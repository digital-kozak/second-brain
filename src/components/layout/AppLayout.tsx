'use client'

import { useEffect, useCallback } from 'react'
import { useSidebarStore } from '@/stores/sidebar'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'

interface AppLayoutProps {
  children: React.ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isOpen, setWidth, toggle } = useSidebarStore()

  // Keyboard shortcut: Cmd/Ctrl+B to toggle sidebar
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault()
        toggle()
      }
    },
    [toggle]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <div className="h-screen w-full overflow-hidden bg-background">
      {isOpen ? (
        <ResizablePanelGroup orientation="horizontal" className="h-full min-h-screen">
          <ResizablePanel
            defaultSize={25}
            minSize={15}
            maxSize={40}
            onResize={(size) => {
              // size.inPixels gives us the actual pixel width
              setWidth(size.inPixels)
            }}
            className="min-w-[200px] max-w-[500px]"
          >
            <Sidebar />
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize={75}>
            <div className="flex h-full flex-col">
              <Header />
              <main className="flex-1 overflow-hidden">{children}</main>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        <div className="flex h-full flex-col">
          <Header />
          <main className="flex-1 overflow-hidden">{children}</main>
        </div>
      )}
    </div>
  )
}
