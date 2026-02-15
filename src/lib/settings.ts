import { db, sqlite } from '@/lib/db'
import { settings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { encrypt, decrypt } from '@/lib/crypto'

// Well-known setting keys
export const SETTING_KEYS = {
  NOTION_TOKEN: 'notion_token',
  NOTION_WORKSPACE_ID: 'notion_workspace_id',
  NOTION_WORKSPACE_NAME: 'notion_workspace_name',
  // Google Drive
  GOOGLE_DRIVE_TOKEN: 'google_drive_token',
  GOOGLE_DRIVE_REFRESH_TOKEN: 'google_drive_refresh_token',
  GOOGLE_DRIVE_FOLDER_ID: 'google_drive_folder_id',
  // Obsidian
  OBSIDIAN_VAULT_PATH: 'obsidian_vault_path',
  // Sync Backend Selection
  SYNC_BACKEND: 'sync_backend',
} as const

// Ensure the settings table exists (idempotent, runs once per process).
// This avoids requiring a migration step just for this table.
let tableEnsured = false
function ensureTable(): void {
  if (tableEnsured) return
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      iv TEXT NOT NULL,
      tag TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `)
  tableEnsured = true
}

/**
 * Retrieve and decrypt a setting. Returns null if not found.
 */
export async function getSetting(key: string): Promise<string | null> {
  ensureTable()
  const row = db
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .get()

  if (!row) return null

  try {
    return decrypt(row.value, row.iv, row.tag)
  } catch (error) {
    console.error(`[settings] Failed to decrypt key="${key}":`, error)
    return null
  }
}

/**
 * Encrypt and upsert a setting.
 */
export async function setSetting(key: string, value: string): Promise<void> {
  ensureTable()
  const encrypted = encrypt(value)
  const now = new Date()

  const result = db
    .update(settings)
    .set({
      value: encrypted.value,
      iv: encrypted.iv,
      tag: encrypted.tag,
      updatedAt: now,
    })
    .where(eq(settings.key, key))
    .run()

  if (result.changes === 0) {
    db.insert(settings)
      .values({
        key,
        value: encrypted.value,
        iv: encrypted.iv,
        tag: encrypted.tag,
        updatedAt: now,
      })
      .run()
  }
}

/**
 * Delete a setting. No-op if key doesn't exist.
 */
export async function deleteSetting(key: string): Promise<void> {
  ensureTable()
  db.delete(settings).where(eq(settings.key, key)).run()
}
