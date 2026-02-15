'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useCallback, useState } from 'react'
import { useNotesStore } from '@/stores/notes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { WikiLink } from './extensions/wiki-link'
import { Transclusion } from './extensions/transclusion'
import { 
  Bold, 
  Italic, 
  List, 
  ListOrdered, 
  Quote, 
  Code,
  Heading1,
  Heading2,
} from 'lucide-react'

export function Editor() {
  const { 
    getSelectedNote, 
    updateNoteContent, 
    updateNoteTitle,
    notes,
  } = useNotesStore()
  
  const selectedNote = getSelectedNote()
  const isLocalChange = useState(false)

  const editor = useEditor({
    extensions: [
      StarterKit,
      WikiLink.configure({
        onWikiLinkClick: (title: string) => {
          const note = notes.find(n => n.title === title)
          if (note) {
            useNotesStore.getState().selectNote(note.id)
          }
        },
      }),
      Transclusion.configure({
        notes: notes.map(n => ({
          id: n.id,
          title: n.title,
          content: n.content || '<p></p>',
        })),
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
      if (selectedNote) {
        const content = editor.getHTML()
        updateNoteContent(selectedNote.id, content)
      }
    },
  })

  // Update editor content when selected note changes
  useEffect(() => {
    if (editor && selectedNote) {
      editor.commands.setContent(selectedNote.content || '<p></p>')
    }
  }, [editor, selectedNote?.id])

  // Handle title change
  const handleTitleChange = useCallback((newTitle: string) => {
    if (selectedNote) {
      updateNoteTitle(selectedNote.id, newTitle)
    }
  }, [selectedNote, updateNoteTitle])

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
        </div>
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
