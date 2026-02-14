#!/usr/bin/env npx tsx
/**
 * Generate a 256-bit encryption key for NOTION_TOKEN_ENCRYPTION_KEY.
 *
 * Usage:  npx tsx scripts/generate-encryption-key.ts
 *
 * Then add to .env.local:
 *   NOTION_TOKEN_ENCRYPTION_KEY=<key>
 *
 * ⚠️  Keep this key safe. Losing it = losing all encrypted tokens.
 *     You will need to re-authenticate with Notion if the key is lost.
 */
import { randomBytes } from 'crypto'

const key = randomBytes(32).toString('hex')
console.log(`NOTION_TOKEN_ENCRYPTION_KEY=${key}`)
