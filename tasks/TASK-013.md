# TASK-013: Token Persistence

## Status: Ready for Development

## Priority: P1
## Category: Backend/Security
## Assigned: TBD

---

## Description

Currently, Notion OAuth tokens are stored only in memory (`process.env.NOTION_TOKEN`), which means:
1. Token is lost on server restart
2. Token doesn't persist across serverless invocations
3. User must re-authenticate after each deploy

This task implements secure, persistent token storage using encrypted SQLite.

## Acceptance Criteria

- [ ] Create `settings` table in SQLite for key-value storage
- [ ] Encrypt tokens at rest using AES-256-GCM
- [ ] Store encryption key in environment variable (NOT_TOKEN_ENCRYPTION_KEY)
- [ ] Implement `getSetting()` and `setSetting()` functions
- [ ] Update `initNotionClient()` to use persisted token
- [ ] Update OAuth callback to persist token
- [ ] Handle token refresh (if expired)

## Technical Details

### Database Schema Addition

```typescript
// src/lib/db/schema.ts
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(), // encrypted
  iv: text('iv').notNull(),       // initialization vector
  tag: text('tag').notNull(),     // auth tag for GCM
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
})
```

### Encryption Helper

```typescript
// src/lib/crypto.ts
import crypto from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const KEY = process.env.NOTION_TOKEN_ENCRYPTION_KEY!

export function encrypt(text: string): { value: string; iv: string; tag: string } {
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(KEY, 'hex'), iv)
  
  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  
  return {
    value: encrypted,
    iv: iv.toString('hex'),
    tag: cipher.getAuthTag().toString('hex'),
  }
}

export function decrypt(value: string, iv: string, tag: string): string {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    Buffer.from(KEY, 'hex'),
    Buffer.from(iv, 'hex')
  )
  decipher.setAuthTag(Buffer.from(tag, 'hex'))
  
  let decrypted = decipher.update(value, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  
  return decrypted
}
```

### Settings API

```typescript
// src/lib/settings.ts
export async function getSetting(key: string): Promise<string | null>
export async function setSetting(key: string, value: string): Promise<void>
export async function deleteSetting(key: string): Promise<void>
```

## Security Considerations

1. **Encryption Key:** Must be 32 bytes (64 hex chars)
2. **Key Generation:** `crypto.randomBytes(32).toString('hex')`
3. **Storage:** Key only in environment, never in code or DB
4. **Backup Warning:** Document that losing key = losing tokens

## Environment Variables

```bash
# Add to .env.local
NOTION_TOKEN_ENCRYPTION_KEY=64charhexstringhere...  # 32 bytes = 64 hex chars
```

## Testing Steps

1. Set encryption key in .env.local
2. Connect to Notion (OAuth flow)
3. Restart dev server
4. Verify still connected (token persisted)
5. Check database has encrypted token

## Related

- Depends on: TASK-011
- Blocks: TASK-015 (background sync needs persistent token)

## Estimated Effort

1-2 hours
