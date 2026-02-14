'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { WikiLink } from './extensions/wiki-link'
import { WikiLinkSuggester } from './extensions/wiki-link-suggester'
import { createWikiLinkSuggestion, NoteItem } from './extensions/wiki-link-suggestion'
import { Transclusion } from './extensions/transclusion'
import { TransclusionSuggester } from './extensions/transclusion-suggester'
import { createTransclusionSuggestion } from './extensions/transclusion-suggestion'
import { TransclusionNote } from './extensions/transclusion'

// Sample notes with content for wiki-links (title only)
const SAMPLE_NOTES: NoteItem[] = [
  { id: '1', title: 'Getting Started' },
  { id: '2', title: 'Daily Journal' },
  { id: '3', title: 'Project Ideas' },
  { id: '4', title: 'Meeting Notes' },
  { id: '5', title: 'Reading List' },
  { id: '6', title: 'Second Brain Architecture' },
  { id: '7', title: 'TipTap Extensions' },
  { id: '8', title: 'Knowledge Graph' },
]

// FIX #5: Full notes with content for transclusions - passed via extension options
const TRANSLUSION_NOTES: TransclusionNote[] = [
  { 
    id: '1', 
    title: 'Getting Started',
    content: `<p>Welcome to your Second Brain! This note contains some <strong>important</strong> information to help you get started.</p>
<p>Key features include:</p>
<ul>
  <li>Wiki-links with [[ syntax</li>
  <li>Transclusions with ![[ syntax</li>
  <li>Rich text editing</li>
</ul>`
  },
  { 
    id: '2', 
    title: 'Daily Journal',
    content: `<p><em>Today\'s thoughts and reflections...</em></p>
<p>Keep track of your daily progress and insights here.</p>`
  },
  { 
    id: '3', 
    title: 'Project Ideas',
    content: `<p>A collection of project ideas:</p>
<ol>
  <li>Second Brain App</li>
  <li>Knowledge Graph Visualizer</li>
  <li>AI-powered Note Taker</li>
</ol>`
  },
  { 
    id: '4', 
    title: 'Meeting Notes',
    content: `<p>Meeting with the team on <strong>Monday</strong>.</p>
<blockquote>Discussion points:</blockquote>
<ul>
  <li>Q4 roadmap review</li>
  <li>Budget allocation</li>
</ul>`
  },
  { 
    id: '5', 
    title: 'Reading List',
    content: `<p>Books to read:</p>
<ul>
  <li><em>Thinking, Fast and Slow</em> by Daniel Kahneman</li>
  <li><em>Atomic Habits</em> by James Clear</li>
  <li><em>Building a Second Brain</em> by Tiago Forte</li>
</ul>`
  },
  { 
    id: '6', 
    title: 'Second Brain Architecture',
    content: `<p>The Second Brain architecture consists of:</p>
<h3>Core Components</h3>
<ul>
  <li>Note storage system</li>
  <li>Knowledge graph</li>
  <li>Search and retrieval</li>
</ul>`
  },
  { 
    id: '7', 
    title: 'TipTap Extensions',
    content: `<p>TipTap is a headless editor framework that provides:</p>
<pre><code>// Example extension
const Extension = Node.create({
  name: 'customNode',
})</code></pre>
<p>Learn more at <strong>tiptap.dev</strong>.</p>`
  },
  { 
    id: '8', 
    title: 'Knowledge Graph',
    content: `<p>Knowledge graphs represent information as a network of <strong>nodes</strong> and <strong>edges</strong>.</p>
<p>Benefits include:</p>
<ul>
  <li>Visual connections between ideas</li>
  <li>Serendipitous discovery</li>
  <li>Relationship mapping</li>
</ul>`
  },
]

export function Editor() {
  const wikiLinkSuggestion = createWikiLinkSuggestion(SAMPLE_NOTES)
  const transclusionSuggestion = createTransclusionSuggestion(TRANSLUSION_NOTES)

  const editor = useEditor({
    extensions: [
      StarterKit,
      WikiLink.configure({
        onWikiLinkClick: (title: string) => {
          console.log('[WikiLink] Navigate to:', title)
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
      // FIX #5: Pass notes through extension options instead of storage
      Transclusion.configure({
        notes: TRANSLUSION_NOTES,
      }),
      TransclusionSuggester.configure({
        suggestion: {
          ...transclusionSuggestion,
          command: ({ editor, range, props: item }) => {
            // Delete the trigger text `![[` and any query typed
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
    content: `
      <p>Welcome to your Second Brain! Try typing <code>[[</code> to link to another note.</p>
      <p>Try typing <code>![[</code> to embed (transclude) another note's content.</p>
      <p></p>
    `,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'prose prose-lg max-w-none focus:outline-none min-h-[300px] px-4 py-3',
      },
    },
  })

  return (
    <div className="border rounded-lg bg-white shadow-sm">
      <div className="border-b px-4 py-2 text-sm text-gray-500 font-medium">
        Editor
      </div>
      <EditorContent editor={editor} />
      <style jsx global>{`
        .wiki-link {
          color: #2563eb;
          text-decoration: underline;
          text-decoration-style: dotted;
          cursor: pointer;
          font-weight: 500;
        }
        .wiki-link:hover {
          color: #1d4ed8;
          text-decoration-style: solid;
        }
        
        /* Transclusion block styles */
        .transclusion-block-wrapper {
          transition: all 0.2s ease;
        }
        
        .transclusion-block-wrapper:hover {
          background-color: #eff6ff;
          border-color: #3b82f6;
        }
        
        .transclusion-block-wrapper.ProseMirror-selectednode {
          outline: 2px solid #3b82f6;
          outline-offset: 2px;
        }
      `}</style>
    </div>
  )
}
