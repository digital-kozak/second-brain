import { NextRequest, NextResponse } from 'next/server'
import { setObsidianVaultPath, setCurrentBackend } from '@/lib/sync/manager'

export async function POST(request: NextRequest) {
  try {
    const { vaultPath } = await request.json()

    if (!vaultPath) {
      return NextResponse.json(
        { success: false, error: 'Vault path is required' },
        { status: 400 }
      )
    }

    const result = await setObsidianVaultPath(vaultPath)

    if (result.success) {
      // Set Obsidian as the current backend
      await setCurrentBackend('obsidian')
      return NextResponse.json({ success: true, message: result.message })
    } else {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('[Obsidian Setup] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
