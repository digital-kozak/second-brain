import { Client, isFullBlock } from '@notionhq/client'
import type {
  BlockObjectResponse,
  PartialBlockObjectResponse,
} from '@notionhq/client/build/src/api-endpoints'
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
  type?: string
  title?: Array<{ text?: { content?: string } }>
  rich_text?: Array<{ text?: { content?: string } }>
  select?: { name?: string }
  multi_select?: Array<{ name?: string }>
}

// Runtime validation for Notion page
function validateNotionPage(page: unknown): { id: string; last_edited_time: string; properties: Record<string, NotionProperty> } | null {
  if (typeof page !== 'object' || page === null) return null
  
  const p = page as Record<string, unknown>
  
  if (typeof p.id !== 'string') return null
  if (typeof p.last_edited_time !== 'string') return null
  if (typeof p.properties !== 'object' || p.properties === null) return null
  
  return {
    id: p.id,
    last_edited_time: p.last_edited_time,
    properties: p.properties as Record<string, NotionProperty>,
  }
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

// Convert Notion blocks to HTML for TipTap
async function fetchAndConvertBlocks(client: Client, pageId: string): Promise<{ html: string; plainText: string }> {
  const blocks: (BlockObjectResponse | PartialBlockObjectResponse)[] = []
  let cursor: string | undefined

  // Paginate through all blocks
  do {
    const response = await client.blocks.children.list({
      block_id: pageId,
      page_size: 100,
      start_cursor: cursor,
    })
    blocks.push(...response.results)
    cursor = response.next_cursor ?? undefined
  } while (cursor)

  const htmlParts: string[] = []
  const plainTextParts: string[] = []

  for (const block of blocks) {
    if (!isFullBlock(block)) continue

    const { html, text } = convertBlockToHtml(block)
    if (html) {
      htmlParts.push(html)
      if (text) plainTextParts.push(text)
    }
  }

  return {
    html: htmlParts.join('\n'),
    plainText: plainTextParts.join(' '),
  }
}

// Convert a single Notion block to HTML
function convertBlockToHtml(block: BlockObjectResponse): { html: string; text: string } {
  switch (block.type) {
    case 'paragraph': {
      const text = extractBlockText(block.paragraph.rich_text)
      return { html: `<p>${text}</p>`, text: block.paragraph.rich_text.map(r => r.plain_text).join('') }
    }

    case 'heading_1': {
      const text = extractBlockText(block.heading_1.rich_text)
      return { html: `<h1>${text}</h1>`, text: block.heading_1.rich_text.map(r => r.plain_text).join('') }
    }

    case 'heading_2': {
      const text = extractBlockText(block.heading_2.rich_text)
      return { html: `<h2>${text}</h2>`, text: block.heading_2.rich_text.map(r => r.plain_text).join('') }
    }

    case 'heading_3': {
      const text = extractBlockText(block.heading_3.rich_text)
      return { html: `<h3>${text}</h3>`, text: block.heading_3.rich_text.map(r => r.plain_text).join('') }
    }

    case 'bulleted_list_item': {
      const text = extractBlockText(block.bulleted_list_item.rich_text)
      return { html: `<li>${text}</li>`, text: block.bulleted_list_item.rich_text.map(r => r.plain_text).join('') }
    }

    case 'numbered_list_item': {
      const text = extractBlockText(block.numbered_list_item.rich_text)
      return { html: `<li>${text}</li>`, text: block.numbered_list_item.rich_text.map(r => r.plain_text).join('') }
    }

    case 'to_do': {
      const text = extractBlockText(block.to_do.rich_text)
      const checked = block.to_do.checked ? ' checked' : ''
      return { html: `<div class="todo"><input type="checkbox"${checked} disabled> ${text}</div>`, text: `[${block.to_do.checked ? 'x' : ' '}] ${text}` }
    }

    case 'quote': {
      const text = extractBlockText(block.quote.rich_text)
      return { html: `<blockquote>${text}</blockquote>`, text: block.quote.rich_text.map(r => r.plain_text).join('') }
    }

    case 'code': {
      const text = block.code.rich_text.map(r => r.plain_text).join('')
      const language = block.code.language || ''
      return { html: `<pre><code class="language-${language}">${escapeHtml(text)}</code></pre>`, text: text }
    }

    case 'divider': {
      return { html: '<hr>', text: '---' }
    }

    case 'image': {
      if (block.image.type === 'external') {
        const url = block.image.external.url
        const caption = block.image.caption?.map(r => r.plain_text).join('') || ''
        return { html: `<img src="${escapeHtml(url)}" alt="${escapeHtml(caption)}">`, text: `[Image: ${caption || url}]` }
      } else if (block.image.type === 'file' && block.image.file?.url) {
        const url = block.image.file.url
        const caption = block.image.caption?.map(r => r.plain_text).join('') || ''
        return { html: `<img src="${escapeHtml(url)}" alt="${escapeHtml(caption)}">`, text: `[Image: ${caption || url}]` }
      }
      return { html: '', text: '' }
    }

    case 'link_to_page':
    case 'bookmark':
    case 'embed':
      // Skip for now - would need additional handling
      return { html: '', text: '' }

    default:
      // Try to extract plain text as fallback
      const richText = (block as Record<string, unknown>)?.rich_text as Array<{ plain_text?: string }> | undefined
      if (richText && Array.isArray(richText)) {
        const text = richText.map(r => r.plain_text || '').join('')
        return { html: `<p>${escapeHtml(text)}</p>`, text }
      }
      return { html: '', text: '' }
  }
}

// Extract HTML from rich text with formatting
function extractBlockText(richText: Array<{ type?: string; plain_text?: string; text?: { content?: string; link?: { url?: string } | null }; annotations?: { bold?: boolean; italic?: boolean; code?: boolean; strikethrough?: boolean; underline?: boolean } }>): string {
  if (!Array.isArray(richText)) return ''

  return richText.map(segment => {
    let text = escapeHtml(segment.text?.content || segment.plain_text || '')
    const annotations = segment.annotations || {}

    if (annotations.code) {
      text = `<code>${text}</code>`
    }
    if (annotations.bold) {
      text = `<strong>${text}</strong>`
    }
    if (annotations.italic) {
      text = `<em>${text}</em>`
    }
    if (annotations.strikethrough) {
      text = `<s>${text}</s>`
    }
    if (annotations.underline) {
      text = `<u>${text}</u>`
    }
    if (segment.text?.link?.url) {
      const url = escapeHtml(segment.text.link.url)
      text = `<a href="${url}">${text}</a>`
    }

    return text
  }).join('')
}

function escapeHtml(text: string): string {
  if (!text) return ''
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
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
    const notionPages: unknown[] = []
    let cursor: string | undefined

    // Paginate through all pages
    do {
      const response = await client.databases.query({
        database_id: databaseId,
        page_size: 100,
        start_cursor: cursor,
      })
      notionPages.push(...response.results)
      cursor = response.next_cursor ?? undefined
    } while (cursor)

    for (const page of notionPages) {
      try {
        // Validate page structure at runtime
        const pageObj = validateNotionPage(page)
        if (!pageObj) {
          result.errors.push('Invalid page structure from Notion API')
          continue
        }

        const notionId = pageObj.id
        const notionUpdatedAt = new Date(pageObj.last_edited_time)

        const title = extractTitle(pageObj.properties.Name)
        const type = (extractSelect(pageObj.properties.Type) as 'note' | 'journal' | 'concept') || 'note'
        const tags = extractMultiSelect(pageObj.properties.Tags)

        // Fetch actual page content (blocks)
        const { html: contentHtml, plainText: contentPlain } = await fetchAndConvertBlocks(client, notionId)

        // Check for existing sync state by notionId
        const existingSync = await db
          .select()
          .from(syncState)
          .where(eq(syncState.notionId, notionId))
          .get()

        if (!existingSync) {
          // Check for duplicate by title (case-insensitive)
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
                content: contentHtml,
                contentPlain: contentPlain || extractRichText(pageObj.properties.Content),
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
              content: contentHtml,
              contentPlain: contentPlain || extractRichText(pageObj.properties.Content),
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
                content: contentHtml,
                contentPlain: contentPlain || extractRichText(pageObj.properties.Content),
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
