import type { Node, Edge } from '@xyflow/react'
import type { Note, NoteLink } from '@/lib/db/actions'

export interface GraphNodeData extends Record<string, unknown> {
  title: string
  label: string
  noteId: string
  type: 'note' | 'journal' | 'concept'
}

export type GraphNode = Node<GraphNodeData>
export type GraphEdge = Edge

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

/**
 * Build graph data from notes and links
 */
export function buildGraph(notes: Note[], links: NoteLink[]): GraphData {
  // Create nodes from notes
  const nodes: GraphNode[] = notes.map((note, index) => {
    // Calculate initial position in a spiral pattern for better visual
    const angle = index * 0.5
    const radius = 100 + index * 10
    const x = Math.cos(angle) * radius + 400
    const y = Math.sin(angle) * radius + 300

    return {
      id: note.id,
      type: 'default',
      position: { x, y },
      data: {
        title: note.title,
        label: note.title,
        noteId: note.id,
        type: note.type as 'note' | 'journal' | 'concept',
      },
    }
  })

  // Create edges from links (filter out links with null source/target)
  const edges: GraphEdge[] = links
    .filter((link) => link.sourceId && link.targetId)
    .map((link) => ({
      id: `${link.sourceId}-${link.targetId}`,
      source: link.sourceId!,
      target: link.targetId!,
      type: 'smoothstep',
      animated: true,
    }))

  return { nodes, edges }
}
