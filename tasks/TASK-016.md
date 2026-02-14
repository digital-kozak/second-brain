# TASK-016: Knowledge Graph Visualization (React Flow)

## Status: Ready for Development

## Priority: P2
## Category: Feature
## Assigned: TBD
## Dependencies: Phase 2.1

---

## Description

Visualize notes and their relationships (wiki-links, backlinks) as an interactive graph using React Flow.

## Acceptance Criteria

- [ ] Graph view showing all notes as nodes
- [ ] Wiki-links as edges between nodes
- [ ] Backlinks shown as incoming edges
- [ ] Interactive: click node to open note, drag to rearrange
- [ ] Zoom and pan controls
- [ ] Filter by note type (hide journals, show only concepts, etc.)
- [ ] Search/filter nodes
- [ ] Mini-map for navigation
- [ ] Layout algorithms (force-directed, hierarchical)

## Technical Details

### Dependencies

```bash
npm install @xyflow/react
```

### Data Model

```typescript
interface GraphNode {
  id: string
  type: 'note' | 'journal' | 'concept'
  position: { x: number; y: number }
  data: {
    title: string
    label: string
    noteId: string
  }
}

interface GraphEdge {
  id: string
  source: string
  target: string
  type: 'link' | 'backlink'
}
```

### Files to Create/Modify

1. `src/components/graph/GraphView.tsx` — Main graph component
2. `src/components/graph/NoteNode.tsx` — Custom node component
3. `src/lib/graph/builder.ts` — Build graph from notes + links
4. `src/stores/graph.ts` — Graph state (layout, filters)
5. `src/components/layout/Sidebar.tsx` — Update GraphView placeholder

### Building the Graph

```typescript
// src/lib/graph/builder.ts
export function buildGraph(notes: Note[], links: NoteLink[]): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes = notes.map(note => ({
    id: note.id,
    type: 'default',
    position: { x: Math.random() * 800, y: Math.random() * 600 }, // Random initial
    data: {
      title: note.title,
      label: note.title,
      noteId: note.id,
      type: note.type,
    },
  }))
  
  const edges = links.map(link => ({
    id: `${link.sourceId}-${link.targetId}`,
    source: link.sourceId,
    target: link.targetId,
    type: 'smoothstep',
    animated: true,
  }))
  
  return { nodes, edges }
}
```

### Layout Algorithms

Use dagre for hierarchical layout:
```bash
npm install dagre
```

```typescript
import dagre from 'dagre'

function layoutGraph(nodes: GraphNode[], edges: GraphEdge[]) {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  
  nodes.forEach(node => {
    g.setNode(node.id, { width: 150, height: 50 })
  })
  
  edges.forEach(edge => {
    g.setEdge(edge.source, edge.target)
  })
  
  dagre.layout(g)
  
  return nodes.map(node => {
    const pos = g.node(node.id)
    return {
      ...node,
      position: { x: pos.x, y: pos.y },
    }
  })
}
```

### Custom Node Component

```typescript
// src/components/graph/NoteNode.tsx
import { Handle, Position } from '@xyflow/react'

export function NoteNode({ data }: { data: { title: string; type: string } }) {
  const colors = {
    note: '#3b82f6',
    journal: '#10b981',
    concept: '#f59e0b',
  }
  
  return (
    <div 
      className="px-3 py-2 rounded-md border shadow-sm bg-white min-w-[120px]"
      style={{ borderColor: colors[data.type as keyof typeof colors] }}
    >
      <Handle type="target" position={Position.Top} />
      <p className="text-sm font-medium truncate">{data.title}</p>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
```

### Main Graph Component

```typescript
// src/components/graph/GraphView.tsx
'use client'

import { ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { NoteNode } from './NoteNode'

const nodeTypes = { default: NoteNode }

export function GraphView() {
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  
  // Load notes and build graph on mount
  useEffect(() => {
    // ... fetch notes, build graph, apply layout
  }, [])
  
  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  )
}
```

### Integration

Update Sidebar.tsx GraphView placeholder:
```typescript
// Replace placeholder with actual GraphView
import { GraphView } from '@/components/graph/GraphView'

function GraphViewTab() {
  return <GraphView />
}
```

## UI Controls

- **Zoom**: Mouse wheel, pinch gesture, +/- buttons
- **Pan**: Click and drag background
- **Filter**: Toggle note types (Notes, Journals, Concepts)
- **Search**: Filter nodes by title
- **Reset Layout**: Re-run layout algorithm

## Estimated Effort

4-5 hours

## Related

- TASK-017: Ollama embeddings (for semantic graph layout)
