# TASK-017: Ollama Embeddings Integration

## Status: Ready for Development

## Priority: P2
## Category: Feature
## Assigned: TBD
## Dependencies: TASK-016

---

## Description

Integrate Ollama for local embeddings, enabling semantic search and graph layout based on note content similarity.

## Acceptance Criteria

- [ ] Ollama client integration (local API calls)
- [ ] Generate embeddings for all notes
- [ ] Store embeddings in SQLite (`embeddings` table)
- [ ] Semantic search (find notes similar to query)
- [ ] Similarity-based graph layout (cluster related notes)
- [ ] Auto-generate embeddings on note create/update
- [ ] Fallback if Ollama not available

## Technical Details

### Ollama Setup

User must have Ollama running locally:
```bash
# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Pull embedding model
ollama pull nomic-embed-text
```

### API Endpoint

```typescript
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434'

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'nomic-embed-text',
      prompt: text.slice(0, 8000), // Truncate to fit context
    }),
  })
  
  const data = await response.json()
  return data.embedding
}
```

### Database Schema

```typescript
// src/lib/db/schema.ts - embeddings table already exists
export const embeddings = sqliteTable('embeddings', {
  id: text('id').primaryKey(),
  noteId: text('note_id').notNull().references(() => notes.id),
  vector: text('vector').notNull(), // JSON string of floats
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
})
```

### Files to Create/Modify

1. `src/lib/ollama/client.ts` — Ollama API client
2. `src/lib/ollama/embeddings.ts` — Generate/store embeddings
3. `src/lib/search/semantic.ts` — Cosine similarity search
4. `src/lib/db/actions.ts` — Add embedding hooks
5. `src/stores/notes.ts` — Call embedding generation on save

### Cosine Similarity

```typescript
function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let normA = 0
  let normB = 0
  
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

export async function semanticSearch(query: string, limit = 5): Promise<Note[]> {
  const queryEmbedding = await generateEmbedding(query)
  const allEmbeddings = await getAllEmbeddings()
  
  const scored = allEmbeddings.map(e => ({
    noteId: e.noteId,
    score: cosineSimilarity(queryEmbedding, JSON.parse(e.vector)),
  }))
  
  scored.sort((a, b) => b.score - a.score)
  
  const topIds = scored.slice(0, limit).map(s => s.noteId)
  return getNotesByIds(topIds)
}
```

### Auto-Generate on Save

```typescript
// src/stores/notes.ts
async saveNote(noteId: string, updates: Partial<Note>) {
  // ... save to DB
  
  // Generate embedding in background
  if (updates.content || updates.title) {
    generateEmbeddingForNote(noteId).catch(console.error)
  }
}
```

### Semantic Graph Layout

Use embeddings to position related notes closer:
```typescript
function layoutBySimilarity(nodes: GraphNode[], embeddings: Embedding[]) {
  // Use t-SNE or UMAP to reduce dimensions to 2D
  // Or simple force-directed where attraction = similarity
}
```

### Health Check

```typescript
export async function isOllamaAvailable(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, { 
      method: 'GET',
      signal: AbortSignal.timeout(5000)
    })
    return response.ok
  } catch {
    return false
  }
}
```

### UI Integration

Add to settings:
```
AI Features (Ollama)
─────────────────────
☑ Enable semantic search
☑ Enable smart graph layout
Model: [nomic-embed-text ▼]
Status: ● Connected / ○ Not available
```

## Estimated Effort

3-4 hours

## Related

- TASK-016: Knowledge graph (uses embeddings for layout)
- TASK-010: Search (add semantic search option)
