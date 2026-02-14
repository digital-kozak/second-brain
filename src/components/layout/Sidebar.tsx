'use client'

import { useEffect } from 'react'
import { useSidebarStore, type SidebarView } from '@/stores/sidebar'
import { useNotesStore } from '@/stores/notes'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { NotionSyncButton } from '@/components/notion/NotionSyncButton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  FileText,
  Search,
  GitGraph,
  CheckSquare,
  Settings,
  PanelLeftClose,
  Plus,
  Calendar,
  Hash,
  BookOpen,
  Trash2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'

interface NavItem {
  id: SidebarView
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const navItems: NavItem[] = [
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'graph', label: 'Graph', icon: GitGraph },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
]

export function Sidebar() {
  const { activeView, setActiveView, close } = useSidebarStore()
  const { init, error, clearError } = useNotesStore()

  // Initialize on mount (load notes + build search index)
  useEffect(() => {
    init()
  }, [init])

  return (
    <div className="flex h-full flex-col border-r bg-sidebar">
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b px-4">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sidebar-foreground">Second Brain</span>
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <NotionSyncButton />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={close}
                className="h-8 w-8"
              >
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>Close Sidebar (Ctrl+B)</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-1 border-b px-2 py-2">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activeView === item.id
          return (
            <Tooltip key={item.id}>
              <TooltipTrigger asChild>
                <Button
                  variant={isActive ? 'secondary' : 'ghost'}
                  size="icon"
                  onClick={() => setActiveView(item.id)}
                  className={cn(
                    'h-9 w-9',
                    isActive && 'bg-sidebar-accent text-sidebar-accent-foreground'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p>{item.label}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>

      {/* Content Area */}
      <ScrollArea className="flex-1">
        <div className="p-4">
          {error && (
            <div className="mb-4 p-3 rounded-md bg-destructive/10 border border-destructive/20">
              <div className="flex items-start justify-between">
                <p className="text-sm text-destructive">{error}</p>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-5 w-5 shrink-0"
                  onClick={clearError}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}
          <SidebarContent view={activeView} />
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t p-3">
        <div className="flex items-center justify-between">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Settings className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Settings</p>
            </TooltipContent>
          </Tooltip>
          
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-[10px] font-medium">M</span>
            </div>
            <span className="hidden sm:inline">Michael</span>
          </div>
        </div>
      </div>
    </div>
  )
}

interface SidebarContentProps {
  view?: SidebarView
  onNavigate?: () => void
}

export function SidebarContent({ view: viewProp, onNavigate }: SidebarContentProps) {
  const { activeView: storeView } = useSidebarStore()
  const view = viewProp ?? storeView

  switch (view) {
    case 'notes':
      return <NotesView onNavigate={onNavigate} />
    case 'search':
      return <SearchView onNavigate={onNavigate} />
    case 'graph':
      return <GraphView />
    case 'tasks':
      return <TasksView />
    default:
      return null
  }
}

interface NotesViewProps {
  onNavigate?: () => void
}

function NotesView({ onNavigate }: NotesViewProps) {
  const { 
    notes, 
    tags, 
    selectedNoteId, 
    selectNote, 
    createNewNote, 
    deleteNoteById,
    openDailyJournal,
    getFilteredNotes,
    activeView,
  } = useNotesStore()
  
  const filteredNotes = getFilteredNotes()
  
  const handleCreateNote = async () => {
    const note = await createNewNote()
    if (note) {
      selectNote(note.id)
      onNavigate?.()
    }
  }
  
  const handleCreateJournal = async () => {
    const journal = await openDailyJournal()
    if (journal) {
      selectNote(journal.id)
      onNavigate?.()
    }
  }

  const handleSelectNote = (noteId: string) => {
    selectNote(noteId)
    onNavigate?.()
  }

  return (
    <div className="space-y-4">
      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          className="w-full gap-1 min-h-[44px] md:min-h-0"
          onClick={handleCreateNote}
        >
          <Plus className="h-3.5 w-3.5" />
          Note
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className="w-full gap-1 min-h-[44px] md:min-h-0"
          onClick={handleCreateJournal}
        >
          <Calendar className="h-3.5 w-3.5" />
          Journal
        </Button>
      </div>
      
      {/* View Filters */}
      <div className="space-y-1">
        <ViewFilterButton 
          icon={BookOpen} 
          label="All Notes" 
          count={notes.length}
          active={activeView === 'all'}
          onClick={() => useNotesStore.getState().setActiveView('all')}
        />
        <ViewFilterButton 
          icon={Calendar} 
          label="Journals" 
          count={notes.filter(n => n.type === 'journal').length}
          active={activeView === 'journal'}
          onClick={() => useNotesStore.getState().setActiveView('journal')}
        />
        <ViewFilterButton 
          icon={Hash} 
          label="Concepts" 
          count={notes.filter(n => n.type === 'concept').length}
          active={activeView === 'concept'}
          onClick={() => useNotesStore.getState().setActiveView('concept')}
        />
      </div>
      
      {/* Tags */}
      {tags.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground px-2">Tags</p>
          <div className="flex flex-wrap gap-1 px-2">
            {tags.map((tag) => (
              <Badge 
                key={tag} 
                variant="secondary" 
                className="cursor-pointer text-xs min-h-[44px] md:min-h-0 flex items-center"
                onClick={() => useNotesStore.getState().setActiveTag(tag)}
              >
                #{tag}
              </Badge>
            ))}
          </div>
        </div>
      )}
      
      {/* Notes List */}
      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground px-2">
          {activeView === 'all' ? 'Recent' : activeView.charAt(0).toUpperCase() + activeView.slice(1)}
          {' '}
          ({filteredNotes.length})
        </p>
        
        {filteredNotes.length === 0 ? (
          <p className="text-sm text-muted-foreground px-2 py-4 text-center">
            No notes yet. Create your first note!
          </p>
        ) : (
          filteredNotes.map((note) => (
            <div
              key={note.id}
              className={cn(
                'group flex items-center justify-between rounded-md px-2 py-2 text-sm transition-colors min-h-[44px] md:min-h-0',
                selectedNoteId === note.id
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'hover:bg-sidebar-accent/50'
              )}
            >
              <button
                className="flex-1 text-left truncate"
                onClick={() => handleSelectNote(note.id)}
              >
                <span className="block truncate">{note.title}</span>
                <span className="text-xs text-muted-foreground">
                  {note.updatedAt && formatDistanceToNow(new Date(note.updatedAt), { addSuffix: true })}
                </span>
              </button>
              
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity min-h-[44px] md:min-h-0 min-w-[44px] md:min-w-0"
                onClick={(e) => {
                  e.stopPropagation()
                  deleteNoteById(note.id)
                }}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function ViewFilterButton({ 
  icon: Icon, 
  label, 
  count, 
  active,
  onClick 
}: { 
  icon: React.ComponentType<{ className?: string }>
  label: string
  count: number
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors min-h-[44px] md:min-h-0',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
          : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <span className="text-xs text-muted-foreground">{count}</span>
    </button>
  )
}

interface SearchViewProps {
  onNavigate?: () => void
}

function SearchView({ onNavigate }: SearchViewProps) {
  const { searchQuery, setSearchQuery, search, selectNote, setActiveView } = useNotesStore()
  const results = search(searchQuery)
  
  const handleSelectResult = (noteId: string) => {
    selectNote(noteId)
    setActiveView('all')
    onNavigate?.()
  }
  
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search notes..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8"
        />
        {searchQuery && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
            onClick={() => setSearchQuery('')}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>
      
      {searchQuery && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {results.length} results
          </p>
          {results.map((note) => (
            <button
              key={note.id}
              className="w-full text-left rounded-md px-2 py-2 hover:bg-sidebar-accent transition-colors min-h-[44px] md:min-h-0"
              onClick={() => handleSelectResult(note.id)}
            >
              <p className="font-medium truncate">{note.title}</p>
              <p className="text-xs text-muted-foreground truncate">
                {note.contentPlain?.slice(0, 100) || 'No content'}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function GraphView() {
  const { notes } = useNotesStore()
  
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Visualize your knowledge connections.
      </p>
      <div className="aspect-square rounded-md border bg-background flex items-center justify-center">
        <div className="text-center">
          <GitGraph className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-xs text-muted-foreground">Graph view coming in Phase 2</p>
        </div>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Stats</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border p-2">
            <p className="text-lg font-semibold">{notes.length}</p>
            <p className="text-xs text-muted-foreground">Notes</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-lg font-semibold">--</p>
            <p className="text-xs text-muted-foreground">Links</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function TasksView() {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Task management coming in Phase 3.
      </p>
      <div className="rounded-md border bg-background p-4 text-center">
        <CheckSquare className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
        <p className="text-xs text-muted-foreground">
          Notion-integrated task board planned for future release.
        </p>
      </div>
    </div>
  )
}
