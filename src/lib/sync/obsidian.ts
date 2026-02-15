/**
 * Obsidian Sync Backend
 * Syncs notes with local Obsidian vault using filesystem watching
 */

import { db } from '@/lib/db'
import { syncState, notes } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import crypto from 'crypto'
import { getSetting, setSetting, deleteSetting, SETTING_KEYS } from '@/lib/settings'
import type { Note } from '@/lib/db/actions'
import {
  createNoteFromNotion,
  updateNoteFromNotion,
  getAllNotes,
} from '@/lib/db/actions'
import type {
  SyncResult,
  EntitySyncStatus,
  ConflictRecord,
  ConflictData,
} from './interface'

// We need to use dynamic imports for fs and path since this is server-side
import { promises as fs } from 'fs'
import * as path from 'path'

// Obsidian vault path
let vaultPath: string | null = null

// File watcher instance (only available in Node.js environment)
let watcherInstance: { close: () => void } | null = null

/**
 * Configuration validation error
 */
class ObsidianConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ObsidianConfigError'
  }
}

/**
 * Validate Obsidian configuration
 * Returns true if configured, throws ObsidianConfigError if not
 */
export async function validateObsidianConfig(): Promise<boolean> {
  const path = await getObsidianVaultPath()
  if (!path) {
    throw new ObsidianConfigError('Obsidian vault path not configured')
  }
  return true
}

/**
 * Set the Obsidian vault path
 */
export async function setObsidianVaultPath(path: string): Promise<{ success: boolean; error?: string; message?: string }> {
  try {
    // Validate path exists
    const stats = await fs.stat(path)
    if (!stats.isDirectory()) {
      return { success: false, error: 'Path is not a directory' }
    }

    // Check if it looks like an Obsidian vault (has .obsidian folder)
    const obsidianFolder = pathModule.join(path, '.obsidian')
    let hasObsidianFolder = false
    try {
      await fs.access(obsidianFolder)
      hasObsidianFolder = true
    } catch {
      // .obsidian folder not required - user might be setting up
    }

    vaultPath = path
    await setSetting(SETTING_KEYS.OBSIDIAN_VAULT_PATH, path)

    return {
      success: true,
      message: hasObsidianFolder ? 'Vault connected' : 'Folder connected (not a vault yet)',
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Invalid path',
    }
  }
}

/**
 * Get the Obsidian vault path
 */
export async function getObsidianVaultPath(): Promise<string | null> {
  if (vaultPath) return vaultPath

  const stored = await getSetting(SETTING_KEYS.OBSIDIAN_VAULT_PATH)
  if (stored) {
    vaultPath = stored
    return stored
  }
  return null
}

/**
 * Check if Obsidian sync is connected (has valid vault path)
 */
export async function isObsidianConnected(): Promise<boolean> {
  const path = await getObsidianVaultPath()
  if (!path) return false

  try {
    const stats = await fs.stat(path)
    return stats.isDirectory()
  } catch {
    return false
  }
}

/**
 * Disconnect Obsidian sync
 */
export async function disconnectObsidian(): Promise<void> {
  // Stop file watcher
  if (watcherInstance) {
    watcherInstance.close()
    watcherInstance = null
  }

  await deleteSetting(SETTING_KEYS.OBSIDIAN_VAULT_PATH)
  vaultPath = null
}

// Use path module with a safe name
import * as pathModule from 'path'

/**
 * Convert note to Obsidian Markdown format
 * Handles Obsidian-specific syntax: [[wiki-links]], #tags, ![[embeds]]
 */
function noteToObsidianMarkdown(note: Note, allNotes: Note[]): string {
  const tags = note.tags ? JSON.parse(note.tags) as string[] : []

  // Build frontmatter
  const frontmatter = {
    title: note.title,
    id: note.id,
    created: note.createdAt.toISOString(),
    updated: note.updatedAt.toISOString(),
    type: note.type,
    tags: tags,
  }

  // Convert content HTML to Markdown with Obsidian syntax
  const markdownContent = htmlToObsidianMarkdown(note.content, allNotes)

  // Add tags at the end if any
  const tagLine = tags.length > 0 ? '\n\n' + tags.map(t => `#${t}`).join(' ') : ''

  return `---
${Object.entries(frontmatter)
  .map(([key, value]) => {
    if (Array.isArray(value)) {
      return `${key}:\n${value.map(v => `  - ${v}`).join('\n')}`
    }
    return `${key}: ${value}`
  })
  .join('\n')}
---

${markdownContent}${tagLine}
`
}

/**
 * Convert HTML to Obsidian Markdown
 * Preserves and creates wiki-links for note references
 */
