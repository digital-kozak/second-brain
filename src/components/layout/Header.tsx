'use client'

import { useSidebarStore } from '@/stores/sidebar'
import { useChatStore } from '@/stores/chat'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  PanelLeftOpen,
  Plus,
  X,
  MoreHorizontal,
  Share,
  ChevronRight,
  Home,
  MessageSquare,
} from 'lucide-react'
import { useNotesStore } from '@/stores/notes'
import { SyncStatus } from '@/components/sync/SyncStatus'
import { BackendSelector } from '@/components/sync/BackendSelector'
import { useSyncPoller } from '@/lib/sync/poller'

interface HeaderProps {
  children?: React.ReactNode
}

export function Header({ children }: HeaderProps) {
  const { isOpen, open } = useSidebarStore()
  const { toggle: toggleChat } = useChatStore()
  const { createNewNote, selectNote, selectedNoteId } = useNotesStore()
  const { syncNow } = useSyncPoller()

  const handleCreateNote = async () => {
    const note = await createNewNote()
    if (note) selectNote(note.id)
  }

  const handleCloseNote = () => {
    selectNote(null)
  }

  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-4">
      <div className="flex items-center gap-2">
        {children ? (
          children
        ) : !isOpen ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={open}
                className="h-8 w-8"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Open Sidebar (Ctrl+B)</p>
            </TooltipContent>
          </Tooltip>
        ) : null}

        <nav className="flex items-center gap-1 text-sm text-muted-foreground">
          <Button variant="ghost" size="icon" className="h-7 w-7 md:h-8 md:w-8">
            <Home className="h-4 w-4" />
          </Button>
          <ChevronRight className="h-4 w-4 hidden sm:block" />
          <span className="font-medium text-foreground hidden sm:inline">Untitled Note</span>
        </nav>
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        {/* Backend Selector */}
        <BackendSelector />

        {/* Sync Status Indicator */}
        <SyncStatus onSyncNow={syncNow} />

        {/* Chat Button */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 md:h-8 md:w-8"
              onClick={toggleChat}
            >
              <MessageSquare className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>AI Chat (Ask about your notes)</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 md:h-8 gap-1 px-2 md:px-3">
              <Share className="h-4 w-4" />
              <span className="hidden sm:inline">Share</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Share Note</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              className="h-9 md:h-8 gap-1 px-2 md:px-3"
              onClick={handleCreateNote}
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Note</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Create New Note</p>
          </TooltipContent>
        </Tooltip>

        {selectedNoteId && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 md:h-8 md:w-8"
                onClick={handleCloseNote}
              >
                <X className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Close Note</p>
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 md:h-8 md:w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>More Options</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  )
}
