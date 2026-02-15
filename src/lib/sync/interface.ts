/**
 * Unified Sync Interface
 * Common interface for all sync backends (Notion, Google Drive, Obsidian, etc.)
 */

import type { Note } from '@/lib/db/actions'

// Sync backend types
export type SyncBackendType = 'none' | 'notion' | 'google-drive' | 'obsidian'

// Sync operation result
export interface SyncResult {
  success: boolean
  imported?: number
  updated?: number
  skipped?: number
  failed?: number
  errors: string[]
  message?: string
}

// Sync status for a single entity
export interface EntitySyncStatus {
  localId: string
  remoteId: string | null
  status: 'synced' | 'pending' | 'conflict' | 'failed'
  lastSyncAt: Date | null
  hasConflict: boolean
}

// Conflict data structure
export interface ConflictData {
  localVersion: {
    title: string
    content: string
    updatedAt: string
  }
  remoteVersion: {
    title: string
    content: string
    updatedAt: string
  }
  detectedAt: string
}

// Sync configuration
export interface SyncConfig {
  backend: SyncBackendType
  autoSync: boolean
  syncInterval: number // milliseconds
  // Backend-specific configs
  googleDrive?: {
    folderId?: string
    folderName?: string
  }
  obsidian?: {
    vaultPath: string
  }
  notion?: {
    databaseId?: string
  }
}

// Unified sync backend interface
export interface SyncBackend {
  readonly type: SyncBackendType
  readonly name: string
  readonly icon: string

  // Connection management
  isConnected(): Promise<boolean>
  connect(): Promise<{ success: boolean; error?: string }>
  disconnect(): Promise<void>

  // Core sync operations
  syncToRemote(note: Note): Promise<string | null> // Returns remote ID
  syncFromRemote(): Promise<SyncResult>
  syncNoteFromRemote(remoteId: string): Promise<Note | null>

  // Batch operations
  syncAllToRemote(): Promise<SyncResult>
  syncAllFromRemote(): Promise<SyncResult>

  // Conflict resolution
  resolveConflict(
    localId: string,
    strategy: 'keep-local' | 'keep-remote' | 'merge',
    mergedContent?: { title: string; content: string }
  ): Promise<boolean>

  // Status
  getSyncStatus(): Promise<EntitySyncStatus[]>
  getPendingConflicts(): Promise<ConflictRecord[]>
}

// Conflict record with note info
export interface ConflictRecord {
  id: string
  localId: string
  remoteId: string
  noteTitle: string
  conflictData: ConflictData
}

// Backend metadata for UI
export interface BackendMetadata {
  type: SyncBackendType
  name: string
  description: string
  icon: string
  requiresOAuth: boolean
  requiresLocalPath: boolean
  supportsTwoWaySync: boolean
  setupInstructions: string[]
}

// Export backend metadata
export const BACKEND_METADATA: Record<SyncBackendType, BackendMetadata> = {
  'none': {
    type: 'none',
    name: 'No Sync',
    description: 'Keep notes local only',
    icon: 'Offline',
    requiresOAuth: false,
    requiresLocalPath: false,
    supportsTwoWaySync: false,
    setupInstructions: [],
  },
  'notion': {
    type: 'notion',
    name: 'Notion',
    description: 'Sync with Notion workspace',
    icon: 'Notion',
    requiresOAuth: true,
    requiresLocalPath: false,
    supportsTwoWaySync: true,
    setupInstructions: [
      'Create a Notion integration at notion.so/my-integrations',
      'Add the integration to your database',
      'Connect and authorize access',
    ],
  },
  'google-drive': {
    type: 'google-drive',
    name: 'Google Drive',
    description: 'Sync as Markdown files in Google Drive',
    icon: 'GoogleDrive',
    requiresOAuth: true,
    requiresLocalPath: false,
    supportsTwoWaySync: true,
    setupInstructions: [
      'Create a project at console.cloud.google.com',
      'Enable Google Drive API',
      'Create OAuth 2.0 credentials',
      'Add credentials to .env.local',
      'Connect and authorize access',
    ],
  },
  'obsidian': {
    type: 'obsidian',
    name: 'Obsidian',
    description: 'Sync with local Obsidian vault',
    icon: 'Obsidian',
    requiresOAuth: false,
    requiresLocalPath: true,
    supportsTwoWaySync: true,
    setupInstructions: [
      'Select your Obsidian vault folder',
      'Notes will sync as Markdown files',
      'Supports Obsidian wiki-links and tags',
    ],
  },
}

// Setting keys for sync backends
export const SYNC_SETTING_KEYS = {
  BACKEND: 'sync_backend',
  GOOGLE_DRIVE_TOKEN: 'google_drive_token',
  GOOGLE_DRIVE_REFRESH_TOKEN: 'google_drive_refresh_token',
  GOOGLE_DRIVE_FOLDER_ID: 'google_drive_folder_id',
  OBSIDIAN_VAULT_PATH: 'obsidian_vault_path',
  NOTION_TOKEN: 'notion_token',
  NOTION_DATABASE_ID: 'notion_database_id',
} as const
