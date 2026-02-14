import { Client } from '@notionhq/client'
import { db } from '@/lib/db'
import { syncState, notes } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { createNoteFromNotion as dbCreateNoteFromNotion, updateNoteFromNotion as dbUpdateNoteFromNotion, type Note } from '@/lib/db/actions'
import crypto from 'crypto'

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

export function resetNotionClient(): void {
  notionClient = null
}

// Check if Notion is connected
export async function isNotionConnected(): Promise<boolean> {
  if (!notionClient) return false
  try {
    await notionClient.users.me({})
    return true
  } catch {
    return false
  }
}

// Sync a note to Notion
export async function syncNoteToNotion(note: Note): Promise<string | null> {
  const client = getNotionClient()

  try {
    const existingSync = await db
      .select()
      .from(syncState)
      .where(eq(syncState.localId, note.id))
      .get()

    if (existingSync?.notionId) {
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

// Result type for import operation
export interface ImportResult {
  imported: number
  updated: number
  skipped: number
  errors: string[]
}

// Helper types for Notion properties
interface NotionProperty {
  title?: Array<{ text?: { content?: string } }>
  rich_text?: Array<{ text?: { content?: string } }>
  select?: { name?: string }
  multi_select?: Array<{ name?: string }>
}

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

// Fetch notes from Notion and sync to local
export async function syncNotesFromNotion(): Promise<ImportResult> {
  const client = getNotionClient()
  const databaseId = process.env.NOTION_DATABASE_ID

  if (!databaseId) {
    throw new Error('NOTION_DATABASE_ID not set')
  }

  const result: ImportResult = {
    imported: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  }

  try {
    const notionPages = await client.databases.query({
      database_id: databaseId,
    })

    for (const page of notionPages.results) {
      try {
        const pageObj = page as {
          id: string
          last_edited_time: string
          properties: Record<string, NotionProperty>
        }

        const notionId = pageObj.id
        const notionUpdatedAt = new Date(pageObj.last_edited_time)

        const title = extractTitle(pageObj.properties.Name)
        const contentPlain = extractRichText(pageObj.properties.Content)
        const type = (extractSelect(pageObj.properties.Type) as 'note' | 'journal' | 'concept') || 'note'
        const tags = extractMultiSelect(pageObj.properties.Tags)

        // Check for existing sync state by notionId
        const existingSync = await db
          .select()
          .from(syncState)
          .where(eq(syncState.notionId, notionId))
          .get()

        if (!existingSync) {
          // Check for duplicate by title
          const existingNoteByTitle = await db
            .select()
            .from(notes)
            .where(eq(notes.title, title))
            .get()

          if (existingNoteByTitle && !existingNoteByTitle.notionId) {
            // Link existing local note to Notion and update if needed
            if (notionUpdatedAt > existingNoteByTitle.updatedAt) {
              await dbUpdateNoteFromNotion(existingNoteByTitle.id, {
                title,
                content: `<p>${contentPlain}</p>`,
                contentPlain,
                type,
                tags,
              })
              await createSyncState(existingNoteByTitle.id, notionId, notionUpdatedAt, 'synced')
              result.updated++
            } else {
              await createSyncState(existingNoteByTitle.id, notionId, notionUpdatedAt, 'synced')
              result.skipped++
            }
          } else {
            // Create new note from Notion
            const newNote = await dbCreateNoteFromNotion({
              title,
              content: `<p>${contentPlain}</p>`,
              contentPlain,
              type,
              tags,
              notionId,
            })

            if (newNote) {
              await createSyncState(newNote.id, notionId, notionUpdatedAt, 'synced')
              result.imported++
            }
          }
        } else {
          // Existing sync - check for updates
          const localNote = await db
            .select()
            .from(notes)
            .where(eq(notes.id, existingSync.localId))
            .get()

          if (localNote) {
            if (notionUpdatedAt > localNote.updatedAt) {
              await dbUpdateNoteFromNotion(localNote.id, {
                title,
                content: `<p>${contentPlain}</p>`,
                contentPlain,
                type,
                tags,
              })
              await updateSyncState(localNote.id, notionId, 'synced', undefined, notionUpdatedAt)
              result.updated++
            } else {
              result.skipped++
            }
          }
        }
      } catch (pageError) {
        const errorMsg = pageError instanceof Error ? pageError.message : 'Unknown error'
        result.errors.push(`Failed to import page: ${errorMsg}`)
        console.error('Failed to import Notion page:', pageError)
      }
    }

    return result
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error'
    result.errors.push(`Sync failed: ${errorMsg}`)
    console.error('Failed to sync from Notion:', error)
    return result
  }
}

// Create sync state for imported note
async function createSyncState(
  localId: string,
  notionId: string,
  notionUpdatedAt: Date,
  status: 'synced' | 'pending' | 'conflict' | 'failed'
): Promise<void> {
  await db.insert(syncState).values({
    id: crypto.randomUUID(),
    entityType: 'note',
    localId,
    notionId,
    notionUpdatedAt,
    syncStatus: status,
    lastSyncAt: new Date(),
  })
}

// Update sync state
async function updateSyncState(
  localId: string,
  notionId: string | null,
  status: 'synced' | 'pending' | 'conflict' | 'failed',
  error?: string,
  notionUpdatedAt?: Date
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
        ...(notionUpdatedAt && { notionUpdatedAt }),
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
      notionUpdatedAt: notionUpdatedAt || null,
    })
  }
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
