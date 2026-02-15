'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useCallback, useState, useRef, useMemo } from 'react'
import * as Y from 'yjs'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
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

function getUserColor(userId: string): string {
  const colors = [
    '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981',
    '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e',
  ]
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colors[Math.abs(hash) % colors.length]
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
  
  // Get all notes for wiki-link suggestions - memoized to prevent recreation
  const allNotes: NoteItem[] = useMemo(() => 
    notes.map(n => ({ id: n.id, title: n.title })), 
    [notes]
  )
  
  // Get notes with content for transclusions - memoized to prevent recreation
  const transclusionNotes: TransclusionNote[] = useMemo(() => 
    notes.map(n => ({ id: n.id, title: n.title, content: n.content || '<p></p>' })), 
    [notes]
  )

  const wikiLinkSuggestion = useMemo(() => createWikiLinkSuggestion(allNotes), [allNotes])
  const transclusionSuggestion = useMemo(() => createTransclusionSuggestion(transclusionNotes), [transclusionNotes])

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

  // Memoize extensions to prevent recreating on every render
  const extensions = useMemo(() => {
    const baseExtensions: any[] = [
      StarterKit.configure({}),
      Collaboration.configure({
        document: ydoc,
        field: 'content',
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
          command: ({ editor, range, props: item }: any) => {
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
          command: ({ editor, range, props }: any) => {
            editor
              .chain()
              .focus()
              .deleteRange(range)
              .setTransclusion(props.id, props.title)
              .run()
          },
        },
      }),
    ]

    // Only add collaboration cursor when provider is ready
    if (collab.provider && userInfo.userName) {
      baseExtensions.push(
        CollaborationCursor.configure({
          provider: collab.provider,
          user: {
            name: userInfo.userName,
            color: getUserColor(userInfo.userId),
          },
        })
      )
    }

    return baseExtensions
  }, [ydoc, collab.provider, userInfo.userName, userInfo.userId, notes, transclusionNotes, wikiLinkSuggestion, transclusionSuggestion])

  const editor = useEditor({
    extensions,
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
              size="icon"
              onClick={() => setShowCollabInfo(!showCollabInfo)}
              className="h-8 w-8"
            >
              <Users className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        {/* Collaboration Info Panel */}
        {showCollabInfo && (
          <div className="mt-3 p-3 bg-muted rounded-lg text-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium">Collaboration Status</span>
              <span className={collab.isConnected ? 'text-green-500' : 'text-muted-foreground'}>
                {collab.isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div className="space-y-2">
              <div>
                <label className="text-xs text-muted-foreground">Your Name</label>
                <Input
                  value={userInfo.userName}
                  onChange={(e) => handleUpdateUserName(e.target.value)}
                  className="h-8 mt-1"
                />
              </div>
              <CollabCursors users={collab.users} />
            </div>
          </div>
        )}
      </div>

      {/* Toolbar */}
      <div className="border-b px-4 py-2 flex items-center gap-1 overflow-x-auto">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleBold().run()}
          disabled={!editor?.can().chain().focus().toggleBold().run()}
          className={editor?.isActive('bold') ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <Bold className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          disabled={!editor?.can().chain().focus().toggleItalic().run()}
          className={editor?.isActive('italic') ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <Italic className="w-4 h-4" />
        </Button>
        <div className="w-px h-6 bg-border mx-1" />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
          disabled={!editor?.can().chain().focus().toggleHeading({ level: 1 }).run()}
          className={editor?.isActive('heading', { level: 1 }) ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <Heading1 className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          disabled={!editor?.can().chain().focus().toggleHeading({ level: 2 }).run()}
          className={editor?.isActive('heading', { level: 2 }) ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <Heading2 className="w-4 h-4" />
        </Button>
        <div className="w-px h-6 bg-border mx-1" />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          disabled={!editor?.can().chain().focus().toggleBulletList().run()}
          className={editor?.isActive('bulletList') ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <List className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          disabled={!editor?.can().chain().focus().toggleOrderedList().run()}
          className={editor?.isActive('orderedList') ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <ListOrdered className="w-4 h-4" />
        </Button>
        <div className="w-px h-6 bg-border mx-1" />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          disabled={!editor?.can().chain().focus().toggleBlockquote().run()}
          className={editor?.isActive('blockquote') ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <Quote className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => editor?.chain().focus().toggleCode().run()}
          disabled={!editor?.can().chain().focus().toggleCode().run()}
          className={editor?.isActive('code') ? 'bg-muted' : ''}
          style={{ minWidth: '44px', minHeight: '44px' }}
        >
          <Code className="w-4 h-4" />
        </Button>
      </div>

      {/* Editor Content */}
      <div className="flex-1 overflow-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
