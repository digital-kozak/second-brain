'use client'

import { useEffect, useCallback, useMemo, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type ReactFlowInstance,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import { useNotesStore } from '@/stores/notes'
import { useGraphStore } from '@/stores/graph'
import { NoteNode } from './NoteNode'
import { buildGraph } from '@/lib/graph/builder'
import { getAllNoteLinks } from '@/lib/db/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Search,
  RotateCcw,
  LayoutGrid,
  FileText,
  Calendar,
  Lightbulb,
  ZoomIn,
  ZoomOut,
  Maximize,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const nodeTypes = { default: NoteNode }

interface NodeData {
  title: string
  label: string
  noteId: string
  type: 'note' | 'journal' | 'concept'
}

export function GraphView() {
  const { notes, selectNote } = useNotesStore()
  const {
    showNotes,
    showJournals,
    showConcepts,
    searchQuery,
    setSearchQuery,
    toggleNotes,
    toggleJournals,
    toggleConcepts,
    resetFilters,
  } = useGraphStore()

  const [nodes, setNodes, onNodesChange] = useNodesState([] as Node[])
  const [edges, setEdges, onEdgesChange] = useEdgesState([] as Edge[])
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance>()
  const [isLoading, setIsLoading] = useState(true)

  // Load graph data
  useEffect(() => {
    async function loadGraph() {
      setIsLoading(true)
      try {
        const links = await getAllNoteLinks()
        const { nodes: initialNodes, edges: initialEdges } = buildGraph(
          notes,
          links
        )
        setNodes(initialNodes as unknown as Node[])
        setEdges(initialEdges as unknown as Edge[])
      } catch (error) {
        console.error('Failed to load graph:', error)
      } finally {
        setIsLoading(false)
      }
    }

    if (notes.length > 0) {
      loadGraph()
    }
  }, [notes, setNodes, setEdges])

  // Apply filters
  useEffect(() => {
    const filteredNodes = nodes.filter((node) => {
      const data = node.data as NodeData
      if (data.type === 'note' && !showNotes) return false
      if (data.type === 'journal' && !showJournals) return false
      if (data.type === 'concept' && !showConcepts) return false
      if (
        searchQuery.trim() &&
        !data.title.toLowerCase().includes(searchQuery.toLowerCase())
      )
        return false
      return true
    })

    const visibleNodeIds = new Set(filteredNodes.map((n) => n.id))

    // Update visibility without changing the actual nodes/edges
    setNodes((prev) =>
      prev.map((node) => ({
        ...node,
        hidden: !visibleNodeIds.has(node.id),
      }))
    )
    setEdges((prev) =>
      prev.map((edge) => ({
        ...edge,
        hidden:
          !visibleNodeIds.has(edge.source) ||
          !visibleNodeIds.has(edge.target),
      }))
    )
  }, [showNotes, showJournals, showConcepts, searchQuery, nodes, edges, setNodes, setEdges])

  // Handle node click
  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      const data = node.data as NodeData
      if (data.noteId) {
        selectNote(data.noteId)
      }
    },
    [selectNote]
  )

  // Fit view when graph loads
  useEffect(() => {
    if (reactFlowInstance && nodes.length > 0 && !isLoading) {
      setTimeout(() => {
        reactFlowInstance.fitView({ padding: 0.2, duration: 500 })
      }, 100)
    }
  }, [reactFlowInstance, nodes.length, isLoading])

  // Memoized stats
  const stats = useMemo(() => {
    const totalNotes = notes.length
    const journalCount = notes.filter((n) => n.type === 'journal').length
    const conceptCount = notes.filter((n) => n.type === 'concept').length
    const linkCount = edges.length
    return { totalNotes, journalCount, conceptCount, linkCount }
  }, [notes, edges])

  // Filtered counts
  const filteredCount = nodes.filter((n) => !n.hidden).length

  if (isLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <LayoutGrid className="h-8 w-8 mx-auto text-muted-foreground mb-2 animate-pulse" />
          <p className="text-sm text-muted-foreground">Loading graph... </p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-full flex flex-col">
      {/* Controls Header */}
      <div className="flex flex-col gap-3 p-3 border-b bg-background/50">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search nodes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-9"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
              onClick={() => setSearchQuery('')}
            >
              <span className="sr-only">Clear</span>
              <span className="text-xs">×</span>
            </Button>
          )}
        </div>

        {/* Type Filters */}
        <div className="flex flex-wrap gap-2">
          <FilterBadge
            active={showNotes}
            onClick={toggleNotes}
            icon={FileText}
            label="Notes"
            count={notes.filter((n) => n.type === 'note').length}
            color="bg-blue-500"
          />
          <FilterBadge
            active={showJournals}
            onClick={toggleJournals}
            icon={Calendar}
            label="Journals"
            count={stats.journalCount}
            color="bg-emerald-500"
          />
          <FilterBadge
            active={showConcepts}
            onClick={toggleConcepts}
            icon={Lightbulb}
            label="Concepts"
            count={stats.conceptCount}
            color="bg-amber-500"
          />
        </div>

        {/* Stats & Actions */}
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Showing <span className="font-medium">{filteredCount}</span> of{' '}
            <span className="font-medium">{stats.totalNotes}</span> notes
            {stats.linkCount > 0 && (
              <>
                {' '}
                • <span className="font-medium">{stats.linkCount}</span> links
              </>
            )}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={resetFilters}
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Reset
          </Button>
        </div>
      </div>

      {/* Graph Area */}
      <div className="flex-1 relative min-h-0">
        {nodes.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <LayoutGrid className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground">
                No notes to visualize yet.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Create some notes with wiki-links to see the graph.
              </p>
            </div>
          </div>
        ) : (
          <>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={onNodeClick}
              onInit={setReactFlowInstance}
              nodeTypes={nodeTypes}
              fitView
              minZoom={0.1}
              maxZoom={2}
              attributionPosition="bottom-right"
            >
              <Background color="#888" gap={16} size={1} />
              <Controls className="bg-background border shadow-sm" />
              <MiniMap
                className="bg-background border rounded-md shadow-sm"
                nodeColor={(node) => {
                  const data = node.data as NodeData
                  if (data.type === 'journal') return '#10b981'
                  if (data.type === 'concept') return '#f59e0b'
                  return '#3b82f6'
                }}
                maskColor="rgba(0, 0, 0, 0.1)"
              />
            </ReactFlow>

            {/* Zoom Controls Overlay */}
            <div className="absolute bottom-4 left-4 flex flex-col gap-1">
              <Button
                variant="secondary"
                size="icon"
                className="h-8 w-8 shadow-sm"
                onClick={() => reactFlowInstance?.zoomIn()}
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                className="h-8 w-8 shadow-sm"
                onClick={() => reactFlowInstance?.zoomOut()}
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                className="h-8 w-8 shadow-sm"
                onClick={() => reactFlowInstance?.fitView({ padding: 0.2 })}
              >
                <Maximize className="h-4 w-4" />
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

interface FilterBadgeProps {
  active: boolean
  onClick: () => void
  icon: React.ComponentType<{ className?: string }>
  label: string
  count: number
  color: string
}

function FilterBadge({
  active,
  onClick,
  icon: Icon,
  label,
  count,
  color,
}: FilterBadgeProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all',
        active
          ? 'bg-background border shadow-sm'
          : 'bg-muted text-muted-foreground opacity-60'
      )}
    >
      <span className={cn('w-2 h-2 rounded-full', color)} />
      <Icon className="h-3 w-3" />
      <span>{label}</span>
      <Badge variant="secondary" className="text-[10px] h-4 px-1">
        {count}
      </Badge>
    </button>
  )
}
