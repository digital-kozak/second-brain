import type { Note, NoteLink } from '@/lib/db/actions'

export interface GraphNodeData extends Record<string, unknown> {
  title: string
  label: string
  noteId: string
  type: 'note' | 'journal' | 'concept'
}

export interface GraphNodeDef {
  id: string
  type: string
  position: { x: number; y: number }
  data: GraphNodeData
}

export interface GraphEdgeDef {
  id: string
  source: string
  target: string
  type: string
  animated: boolean
}

export interface GraphData {
  nodes: GraphNodeDef[]
  edges: GraphEdgeDef[]
}

/**
 * Build graph data from notes and links
 */
export function buildGraph(notes: Note[], links: NoteLink[]): GraphData {
  const nodes: GraphNodeDef[] = notes.map((note, index) => {
    const angle = index * 0.5
    const radius = 100 + index * 10
    return {
      id: note.id,
      type: 'default',
      position: {
        x: Math.cos(angle) * radius + 400,
        y: Math.sin(angle) * radius + 300,
      },
      data: {
        title: note.title,
        label: note.title,
        noteId: note.id,
        type: note.type as 'note' | 'journal' | 'concept',
      },
    }
  })

  // Create edges from links (filter out links with null source/target)
  const edges: GraphEdgeDef[] = links
    .filter((link): link is NoteLink & { sourceId: string; targetId: string } => 
      link.sourceId !== null && link.targetId !== null
    )
    .map((link) => ({
      id: `${link.sourceId}-${link.targetId}`,
      source: link.sourceId,
      target: link.targetId,
      type: 'smoothstep',
      animated: true,
    }))

  return { nodes, edges }
}

// Aliases for backward compatibility
export type GraphNode = GraphNodeDef
export type GraphEdge = GraphEdgeDef
