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
import { Menu } from 'lucide-react'

interface AppLayoutProps {
  children: React.ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  const { isOpen, setWidth, toggle } = useSidebarStore()
  const [isMobile, setIsMobile] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sidebarPanelRef = useRef<HTMLDivElement>(null)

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

  // Desktop layout with ResizablePanel
  return (
    <div className="h-screen w-full overflow-hidden bg-background">
      {isOpen ? (
        <ResizablePanelGroup orientation="horizontal" className="h-full min-h-screen">
          <ResizablePanel
            defaultSize={25}
            minSize={15}
            maxSize={40}
            onResize={(size) => {
              // Calculate pixel width from percentage size
              // The panel group fills the viewport, so we use window.innerWidth
              // as the reference for accurate pixel calculation
              const containerWidth = window.innerWidth
              const pixelWidth = Math.round((containerWidth * size) / 100)
              setWidth(pixelWidth)
            }}
            className="min-w-[200px] max-w-[500px]"
          >
            <div ref={sidebarPanelRef} className="h-full w-full">
              <Sidebar />
            </div>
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
      <ChatPanel />
    </div>
  )
}
