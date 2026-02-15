import { NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'
import path from 'path'

const execAsync = promisify(exec)

export const dynamic = 'force-dynamic'

export async function POST() {
  try {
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
    console.error('Backup failed:', error)
    return NextResponse.json(
      { error: 'Backup failed', details: String(error) },
      { status: 500 }
    )
  }
}

export async function GET() {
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
