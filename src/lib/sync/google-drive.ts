/**
 * Google Drive Sync Backend
 * Syncs notes as Markdown files in Google Drive
 */

'use server'

import { google, type drive_v3 } from 'googleapis'
import { db } from '@/lib/db'
import { syncState, notes } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import crypto from 'crypto'
import { getSetting, setSetting, deleteSetting, SETTING_KEYS } from '@/lib/settings'
import type { Note } from '@/lib/db/actions'
import {
  createNoteFromNotion,
  updateNoteFromNotion,
  updateNote,
} from '@/lib/db/actions'
import type {
  SyncBackend,
  SyncResult,
  EntitySyncStatus,
  ConflictRecord,
  ConflictData,
  SyncBackendType,
} from './interface'

// OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/google-drive/callback'

// Default folder name for notes
const DEFAULT_FOLDER_NAME = 'Second Brain Notes'

// Google Drive client
let driveClient: drive_v3.Drive | null = null

/**
 * Initialize Google Drive client with access token
 */
export async function initGoogleDriveClient(accessToken: string, refreshToken?: string): Promise<drive_v3.Drive> {
  const oauth2Client = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  )

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
  })

  // Handle token refresh
  oauth2Client.on('tokens', async (tokens) => {
    if (tokens.access_token) {
      await setSetting(SETTING_KEYS.GOOGLE_DRIVE_TOKEN, tokens.access_token)
    }
    if (tokens.refresh_token) {
      await setSetting(SETTING_KEYS.GOOGLE_DRIVE_REFRESH_TOKEN, tokens.refresh_token)
    }
  })

  driveClient = google.drive({ version: 'v3', auth: oauth2Client })
  return driveClient
}

/**
 * Get Google Drive client
 */
export async function getGoogleDriveClient(): Promise<drive_v3.Drive> {
  if (!driveClient) {
    throw new Error('Google Drive client not initialized. Call initGoogleDriveClient first.')
  }
  return driveClient
}

/**
 * Reset Google Drive client
 */
export async function resetGoogleDriveClient(): Promise<void> {
  driveClient = null
}

/**
 * Check if Google Drive is connected
 */
export async function isGoogleDriveConnected(): Promise<boolean> {
  if (!driveClient) return false
  try {
    await driveClient.about.get({ fields: 'user' })
    return true
  } catch {
    return false
  }
}

/**
 * Generate OAuth URL for Google Drive authorization
 */
export async function getGoogleAuthUrl(state: string): Promise<string> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('GOOGLE_CLIENT_ID not configured')
  }

  const oauth2Client = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  )

  const scopes = [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.metadata.readonly',
  ]

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    state,
    prompt: 'consent', // Always get refresh token
  })
}

/**
 * Exchange authorization code for tokens
 */
export async function exchangeGoogleCode(code: string): Promise<{
  access_token: string
  refresh_token?: string
  expiry_date?: number
}> {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error('Google OAuth credentials not configured')
  }

  const oauth2Client = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  )

  const { tokens } = await oauth2Client.getToken(code)

  if (!tokens.access_token) {
    throw new Error('No access token received')
  }

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token || undefined,
    expiry_date: tokens.expiry_date || undefined,
  }
}

/**
 * Find or create the notes folder in Google Drive
 */
