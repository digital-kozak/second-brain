'use client'

import { useEffect, useCallback, useState, useRef } from 'react'
import { useSidebarStore } from '@/stores/sidebar'
import { Sidebar, SidebarContent } from './Sidebar'
import { Header } from './Header'
import { ChatPanel } from '@/components/chat/ChatPanel'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Menu, PanelLeftOpen } from 'lucide-react'

interface AppLayoutProps {
  children: React.ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isOpen, setWidth, toggle, open } = useSidebarStore()
  const [isMobile, setIsMobile] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sidebarPanelRef = useRef<HTMLDivElement>(null)

  // Handle resize with accurate pixel measurement from DOM
  const handleResize = useCallback(() => {
    if (sidebarPanelRef.current) {
      // Read actual pixel width from DOM to account for CSS min/max constraints
      const pixelWidth = sidebarPanelRef.current.getBoundingClientRect().width
      setWidth(Math.round(pixelWidth))
    }
  }, [setWidth])

  // Mobile detection with resize listener
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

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

  // Close sheet when a note is selected (mobile)
  const handleNoteNavigate = () => {
    setSheetOpen(false)
  }

  // Mobile layout with Sheet drawer
  if (isMobile) {
    return (
      <div className="h-screen w-full overflow-hidden bg-background">
        <div className="flex h-full flex-col">
          <Header>
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 md:h-8 md:w-8">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[280px] p-0 sm:w-[320px]">
                <div className="flex h-full flex-col">
                  <SidebarContent onNavigate={handleNoteNavigate} />
                </div>
              </SheetContent>
            </Sheet>
          </Header>
          <main className="flex-1 overflow-hidden">{children}</main>
          <ChatPanel />
        </div>
      </div>
    )
  }

  // Desktop layout - ALWAYS show sidebar but allow resizing
  return (
    <div className="h-screen w-full overflow-hidden bg-background">
      <ResizablePanelGroup 
        direction="horizontal" 
        className="h-full min-h-screen"
        id="main-layout"
      >
        <ResizablePanel
          defaultSize={25}
          minSize={isOpen ? 15 : 3}
          maxSize={50}
          onResize={handleResize}
          className={isOpen ? "min-w-[200px] max-w-[600px]" : "min-w-[48px] max-w-[48px]"}
          id="sidebar-panel"
        >
          <div ref={sidebarPanelRef} className="h-full w-full relative">
            {isOpen ? (
              <Sidebar />
            ) : (
              <div className="h-full w-full flex flex-col items-center pt-4 bg-sidebar border-r">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={open}
                  className="h-8 w-8"
                  title="Open Sidebar (Ctrl+B)"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle className="bg-border hover:bg-primary/20" />
        <ResizablePanel 
          defaultSize={75}
          minSize={50}
          id="main-panel"
        >
          <div className="flex h-full flex-col">
            <Header />
            <main className="flex-1 overflow-hidden">{children}</main>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
      <ChatPanel />
    </div>
  )
}
