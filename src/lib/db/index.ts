import { drizzle } from 'drizzle-orm/better-sqlite3'
import Database from 'better-sqlite3'
import * as schema from './schema'
import path from 'path'
import fs from 'fs'

// Resolve DB path - handle both relative and file: prefixed paths
let DB_PATH = process.env.DATABASE_URL || './data/second-brain.db'

// Remove file: prefix if present (common in DATABASE_URL formats)
if (DB_PATH.startsWith('file:')) {
  DB_PATH = DB_PATH.slice(5)
}

// If path is relative, resolve from project root
if (!path.isAbsolute(DB_PATH)) {
  DB_PATH = path.join(process.cwd(), DB_PATH)
}

console.log('[DB] Connecting to:', DB_PATH)

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH)
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
  console.log('[DB] Created data directory:', dataDir)
}

const sqlite = new Database(DB_PATH)

// Enable WAL mode for better concurrent read performance
sqlite.pragma('journal_mode = WAL')
// Enable foreign keys
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })
export { sqlite }
