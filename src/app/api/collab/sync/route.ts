// HTTP-based Yjs document sync endpoint
// Used for polling-based collaboration as a fallback to WebSockets

import { NextRequest, NextResponse } from 'next/server'
import * as Y from 'yjs'
import {
  getCollabDocument,
  saveCollabDocument,
  getCollabSessions,
  getNoteById,
} from '@/lib/db/actions'

// In-memory store for pending updates (for HTTP polling mode)
const pendingUpdates = new Map<string, Uint8Array[]>()

export async function GET(req: NextRequest) {
  const noteId = req.nextUrl.searchParams.get('noteId')
  
  if (!noteId) {
    return NextResponse.json({ error: 'Missing noteId' }, { status: 400 })
  }

  try {
    // Get persisted document state
    const doc = await getCollabDocument(noteId)
    const sessions = await getCollabSessions(noteId)
    
    return NextResponse.json({
      ydocState: doc?.ydocState 
        ? Buffer.from(doc.ydocState as Uint8Array).toString('base64')
        : null,
      users: sessions.map(s => ({
        id: s.userId,
        name: s.userName,
        color: s.userColor,
        cursor: s.cursor ? JSON.parse(s.cursor) : null,
      })),
    })
  } catch (error) {
    console.error('Error getting collab document:', error)
    return NextResponse.json(
      { error: 'Failed to get document' },
      { status: 500 }
    )
  }
}

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { noteId, update, content } = body
    
    if (!noteId) {
      return NextResponse.json({ error: 'Missing noteId' }, { status: 400 })
    }

    // Validate that the note exists
    const note = await getNoteById(noteId)
    if (!note) {
      return NextResponse.json(
        { error: 'Note not found', code: 'NOTE_NOT_FOUND' },
        { status: 404 }
      )
    }

    // Handle Yjs binary update
    if (update) {
      const updateBuffer = Buffer.from(update, 'base64')
      
      // Apply update to document
      const ydoc = new Y.Doc()
      
      // Load existing state
      const existing = await getCollabDocument(noteId)
      if (existing?.ydocState) {
        const state = new Uint8Array(existing.ydocState as Uint8Array)
        Y.applyUpdate(ydoc, state)
      }
      
      // Apply new update
      Y.applyUpdate(ydoc, new Uint8Array(updateBuffer))
      
      // Save updated state
      const newState = Y.encodeStateAsUpdate(ydoc)
      await saveCollabDocument(noteId, newState)
      
      // Store pending update for polling clients
      if (!pendingUpdates.has(noteId)) {
        pendingUpdates.set(noteId, [])
      }
      pendingUpdates.get(noteId)!.push(updateBuffer)
      
      // Clean up old pending updates after 30 seconds
      setTimeout(() => {
        const updates = pendingUpdates.get(noteId)
        if (updates) {
          const index = updates.indexOf(updateBuffer)
          if (index > -1) {
            updates.splice(index, 1)
          }
        }
      }, 30000)
      
      return NextResponse.json({ success: true })
    }
    
    // Handle full content save (for initial migration)
    if (content) {
      const ydoc = new Y.Doc()
      const ytext = ydoc.getText('content')
      ytext.insert(0, content)
      
      const state = Y.encodeStateAsUpdate(ydoc)
      await saveCollabDocument(noteId, state)
      
      return NextResponse.json({ success: true })
    }
    
    return NextResponse.json({ error: 'Missing update or content' }, { status: 400 })
  } catch (error) {
    console.error('Error saving collab document:', error)
    
    // Check for specific error types
    if (error instanceof Error) {
      if (error.message.includes('FOREIGN KEY constraint failed')) {
        return NextResponse.json(
          { error: 'Note not found', code: 'NOTE_NOT_FOUND' },
          { status: 404 }
        )
      }
    }
    
    return NextResponse.json(
      { error: 'Failed to save document', code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}

// Get pending updates for HTTP polling
export async function PATCH(req: NextRequest) {
  const noteId = req.nextUrl.searchParams.get('noteId')
  const clientVersion = parseInt(req.nextUrl.searchParams.get('version') || '0', 10)
  
  if (!noteId) {
    return NextResponse.json({ error: 'Missing noteId' }, { status: 400 })
  }

  try {
    const updates = pendingUpdates.get(noteId) || []
    
    return NextResponse.json({
      updates: updates.map(u => Buffer.from(u).toString('base64')),
      version: updates.length,
    })
  } catch (error) {
    console.error('Error getting updates:', error)
    return NextResponse.json(
      { error: 'Failed to get updates' },
      { status: 500 }
    )
  }
}