function htmlToObsidianMarkdown(html: string, allNotes: Note[]): string {
  // First convert standard HTML to Markdown
  const markdown = html
    // Headings
    .replace(/<h1>(.*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2>(.*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<h3>(.*?)<\/h3>/gi, '### $1\n\n')
    // Paragraphs
    .replace(/<p>(.*?)<\/p>/gi, '$1\n\n')
    // Bold/strong
    .replace(/<strong>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<b>(.*?)<\/b>/gi, '**$1**')
    // Italic/em
    .replace(/<em>(.*?)<\/em>/gi, '*$1*')
    .replace(/<i>(.*?)<\/i>/gi, '*$1*')
    // Code inline
    .replace(/<code>(.*?)<\/code>/gi, '`$1`')
    // Code blocks
    .replace(/<pre><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '```\n$1\n```\n\n')
    // Blockquote
    .replace(/<blockquote>([\s\S]*?)<\/blockquote>/gi, (match, content) => {
      return content.split('\n').map((line: string) => `> ${line}`).join('\n') + '\n\n'
    })
    // Lists
    .replace(/<ul>([\s\S]*?)<\/ul>/gi, (match, content) => {
      return content.replace(/<li>(.*?)<\/li>/gi, '- $1\n') + '\n'
    })
    .replace(/<ol>([\s\S]*?)<\/ol>/gi, (match, content) => {
      let index = 1
      return content.replace(/<li>(.*?)<\/li>/gi, () => {
        return `${index++}. $1\n`
      }) + '\n'
    })
    // Links
    .replace(/<a href="(.*?)"[^\u003e]*>(.*?)<\/a>/gi, (match, href, text) => {
      // Check if this links to another note
      const linkedNote = allNotes.find(n => {
        const noteUrl = `/notes/${n.id}`
        return href === noteUrl || href.endsWith(noteUrl)
      })

      if (linkedNote) {
        // Create wiki-link
        return `[[${linkedNote.title}]]`
      }
      // Regular markdown link
      return `[${text}](${href})`
    })
    // Horizontal rule
    .replace(/<hr\s*\/?>/gi, '---\n\n')
    // Clean up remaining tags
    .replace(/<[^\u003e]+>/g, '')
    // Decode entities
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    // Clean up multiple newlines
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return markdown
}

/**
 * Parse Obsidian Markdown file to note data
 * Handles Obsidian-specific syntax
 */
function parseObsidianMarkdown(content: string, filename: string): {
  title: string
  content: string
  contentPlain: string
  type: 'note' | 'journal' | 'concept'
  tags: string[]
  id?: string
  createdAt?: Date
  updatedAt?: Date
} {
  // Remove .md extension for title fallback
  const baseTitle = filename.replace(/\.md$/i, '')

  // Check for YAML frontmatter
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)

  let frontmatter: Record<string, unknown> = {}
  let body = content

  if (frontmatterMatch) {
    const frontmatterText = frontmatterMatch[1]
    body = frontmatterMatch[2]

    // Parse YAML frontmatter
    frontmatter = parseYaml(frontmatterText)
  }

  // Extract inline tags (#tag)
  const inlineTags = extractInlineTags(body)

  // Extract wiki-links for note references
  const wikiLinks = extractWikiLinks(body)

  // Convert Obsidian Markdown to HTML
  const htmlContent = obsidianMarkdownToHtml(body)

  // Build plain text version
  const plainText = body
    .replace(/#\w+/g, '') // Remove tags
    .replace(/\[\[([^\]]+)\]\]/g, '$1') // Convert wiki-links to text
    .replace(/!\[\[([^\]]+)\]\]/g, '[Embedded: $1]') // Embeds
    .replace(/[#*_`\[\]]/g, '') // Remove markdown
    .trim()

  // Merge frontmatter tags with inline tags
  const frontmatterTags = Array.isArray(frontmatter.tags)
    ? frontmatter.tags as string[]
    : []
  const allTags = [...new Set([...frontmatterTags, ...inlineTags])]

  return {
    title: (frontmatter.title as string) || baseTitle,
    content: htmlContent,
    contentPlain: plainText,
    type: (frontmatter.type as 'note' | 'journal' | 'concept') || 'note',
    tags: allTags,
    id: frontmatter.id as string | undefined,
    createdAt: frontmatter.created ? new Date(frontmatter.created as string) : undefined,
    updatedAt: frontmatter.updated ? new Date(frontmatter.updated as string) : undefined,
  }
}

/**
 * Parse simple YAML frontmatter
 */
function parseYaml(text: string): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const lines = text.split('\n')

  let currentKey: string | null = null
  let currentArray: string[] = []

  for (const line of lines) {
    const trimmed = line.trim()

    // Array item
    if (trimmed.startsWith('- ') && currentKey) {
      currentArray.push(trimmed.substring(2))
      continue
    }

    // Save previous array if any
    if (currentKey && currentArray.length > 0) {
      result[currentKey] = currentArray
      currentArray = []
    }

    // Key-value pair
    const colonIndex = trimmed.indexOf(':')
    if (colonIndex > 0) {
      currentKey = trimmed.substring(0, colonIndex).trim()
      const value = trimmed.substring(colonIndex + 1).trim()

      if (value) {
        // Direct value
        result[currentKey] = value
        currentKey = null
      }
    }
  }

  // Don't forget last array
  if (currentKey && currentArray.length > 0) {
    result[currentKey] = currentArray
  }

  return result
}

/**
 * Extract inline tags from content (#tag)
 */
function extractInlineTags(content: string): string[] {
  const tagRegex = /#(\w+[\w-]*)/g
  const tags: string[] = []
  let match

  while ((match = tagRegex.exec(content)) !== null) {
    // Skip headings (lines starting with #)
    const lineStart = content.lastIndexOf('\n', match.index) + 1
    const beforeTag = content.substring(lineStart, match.index)
    if (!beforeTag.trim().startsWith('#')) {
      tags.push(match[1])
    }
  }

  return [...new Set(tags)]
}

/**
 * Extract wiki-links from content ([[Note Title]])
 */
function extractWikiLinks(content: string): string[] {
  const linkRegex = /\[\[([^\]]+)\]\]/g
  const links: string[] = []
  let match

  while ((match = linkRegex.exec(content)) !== null) {
    // Handle aliases: [[Note Title|Alias]]
    const linkText = match[1].split('|')[0]
    links.push(linkText)
  }

  return links
}

