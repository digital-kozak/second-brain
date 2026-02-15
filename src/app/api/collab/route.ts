// WebSocket-based Yjs collaboration server
// This uses Socket.IO for real-time bidirectional communication

import { Server as NetServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import { NextRequest } from 'next/server'
import * as Y from 'yjs'
import {
  getCollabDocument,
  saveCollabDocument,
  updateCollabSession,
  removeCollabSession,
  getCollabSessions,
  getNoteById,
} from '@/lib/db/actions'

export const dynamic = 'force-dynamic'

// In-memory store for active Yjs documents
const activeDocs = new Map<string, Y.Doc>()

// Socket.IO server instance (singleton)
let io: SocketIOServer | null = null

interface AwarenessState {
  user: {
    id: string
    name: string
    color: string
  }
  cursor?: {
    anchor: number
    head: number
  } | null
}

interface CollabSocket {
  id: string
  handshake: {
    query: {
      noteId?: string
      userId?: string
      userName?: string
      userColor?: string
    }
  }
  join: (room: string) => void
  leave: (room: string) => void
  to: (room: string) => CollabSocket
  emit: (event: string, ...args: unknown[]) => void
  on: (event: string, handler: (...args: unknown[]) => void) => void
  broadcast: {
    to: (room: string) => {
      emit: (event: string, ...args: unknown[]) => void
    }
  }
}

export async function GET(req: NextRequest) {
  if (io) {
    return new Response('Socket.IO server already running', { status: 200 })
  }

  try {
    // Dynamic import to avoid bundling issues
    const { Server } = await import('socket.io')
    
    // Create Socket.IO server
    io = new Server({
      path: '/api/collab',
      addTrailingSlash: false,
      transports: ['websocket', 'polling'],
      cors: {
        origin: ['http://localhost:3000'],
        methods: ['GET', 'POST'],
      },
    })

    io.on('connection', async (socket) => {
      let { noteId, userId, userName, userColor } = socket.handshake.query

      // Normalize query params to strings
      noteId = Array.isArray(noteId) ? noteId[0] : noteId
      userId = Array.isArray(userId) ? userId[0] : userId
      userName = Array.isArray(userName) ? userName[0] : userName
      userColor = Array.isArray(userColor) ? userColor[0] : userColor

      if (!noteId || !userId) {
        socket.emit('error', { message: 'Missing noteId or userId', code: 'MISSING_PARAMS' })
        return
      }

      // Validate that the note exists
      const note = await getNoteById(noteId)
      if (!note) {
        socket.emit('error', { message: 'Note not found', code: 'NOTE_NOT_FOUND' })
        socket.disconnect()
        return
      }

      const roomId = `note:${noteId}`
      socket.join(roomId)

      // Get or create Yjs document
      let ydoc = activeDocs.get(noteId)
      if (!ydoc) {
        ydoc = new Y.Doc()
        activeDocs.set(noteId, ydoc)

        // Load persisted state if available
        getCollabDocument(noteId).then((doc) => {
          if (doc?.ydocState) {
            const uint8Array = new Uint8Array(doc.ydocState as Buffer)
            Y.applyUpdate(ydoc!, uint8Array)
          }
        })

        // Auto-save document state periodically
        const saveInterval = setInterval(async () => {
          if (ydoc) {
            try {
              const state = Y.encodeStateAsUpdate(ydoc)
              await saveCollabDocument(noteId, state)
            } catch (error) {
              console.error('Auto-save failed:', error)
            }
          }
        }, 5000)

        // Clean up when no more connections
        ydoc.on('destroy', () => {
          clearInterval(saveInterval)
          activeDocs.delete(noteId)
        })
      }

      // Send current document state to new client
      const stateVector = Y.encodeStateAsUpdate(ydoc)
      socket.emit('sync', Buffer.from(stateVector))

      // Handle incoming updates
      socket.on('update', async (update: Uint8Array) => {
        const uint8Update = new Uint8Array(update)
        Y.applyUpdate(ydoc!, uint8Update)

        // Broadcast to other clients in the room
        socket.broadcast.to(roomId).emit('update', update)

        // Save to database
        const state = Y.encodeStateAsUpdate(ydoc!)
        await saveCollabDocument(noteId, state)
      })

      // Handle awareness updates
      socket.on('awareness', async (state: AwarenessState) => {
        await updateCollabSession({
          id: socket.id,
          noteId,
          userId,
          userName: userName || 'Anonymous',
          userColor: userColor || '#6366f1',
          cursor: state.cursor,
        })

        // Broadcast awareness to other clients
        socket.broadcast.to(roomId).emit('awareness', {
          clientId: socket.id,
          state,
        })

        // Send updated users list
        const sessions = await getCollabSessions(noteId)
        io!.to(roomId).emit('users', sessions)
      })

      // Handle disconnect
      socket.on('disconnect', async () => {
        await removeCollabSession(socket.id)
        socket.leave(roomId)

        // Send updated users list
        const sessions = await getCollabSessions(noteId)
        io!.to(roomId).emit('users', sessions)

        // Clean up document if no more clients
        const room = io!.sockets.adapter.rooms.get(roomId)
        if (!room || room.size === 0) {
          if (ydoc) {
            const state = Y.encodeStateAsUpdate(ydoc)
            await saveCollabDocument(noteId, state)
            ydoc.destroy()
            activeDocs.delete(noteId)
          }
        }
      })
    })

    return new Response('Socket.IO server started', { status: 200 })
  } catch (error) {
    console.error('Failed to start Socket.IO server:', error)
    return new Response('Failed to start Socket.IO server', { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  return new Response('Use WebSocket connection', { status: 400 })
}
