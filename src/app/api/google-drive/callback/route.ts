import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  exchangeGoogleCode,
  initGoogleDriveClient,
  setCurrentBackend,
} from '@/lib/sync/manager'
import { setSetting, SETTING_KEYS } from '@/lib/settings'

const OAUTH_STATE_COOKIE = 'google_drive_oauth_state'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  // Handle OAuth errors
  if (error) {
    console.error('[Google Drive OAuth] Error:', error)
    return NextResponse.redirect(
      new URL(`/?sync_error=${encodeURIComponent(error)}`, request.url)
    )
  }

  // Validate code and state
  if (!code || !state) {
    return NextResponse.redirect(
      new URL('/?sync_error=missing_params', request.url)
    )
  }

  // Validate state (CSRF protection)
  const cookieStore = await cookies()
  const storedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value

  if (!storedState || storedState !== state) {
    return NextResponse.redirect(
      new URL('/?sync_error=invalid_state', request.url)
    )
  }

  // Clear state cookie
  cookieStore.delete(OAUTH_STATE_COOKIE)

  try {
    // Exchange code for tokens
    const tokens = await exchangeGoogleCode(code)

    // Store tokens
    await setSetting(SETTING_KEYS.GOOGLE_DRIVE_TOKEN, tokens.access_token)
    if (tokens.refresh_token) {
      await setSetting(SETTING_KEYS.GOOGLE_DRIVE_REFRESH_TOKEN, tokens.refresh_token)
    }

    // Initialize client
    initGoogleDriveClient(tokens.access_token, tokens.refresh_token)

    // Set as current backend
    await setCurrentBackend('google-drive')

    return NextResponse.redirect(new URL('/?sync_success=google-drive', request.url))
  } catch (error) {
    console.error('[Google Drive OAuth] Token exchange failed:', error)
    const errorMessage = error instanceof Error ? error.message : 'unknown_error'
    return NextResponse.redirect(
      new URL(`/?sync_error=${encodeURIComponent(errorMessage)}`, request.url)
    )
  }
}
