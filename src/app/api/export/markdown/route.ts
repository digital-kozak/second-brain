import { NextResponse } from 'next/server'
import { getAllNotes } from '@/lib/db/actions'
import { exportNotesToMarkdown } from '@/lib/export/markdown'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const notes = await getAllNotes()
    const markdown = await exportNotesToMarkdown(notes)
    
    return new NextResponse(markdown, {
      headers: {
        'Content-Type': 'text/markdown',
        'Content-Disposition': 'attachment; filename="second-brain-export.md"',
      },
    })
  } catch (error) {
    console.error('Export failed:', error)
    return NextResponse.json(
      { error: 'Export failed' },
      { status: 500 }
    )
  }
}
