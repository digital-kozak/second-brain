import { db } from '../src/lib/db'
import { notes, noteLinks } from '../src/lib/db/schema'
import { randomUUID } from 'crypto'

// Sample notes with realistic content
const sampleNotes = [
  {
    title: 'Morning Reflection - Feb 14, 2026',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Woke up feeling energized today. The new routine is starting to stick.' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Key priorities for today:' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Finish the [[Second Brain Project]] MVP' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Review notes on [[Knowledge Management]]' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Exercise for 30 minutes' }] }] },
        ]},
      ]
    }),
    contentPlain: 'Woke up feeling energized today. The new routine is starting to stick. Key priorities for today: Finish the Second Brain Project MVP, Review notes on Knowledge Management, Exercise for 30 minutes',
    type: 'journal',
    tags: JSON.stringify(['journal', 'morning', 'productivity']),
  },
  {
    title: 'Second Brain Project',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Building a personal knowledge management system with the following features:' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Note-taking with TipTap editor' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Wiki-links using [[Page Name]] syntax' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Full-text search with FTS5' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'AI-powered embeddings for semantic search' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Notion sync for bidirectional backup' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'Tech stack: Next.js 15, Drizzle ORM, SQLite, Tailwind CSS.' }] },
      ]
    }),
    contentPlain: 'Building a personal knowledge management system with the following features: Note-taking with TipTap editor, Wiki-links using [[Page Name]] syntax, Full-text search with FTS5, AI-powered embeddings for semantic search, Notion sync for bidirectional backup. Tech stack: Next.js 15, Drizzle ORM, SQLite, Tailwind CSS.',
    type: 'concept',
    tags: JSON.stringify(['project', 'pkm', 'nextjs', 'drizzle']),
  },
  {
    title: 'Knowledge Management',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Knowledge management is the process of capturing, organizing, and retrieving information effectively.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Key Principles' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Capture everything - do not trust your memory' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Organize for retrieval, not storage' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Create links between related concepts' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Review and refine regularly' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'See also: [[Zettelkasten Method]], [[Second Brain Project]]' }] },
      ]
    }),
    contentPlain: 'Knowledge management is the process of capturing, organizing, and retrieving information effectively. Key Principles: Capture everything - do not trust your memory, Organize for retrieval, not storage, Create links between related concepts, Review and refine regularly. See also: Zettelkasten Method, Second Brain Project',
    type: 'concept',
    tags: JSON.stringify(['pkm', 'productivity', 'learning']),
  },
  {
    title: 'Zettelkasten Method',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'The Zettelkasten method is a note-taking system developed by Niklas Luhmann.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Core Concepts' }] },
        { type: 'orderedList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Fleeting notes - quick captures' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Literature notes - notes about what you read' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Permanent notes - refined, atomic ideas' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'The key is linking notes together to create a web of knowledge.' }] },
      ]
    }),
    contentPlain: 'The Zettelkasten method is a note-taking system developed by Niklas Luhmann. Core Concepts: Fleeting notes - quick captures, Literature notes - notes about what you read, Permanent notes - refined, atomic ideas. The key is linking notes together to create a web of knowledge.',
    type: 'concept',
    tags: JSON.stringify(['zettelkasten', 'pkm', 'note-taking']),
  },
  {
    title: 'Drizzle ORM Notes',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Drizzle ORM is a lightweight TypeScript ORM with a focus on type safety and SQL-like syntax.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Key Features' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Type-safe SQL queries' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Automatic migrations with drizzle-kit' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Support for SQLite, PostgreSQL, MySQL' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Lightweight and fast' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'Using this for the [[Second Brain Project]] database layer.' }] },
      ]
    }),
    contentPlain: 'Drizzle ORM is a lightweight TypeScript ORM with a focus on type safety and SQL-like syntax. Key Features: Type-safe SQL queries, Automatic migrations with drizzle-kit, Support for SQLite, PostgreSQL, MySQL, Lightweight and fast. Using this for the Second Brain Project database layer.',
    type: 'note',
    tags: JSON.stringify(['database', 'typescript', 'orm']),
  },
  {
    title: 'Weekly Review - Week 7',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'This week was productive. Main accomplishments:' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Set up project structure and tooling' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Designed database schema' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Implemented basic layout and navigation' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'Next week: Focus on editor implementation and wiki-link detection.' }] },
      ]
    }),
    contentPlain: 'This week was productive. Main accomplishments: Set up project structure and tooling, Designed database schema, Implemented basic layout and navigation. Next week: Focus on editor implementation and wiki-link detection.',
    type: 'journal',
    tags: JSON.stringify(['weekly-review', 'productivity']),
  },
  {
    title: 'SQLite Best Practices',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'SQLite is perfect for local-first applications.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Optimization Tips' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Enable WAL mode for better concurrent reads' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Use prepared statements' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Add indexes on frequently queried columns' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Use FTS5 for full-text search' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'Related: [[Drizzle ORM Notes]]' }] },
      ]
    }),
    contentPlain: 'SQLite is perfect for local-first applications. Optimization Tips: Enable WAL mode for better concurrent reads, Use prepared statements, Add indexes on frequently queried columns, Use FTS5 for full-text search. Related: Drizzle ORM Notes',
    type: 'note',
    tags: JSON.stringify(['sqlite', 'database', 'performance']),
  },
  {
    title: 'AI Embeddings for Search',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Vector embeddings enable semantic search - finding content by meaning rather than just keywords.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Implementation Plan' }] },
        { type: 'orderedList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Generate embeddings using nomic-embed-text' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Store vectors as Float32Array in SQLite blob' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Implement cosine similarity search' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'This will be integrated into the [[Second Brain Project]].' }] },
      ]
    }),
    contentPlain: 'Vector embeddings enable semantic search - finding content by meaning rather than just keywords. Implementation Plan: Generate embeddings using nomic-embed-text, Store vectors as Float32Array in SQLite blob, Implement cosine similarity search. This will be integrated into the Second Brain Project.',
    type: 'concept',
    tags: JSON.stringify(['ai', 'embeddings', 'search', 'nomic']),
  },
  {
    title: 'Notion Sync Strategy',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Bidirectional sync between local SQLite and Notion requires careful conflict resolution.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Sync Rules' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Last-write-wins for content conflicts' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Prefer local for structure changes' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Queue failed syncs for retry' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'Part of the [[Second Brain Project]] roadmap.' }] },
      ]
    }),
    contentPlain: 'Bidirectional sync between local SQLite and Notion requires careful conflict resolution. Sync Rules: Last-write-wins for content conflicts, Prefer local for structure changes, Queue failed syncs for retry. Part of the Second Brain Project roadmap.',
    type: 'note',
    tags: JSON.stringify(['notion', 'sync', 'backup']),
  },
  {
    title: 'TipTap Editor Configuration',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'TipTap is a headless editor framework built on ProseMirror.' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Extensions to Enable' }] },
        { type: 'bulletList', content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'StarterKit for basic formatting' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'WikiLink extension for [[links]]' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Placeholder for empty editor state' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'CollaborationCursor for real-time' }] }] },
        ]},
        { type: 'paragraph', content: [{ type: 'text', text: 'See implementation in [[Second Brain Project]].' }] },
      ]
    }),
    contentPlain: 'TipTap is a headless editor framework built on ProseMirror. Extensions to Enable: StarterKit for basic formatting, WikiLink extension for [[links]], Placeholder for empty editor state, CollaborationCursor for real-time. See implementation in Second Brain Project.',
    type: 'note',
    tags: JSON.stringify(['editor', 'tiptap', 'prosemirror']),
  },
]

