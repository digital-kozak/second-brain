import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getGoogleAuthUrl } from '@/lib/sync/manager'
import crypto from 'crypto'

const OAUTH_STATE_COOKIE = 'google_drive_oauth_state'
const OAUTH_STATE_EXPIRY = 10 * 60 // 10 minutes

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    // Generate secure state
    const state = crypto.randomBytes(32).toString('hex')

    // Store state in cookie
    const cookieStore = await cookies()
    cookieStore.set(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: OAUTH_STATE_EXPIRY,
      path: '/',
    })

    // Generate auth URL
    const authUrl = await getGoogleAuthUrl(state)

    return NextResponse.redirect(authUrl)
  } catch (error) {
    console.error('[Google Drive Auth] Failed to initiate:', error)
    return NextResponse.redirect(
      new URL('/?sync_error=auth_init_failed', 'http://localhost:3000')
    )
  }
}
