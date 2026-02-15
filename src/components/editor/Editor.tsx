'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useCallback, useState, useRef } from 'react'
import * as Y from 'yjs'
import { Collaboration } from '@tiptap/extension-collaboration'
import { CollaborationCursor } from '@tiptap/extension-collaboration-cursor'
import { useNotesStore } from '@/stores/notes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { WikiLink } from './extensions/wiki-link'
import { WikiLinkSuggester } from './extensions/wiki-link-suggester'
import { createWikiLinkSuggestion, NoteItem } from './extensions/wiki-link-suggestion'
import { Transclusion } from './extensions/transclusion'
import { TransclusionSuggester } from './extensions/transclusion-suggester'
import { createTransclusionSuggestion } from './extensions/transclusion-suggestion'
import { TransclusionNote } from './extensions/transclusion'
import { 
  useYjsCollaboration,
  CollabAwareness,
  CollabCursors,
} from '@/components/collab'
import { 
  Bold, 
  Italic, 
  List, 
  ListOrdered, 
  Quote, 
  Code,
  Heading1,
  Heading2,
  Users,
  Wifi,
  WifiOff,
  Loader2,
} from 'lucide-react'

// Generate a unique user ID and name for this session
function getUserInfo() {
  if (typeof window === 'undefined') {
    return { userId: 'server', userName: 'Server' }
  }
  
  let userId = localStorage.getItem('collab-user-id')
  if (!userId) {
    userId = `user-${Math.random().toString(36).slice(2, 11)}`
    localStorage.setItem('collab-user-id', userId)
  }
  
  let userName = localStorage.getItem('collab-user-name')
  if (!userName) {
    userName = `Guest ${Math.floor(Math.random() * 1000)}`
    localStorage.setItem('collab-user-name', userName)
  }
  
  return { userId, userName }
}

