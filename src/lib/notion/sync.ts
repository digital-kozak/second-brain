import { Client } from '@notionhq/client'
import { db } from '@/lib/db'
import { syncState } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import type { Note } from '@/lib/db/actions'

// Notion client (initialized with token when available)
let notionClient: Client | null = null

export function initNotionClient(token: string) {
  notionClient = new Client({
    auth: token,
    notionVersion: '2022-06-28',
  })
  return notionClient
}

export function getNotionClient(): Client {
  if (!notionClient) {
    throw new Error('Notion client not initialized. Call initNotionClient first.')
  }
  return notionClient
}

// Check if Notion is connected
export async function isNotionConnected(): Promise<boolean> {
  const token = process.env.NOTION_TOKEN || process.env.NEXT_PUBLIC_NOTION_TOKEN
  if (!token) return false
  
  try {
    if (!notionClient) {
      initNotionClient(token)
    }
    // Test the connection
    await notionClient!.users.me({})
    return true
  } catch {
    return false
  }
}

// Sync a note to Notion
export async function syncNoteToNotion(note: Note): Promise<string | null> {
  const client = getNotionClient()
  
  try {
    // Check if already synced
    const existingSync = await db
      .select()
      .from(syncState)
      .where(eq(syncState.localId, note.id))
      .get()
    
    if (existingSync?.notionId) {
      // Update existing page
      const response = await client.pages.update({
        page_id: existingSync.notionId,
        properties: {
          Name: {
            title: [{ text: { content: note.title } }],
          },
          'Content': {
            rich_text: [{ text: { content: note.contentPlain || '' } }],
          },
          'Type': {
            select: { name: note.type },
          },
          'Tags': {
            multi_select: note.tags 
              ? JSON.parse(note.tags).map((t: string) => ({ name: t }))
              : [],
          },
        },
      })
      
      await updateSyncState(note.id, response.id, 'synced')
      return response.id
    } else {
      // Create new page
      const databaseId = process.env.NOTION_DATABASE_ID
      if (!databaseId) throw new Error('NOTION_DATABASE_ID not set')
      
      const response = await client.pages.create({
        parent: { database_id: databaseId },
        properties: {
          Name: {
            title: [{ text: { content: note.title } }],
          },
          'Content': {
            rich_text: [{ text: { content: note.contentPlain || '' } }],
          },
          'Type': {
            select: { name: note.type },
          },
          'Tags': {
            multi_select: note.tags 
              ? JSON.parse(note.tags).map((t: string) => ({ name: t }))
              : [],
          },
        },
      })
      
      await updateSyncState(note.id, response.id, 'synced')
      return response.id
    }
  } catch (error) {
    console.error('Failed to sync note to Notion:', error)
    await updateSyncState(note.id, null, 'failed', error instanceof Error ? error.message : 'Unknown error')
    return null
  }
}

// Fetch notes from Notion - simplified for Phase 1.2 Chunk 1
// TODO: Implement full bidirectional sync in next chunk
export async function syncNotesFromNotion(): Promise<Note[]> {
  // Placeholder - bidirectional sync requires more complex logic
  // to handle conflicts and duplicates
  console.log('Bidirectional sync coming in next chunk')
  return []
}

// Update sync state
async function updateSyncState(
  localId: string,
  notionId: string | null,
  status: 'synced' | 'pending' | 'conflict' | 'failed',
  error?: string
) {
  const existing = await db
    .select()
    .from(syncState)
    .where(eq(syncState.localId, localId))
    .get()
  
  if (existing) {
    await db
      .update(syncState)
      .set({
        syncStatus: status,
        notionId: notionId || existing.notionId,
        lastSyncAt: new Date(),
        conflictData: error || null,
      })
      .where(eq(syncState.id, existing.id))
  } else {
    await db.insert(syncState).values({
      id: crypto.randomUUID(),
      entityType: 'note',
      localId,
      notionId,
      syncStatus: status,
      lastSyncAt: new Date(),
      conflictData: error || null,
    })
  }
}

// Helper types for Notion properties
interface NotionProperty {
  title?: Array<{ text?: { content?: string } }>
  rich_text?: Array<{ text?: { content?: string } }>
  select?: { name?: string }
  multi_select?: Array<{ name?: string }>
}

// Helper functions for extracting Notion properties
function extractTitle(property: NotionProperty | undefined): string {
  if (property?.title?.[0]?.text?.content) {
    return property.title[0].text.content
  }
  return 'Untitled'
}

function extractRichText(property: NotionProperty | undefined): string {
  if (property?.rich_text?.[0]?.text?.content) {
    return property.rich_text[0].text.content
  }
  return ''
}

function extractSelect(property: NotionProperty | undefined): string {
  return property?.select?.name || 'note'
}

function extractMultiSelect(property: NotionProperty | undefined): string[] {
  return property?.multi_select?.map((tag) => tag.name || '').filter(Boolean) || []
}

// Get sync status for all notes
export async function getSyncStatus(): Promise<SyncStatus[]> {
  const allSyncState = await db.select().from(syncState).all()
  
  return allSyncState.map(state => ({
    localId: state.localId,
    notionId: state.notionId,
    status: state.syncStatus,
    lastSyncAt: state.lastSyncAt,
    hasConflict: state.syncStatus === 'conflict',
  }))
}

export interface SyncStatus {
  localId: string
  notionId: string | null
  status: string
  lastSyncAt: Date | null
  hasConflict: boolean
}
