'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import * as Y from 'yjs'
import { WebrtcProvider } from 'y-webrtc'
import { TiptapCollabProvider } from '@hocuspocus/provider'
import * as awarenessProtocol from 'y-protocols/awareness'

// User awareness state
export interface UserAwareness {
  id: string
  name: string
  color: string
  cursor?: { anchor: number; head: number } | null
}

export interface CollabState {
  isConnected: boolean
  isSyncing: boolean
  users: UserAwareness[]
  provider: WebrtcProvider | TiptapCollabProvider | null
  error: string | null
}

interface UseYjsCollaborationOptions {
  noteId: string
  userId: string
  userName: string
  userColor?: string
  ydoc: Y.Doc
  onSync?: () => void
  onError?: (error: string) => void
}

const COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // amber
  '#84cc16', // lime
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#d946ef', // fuchsia
  '#f43f5e', // rose
]

function getUserColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return COLORS[Math.abs(hash) % COLORS.length]
}

export function useYjsCollaboration({
  noteId,
  userId,
  userName,
  userColor: providedColor,
  ydoc,
  onSync,
  onError,
}: UseYjsCollaborationOptions): CollabState {
  const [isConnected, setIsConnected] = useState(false)
  const [isSyncing, setIsSyncing] = useState(true)
  const [users, setUsers] = useState<UserAwareness[]>([])
  const [error, setError] = useState<string | null>(null)
  const providerRef = useRef<WebrtcProvider | null>(null)
  const userColor = providedColor || getUserColor(userId)

  useEffect(() => {
    if (!noteId || !ydoc) return

    setIsSyncing(true)
    setError(null)

    // Use WebRTC provider for P2P collaboration
    // This works without a server - users connect directly to each other
    const roomName = `second-brain-${noteId}`
    const provider = new WebrtcProvider(roomName, ydoc, {
      signaling: [
        'wss://signaling.yjs.dev',
        'wss://y-webrtc-signaling-eu.herokuapp.com',
        'wss://y-webrtc-signaling-us.herokuapp.com',
      ],
      password: null,
      awareness: new awarenessProtocol.Awareness(ydoc),
      maxConns: 20,
      filterBcConns: true,
      peerOpts: {},
    })

    providerRef.current = provider

    // Set local awareness state
    provider.awareness.setLocalState({
      user: {
        id: userId,
        name: userName,
        color: userColor,
      },
    })

    // Handle connection status
    const handleStatus = ({ status }: { status: string }) => {
      setIsConnected(status === 'connected')
      if (status === 'connected') {
        setIsSyncing(false)
        onSync?.()
      }
    }

    // Handle awareness changes (other users)
    const handleAwarenessChange = () => {
      const states = Array.from(provider.awareness.getStates().entries())
      const otherUsers = states
        .filter(([id]) => id !== provider.awareness.clientID)
        .map(([_, state]) => {
          const userState = state as { user?: UserAwareness; cursor?: unknown }
          return {
            id: userState.user?.id || 'unknown',
            name: userState.user?.name || 'Anonymous',
            color: userState.user?.color || '#6366f1',
            cursor: userState.cursor as { anchor: number; head: number } | undefined,
          }
        })
      setUsers(otherUsers)
    }

    // Handle sync
    const handleSync = (isSynced: boolean) => {
      setIsSyncing(!isSynced)
      if (isSynced) {
        onSync?.()
      }
    }

    // Handle errors
    const handleError = (err: Error) => {
      console.error('WebRTC provider error:', err)
      setError(err.message)
      onError?.(err.message)
    }

    provider.on('status', handleStatus)
    provider.awareness.on('change', handleAwarenessChange)
    provider.on('synced', handleSync)
    provider.on('error', handleError)

    // Initial connection check
    const checkConnection = setTimeout(() => {
      setIsSyncing(false)
      setIsConnected(true)
    }, 2000)

    return () => {
      clearTimeout(checkConnection)
      provider.off('status', handleStatus)
      provider.awareness.off('change', handleAwarenessChange)
      provider.off('synced', handleSync)
      provider.off('error', handleError)
      provider.destroy()
      providerRef.current = null
    }
  }, [noteId, ydoc, userId, userName, userColor, onSync, onError])

  // Update cursor position
  const updateCursor = useCallback(
    (anchor: number, head: number) => {
      const provider = providerRef.current
      if (provider) {
        provider.awareness.setLocalStateField('cursor', { anchor, head })
      }
    },
    []
  )

  // Update user info
  const updateUser = useCallback(
    (name: string) => {
      const provider = providerRef.current
      if (provider) {
        provider.awareness.setLocalState({
          user: {
            id: userId,
            name,
            color: userColor,
          },
        })
      }
    },
    [userId, userColor]
  )

  return {
    isConnected,
    isSyncing,
    users,
    provider: providerRef.current,
    error,
  }
}

