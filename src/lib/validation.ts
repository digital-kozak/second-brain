import { z } from 'zod'

// Note schemas
export const noteSchema = z.object({
  title: z.string().max(200, 'Title must be 200 characters or less'),
  content: z.string(),
})

export const noteUpdateSchema = z.object({
  title: z.string().max(200, 'Title must be 200 characters or less').optional(),
  content: z.string().optional(),
})

// Chat message schema
export const chatMessageSchema = z.object({
  message: z.string().min(1, 'Message is required'),
})

// Backup restore schema
export const backupRestoreSchema = z.object({
  backupPath: z.string().min(1, 'Backup path is required'),
})

// Obsidian vault path schema
export const obsidianVaultSchema = z.object({
  vaultPath: z.string().min(1, 'Vault path is required'),
})

// Collaboration sync schema
export const collabSyncSchema = z.object({
  noteId: z.string().min(1, 'Note ID is required'),
  update: z.string().optional(),
  content: z.string().optional(),
})

// Export types for use in API routes
export type NoteInput = z.infer<typeof noteSchema>
export type NoteUpdateInput = z.infer<typeof noteUpdateSchema>
export type ChatMessageInput = z.infer<typeof chatMessageSchema>
export type BackupRestoreInput = z.infer<typeof backupRestoreSchema>
export type ObsidianVaultInput = z.infer<typeof obsidianVaultSchema>
export type CollabSyncInput = z.infer<typeof collabSyncSchema>
