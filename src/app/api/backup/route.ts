import { NextRequest, NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'
import path from 'path'
import { backupRestoreSchema } from '@/lib/validation'
import { checkRateLimit, getClientIP } from '@/lib/rate-limit'
import { requireAuth } from '@/lib/auth/middleware'

const execAsync = promisify(exec)

export const dynamic = 'force-dynamic'

// POST handler for backup creation and restore
export async function POST(req: NextRequest) {
  // Authentication
  const authError = requireAuth(req)
  if (authError) return authError

  // Rate limiting (stricter for backup operations)
  const clientIP = getClientIP(req)
  const rateLimit = checkRateLimit(clientIP, { maxRequests: 10, windowMs: 60 * 1000 })
  
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded', resetTime: rateLimit.resetTime },
      { status: 429 }
    )
  }

  try {
    const body = await req.json()

    // Check if this is a restore operation (backupPath provided)
    if (body.backupPath) {
      // Validate restore input
      const validationResult = backupRestoreSchema.safeParse(body)
      if (!validationResult.success) {
        return NextResponse.json(
          { 
            error: 'Invalid input', 
            details: validationResult.error.format() 
          },
          { status: 400 }
        )
      }

      const { backupPath } = validationResult.data
      const dbPath = path.join(process.cwd(), 'data', 'second-brain.db')
      
      // Validate backup file exists
      try {
        await execAsync(`test -f ${backupPath}`)
      } catch {
        return NextResponse.json(
          { error: 'Backup file not found' },
          { status: 400 }
        )
      }
      
      // Restore database from backup
      await execAsync(`cp ${backupPath} ${dbPath}`)
      
      return NextResponse.json({
        success: true,
        message: 'Database restored successfully',
        restoredFrom: backupPath,
        timestamp: new Date().toISOString(),
      })
    }

    // Create backup
    const dbPath = path.join(process.cwd(), 'data', 'second-brain.db')
    const backupDir = path.join(process.cwd(), 'backups')
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupPath = path.join(backupDir, `backup-${timestamp}.db`)
    
    // Create backup directory
    await execAsync(`mkdir -p ${backupDir}`)
    
    // Copy database file
    await execAsync(`cp ${dbPath} ${backupPath}`)
    
    return NextResponse.json({
      success: true,
      backupPath,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Backup operation failed:', error)
    return NextResponse.json(
      { error: 'Backup operation failed', details: String(error) },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  // Authentication
  const authError = requireAuth(req)
  if (authError) return authError

  try {
    const backupDir = path.join(process.cwd(), 'backups')
    const { stdout } = await execAsync(`ls -la ${backupDir} 2>/dev/null || echo "No backups"`)
    
    return NextResponse.json({
      backups: stdout,
    })
  } catch (error) {
    return NextResponse.json({ backups: 'No backups found' })
  }
}