// Hook for HTTP polling-based collaboration (fallback)
export function useHttpCollaboration({
  noteId,
  userId,
  userName,
  userColor: providedColor,
  ydoc,
}: UseYjsCollaborationOptions): CollabState & { updateCursor: (anchor: number, head: number) => void } {
  const [isConnected, setIsConnected] = useState(false)
  const [isSyncing, setIsSyncing] = useState(true)
  const [users, setUsers] = useState<UserAwareness[]>([])
  const [error, setError] = useState<string | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const userColor = providedColor || getUserColor(userId)
  const versionRef = useRef(0)

  useEffect(() => {
    if (!noteId || !ydoc) return

    const loadDocument = async () => {
      try {
        setIsSyncing(true)
        
        // Load existing document from server
        const response = await fetch(`/api/collab/sync?noteId=${noteId}`)
        if (response.ok) {
          const data = await response.json()
          
          if (data.ydocState) {
            const state = Uint8Array.from(Buffer.from(data.ydocState, 'base64'))
            Y.applyUpdate(ydoc, state)
          }
          
          if (data.users) {
            setUsers(data.users)
          }
        }
        
        setIsConnected(true)
        setIsSyncing(false)
      } catch (err) {
        console.error('Failed to load document:', err)
        setError(err instanceof Error ? err.message : 'Failed to load')
        setIsSyncing(false)
      }
    }

    loadDocument()

    // Set up polling for updates
    intervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(
          `/api/collab/sync?noteId=${noteId}&version=${versionRef.current}`
        )
        if (response.ok) {
          const data = await response.json()
          
          if (data.updates?.length > 0) {
            data.updates.forEach((update: string) => {
              const updateBuffer = Uint8Array.from(Buffer.from(update, 'base64'))
              Y.applyUpdate(ydoc, updateBuffer)
            })
            versionRef.current = data.version
          }
          
          if (data.users) {
            setUsers(data.users)
          }
        }
      } catch (err) {
        console.error('Polling error:', err)
      }
    }, 2000)

    // Handle local changes
    const updateHandler = async (update: Uint8Array, origin: unknown) => {
      if (origin !== 'remote') {
        try {
          const base64Update = Buffer.from(update).toString('base64')
          await fetch('/api/collab/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              noteId,
              update: base64Update,
            }),
          })
        } catch (err) {
          console.error('Failed to send update:', err)
        }
      }
    }

    ydoc.on('update', updateHandler)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      ydoc.off('update', updateHandler)
    }
  }, [noteId, ydoc])

  // Update cursor position
  const updateCursor = useCallback(
    async (anchor: number, head: number) => {
      try {
        await fetch('/api/collab/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            noteId,
            userId,
            userName,
            userColor,
            cursor: { anchor, head },
          }),
        })
      } catch (err) {
        console.error('Failed to update cursor:', err)
      }
    },
    [noteId, userId, userName, userColor]
  )

  return {
    isConnected,
    isSyncing,
    users,
    provider: null,
    error,
    updateCursor,
  }
}
