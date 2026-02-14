import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GraphNode, GraphEdge } from '@/lib/graph/builder'

type LayoutType = 'force' | 'hierarchical'

interface GraphState {
  // Data
  nodes: GraphNode[]
  edges: GraphEdge[]
  filteredNodes: GraphNode[]
  filteredEdges: GraphEdge[]

  // Filters
  showNotes: boolean
  showJournals: boolean
  showConcepts: boolean
  searchQuery: string

  // Layout
  layout: LayoutType

  // Actions
  setNodes: (nodes: GraphNode[]) => void
  setEdges: (edges: GraphEdge[]) => void
  setShowNotes: (show: boolean) => void
  setShowJournals: (show: boolean) => void
  setShowConcepts: (show: boolean) => void
  setSearchQuery: (query: string) => void
  setLayout: (layout: LayoutType) => void
  toggleNotes: () => void
  toggleJournals: () => void
  toggleConcepts: () => void
  applyFilters: () => void
  resetFilters: () => void
}

export const useGraphStore = create<GraphState>()(
  persist(
    (set, get) => ({
      // Initial state
      nodes: [],
      edges: [],
      filteredNodes: [],
      filteredEdges: [],
      showNotes: true,
      showJournals: true,
      showConcepts: true,
      searchQuery: '',
      layout: 'hierarchical',

      // Set nodes and apply filters
      setNodes: (nodes) => {
        set({ nodes })
        get().applyFilters()
      },

      // Set edges and apply filters
      setEdges: (edges) => {
        set({ edges })
        get().applyFilters()
      },

      // Set show notes filter
      setShowNotes: (show) => {
        set({ showNotes: show })
        get().applyFilters()
      },

      // Set show journals filter
      setShowJournals: (show) => {
        set({ showJournals: show })
        get().applyFilters()
      },

      // Set show concepts filter
      setShowConcepts: (show) => {
        set({ showConcepts: show })
        get().applyFilters()
      },

      // Set search query and apply filters
      setSearchQuery: (query) => {
        set({ searchQuery: query })
        get().applyFilters()
      },

      // Set layout type
      setLayout: (layout) => {
        set({ layout })
      },

      // Toggle notes visibility
      toggleNotes: () => {
        set((state) => ({ showNotes: !state.showNotes }))
        get().applyFilters()
      },

      // Toggle journals visibility
      toggleJournals: () => {
        set((state) => ({ showJournals: !state.showJournals }))
        get().applyFilters()
      },

      // Toggle concepts visibility
      toggleConcepts: () => {
        set((state) => ({ showConcepts: !state.showConcepts }))
        get().applyFilters()
      },

      // Apply all filters
      applyFilters: () => {
        const { nodes, edges, showNotes, showJournals, showConcepts, searchQuery } = get()

        // Filter by type
        let filtered = nodes.filter((node) => {
          if (node.data.type === 'note' && !showNotes) return false
          if (node.data.type === 'journal' && !showJournals) return false
          if (node.data.type === 'concept' && !showConcepts) return false
          return true
        })

        // Filter by search query
        if (searchQuery.trim()) {
          const lowerQuery = searchQuery.toLowerCase()
          filtered = filtered.filter((node) =>
            node.data.title.toLowerCase().includes(lowerQuery)
          )
        }

        const visibleNodeIds = new Set(filtered.map((n) => n.id))

        // Filter edges to only include those where both source and target are visible
        const filteredEdges = edges.filter(
          (edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)
        )

        set({ filteredNodes: filtered, filteredEdges })
      },

      // Reset all filters
      resetFilters: () => {
        set({
          showNotes: true,
          showJournals: true,
          showConcepts: true,
          searchQuery: '',
        })
        get().applyFilters()
      },
    }),
    {
      name: 'second-brain-graph',
      partialize: (state) => ({
        showNotes: state.showNotes,
        showJournals: state.showJournals,
        showConcepts: state.showConcepts,
        layout: state.layout,
      }),
    }
  )
)