/**
 * Convert Obsidian Markdown to HTML
 */
function obsidianMarkdownToHtml(markdown: string): string {
  return markdown
    // Wiki-links [[Note Title]] -> internal links
    .replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (match, noteTitle, alias) => {
      const text = alias || noteTitle
      // We'll create a placeholder that the frontend can convert to actual links
      return `<span class="wiki-link" data-title="${escapeHtml(noteTitle)}">${escapeHtml(text)}</span>`
    })
    // Embeds ![[File]]
    .replace(/!\[\[([^\]]+)\]\]/g, (match, filename) => {
      return `<div class="embed" data-file="${escapeHtml(filename)}">[Embedded: ${escapeHtml(filename)}]</div>`
    })
    // Headings
    .replace(/^#### (.*$)/gim, '<h4>$1</h4>')
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    // Bold
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Code blocks
    .replace(/```([\s\S]*?)```/g, (match, code) => {
      return `<pre><code>${escapeHtml(code.trim())}</code></pre>`
    })
    // Blockquotes
    .replace(/^\u003e (.*$)/gim, '<blockquote>$1</blockquote>')
    // Bullet lists
    .replace(/^- (.*$)/gim, '<li>$1</li>')
    // Numbered lists
    .replace(/^\d+\. (.*$)/gim, '<li>$1</li>')
    // External links [text](url)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // Horizontal rule
    .replace(/^---$/gim, '<hr/>')
    // Paragraphs (wrap lines not already wrapped)
    .split('\n\n')
    .map(para => {
      const trimmed = para.trim()
      if (!trimmed) return ''
      if (trimmed.startsWith('<')) return trimmed
      return `<p>${trimmed}</p>`
    })
    .join('\n')
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Sanitize filename for filesystem
 */
function sanitizeFilename(title: string): string {
  return title
    .replace(/[\\/*?:"<>|]/g, '-')
    .substring(0, 200)
    + '.md'
}

/**
 * Sync a single note to Obsidian vault
 */
export async function syncNoteToObsidian(note: Note): Promise<string | null> {
  let vault: string | null = null
  try {
    vault = await getObsidianVaultPath()
    if (!vault) {
      console.error('[Obsidian Sync] Vault path not configured')
      return null
    }

    const allNotes = await getAllNotes()
    const markdownContent = noteToObsidianMarkdown(note, allNotes)
    const filename = sanitizeFilename(note.title)
    const filePath = pathModule.join(vault, filename)

    // Write file
    await fs.writeFile(filePath, markdownContent, 'utf-8')

    // Update sync state (using notionId field for file path)
    await updateSyncState(note.id, filePath, 'synced')

    return filePath
  } catch (error) {
    console.error('[Obsidian Sync] Failed to sync note to Obsidian:', error)
    await updateSyncState(
      note.id,
      vault,
      'failed',
      error instanceof Error ? error.message : 'Unknown error'
    )
    return null
  }
}

/**
 * Sync all notes to Obsidian vault
 */
export async function syncAllToObsidian(): Promise<SyncResult> {
  // Check configuration first
  const vault = await getObsidianVaultPath()
  if (!vault) {
    return {
      success: false,
      failed: 0,
      errors: ['Obsidian vault path not configured. Please configure in Settings > Sync.'],
    }
  }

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
      const filePath = await syncNoteToObsidian(note)
      if (filePath) {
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
  }

  result.success = result.failed === 0
  return result
}

/**
 * Sync notes from Obsidian vault
 */
export async function syncNotesFromObsidian(): Promise<SyncResult> {
  const vault = await getObsidianVaultPath()
  if (!vault) {
    return {
      success: false,
      imported: 0,
      updated: 0,
      skipped: 0,
      errors: ['Obsidian vault path not configured. Please configure in Settings > Sync.'],
    }
  }

  const result: SyncResult = {
    success: true,
    imported: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  }

  try {
    // Get all markdown files in vault
    const files = await getMarkdownFiles(vault)

    for (const filePath of files) {
      try {
        // Skip files in .obsidian folder
        if (filePath.includes('.obsidian')) continue

        const filename = pathModule.basename(filePath)
        const stats = await fs.stat(filePath)
        const modifiedTime = stats.mtime

        // Read file content
        const content = await fs.readFile(filePath, 'utf-8')

        // Parse markdown
        const noteData = parseObsidianMarkdown(content, filename)

        // Check for existing sync by file path
        const existingSync = await db
          .select()
          .from(syncState)
          .where(eq(syncState.notionId, filePath))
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
            await createSyncState(existingNote.id, filePath, modifiedTime, 'synced')
            result.updated!++
          } else {
            // Create new note
            const newNote = await createNoteFromNotion({
              title: noteData.title,
              content: noteData.content,
              contentPlain: noteData.contentPlain,
              type: noteData.type,
              tags: noteData.tags,
              notionId: filePath,
            })

            if (newNote) {
              await createSyncState(newNote.id, filePath, modifiedTime, 'synced')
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
              await updateSyncState(localNote.id, filePath, 'synced', undefined, modifiedTime)
              result.updated!++
            } else {
              result.skipped!++
            }
          }
        }
      } catch (fileError) {
        const errorMsg = fileError instanceof Error ? fileError.message : 'Unknown error'
        result.errors.push(`Failed to import ${filePath}: ${errorMsg}`)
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

/**
 * Get all markdown files in vault recursively
 */
async function getMarkdownFiles(dir: string): Promise<string[]> {
  const files: string[] = []

  async function scan(currentDir: string) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = pathModule.join(currentDir, entry.name)

      if (entry.isDirectory() && entry.name !== '.obsidian') {
        await scan(fullPath)
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(fullPath)
      }
    }
  }

  await scan(dir)
  return files
}

// Helper functions for sync state management
async function createSyncState(
  localId: string,
  filePath: string,
  remoteUpdatedAt: Date,
  status: 'synced' | 'pending' | 'conflict' | 'failed'
): Promise<void> {
  await db.insert(syncState).values({
    id: crypto.randomUUID(),
    entityType: 'note',
    localId,
    notionId: filePath, // Using notionId field for file path
    notionUpdatedAt: remoteUpdatedAt,
    syncStatus: status,
    lastSyncAt: new Date(),
  })
}

async function updateSyncState(
  localId: string,
  filePath: string | null,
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
        notionId: filePath || existing.notionId,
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
      notionId: filePath,
      syncStatus: status,
      lastSyncAt: new Date(),
      conflictData: error || null,
      notionUpdatedAt: remoteUpdatedAt || null,
    })
  }
}

/**
 * Start watching vault for changes (requires chokidar)
 * This should be called from a client-side hook or API route
 */
export async function startVaultWatcher(
  onChange: (filePath: string) => void
): Promise<{ success: boolean; error?: string; watcher?: { close: () => void } }> {
  const vault = await getObsidianVaultPath()
  if (!vault) {
    return { success: false, error: 'Obsidian vault path not set' }
  }

  try {
    // Dynamic import chokidar (only available in Node.js)
    const { default: chokidar } = await import('chokidar')

    const watcher = chokidar.watch(vault, {
      ignored: /(^|[\/\\])\../, // Ignore dotfiles
      persistent: true,
      ignoreInitial: true,
      depth: 99,
    })

    watcher.on('change', (filePath) => {
      if (filePath.endsWith('.md') && !filePath.includes('.obsidian')) {
        onChange(filePath)
      }
    })

    watcher.on('add', (filePath) => {
      if (filePath.endsWith('.md') && !filePath.includes('.obsidian')) {
        onChange(filePath)
      }
    })

    watcherInstance = watcher

    return { success: true, watcher }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to start watcher',
    }
  }
}

/**
 * Stop watching vault
 */
export async function stopVaultWatcher(): Promise<void> {
  if (watcherInstance) {
    watcherInstance.close()
    watcherInstance = null
  }
}

// Re-export types for convenience
export type { SyncResult, EntitySyncStatus, ConflictRecord, ConflictData }