export function Editor() {
  const { 
    getSelectedNote, 
    updateNoteContent, 
    updateNoteTitle,
    notes,
  } = useNotesStore()
  
  const selectedNote = getSelectedNote()
  const [ydoc] = useState(() => new Y.Doc())
  const [userInfo, setUserInfo] = useState({ userId: '', userName: '' })
  const [showCollabInfo, setShowCollabInfo] = useState(false)
  const isLocalChange = useRef(false)
  
  // Initialize user info on client side
  useEffect(() => {
    setUserInfo(getUserInfo())
  }, [])
  
  // Get all notes for wiki-link suggestions
  const allNotes: NoteItem[] = notes.map(n => ({ 
    id: n.id, 
    title: n.title 
  }))
  
  // Get notes with content for transclusions
  const transclusionNotes: TransclusionNote[] = notes.map(n => ({
    id: n.id,
    title: n.title,
    content: n.content || '<p></p>',
  }))

  const wikiLinkSuggestion = createWikiLinkSuggestion(allNotes)
  const transclusionSuggestion = createTransclusionSuggestion(transclusionNotes)

  // Set up Yjs collaboration
  const collab = useYjsCollaboration({
    noteId: selectedNote?.id || '',
    userId: userInfo.userId,
    userName: userInfo.userName,
    ydoc,
    onSync: () => {
      console.log('Collaboration synced for note:', selectedNote?.id)
    },
    onError: (error) => {
      console.error('Collaboration error:', error)
    },
  })

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable history since Yjs handles collaboration history
        history: false,
      }),
      Collaboration.configure({
        document: ydoc,
        field: 'content',
      }),
      CollaborationCursor.configure({
        provider: collab.provider || undefined,
        user: {
          name: userInfo.userName,
          color: getUserColor(userInfo.userId),
        },
        onUpdate: (users) => {
          // Update cursor positions if needed
        },
      }),
      WikiLink.configure({
        onWikiLinkClick: (title: string) => {
          const note = notes.find(n => n.title === title)
          if (note) {
            useNotesStore.getState().selectNote(note.id)
          }
        },
      }),
      WikiLinkSuggester.configure({
        suggestion: {
          ...wikiLinkSuggestion,
          command: ({ editor, range, props: item }) => {
            editor
              .chain()
              .focus()
              .deleteRange(range)
              .setWikiLink(item.title)
              .run()
          },
        },
      }),
      Transclusion.configure({
        notes: transclusionNotes,
      }),
      TransclusionSuggester.configure({
        suggestion: {
          ...transclusionSuggestion,
          command: ({ editor, range, props: item }) => {
            editor
              .chain()
              .focus()
              .deleteRange(range)
              .setTransclusion(item.id, item.title)
              .run()
          },
        },
      }),
    ],
    content: selectedNote?.content || '<p></p>',
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'prose prose-sm sm:prose-base lg:prose-lg max-w-none focus:outline-none min-h-[400px] px-4 py-4 text-base',
      },
    },
    onUpdate: ({ editor }) => {
      if (selectedNote && !isLocalChange.current) {
        // Debounced save to local database
        const content = editor.getHTML()
        updateNoteContent(selectedNote.id, content)
      }
    },
  })

  // Update editor content when selected note changes
  useEffect(() => {
    if (editor && selectedNote) {
      isLocalChange.current = true
      
      // Check if Yjs document already has content
      const ytext = ydoc.getText('content')
      if (ytext.length === 0 && selectedNote.content) {
        // Initialize Yjs document with note content
        editor.commands.setContent(selectedNote.content)
      }
      
      setTimeout(() => {
        isLocalChange.current = false
      }, 100)
    }
  }, [editor, selectedNote?.id, ydoc])

  // Handle title change
  const handleTitleChange = useCallback((newTitle: string) => {
    if (selectedNote) {
      updateNoteTitle(selectedNote.id, newTitle)
    }
  }, [selectedNote, updateNoteTitle])

  // Update user name
  const handleUpdateUserName = (newName: string) => {
    localStorage.setItem('collab-user-name', newName)
    setUserInfo(prev => ({ ...prev, userName: newName }))
    // Force reload to reinitialize collaboration with new name
    window.location.reload()
  }

  if (!selectedNote) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <p className="text-lg font-medium mb-2">No note selected</p>
          <p className="text-sm">Create a new note or select one from the sidebar</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Title Bar */}
      <div className="border-b px-4 md:px-6 py-3 md:py-4">
        <div className="flex items-center justify-between gap-4">
          <Input
            value={selectedNote.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="text-xl md:text-2xl font-bold border-0 bg-transparent px-0 focus-visible:ring-0 placeholder:text-muted-foreground"
            placeholder="Untitled Note"
            style={{ fontSize: '16px', minHeight: '44px' }}
          />
          
          {/* Collaboration Status */}
          <div className="flex items-center gap-3">
            {collab.isSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            ) : collab.isConnected ? (
              <Wifi className="w-4 h-4 text-green-500" />
            ) : (
              <WifiOff className="w-4 h-4 text-muted-foreground" />
            )}
            
            <CollabAwareness
              users={collab.users}
              currentUserName={userInfo.userName}
              isConnected={collab.isConnected}
            />
            
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              onClick={() => setShowCollabInfo(!showCollabInfo)}
            >
              <Users className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 md:gap-4 mt-2 text-xs text-muted-foreground">
          <span>
            Created: {new Date(selectedNote.createdAt).toLocaleDateString()}
          </span>
          <span className="hidden sm:inline">
            Updated: {new Date(selectedNote.updatedAt).toLocaleString()}
          </span>
          {selectedNote.type !== 'note' && (
            <span className="capitalize px-2 py-0.5 bg-muted rounded">
              {selectedNote.type}
            </span>
          )}
        </div>
        
        {/* Collab Info Panel */}
        {showCollabInfo && (
          <div className="mt-4 p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="text-sm font-medium">Your Name:</label>
                <div className="flex gap-2 mt-1">
                  <Input
                    value={userInfo.userName}
                    onChange={(e) => setUserInfo(prev => ({ ...prev, userName: e.target.value }))}
                    className="h-8"
                    placeholder="Enter your name"
                  />
                  <Button
                    size="sm"
                    onClick={() => handleUpdateUserName(userInfo.userName)}
                  >
                    Update
                  </Button>
                </div>
              </div>
              
              <div className="text-right">
                <p className="text-sm text-muted-foreground">
                  {collab.isConnected ? 'Connected' : 'Offline'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {collab.users.length + 1} user{collab.users.length !== 0 ? 's' : ''} online
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Toolbar - responsive with overflow scroll */}
      <div className="border-b px-4 md:px-6 py-2 flex items-center gap-1 overflow-x-auto">
        <ToolbarButton 
          icon={Bold} 
          onClick={() => editor?.chain().focus().toggleBold().run()}
          isActive={editor?.isActive('bold')}
        />
        <ToolbarButton 
          icon={Italic} 
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          isActive={editor?.isActive('italic')}
        />
        <div className="w-px h-6 bg-border mx-1 shrink-0" />
        <ToolbarButton 
          icon={Heading1} 
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
          isActive={editor?.isActive('heading', { level: 1 })}
        />
        <ToolbarButton 
          icon={Heading2} 
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          isActive={editor?.isActive('heading', { level: 2 })}
        />
        <div className="w-px h-6 bg-border mx-1 shrink-0" />
        <ToolbarButton 
          icon={List} 
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          isActive={editor?.isActive('bulletList')}
        />
        <ToolbarButton 
          icon={ListOrdered} 
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          isActive={editor?.isActive('orderedList')}
        />
        <div className="w-px h-6 bg-border mx-1 shrink-0" />
        <ToolbarButton 
          icon={Quote} 
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          isActive={editor?.isActive('blockquote')}
        />
        <ToolbarButton 
          icon={Code} 
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          isActive={editor?.isActive('codeBlock')}
        />
        
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          Type [[ for wiki-links
        </span>
      </div>
      
      {/* Editor Content with Cursors */}
      <div className="flex-1 overflow-auto relative">
        <EditorContent editor={editor} />
        <CollabCursors editor={editor} users={collab.users} />
      </div>
      
      {/* Styles */}
      <style jsx global>{`
        .wiki-link {
          color: hsl(var(--primary));
          text-decoration: underline;
          text-decoration-style: dotted;
          cursor: pointer;
          font-weight: 500;
        }
        .wiki-link:hover {
          opacity: 0.8;
          text-decoration-style: solid;
        }
        
        .transclusion-block-wrapper {
          transition: all 0.2s ease;
          border: 1px solid hsl(var(--border));
          border-radius: 0.5rem;
          padding: 1rem;
          margin: 0.5rem 0;
        }
        
        .transclusion-block-wrapper:hover {
          background-color: hsl(var(--accent));
          border-color: hsl(var(--primary));
        }
        
        .transclusion-block-wrapper.ProseMirror-selectednode {
          outline: 2px solid hsl(var(--primary));
          outline-offset: 2px;
        }
        
        /* Collaboration Cursor Styles */
        .collaboration-cursor__caret {
          border-left: 2px solid;
          border-right: none;
          margin-left: -1px;
          margin-right: -1px;
          pointer-events: none;
          position: relative;
          word-break: normal;
        }
        
        .collaboration-cursor__label {
          border-radius: 3px 3px 3px 0;
          color: #fff;
          font-size: 12px;
          font-weight: 600;
          left: -1px;
          line-height: normal;
          padding: 2px 6px;
          position: absolute;
          top: -1.4em;
          user-select: none;
          white-space: nowrap;
        }
        
        /* ProseMirror dark mode support */
        .prose {
          color: hsl(var(--foreground));
        }
        .prose strong {
          color: hsl(var(--foreground));
        }
        .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 {
          color: hsl(var(--foreground));
        }
        .prose p {
          color: hsl(var(--foreground));
        }
        .prose ul, .prose ol {
          color: hsl(var(--foreground));
        }
        .prose blockquote {
          color: hsl(var(--muted-foreground));
          border-left-color: hsl(var(--border));
        }
        .prose code {
          color: hsl(var(--foreground));
          background-color: hsl(var(--muted));
        }
        .prose pre {
          background-color: hsl(var(--muted));
        }
        
        /* iOS touch improvements */
        .prose * {
          -webkit-overflow-scrolling: touch;
        }
      `}</style>
    </div>
  )
}

function ToolbarButton({ 
  icon: Icon, 
  onClick, 
  isActive 
}: { 
  icon: React.ComponentType<{ className?: string }>
  onClick: () => void
  isActive?: boolean
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={`h-9 w-9 md:h-8 md:w-8 shrink-0 ${isActive ? 'bg-muted' : ''}`}
      onClick={onClick}
    >
      <Icon className="h-4 w-4" />
    </Button>
  )
}

// Generate consistent color from user ID
function getUserColor(userId: string): string {
  const colors = [
    '#ef4444', // red
    '#f97316', // orange
    '#f59e0b', // amber
    '#84cc16', // lime
    '#10b981', // emerald
    '#06b6d4', // cyan
    '#3b82f6', // blue
    '#8b5cf6', // violet
    '#d946ef', // fuchsia
    '#f43f5e', // rose
  ]
  
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colors[Math.abs(hash) % colors.length]
}
