'use server'

import { db } from '@/lib/db/index'
import { syncState, notes } from '@/lib/db/schema'
import { eq, and, desc, sql } from 'drizzle-orm'
import crypto from 'crypto'

// Conflict data structure
export interface ConflictData {
  localVersion: {
    title: string
    content: string
    updatedAt: string
  }
  notionVersion: {
    title: string
    content: string
    updatedAt: string
  }
  detectedAt: string
}

// Conflict record with note info
export interface ConflictRecord {
  id: string
  localId: string
  notionId: string
  noteTitle: string
  conflictData: ConflictData
}

/**
 * Get all pending conflicts
 */
export async function getPendingConflicts(): Promise<ConflictRecord[]> {
  const conflicts = await db
    .select()
    .from(syncState)
    .where(eq(syncState.syncStatus, 'conflict'))
    .orderBy(desc(syncState.localUpdatedAt))
    .all()

  const result: ConflictRecord[] = []

  for (const conflict of conflicts) {
    // Get the note title
    const note = conflict.localId
      ? await db.select({ title: notes.title }).from(notes).where(eq(notes.id, conflict.localId)).get()
      : null

    if (conflict.conflictData) {
      try {
        const conflictData = JSON.parse(conflict.conflictData) as ConflictData
        result.push({
          id: conflict.id,
          localId: conflict.localId,
          notionId: conflict.notionId || '',
          noteTitle: note?.title || 'Untitled Note',
          conflictData,
        })
      } catch {
        // Skip invalid conflict data
      }
    }
  }

  return result
}

/**
 * Get conflict count for badge
 */
export async function getConflictCount(): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(syncState)
    .where(eq(syncState.syncStatus, 'conflict'))
    .get()

  return result?.count as number || 0
}

/**
 * Mark a note as having a conflict
 */
export async function markConflict(
  localId: string,
  notionId: string,
  localVersion: { title: string; content: string; updatedAt: Date },
  notionVersion: { title: string; content: string; updatedAt: Date }
): Promise<void> {
  const existing = await db
    .select()
    .from(syncState)
    .where(and(eq(syncState.localId, localId), eq(syncState.entityType, 'note')))
    .get()

  const conflictData: ConflictData = {
    localVersion: {
      title: localVersion.title,
      content: localVersion.content,
      updatedAt: localVersion.updatedAt.toISOString(),
    },
    notionVersion: {
      title: notionVersion.title,
      content: notionVersion.content,
      updatedAt: notionVersion.updatedAt.toISOString(),
    },
    detectedAt: new Date().toISOString(),
  }

  if (existing) {
    await db
      .update(syncState)
      .set({
        syncStatus: 'conflict',
        conflictData: JSON.stringify(conflictData),
        notionUpdatedAt: notionVersion.updatedAt,
      })
      .where(eq(syncState.id, existing.id))
      .run()
  } else {
    await db
      .insert(syncState)
      .values({
        id: crypto.randomUUID(),
        entityType: 'note',
        localId,
        notionId,
        localUpdatedAt: localVersion.updatedAt,
        notionUpdatedAt: notionVersion.updatedAt,
        syncStatus: 'conflict',
        conflictData: JSON.stringify(conflictData),
        lastSyncAt: new Date(),
      })
      .run()
  }
}

/**
 * Resolve conflict by keeping local version
 */
export async function resolveConflictKeepLocal(conflictId: string): Promise<boolean> {
  const conflict = await db
    .select()
    .from(syncState)
    .where(eq(syncState.id, conflictId))
    .get()

  if (!conflict) return false

  await db
    .update(syncState)
    .set({
      syncStatus: 'pending',
      conflictData: null,
      localUpdatedAt: new Date(),
      lastSyncAt: new Date(),
    })
    .where(eq(syncState.id, conflictId))
    .run()

  return true
}

/**
 * Resolve conflict by keeping Notion version
 */
export async function resolveConflictKeepNotion(
  conflictId: string,
  notionData: { title: string; content: string }
): Promise<boolean> {
  const conflict = await db
    .select()
    .from(syncState)
    .where(eq(syncState.id, conflictId))
    .get()

  if (!conflict || !conflict.localId) return false

  // Update the note with Notion version
  await db
    .update(notes)
    .set({
      title: notionData.title,
      content: notionData.content,
      updatedAt: new Date(),
    })
    .where(eq(notes.id, conflict.localId))
    .run()

  // Clear conflict status
  await db
    .update(syncState)
    .set({
      syncStatus: 'synced',
      conflictData: null,
      localUpdatedAt: new Date(),
      notionUpdatedAt: new Date(),
      lastSyncAt: new Date(),
    })
    .where(eq(syncState.id, conflictId))
    .run()

  return true
}

/**
 * Resolve conflict with merged content
 */
export async function resolveConflictWithMerge(
  conflictId: string,
  mergedData: { title: string; content: string }
): Promise<boolean> {
  const conflict = await db
    .select()
    .from(syncState)
    .where(eq(syncState.id, conflictId))
    .get()

  if (!conflict || !conflict.localId) return false

  // Update the note with merged version
  await db
    .update(notes)
    .set({
      title: mergedData.title,
      content: mergedData.content,
      updatedAt: new Date(),
    })
    .where(eq(notes.id, conflict.localId))
    .run()

  // Clear conflict status
  await db
    .update(syncState)
    .set({
      syncStatus: 'pending',
      conflictData: null,
      localUpdatedAt: new Date(),
      lastSyncAt: new Date(),
    })
    .where(eq(syncState.id, conflictId))
    .run()

  return true
}

/**
 * Clear all conflicts (use with caution)
 */
export async function clearAllConflicts(): Promise<number> {
  const result = await db
    .update(syncState)
    .set({
      syncStatus: 'synced',
      conflictData: null,
    })
    .where(eq(syncState.syncStatus, 'conflict'))
    .run()

  return result.changes
}
