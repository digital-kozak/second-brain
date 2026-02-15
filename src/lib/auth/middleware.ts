import { NextRequest, NextResponse } from 'next/server'

/**
 * Simple API key authentication middleware
 * Checks for SECOND_BRAIN_API_KEY in request headers
 */

const API_KEY_HEADER = 'x-api-key'

/**
 * Verify API key from request headers
 * Returns true if valid, false otherwise
 */
export function verifyApiKey(request: NextRequest): boolean {
  const expectedApiKey = process.env.SECOND_BRAIN_API_KEY
  
  // If no API key is configured, allow all requests (development mode)
  if (!expectedApiKey) {
    return true
  }
  
  const providedKey = request.headers.get(API_KEY_HEADER)
  return providedKey === expectedApiKey
}

/**
 * Middleware wrapper for API routes that require authentication
 * Usage:
 * ```ts
 * export async function POST(req: NextRequest) {
 *   const authError = requireAuth(req)
 *   if (authError) return authError
 *   // ... handle request
 * }
 * ```
 */
export function requireAuth(request: NextRequest): NextResponse | null {
  if (!verifyApiKey(request)) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Invalid or missing API key' },
      { status: 401 }
    )
  }
  return null
}

/**
 * Get API key from environment
 */
export function getApiKey(): string | undefined {
  return process.env.SECOND_BRAIN_API_KEY
}

/**
 * Check if authentication is enabled (API key is configured)
 */
export function isAuthEnabled(): boolean {
  return !!process.env.SECOND_BRAIN_API_KEY
}
