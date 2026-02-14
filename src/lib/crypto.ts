import crypto from 'crypto'

const ALGORITHM = 'aes-256-gcm'

/**
 * Get encryption key from environment variable.
 * Key must be 32 bytes (64 hex characters).
 * 
 * SECURITY WARNING: Never store this key in code or database.
 * Losing this key means losing access to all encrypted tokens.
 */
function getEncryptionKey(): Buffer {
  const key = process.env.NOTION_TOKEN_ENCRYPTION_KEY
  
  if (!key) {
    throw new Error(
      'NOTION_TOKEN_ENCRYPTION_KEY is not set. ' +
      'Generate a key with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))" ' +
      'and add it to your .env.local file.'
    )
  }
  
  if (key.length !== 64) {
    throw new Error(
      `NOTION_TOKEN_ENCRYPTION_KEY must be 64 hex characters (32 bytes). ` +
      `Current length: ${key.length}. ` +
      `Generate a new key with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"`
    )
  }
  
  try {
    return Buffer.from(key, 'hex')
  } catch {
    throw new Error('NOTION_TOKEN_ENCRYPTION_KEY is not valid hex')
  }
}

/**
 * Encrypt text using AES-256-GCM.
 * Returns encrypted value along with IV and auth tag needed for decryption.
 */
export function encrypt(text: string): { value: string; iv: string; tag: string } {
  const key = getEncryptionKey()
  const iv = crypto.randomBytes(16)
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  
  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  
  return {
    value: encrypted,
    iv: iv.toString('hex'),
    tag: cipher.getAuthTag().toString('hex'),
  }
}

/**
 * Decrypt text using AES-256-GCM.
 * Requires the encrypted value, IV, and auth tag from encryption.
 */
export function decrypt(value: string, iv: string, tag: string): string {
  const key = getEncryptionKey()
  
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(iv, 'hex')
  )
  
  decipher.setAuthTag(Buffer.from(tag, 'hex'))
  
  let decrypted = decipher.update(value, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  
  return decrypted
}

/**
 * Generate a new encryption key.
 * Use this to create a key for your .env.local file.
 * Run with: node -e "console.log(require('./src/lib/crypto').generateKey())"
 */
export function generateKey(): string {
  return crypto.randomBytes(32).toString('hex')
}