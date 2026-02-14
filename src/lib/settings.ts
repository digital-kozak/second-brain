import { db } from './index'
import { settings } from './schema'
import { eq } from 'drizzle-orm'
import { encrypt, decrypt } from '../crypto'

/**
 * Get a setting value by key.
 * Returns null if the key doesn't exist.
 * Automatically decrypts the value.
 */
export async function getSetting(key: string): Promise<string | null> {
  try {
    const row = await db
      .select()
      .from(settings)
      .where(eq(settings.key, key))
      .get()
    
    if (!row) {
      return null
    }
    
    return decrypt(row.value, row.iv, row.tag)
  } catch (error) {
    console.error(`Failed to get setting "${key}":`, error)
    throw new Error(
      `Failed to retrieve setting "${key}". ` +
      'This may be due to an incorrect encryption key. ' +
      'Ensure NOTION_TOKEN_ENCRYPTION_KEY matches the key used to encrypt this value.'
    )
  }
}

/**
 * Set a setting value by key.
 * Automatically encrypts the value before storage.
 * Creates a new entry if the key doesn't exist, updates otherwise.
 */
export async function setSetting(key: string, value: string): Promise<void> {
  try {
    const encrypted = encrypt(value)
    const now = new Date()
    
    // Check if key already exists
    const existing = await db
      .select()
      .from(settings)
      .where(eq(settings.key, key))
      .get()
    
    if (existing) {
      // Update existing
      await db
        .update(settings)
        .set({
          value: encrypted.value,
          iv: encrypted.iv,
          tag: encrypted.tag,
          updatedAt: now,
        })
        .where(eq(settings.key, key))
    } else {
      // Insert new
      await db.insert(settings).values({
        key,
        value: encrypted.value,
        iv: encrypted.iv,
        tag: encrypted.tag,
        updatedAt: now,
      })
    }
  } catch (error) {
    console.error(`Failed to set setting "${key}":`, error)
    throw new Error(`Failed to store setting "${key}": ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Delete a setting by key.
 * Silently succeeds if the key doesn't exist.
 */
export async function deleteSetting(key: string): Promise<void> {
  try {
    await db.delete(settings).where(eq(settings.key, key))
  } catch (error) {
    console.error(`Failed to delete setting "${key}":`, error)
    throw new Error(`Failed to delete setting "${key}": ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Check if a setting exists.
 */
export async function hasSetting(key: string): Promise<boolean> {
  try {
    const row = await db
      .select({ key: settings.key })
      .from(settings)
      .where(eq(settings.key, key))
      .get()
    
    return !!row
  } catch (error) {
    console.error(`Failed to check setting "${key}":`, error)
    return false
  }
}

// Constants for setting keys
export const SETTING_KEYS = {
  NOTION_TOKEN: 'notion_token',
  NOTION_TOKEN_EXPIRES_AT: 'notion_token_expires_at',
  NOTION_WORKSPACE_ID: 'notion_workspace_id',
  NOTION_WORKSPACE_NAME: 'notion_workspace_name',
  NOTION_WORKSPACE_ICON: 'notion_workspace_icon',
} as const