import { notes } from '@/lib/db/schema'
import type { InferSelectModel } from 'drizzle-orm'

export async function exportNotesToMarkdown(notesData: InferSelectModel<typeof notes>[]): Promise<string> {
  const parts: string[] = []
  
  parts.push('# Second Brain Export')
  parts.push(`Exported: ${new Date().toISOString()}`)
  parts.push(`Total notes: ${notesData.length}`)
  parts.push('')
  parts.push('---')
  parts.push('')
  
  for (const note of notesData) {
    parts.push(`# ${note.title}`)
    parts.push('')
    parts.push(`Type: ${note.type}`)
    parts.push(`Created: ${new Date(note.createdAt).toISOString()}`)
    parts.push(`Updated: ${new Date(note.updatedAt).toISOString()}`)
    if (note.tags) {
      const tags = JSON.parse(note.tags) as string[]
      parts.push(`Tags: ${tags.join(', ')}`)
    }
    parts.push('')
    parts.push(note.contentPlain || note.content.replace(/<[^>]+>/g, ''))
    parts.push('')
    parts.push('---')
    parts.push('')
  }
  
  return parts.join('\n')
}