async function seed() {
  console.log('🌱 Seeding database...')

  // Clear existing data
  await db.delete(noteLinks)
  await db.delete(notes)

  // Insert notes
  const noteIds: string[] = []
  const now = new Date()

  for (const noteData of sampleNotes) {
    const id = randomUUID()
    noteIds.push(id)

    await db.insert(notes).values({
      id,
      title: noteData.title,
      content: noteData.content,
      contentPlain: noteData.contentPlain,
      type: noteData.type,
      tags: noteData.tags,
      createdAt: new Date(now.getTime() - Math.random() * 7 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
  }

  console.log(`✅ Inserted ${noteIds.length} notes`)

  // Create wiki-links between notes
  const links = [
    { source: 0, target: 1, type: 'wiki' },  // Morning Reflection -> Second Brain Project
    { source: 0, target: 2, type: 'wiki' },  // Morning Reflection -> Knowledge Management
    { source: 2, target: 3, type: 'wiki' },  // Knowledge Management -> Zettelkasten
    { source: 2, target: 1, type: 'wiki' },  // Knowledge Management -> Second Brain Project
    { source: 4, target: 1, type: 'wiki' },  // Drizzle ORM -> Second Brain Project
    { source: 6, target: 4, type: 'wiki' },  // SQLite -> Drizzle ORM
    { source: 7, target: 1, type: 'wiki' },  // AI Embeddings -> Second Brain Project
    { source: 8, target: 1, type: 'wiki' },  // Notion Sync -> Second Brain Project
    { source: 9, target: 1, type: 'wiki' },  // TipTap -> Second Brain Project
  ]

  for (const link of links) {
    await db.insert(noteLinks).values({
      id: randomUUID(),
      sourceId: noteIds[link.source],
      targetId: noteIds[link.target],
      linkType: link.type,
      createdAt: now,
    })
  }

  console.log(`✅ Created ${links.length} wiki-links`)
  console.log('🎉 Seeding complete!')

  // Close database connection
  process.exit(0)
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err)
  process.exit(1)
})
