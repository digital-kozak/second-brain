import { sqliteTable, text, integer, real, blob, index } from 'drizzle-orm/sqlite-core'

// NOTES - core content
export const notes = sqliteTable('notes', {
  id: text('id').primaryKey(),           // UUID
  notionId: text('notion_id').unique(),   // Notion page ID for sync
  title: text('title').notNull(),
  content: text('content').notNull(),     // TipTap JSON or HTML
  contentPlain: text('content_plain'),    // Plain text for FTS
  type: text('type').notNull().default('note'),  // note, journal, concept
  tags: text('tags'),                     // JSON array of tags
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  // Indexes for frequently queried columns
  titleIdx: index('notes_title_idx').on(table.title),
  typeIdx: index('notes_type_idx').on(table.type),
  tagsIdx: index('notes_tags_idx').on(table.tags),
}))

// NOTE_LINKS - wiki-links and transclusions
export const noteLinks = sqliteTable('note_links', {
  id: text('id').primaryKey(),
  sourceId: text('source_id').references(() => notes.id, { onDelete: 'cascade' }),
  targetId: text('target_id').references(() => notes.id, { onDelete: 'cascade' }),
  linkType: text('link_type').notNull(),  // 'wiki', 'transclusion', 'block'
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  // Indexes for graph queries
  sourceIdIdx: index('note_links_source_id_idx').on(table.sourceId),
  targetIdIdx: index('note_links_target_id_idx').on(table.targetId),
}))

// EMBEDDINGS - vector storage for similarity search
export const embeddings = sqliteTable('embeddings', {
  noteId: text('note_id').references(() => notes.id, { onDelete: 'cascade' }).primaryKey(),
  vector: blob('vector'),                 // Float32Array serialized
  model: text('model').notNull(),         // e.g., 'nomic-embed-text'
  dimensions: integer('dimensions').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }),
}, (table) => ({
  // Index for RAG queries
  noteIdIdx: index('embeddings_note_id_idx').on(table.noteId),
}))

// SYNC_STATE - bidirectional sync tracking
export const syncState = sqliteTable('sync_state', {
  id: text('id').primaryKey(),
  entityType: text('entity_type').notNull(),  // 'note', 'task', etc.
  localId: text('local_id').notNull(),
  notionId: text('notion_id'),
  localUpdatedAt: integer('local_updated_at', { mode: 'timestamp' }),
  notionUpdatedAt: integer('notion_updated_at', { mode: 'timestamp' }),
  syncStatus: text('sync_status').notNull().default('pending'),  // pending, synced, conflict, failed
  conflictData: text('conflict_data'),    // JSON with conflict details
  lastSyncAt: integer('last_sync_at', { mode: 'timestamp' }),
})

// JOBS - SQLite-backed agent job queue
export const jobs = sqliteTable('jobs', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  payload: text('payload').notNull(),     // JSON
  status: text('status').notNull().default('pending'),
  priority: integer('priority').default(0),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  scheduledAt: integer('scheduled_at', { mode: 'timestamp' }),
  startedAt: integer('started_at', { mode: 'timestamp' }),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  error: text('error'),
  entityId: text('entity_id'),           // For entity locking
  agentId: text('agent_id'),
})

// USAGE_LOGS - LLM token tracking
export const usageLogs = sqliteTable('usage_logs', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull(),
  taskId: text('task_id'),
  provider: text('provider').notNull(),
  promptTokens: integer('prompt_tokens').notNull(),
  completionTokens: integer('completion_tokens').notNull(),
  totalTokens: integer('total_tokens').notNull(),
  costUsd: real('cost_usd').notNull(),
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull(),
})

// SETTINGS - Encrypted key-value storage for sensitive data (e.g., OAuth tokens)
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(), // encrypted value
  iv: text('iv').notNull(),       // initialization vector for AES-GCM
  tag: text('tag').notNull(),     // authentication tag for AES-GCM
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

// COLLAB_DOCUMENTS - Yjs document state for real-time collaboration
export const collabDocuments = sqliteTable('collab_documents', {
  noteId: text('note_id').references(() => notes.id, { onDelete: 'cascade' }).primaryKey(),
  ydocState: blob('ydoc_state').notNull(),  // Yjs document state as Uint8Array
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

// COLLAB_SESSIONS - Active collaboration sessions for awareness
export const collabSessions = sqliteTable('collab_sessions', {
  id: text('id').primaryKey(),
  noteId: text('note_id').references(() => notes.id, { onDelete: 'cascade' }).notNull(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  userColor: text('user_color').notNull(),
  cursor: text('cursor'),  // JSON with cursor position
  lastSeenAt: integer('last_seen_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  // Index for cleanup queries
  lastSeenAtIdx: index('collab_sessions_last_seen_at_idx').on(table.lastSeenAt),
}))