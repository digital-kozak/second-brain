'use server'

import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import crypto from 'crypto'
import {
  initNotionClient,
  isNotionConnected,
  resetNotionClient,
  syncNoteToNotion,
  syncNotesFromNotion,
  type ImportResult,
} from '@/lib/notion/sync'
import { getAllNotes, getNoteById } from '@/lib/db/actions'
import { getSetting, setSetting, deleteSetting, SETTING_KEYS } from '@/lib/settings'

// Notion OAuth configuration
const NOTION_OAUTH_CLIENT_ID = process.env.NOTION_OAUTH_CLIENT_ID
const NOTION_OAUTH_CLIENT_SECRET = process.env.NOTION_OAUTH_CLIENT_SECRET
const NOTION_REDIRECT_URI =
  process.env.NOTION_REDIRECT_URI || 'http://localhost:3000/api/notion/callback'

const OAUTH_STATE_COOKIE = 'notion_oauth_state'
const OAUTH_STATE_EXPIRY = 10 * 60 * 1000 // 10 minutes

/**
 * Initiate Notion OAuth flow
 */
export async function initiateNotionAuth(): Promise<void> {
  if (!NOTION_OAUTH_CLIENT_ID) {
    throw new Error('NOTION_OAUTH_CLIENT_ID not configured')
  }

  const state = generateSecureState()

  const cookieStore = await cookies()
  cookieStore.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: OAUTH_STATE_EXPIRY / 1000,
    path: '/',
  })

  const authUrl =
    `https://api.notion.com/v1/oauth/authorize?` +
    `client_id=${NOTION_OAUTH_CLIENT_ID}&` +
    `redirect_uri=${encodeURIComponent(NOTION_REDIRECT_URI)}&` +
    `response_type=code&` +
    `state=${encodeURIComponent(state)}&` +
    `owner=user`

  redirect(authUrl)
}

/**
 * Handle Notion OAuth callback.
 * Exchanges authorization code for access token, persists it encrypted in SQLite,
 * and initializes the in-memory Notion client.
 */
export async function handleNotionCallback(
  code: string,
  state: string,
): Promise<{ success: boolean; error?: string }> {
  if (!NOTION_OAUTH_CLIENT_ID || !NOTION_OAUTH_CLIENT_SECRET) {
    return { success: false, error: 'Notion OAuth not configured' }
  }

  // Validate state (CSRF protection)
  const cookieStore = await cookies()
  const storedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value

  if (!storedState || storedState !== state) {
    return { success: false, error: 'Invalid OAuth state. Possible CSRF attack.' }
  }
  cookieStore.delete(OAUTH_STATE_COOKIE)

  try {
    const response = await fetch('https://api.notion.com/v1/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${NOTION_OAUTH_CLIENT_ID}:${NOTION_OAUTH_CLIENT_SECRET}`,
        ).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: NOTION_REDIRECT_URI,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      return { success: false, error: `OAuth token exchange failed: ${body}` }
    }

    const data = await response.json()

    // ── Persist token encrypted in SQLite ──
    // This survives server restarts and serverless cold starts.
    await setSetting(SETTING_KEYS.NOTION_TOKEN, data.access_token)

    if (data.workspace_id) {
      await setSetting(SETTING_KEYS.NOTION_WORKSPACE_ID, data.workspace_id)
    }
    if (data.workspace_name) {
      await setSetting(SETTING_KEYS.NOTION_WORKSPACE_NAME, data.workspace_name)
    }

    // Initialize the in-memory client
    initNotionClient(data.access_token)

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'OAuth callback failed',
    }
  }
}

/**
 * Disconnect Notion — wipes token from encrypted storage and memory.
 */
export async function disconnectNotion(): Promise<void> {
  // Remove persisted encrypted tokens
  await deleteSetting(SETTING_KEYS.NOTION_TOKEN)
  await deleteSetting(SETTING_KEYS.NOTION_WORKSPACE_ID)
  await deleteSetting(SETTING_KEYS.NOTION_WORKSPACE_NAME)

  // Clear in-memory client
  resetNotionClient()
}

/**
 * Check whether we have a working Notion connection.
 *
 * Strategy (in priority order):
 * 1. If the in-memory client is alive, verify with users.me() → fast path
 * 2. Restore token from encrypted SQLite → survives restarts
 * 3. Fall back to NOTION_TOKEN env var → manual/legacy setup
 */
export async function checkNotionConnection(): Promise<boolean> {
  // Fast path: client already initialized
  if (await isNotionConnected()) return true

  // Try to restore from encrypted persistent storage
  try {
    const persistedToken = await getSetting(SETTING_KEYS.NOTION_TOKEN)
    if (persistedToken) {
      initNotionClient(persistedToken)
      if (await isNotionConnected()) return true
    }
  } catch {
    // Decryption failure or missing encryption key — fall through
  }

  // Legacy: honour NOTION_TOKEN env var for manual setup
  const envToken = process.env.NOTION_TOKEN
  if (envToken) {
    initNotionClient(envToken)
    return isNotionConnected()
  }

  return false
}

// ────────────────────── Sync helpers (unchanged public API) ──────────────────────

export async function syncAllToNotion(): Promise<{
  success: number
  failed: number
  errors: string[]
}> {
  const allNotes = await getAllNotes()
  const results = { success: 0, failed: 0, errors: [] as string[] }

  for (const note of allNotes.slice(0, 10)) {
    try {
      const notionId = await syncNoteToNotion(note)
      if (notionId) {
        results.success++
      } else {
        results.failed++
        results.errors.push(`Failed to sync: ${note.title}`)
      }
    } catch (error) {
      results.failed++
      results.errors.push(
        `${note.title}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      )
    }
    await sleep(350)
  }

  return results
}

export async function syncAllFromNotion(): Promise<ImportResult> {
  return await syncNotesFromNotion()
}

export async function syncSingleNote(
  noteId: string,
): Promise<{ success: boolean; notionId?: string; error?: string }> {
  const note = await getNoteById(noteId)
  if (!note) return { success: false, error: 'Note not found' }

  try {
    const notionId = await syncNoteToNotion(note)
    return notionId
      ? { success: true, notionId }
      : { success: false, error: 'Sync returned null' }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Sync failed',
    }
  }
}

function generateSecureState(): string {
  return crypto.randomBytes(32).toString('hex')
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
