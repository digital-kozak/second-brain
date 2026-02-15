/**
 * Sync Manager
 * Unified interface for managing all sync backends
 */

'use server'

import { getSetting, setSetting } from '@/lib/settings'
import type {
  SyncBackendType,
  SyncConfig,
  SyncResult,
  BackendMetadata,
} from './interface'
import { BACKEND_METADATA, SYNC_SETTING_KEYS } from './interface'

// Import backend-specific functions
import {
  checkNotionConnection,
  disconnectNotion,
  syncAllToNotion,
  syncAllFromNotion,
  initiateNotionAuth,
  syncSingleNote as syncSingleNoteToNotion,
} from '@/lib/notion/auth'

import {
  checkGoogleDriveConnection,
  disconnectGoogleDrive,
  syncAllToGoogleDrive,
  syncNotesFromGoogleDrive,
  getGoogleAuthUrl,
  exchangeGoogleCode,
  initGoogleDriveClient,
  syncNoteToGoogleDrive,
} from './google-drive'

import {
  isObsidianConnected,
  disconnectObsidian,
  syncAllToObsidian,
  syncNotesFromObsidian,
  setObsidianVaultPath,
  getObsidianVaultPath,
  syncNoteToObsidian,
} from './obsidian'

import type { Note } from '@/lib/db/actions'

/**
 * Get the currently configured sync backend
 */
export async function getCurrentBackend(): Promise<SyncBackendType> {
  const backend = await getSetting(SYNC_SETTING_KEYS.BACKEND)
  return (backend as SyncBackendType) || 'none'
}

/**
 * Set the active sync backend
 */
export async function setCurrentBackend(backend: SyncBackendType): Promise<void> {
  await setSetting(SYNC_SETTING_KEYS.BACKEND, backend)
}

/**
 * Get metadata for all available backends
 */
export async function getAvailableBackends(): Promise<BackendMetadata[]> {
  return Object.values(BACKEND_METADATA)
}

/**
 * Get metadata for a specific backend
 */
export async function getBackendMetadata(type: SyncBackendType): Promise<BackendMetadata> {
  return BACKEND_METADATA[type]
}

/**
 * Check connection status for the current backend
 */
export async function checkCurrentBackendConnection(): Promise<{
  backend: SyncBackendType
  connected: boolean
}> {
  const backend = await getCurrentBackend()

  switch (backend) {
    case 'notion':
      return { backend, connected: await checkNotionConnection() }
    case 'google-drive':
      return { backend, connected: await checkGoogleDriveConnection() }
    case 'obsidian':
      return { backend, connected: await isObsidianConnected() }
    case 'none':
    default:
      return { backend, connected: true } // "none" is always "connected"
  }
}

/**
 * Check connection for a specific backend
 */
export async function checkBackendConnection(backend: SyncBackendType): Promise<boolean> {
  switch (backend) {
    case 'notion':
      return checkNotionConnection()
    case 'google-drive':
      return checkGoogleDriveConnection()
    case 'obsidian':
      return isObsidianConnected()
    case 'none':
    default:
      return true
  }
}

/**
 * Disconnect the current backend
 */
export async function disconnectCurrentBackend(): Promise<void> {
  const backend = await getCurrentBackend()

  switch (backend) {
    case 'notion':
      await disconnectNotion()
      break
    case 'google-drive':
      await disconnectGoogleDrive()
      break
    case 'obsidian':
      await disconnectObsidian()
      break
  }

  // Reset to 'none'
  await setCurrentBackend('none')
}

/**
 * Disconnect a specific backend without changing the current backend
 */
export async function disconnectBackend(backend: SyncBackendType): Promise<void> {
  switch (backend) {
    case 'notion':
      await disconnectNotion()
      break
    case 'google-drive':
      await disconnectGoogleDrive()
      break
    case 'obsidian':
      await disconnectObsidian()
      break
  }
}

/**
 * Sync all notes to the current backend
 */
export async function syncAllToCurrentBackend(): Promise<SyncResult> {
  const backend = await getCurrentBackend()

  switch (backend) {
    case 'notion': {
      const notionResult = await syncAllToNotion()
      return {
        success: notionResult.failed === 0,
        failed: notionResult.failed,
        errors: notionResult.errors,
      }
    }
    case 'google-drive':
      return syncAllToGoogleDrive()
    case 'obsidian':
      return syncAllToObsidian()
    case 'none':
    default:
      return {
        success: false,
        errors: ['No sync backend configured'],
      }
  }
}

/**
 * Sync all notes from the current backend
 */
export async function syncAllFromCurrentBackend(): Promise<SyncResult> {
  const backend = await getCurrentBackend()

  switch (backend) {
    case 'notion': {
      const notionResult = await syncAllFromNotion()
      return {
        success: notionResult.errors.length === 0,
        imported: notionResult.imported,
        updated: notionResult.updated,
        skipped: notionResult.skipped,
        errors: notionResult.errors,
      }
    }
    case 'google-drive':
      return syncNotesFromGoogleDrive()
    case 'obsidian':
      return syncNotesFromObsidian()
    case 'none':
    default:
      return {
        success: false,
        errors: ['No sync backend configured'],
      }
  }
}

/**
 * Sync a single note to the current backend
 */
export async function syncNoteToCurrentBackend(note: Note): Promise<{ success: boolean; remoteId?: string; error?: string }> {
  const backend = await getCurrentBackend()

  switch (backend) {
    case 'notion': {
      const result = await syncSingleNoteToNotion(note.id)
      if (typeof result === 'string') {
        return { success: true, remoteId: result }
      }
      return { success: false, error: 'Sync failed' }
    }
    case 'google-drive': {
      const fileId = await syncNoteToGoogleDrive(note)
      return fileId ? { success: true, remoteId: fileId } : { success: false, error: 'Sync failed' }
    }
    case 'obsidian': {
      const filePath = await syncNoteToObsidian(note)
      return filePath ? { success: true, remoteId: filePath } : { success: false, error: 'Sync failed' }
    }
    case 'none':
    default:
      return { success: false, error: 'No backend configured' }
  }
}

/**
 * Get sync configuration
 */
export async function getSyncConfig(): Promise<SyncConfig> {
  const backend = await getCurrentBackend()

  const config: SyncConfig = {
    backend,
    autoSync: true, // Default
    syncInterval: 5 * 60 * 1000, // 5 minutes default
  }

  if (backend === 'obsidian') {
    config.obsidian = {
      vaultPath: await getObsidianVaultPath() || '',
    }
  }

  return config
}

// Re-export backend-specific setup functions
export {
  // Notion
  initiateNotionAuth,
  // Google Drive
  getGoogleAuthUrl,
  exchangeGoogleCode,
  initGoogleDriveClient,
  // Obsidian
  setObsidianVaultPath,
  getObsidianVaultPath,
  isObsidianConnected,
  disconnectObsidian,
}

// Re-export types
export type { SyncBackendType, SyncConfig, SyncResult, BackendMetadata }
