'use server'

import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import crypto from 'crypto'
import { initNotionClient, isNotionConnected, syncNoteToNotion, syncNotesFromNotion } from '@/lib/notion/sync'
import { getAllNotes, getNoteById } from '@/lib/db/actions'

// Notion OAuth configuration
const NOTION_OAUTH_CLIENT_ID = process.env.NOTION_OAUTH_CLIENT_ID
const NOTION_OAUTH_CLIENT_SECRET = process.env.NOTION_OAUTH_CLIENT_SECRET
const NOTION_REDIRECT_URI = process.env.NOTION_REDIRECT_URI || 'http://localhost:3000/api/notion/callback'

const OAUTH_STATE_COOKIE = 'notion_oauth_state'
const OAUTH_STATE_EXPIRY = 10 * 60 * 1000 // 10 minutes

/**
 * Initiate Notion OAuth flow
 */
export async function initiateNotionAuth(): Promise<void> {
  if (!NOTION_OAUTH_CLIENT_ID) {
    throw new Error('NOTION_OAUTH_CLIENT_ID not configured')
  }
  
  // Generate cryptographically secure state
  const state = generateSecureState()
  
  // Store state in httpOnly cookie for CSRF protection
  const cookieStore = await cookies()
  cookieStore.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: OAUTH_STATE_EXPIRY / 1000, // seconds
    path: '/',
  })
  
  const authUrl = `https://api.notion.com/v1/oauth/authorize?` +
    `client_id=${NOTION_OAUTH_CLIENT_ID}&` +
    `redirect_uri=${encodeURIComponent(NOTION_REDIRECT_URI)}&` +
    `response_type=code&` +
    `state=${encodeURIComponent(state)}&` +
    `owner=user`
  
  redirect(authUrl)
}

/**
 * Handle Notion OAuth callback
 */
export async function handleNotionCallback(
  code: string, 
  state: string
): Promise<{ success: boolean; error?: string }> {
  if (!NOTION_OAUTH_CLIENT_ID || !NOTION_OAUTH_CLIENT_SECRET) {
    return { success: false, error: 'Notion OAuth not configured' }
  }
  
  // Validate state to prevent CSRF attacks
  const cookieStore = await cookies()
  const storedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value
  
  if (!storedState || storedState !== state) {
    return { success: false, error: 'Invalid OAuth state. Possible CSRF attack.' }
  }
  
  // Clear the state cookie after validation
  cookieStore.delete(OAUTH_STATE_COOKIE)
  
  try {
    // Exchange code for access token
    const response = await fetch('https://api.notion.com/v1/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${NOTION_OAUTH_CLIENT_ID}:${NOTION_OAUTH_CLIENT_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: NOTION_REDIRECT_URI,
      }),
    })
    
    if (!response.ok) {
      const error = await response.text()
      return { success: false, error: `OAuth failed: ${error}` }
    }
    
    const data = await response.json()
    
    // TODO(Chunk 2): Store token in secure persistent storage
    // For now, session-only storage in memory
    process.env.NOTION_TOKEN = data.access_token
    
    // Initialize the client
    initNotionClient(data.access_token)
    
    return { success: true }
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'OAuth callback failed' 
    }
  }
}

/**
 * Disconnect Notion
 */
export async function disconnectNotion(): Promise<void> {
  delete process.env.NOTION_TOKEN
}

/**
 * Check Notion connection status
 */
export async function checkNotionConnection(): Promise<boolean> {
  return isNotionConnected()
}

/**
 * Sync all notes to Notion
 */
export async function syncAllToNotion(): Promise<{ 
  success: number; 
  failed: number; 
  errors: string[] 
}> {
  const allNotes = await getAllNotes()
  const results = { success: 0, failed: 0, errors: [] as string[] }
  
  for (const note of allNotes.slice(0, 10)) { // Limit to 10 for initial sync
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
      results.errors.push(`${note.title}: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
    
    // Rate limiting: 3 requests per second max
    await sleep(350)
  }
  
  return results
}

/**
 * Sync all notes from Notion
 */
export async function syncAllFromNotion(): Promise<{
  imported: number
  errors: string[]
}> {
  try {
    const notes = await syncNotesFromNotion()
    return { imported: notes.length, errors: [] }
  } catch (error) {
    return { 
      imported: 0, 
      errors: [error instanceof Error ? error.message : 'Sync failed'] 
    }
  }
}

/**
 * Sync a single note to Notion
 */
export async function syncSingleNote(noteId: string): Promise<{
  success: boolean
  notionId?: string
  error?: string
}> {
  const note = await getNoteById(noteId)
  if (!note) {
    return { success: false, error: 'Note not found' }
  }
  
  try {
    const notionId = await syncNoteToNotion(note)
    if (notionId) {
      return { success: true, notionId }
    } else {
      return { success: false, error: 'Sync returned null' }
    }
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Sync failed' 
    }
  }
}

// Generate cryptographically secure random state for OAuth
function generateSecureState(): string {
  return crypto.randomBytes(32).toString('hex')
}

// Sleep helper for rate limiting
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
