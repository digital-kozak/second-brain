import { NextRequest, NextResponse } from 'next/server'
import { handleNotionCallback } from '@/lib/notion/auth'

export const dynamic = 'force-static'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')
  
  if (error) {
    return NextResponse.redirect(
      new URL(`/?notion_error=${encodeURIComponent(error)}`, request.url)
    )
  }
  
  if (!code || !state) {
    return NextResponse.redirect(
      new URL('/?notion_error=Missing authorization code', request.url)
    )
  }
  
  const result = await handleNotionCallback(code, state)
  
  if (result.success) {
    return NextResponse.redirect(
      new URL('/?notion_connected=true', request.url)
    )
  } else {
    return NextResponse.redirect(
      new URL(`/?notion_error=${encodeURIComponent(result.error || 'Unknown error')}`, request.url)
    )
  }
}