async function getOrCreateNotesFolder(): Promise<string> {
  const drive = await getGoogleDriveClient()

  // Search for existing folder
  const response = await drive.files.list({
    q: `name='${DEFAULT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    spaces: 'drive',
    fields: 'files(id, name)',
  })

  if (response.data.files && response.data.files.length > 0) {
    const folderId = response.data.files[0].id!
    await setSetting(SETTING_KEYS.GOOGLE_DRIVE_FOLDER_ID, folderId)
    return folderId
  }

  // Create new folder
  const fileMetadata = {
    name: DEFAULT_FOLDER_NAME,
    mimeType: 'application/vnd.google-apps.folder',
  }

  const folder = await drive.files.create({
    requestBody: fileMetadata,
    fields: 'id',
  })

  const folderId = folder.data.id!
  await setSetting(SETTING_KEYS.GOOGLE_DRIVE_FOLDER_ID, folderId)
  return folderId
}

/**
 * Convert note to Markdown format
 */
async function noteToMarkdown(note: Note): Promise<string> {
  const tags = note.tags ? JSON.parse(note.tags) as string[] : []
  const tagString = tags.length > 0 ? `\n\n**Tags:** ${tags.map(t => `#${t}`).join(' ')}` : ''
  const typeString = `\n**Type:** ${note.type}`

  // Convert HTML content to Markdown (basic conversion)
  const markdownContent = await htmlToMarkdown(note.content)

  return `---
title: ${note.title}
id: ${note.id}
created: ${note.createdAt.toISOString()}
updated: ${note.updatedAt.toISOString()}
type: ${note.type}
tags: ${JSON.stringify(tags)}
---

${markdownContent}${typeString}${tagString}
`
}

/**
 * Basic HTML to Markdown conversion
 */
function htmlToMarkdown(html: string): Promise<string> {
  return html
    .replace(/<h1>(.*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2>(.*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<h3>(.*?)<\/h3>/gi, '### $1\n\n')
    .replace(/<p>(.*?)<\/p>/gi, '$1\n\n')
    .replace(/<strong>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<em>(.*?)<\/em>/gi, '*$1*')
    .replace(/<code>(.*?)<\/code>/gi, '`$1`')
    .replace(/<pre><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '```\n$1\n```\n\n')
    .replace(/<blockquote>(.*?)<\/blockquote>/gi, '> $1\n\n')
    .replace(/<li>(.*?)<\/li>/gi, '- $1\n')
    .replace(/<a href="(.*?)">(.*?)<\/a>/gi, '[$2]($1)')
    .replace(/<[^>]+>/g, '') // Remove remaining tags
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim()
}

/**
 * Parse Markdown file to note data
 */
function markdownToNote(content: string, fileId: string): {
  title: string
  content: string
  contentPlain: string
  type: 'note' | 'journal' | 'concept'
  tags: string[]
  id?: string
  createdAt?: Date
  updatedAt?: Date
} | null {
  // Check for YAML frontmatter
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)

  if (frontmatterMatch) {
    const frontmatter = frontmatterMatch[1]
    const body = frontmatterMatch[2]

    // Parse frontmatter
    const titleMatch = frontmatter.match(/title:\s*(.+)/)
    const idMatch = frontmatter.match(/id:\s*(.+)/)
    const typeMatch = frontmatter.match(/type:\s*(.+)/)
    const tagsMatch = frontmatter.match(/tags:\s*(.+)/)
    const createdMatch = frontmatter.match(/created:\s*(.+)/)
    const updatedMatch = frontmatter.match(/updated:\s*(.+)/)

    const title = titleMatch?.[1]?.trim() || 'Untitled'
    const type = (typeMatch?.[1]?.trim() as 'note' | 'journal' | 'concept') || 'note'
    const tags = tagsMatch ? JSON.parse(tagsMatch[1]) as string[] : []
    const id = idMatch?.[1]?.trim()
    const createdAt = createdMatch ? new Date(createdMatch[1]) : undefined
    const updatedAt = updatedMatch ? new Date(updatedMatch[1]) : undefined

    // Convert Markdown body to HTML
    const htmlContent = markdownToHtml(body)

    return {
      title,
      content: htmlContent,
      contentPlain: body.replace(/[#*_`\[\]]/g, ''),
      type,
      tags,
      ...(id && { id }),
      ...(createdAt && { createdAt }),
      ...(updatedAt && { updatedAt }),
    }
  }

  // No frontmatter - treat entire content as body
  // Extract title from first heading or first line
  const titleMatch = content.match(/^#\s*(.+)/m) || content.match(/^(.+)$/m)
  const title = titleMatch?.[1]?.trim() || 'Untitled'

  return {
    title,
    content: markdownToHtml(content),
    contentPlain: content.replace(/[#*_`\[\]]/g, ''),
    type: 'note',
    tags: [],
  }
}

/**
 * Basic Markdown to HTML conversion
 */
function markdownToHtml(markdown: string): Promise<string> {
  return markdown
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/```[\s\S]*?```/g, (match) => {
      const code = match.replace(/```/g, '').trim()
      return `<pre><code>${escapeHtml(code)}</code></pre>`
    })
    .replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>')
    .replace(/^- (.*$)/gim, '<li>$1</li>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[hl]|<p|<b|<c)(.*$)/gim, '<p>$1</p>')
    .replace(/<\/p>\s*<p>/g, '</p>\n<p>')
}

function escapeHtml(text: string): Promise<string> {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Sanitize filename for Google Drive
 */
function sanitizeFilename(title: string): Promise<string> {
  return title
    .replace(/[\\/*?:"<>|]/g, '-')
    .substring(0, 200) // Google Drive has filename limits
    + '.md'
}

/**
 * Sync a single note to Google Drive
 */
export async function syncNoteToGoogleDrive(note: Note): Promise<string | null> {
  const drive = await getGoogleDriveClient()

  try {
    const folderId = await getOrCreateNotesFolder()
    const existingSync = await db
      .select()
      .from(syncState)
      .where(eq(syncState.localId, note.id))
      .get()

    const markdownContent = await noteToMarkdown(note)
    const filename = sanitizeFilename(note.title)

    if (existingSync?.notionId) {
      // Update existing file
      // First, check if we need to rename
      const existingFile = await drive.files.get({
        fileId: existingSync.notionId,
        fields: 'name',
      })

      if (existingFile.data.name !== filename) {
        // Rename file
        await drive.files.update({
          fileId: existingSync.notionId,
          requestBody: { name: filename },
        })
      }

      // Update content
      await drive.files.update({
        fileId: existingSync.notionId,
        media: {
          mimeType: 'text/markdown',
          body: markdownContent,
        },
      })

      await updateSyncState(note.id, existingSync.notionId, 'synced')
      return existingSync.notionId
    } else {
      // Create new file
      const fileMetadata = {
        name: filename,
        parents: [folderId],
        mimeType: 'text/markdown',
      }

      const file = await drive.files.create({
        requestBody: fileMetadata,
        media: {
          mimeType: 'text/markdown',
          body: markdownContent,
        },
        fields: 'id',
      })

      const fileId = file.data.id!
      await updateSyncState(note.id, fileId, 'synced')
      return fileId
    }
  } catch (error) {
    console.error('Failed to sync note to Google Drive:', error)
    await updateSyncState(
      note.id,
      null,
      'failed',
      error instanceof Error ? error.message : 'Unknown error'
    )
    return null
  }
}

/**
 * Sync all notes to Google Drive
 */
export async function syncAllToGoogleDrive(): Promise<SyncResult> {
  const { getAllNotes } = await import('@/lib/db/actions')
  const allNotes = await getAllNotes()

  const result: SyncResult = {
    success: true,
    imported: 0,
    updated: 0,
    failed: 0,
    errors: [],
  }

  for (const note of allNotes) {
    try {
      const fileId = await syncNoteToGoogleDrive(note)
      if (fileId) {
        const existingSync = await db
          .select()
          .from(syncState)
          .where(eq(syncState.localId, note.id))
          .get()
        if (existingSync?.lastSyncAt) {
          result.updated!++
        } else {
          result.imported!++
        }
      } else {
        result.failed!++
        result.errors.push(`Failed to sync: ${note.title}`)
      }
    } catch (error) {
      result.failed!++
      result.errors.push(
        `${note.title}: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
    // Rate limiting
    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  result.success = result.failed === 0
  return result
}

/**
 * Sync notes from Google Drive
 */
export async function syncNotesFromGoogleDrive(): Promise<SyncResult> {
  const drive = await getGoogleDriveClient()

  const result: SyncResult = {
    success: true,
    imported: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  }

  try {
    const folderId = await getOrCreateNotesFolder()

    // List all markdown files in the folder
    const response = await drive.files.list({
      q: `'${folderId}' in parents and mimeType='text/markdown' and trashed=false`,
      spaces: 'drive',
      fields: 'files(id, name, modifiedTime, createdTime)',
    })

    const files = response.data.files || []

    for (const file of files) {
      try {
        if (!file.id) continue

        const fileId = file.id
        const modifiedTime = new Date(file.modifiedTime || Date.now())

        // Download file content
        const contentResponse = await drive.files.get(
          { fileId, alt: 'media' },
          { responseType: 'text' }
        )
        const content = contentResponse.data as string

        // Parse markdown
        const noteData = markdownToNote(content, fileId)
        if (!noteData) {
          result.errors.push(`Failed to parse: ${file.name}`)
          continue
        }

        // Check for existing sync
        const existingSync = await db
          .select()
          .from(syncState)
          .where(eq(syncState.notionId, fileId))
          .get()

        if (!existingSync) {
          // Check for duplicate by title
          const existingNote = await db
            .select()
            .from(notes)
            .where(eq(notes.title, noteData.title))
            .get()

          if (existingNote && !existingNote.notionId) {
            // Link and update existing note
            await updateNoteFromNotion(existingNote.id, {
              title: noteData.title,
              content: noteData.content,
              contentPlain: noteData.contentPlain,
              type: noteData.type,
              tags: noteData.tags,
            })
            await createSyncState(existingNote.id, fileId, modifiedTime, 'synced')
            result.updated!++
          } else {
            // Create new note
            const newNote = await createNoteFromNotion({
              title: noteData.title,
              content: noteData.content,
              contentPlain: noteData.contentPlain,
              type: noteData.type,
              tags: noteData.tags,
              notionId: fileId,
            })

            if (newNote) {
              await createSyncState(newNote.id, fileId, modifiedTime, 'synced')
              result.imported!++
            }
          }
        } else {
          // Check for updates
          const localNote = await db
            .select()
            .from(notes)
            .where(eq(notes.id, existingSync.localId))
            .get()

          if (localNote) {
            if (modifiedTime > localNote.updatedAt) {
              await updateNoteFromNotion(localNote.id, {
                title: noteData.title,
                content: noteData.content,
                contentPlain: noteData.contentPlain,
                type: noteData.type,
                tags: noteData.tags,
              })
              await updateSyncState(localNote.id, fileId, 'synced', undefined, modifiedTime)
              result.updated!++
            } else {
              result.skipped!++
            }
          }
        }
      } catch (fileError) {
        const errorMsg = fileError instanceof Error ? fileError.message : 'Unknown error'
        result.errors.push(`Failed to import ${file.name}: ${errorMsg}`)
      }
    }

    return result
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error'
    result.errors.push(`Sync failed: ${errorMsg}`)
    result.success = false
    return result
  }
}

// Helper functions for sync state management
async function createSyncState(
  localId: string,
  remoteId: string,
  remoteUpdatedAt: Date,
  status: 'synced' | 'pending' | 'conflict' | 'failed'
): Promise<void> {
  await db.insert(syncState).values({
    id: crypto.randomUUID(),
    entityType: 'note',
    localId,
    notionId: remoteId, // Using notionId field for Google Drive file ID
    notionUpdatedAt: remoteUpdatedAt,
    syncStatus: status,
    lastSyncAt: new Date(),
  })
}

async function updateSyncState(
  localId: string,
  remoteId: string | null,
  status: 'synced' | 'pending' | 'conflict' | 'failed',
  error?: string,
  remoteUpdatedAt?: Date
): Promise<void> {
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
        notionId: remoteId || existing.notionId,
        lastSyncAt: new Date(),
        conflictData: error || null,
        ...(remoteUpdatedAt && { notionUpdatedAt: remoteUpdatedAt }),
      })
      .where(eq(syncState.id, existing.id))
  } else {
    await db.insert(syncState).values({
      id: crypto.randomUUID(),
      entityType: 'note',
      localId,
      notionId: remoteId,
      syncStatus: status,
      lastSyncAt: new Date(),
      conflictData: error || null,
      notionUpdatedAt: remoteUpdatedAt || null,
    })
  }
}

/**
 * Check Google Drive connection and restore from stored tokens
 */
export async function checkGoogleDriveConnection(): Promise<boolean> {
  // Fast path: client already initialized
  if (await isGoogleDriveConnected()) return true

  // Try to restore from encrypted persistent storage
  try {
    const persistedToken = await getSetting(SETTING_KEYS.GOOGLE_DRIVE_TOKEN)
    const refreshToken = await getSetting(SETTING_KEYS.GOOGLE_DRIVE_REFRESH_TOKEN)
    if (persistedToken) {
      initGoogleDriveClient(persistedToken, refreshToken || undefined)
      return isGoogleDriveConnected()
    }
  } catch {
    // Decryption failure or missing encryption key — fall through
  }

  return false
}

/**
 * Disconnect Google Drive
 */
export async function disconnectGoogleDrive(): Promise<void> {
  await deleteSetting(SETTING_KEYS.GOOGLE_DRIVE_TOKEN)
  await deleteSetting(SETTING_KEYS.GOOGLE_DRIVE_REFRESH_TOKEN)
  await deleteSetting(SETTING_KEYS.GOOGLE_DRIVE_FOLDER_ID)
  resetGoogleDriveClient()
}

// Re-export types for convenience
export type { SyncResult, EntitySyncStatus, ConflictRecord, ConflictData }
