import { NextRequest, NextResponse } from 'next/server'
import { setObsidianVaultPath, setCurrentBackend, getObsidianVaultPath, disconnectObsidian } from '@/lib/sync/manager'

/**
 * Obsidian API configuration
 * Obsidian doesn't require environment variables - it's configured via UI
 * and stores the vault path in the database settings.
 */

/**
 * GET /api/obsidian
 * Check Obsidian configuration status
 */
export async function GET(_request: NextRequest) {
  try {
    const vaultPath = await getObsidianVaultPath()

    if (!vaultPath) {
      return NextResponse.json(
        {
          success: false,
          error: 'Obsidian integration not configured',
          configured: false,
        },
        { status: 503 }
      )
    }

    return NextResponse.json({
      success: true,
      configured: true,
      vaultPath,
      message: 'Obsidian integration is configured',
    })
  } catch (error) {
    console.error('[Obsidian API] Error checking configuration:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check Obsidian configuration',
        configured: false,
      },
      { status: 500 }
    )
  }
}

/**
 * POST /api/obsidian
 * Set up Obsidian vault path
 */
export async function POST(request: NextRequest) {
  try {
    const { vaultPath } = await request.json()

    if (!vaultPath) {
      return NextResponse.json(
        { success: false, error: 'Vault path is required' },
        { status: 400 }
      )
    }

    // Validate vault path is a valid string
    if (typeof vaultPath !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Vault path must be a string' },
        { status: 400 }
      )
    }

    // Validate path is not empty after trimming
    const trimmedPath = vaultPath.trim()
    if (trimmedPath.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Vault path cannot be empty' },
        { status: 400 }
      )
    }

    const result = await setObsidianVaultPath(trimmedPath)

    if (result.success) {
      // Set Obsidian as the current backend
      await setCurrentBackend('obsidian')
      return NextResponse.json({
        success: true,
        message: result.message,
        configured: true,
      })
    } else {
      return NextResponse.json(
        { success: false, error: result.error, configured: false },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('[Obsidian API] Error setting vault path:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error while configuring Obsidian',
        configured: false,
      },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/obsidian
 * Disconnect Obsidian integration
 */
export async function DELETE(_request: NextRequest) {
  try {
    await disconnectObsidian()
    await setCurrentBackend('none')

    return NextResponse.json({
      success: true,
      message: 'Obsidian integration disconnected',
      configured: false,
    })
  } catch (error) {
    console.error('[Obsidian API] Error disconnecting:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to disconnect Obsidian integration' },
      { status: 500 }
    )
  }
}
