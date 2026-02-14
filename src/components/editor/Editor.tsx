'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useCallback } from 'react'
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

  const editor = useEditor({
    extensions: [
      StarterKit,
      WikiLink.configure({
        onWikiLinkClick: (title: string) => {
          // Find note by title and select it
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
      if (selectedNote) {
        // Debounced save would be better, but direct for now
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
        <Input
          value={selectedNote.title}
          onChange={(e) => handleTitleChange(e.target.value)}
          className="text-xl md:text-2xl font-bold border-0 bg-transparent px-0 focus-visible:ring-0 placeholder:text-muted-foreground"
          placeholder="Untitled Note"
          style={{ fontSize: '16px', minHeight: '44px' }}
        />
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
      
      {/* Editor Content */}
      <div className="flex-1 overflow-auto">
        <EditorContent editor={editor} />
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
