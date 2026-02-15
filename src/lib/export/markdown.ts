import { Note } from '@/lib/db/schema'

export async function exportNotesToMarkdown(notes: Note[]): Promise<string> {
  const parts: string[] = []
  
  parts.push('# Second Brain Export')
  parts.push(`Exported: ${new Date().toISOString()}`)
  parts.push(`Total notes: ${notes.length}`)
  parts.push('')
  parts.push('---')
  parts.push('')
  
  for (const note of notes) {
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
