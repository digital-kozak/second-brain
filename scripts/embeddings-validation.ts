// Ollama Embeddings Validation Script
// Tests nomic-embed-text embedding generation and brute-force similarity search

const OLLAMA_URL = "http://localhost:11434/api/embed";
const MODEL = "nomic-embed-text";

// --- Test Note Generation ---

const testNotes = [
  // Daily journals (20)
  { title: "Morning Reflection - Monday", content: "Started the week with a clear mind. Meditation helped center my thoughts. Planning to focus on deep work in the morning and meetings in the afternoon. Need to review the quarterly goals." },
  { title: "Daily Journal - Productive Day", content: "Got through three major tasks today. The new database schema is working well. Had a great conversation with the team about architecture decisions. Feeling accomplished." },
  { title: "Evening Review - Wednesday", content: "Mixed day. Morning was productive but afternoon meetings drained energy. Need to protect focus time better. Started reading a new book on systems thinking." },
  { title: "Gratitude Log - Thursday", content: "Grateful for the team's support on the migration project. The weather was beautiful for a walk during lunch. Made progress on the side project after dinner." },
  { title: "Weekly Review - Sunday", content: "Completed 8 out of 12 planned tasks this week. The remaining items weren't urgent. Key wins: shipped the API, fixed the performance bug, started the design doc." },
  { title: "Morning Pages - Creativity", content: "Woke up with an idea for the note-taking app. What if we used graph-based connections instead of folders? Need to sketch this out. Also dreamed about traveling to Japan." },
  { title: "Daily Log - Remote Work Day", content: "Working from home today. Set up the standing desk properly. Deep work session from 9-12 was incredibly productive. Knocked out the entire frontend refactor." },
  { title: "Mood Tracker - Stressed", content: "Feeling overwhelmed with deadlines. Three projects competing for attention. Need to prioritize ruthlessly. Going for a run to clear my head." },
  { title: "Daily Journal - Learning Day", content: "Spent the day learning about vector databases and embeddings. Fascinating how semantic search works. Built a small prototype. Want to integrate this into our app." },
  { title: "End of Day Notes - Friday", content: "Wrapped up the sprint. All stories completed. Team retrospective went well. Everyone agreed we need better documentation. Planning a relaxing weekend." },
  { title: "Morning Intention Setting", content: "Today I will focus on writing the technical specification for the search feature. No meetings until 2pm. Phone on silent. Let's do this." },
  { title: "Daily Standup Notes", content: "Yesterday: finished the auth module. Today: starting the notification system. Blockers: waiting on API docs from the partner team. Should be resolved by noon." },
  { title: "Reflection - Month End", content: "January flew by. Shipped two major features, hired a new developer, and started the second brain project. Biggest lesson: don't underestimate integration testing." },
  { title: "Journal - Conference Day", content: "Attended the tech conference downtown. Great talk on AI-assisted development. Met several interesting people. Got ideas for improving our CI/CD pipeline." },
  { title: "Daily Log - Debugging Session", content: "Spent 4 hours tracking down a memory leak. Turned out to be an unclosed database connection in the worker thread. Added monitoring to prevent this in future." },
  { title: "Morning Thoughts - Career", content: "Thinking about where I want to be in 5 years. Technical leadership appeals to me more than pure management. Need to build more public presence - writing, speaking." },
  { title: "Evening Journal - Family Time", content: "Had dinner with the family. Kids are growing so fast. Helped with homework - math is getting more complex. Need to balance work and family better." },
  { title: "Daily Review - Meetings Heavy", content: "Six meetings today. Only 2 hours of actual coding. This isn't sustainable. Going to block out mornings as no-meeting zones starting next week." },
  { title: "Journal - New Project Kickoff", content: "Kicked off the second brain project today. Exciting to build something from scratch. Chose Next.js with TypeScript. The team is enthusiastic about the vision." },
  { title: "Weekend Notes - Side Project", content: "Spent Saturday afternoon working on the CLI tool. Got the basic CRUD operations working. Using SQLite for storage. Might open source this." },

  // Project notes (20)
  { title: "Second Brain - Architecture Overview", content: "The second brain app will use Next.js 14 with App Router. Backend API routes for CRUD operations. SQLite database with Drizzle ORM. Local-first with optional sync." },
  { title: "API Design - Notes Endpoint", content: "POST /api/notes - create note. GET /api/notes - list with pagination. GET /api/notes/:id - single note. PATCH /api/notes/:id - update. DELETE /api/notes/:id - soft delete." },
  { title: "Database Schema Design", content: "Notes table: id, title, content, created_at, updated_at, deleted_at. Tags table: id, name. Note_tags junction table. Embeddings table: note_id, vector blob, model." },
  { title: "Search Feature Requirements", content: "Full-text search using SQLite FTS5. Semantic search using vector embeddings. Hybrid approach: combine keyword and semantic scores. Need to benchmark performance." },
  { title: "Authentication Design", content: "Single-user app initially. Simple password protection with bcrypt. JWT tokens for API auth. Session management with httpOnly cookies. Can add OAuth later." },
  { title: "Performance Optimization Plan", content: "Lazy load note content in list views. Virtual scrolling for large note collections. Debounce search input. Cache embeddings in memory. Batch embedding generation." },
  { title: "Deployment Strategy", content: "Self-hosted on personal server. Docker container with SQLite volume mount. Nginx reverse proxy with SSL. Automated backups to S3. Health check endpoint." },
  { title: "UI Component Library", content: "Using shadcn/ui for consistent design. Tailwind CSS for styling. Dark mode support from day one. Responsive layout for mobile editing. Markdown editor with preview." },
  { title: "Data Migration Plan", content: "Export from Notion via API. Transform markdown files from Obsidian. Import Evernote ENEX files. Preserve creation dates and tags. Validate data integrity after import." },
  { title: "Testing Strategy", content: "Unit tests with Vitest for utility functions. Integration tests for API routes. E2E tests with Playwright for critical flows. Aim for 80% coverage on core logic." },
  { title: "Graph Visualization Feature", content: "D3.js force-directed graph for note connections. Nodes sized by connection count. Color-coded by tag. Click to navigate. Zoom and pan controls. Performance limit: 1000 nodes." },
  { title: "Mobile App Considerations", content: "PWA for initial mobile support. Offline-first with service workers. Touch-friendly editor. Quick capture widget. Camera integration for scanning handwritten notes." },
  { title: "Plugin Architecture Design", content: "Extension points for custom note types. Hook system for pre/post save. Custom renderers for specialized content. Sandboxed execution for security. NPM-based distribution." },
  { title: "Backup and Sync Design", content: "Local SQLite as source of truth. Optional sync via CRDTs for conflict resolution. Export to markdown files. Git-based version history. Encrypted cloud backup." },
  { title: "Embedding Pipeline Design", content: "On-save: generate embedding via Ollama API. Store in embeddings table. Batch processing for bulk imports. Background worker for non-blocking generation. Fallback to keyword search." },
  { title: "Sprint 1 Planning", content: "Goals: basic CRUD for notes, markdown editor, SQLite database setup, simple search. Two-week sprint. Three developers. Daily standups at 9:30am." },
  { title: "Technical Debt Tracker", content: "1. Refactor note service to use repository pattern. 2. Add proper error handling to API routes. 3. Replace any types with proper interfaces. 4. Add request validation with zod." },
  { title: "Feature Prioritization Matrix", content: "Must have: CRUD, search, tags. Should have: markdown editor, dark mode. Could have: graph view, AI summaries. Won't have (now): collaboration, mobile app." },
  { title: "Release Checklist v1.0", content: "Code freeze. Run full test suite. Update documentation. Database migration scripts. Docker image build. Staging deployment. Smoke tests. Production release. Monitor errors." },
  { title: "Competitor Analysis", content: "Obsidian: great for power users, local-first. Notion: excellent UI, cloud-only. Logseq: outliner-focused. Our differentiator: AI-native with local-first architecture." },

  // Meeting notes (20)
  { title: "Team Standup - Feb 10", content: "Alice: finishing the search indexer. Bob: working on the editor component. Charlie: reviewing PRs and fixing CI. Blocker: need design review for the settings page." },
  { title: "Architecture Review Meeting", content: "Discussed the embedding storage approach. Decision: store embeddings in SQLite as blobs for simplicity. Can migrate to pgvector later if needed. Action: benchmark with 10k notes." },
  { title: "Product Planning - Q1 Goals", content: "Three main goals: launch beta by March, onboard 50 test users, achieve 90% uptime. Key metrics: daily active users, notes created per day, search usage rate." },
  { title: "One-on-One with Manager", content: "Discussed career growth path. Manager supports the technical lead direction. Action items: present at next all-hands, mentor a junior developer, write a blog post." },
  { title: "Design Review - Editor UI", content: "Reviewed the markdown editor mockups. Team prefers the split-pane view. Need to add toolbar for formatting. Mobile view should be single-pane with toggle. Ship by Friday." },
  { title: "Sprint Retrospective", content: "What went well: shipped on time, good code reviews. What to improve: too many context switches, documentation lagging. Action: dedicate Friday afternoons to docs." },
  { title: "Client Meeting - Requirements", content: "Client wants note sharing between team members. Real-time collaboration is a nice-to-have. Priority: role-based access control. Timeline: need proposal by end of month." },
  { title: "Tech Talk - Vector Databases", content: "Attended internal tech talk on vector databases. Learned about HNSW indexing, cosine vs euclidean distance, and dimensionality reduction. Notes for implementation." },
  { title: "Budget Review Meeting", content: "Cloud costs are under budget. Main expenses: compute instances, storage, CDN. Recommendation: reserve instances for 30% savings. Approved the new monitoring tool subscription." },
  { title: "Security Review", content: "Audit findings: need to add rate limiting to API, implement CSRF protection, update dependencies with known vulnerabilities. Timeline: all critical fixes within 2 weeks." },
  { title: "Hiring Committee - Backend Dev", content: "Reviewed 5 candidates. Two strong options: one with distributed systems experience, one with ML background. Decision: extend offer to the distributed systems candidate first." },
  { title: "All-Hands Meeting Notes", content: "Company grew 40% last year. New office opening in Austin. Engineering team expanding by 10 people. New benefits package starting March. Summer team retreat planned." },
  { title: "Database Migration Planning", content: "Need to migrate from MySQL to PostgreSQL. Estimated 3 weeks of work. Will use pgloader for data migration. Need downtime window of 4 hours. Schedule for weekend." },
  { title: "Code Review Guidelines Discussion", content: "Agreed on standards: max 400 lines per PR, required tests for new features, 24-hour review SLA, use conventional commits. Create linting rules to enforce." },
  { title: "Incident Post-Mortem - Outage", content: "Root cause: database connection pool exhaustion due to unclosed connections. Impact: 2 hours of degraded service. Fix: added connection timeout and monitoring. Prevention: load testing." },
  { title: "Feature Demo - Search v2", content: "Demonstrated the hybrid search feature. Combines keyword and semantic search. Results are noticeably more relevant. Team impressed. Ready for beta testing next week." },
  { title: "Vendor Evaluation - AI APIs", content: "Compared OpenAI, Anthropic, and local Ollama. For embeddings: Ollama is free and private. For generation: Anthropic Claude has best quality. Decision: Ollama for embeddings, Claude for AI features." },
  { title: "Onboarding Meeting - New Dev", content: "Welcomed Sarah to the team. Walked through the codebase, development workflow, and key documentation. Assigned mentor: Bob. First task: fix a good-first-issue bug." },
  { title: "Quarterly Planning Session", content: "Q2 priorities: launch public beta, implement collaboration features, improve performance. Stretch goals: mobile app, plugin system. Budget approved for two additional hires." },
  { title: "Cross-Team Sync - Frontend", content: "Aligned on component library updates. New design tokens shipping next sprint. Breaking changes in the button component. Migration guide available. Deadline: end of month." },

  // Concepts and learning (20)
  { title: "What are Vector Embeddings", content: "Vector embeddings are numerical representations of text in high-dimensional space. Similar meanings map to nearby points. Used for semantic search, recommendations, and clustering. Models like nomic-embed-text convert text to vectors." },
  { title: "Understanding HNSW Index", content: "Hierarchical Navigable Small World is an algorithm for approximate nearest neighbor search. Creates a multi-layer graph structure. Top layers are sparse for fast navigation, bottom layers are dense for accuracy. O(log n) search time." },
  { title: "Cosine Similarity Explained", content: "Cosine similarity measures the angle between two vectors. Range: -1 to 1. Value of 1 means identical direction. Used for comparing embeddings because it's magnitude-invariant. Formula: dot product divided by product of norms." },
  { title: "CRDTs for Conflict Resolution", content: "Conflict-free Replicated Data Types allow multiple replicas to be updated independently and merged automatically. Types: counters, sets, registers, sequences. Used in collaborative editors like Yjs." },
  { title: "SQLite WAL Mode", content: "Write-Ahead Logging mode in SQLite allows concurrent reads and writes. Readers don't block writers. Better performance for read-heavy workloads. Enable with PRAGMA journal_mode=WAL." },
  { title: "TypeScript Generics Deep Dive", content: "Generics allow creating reusable components that work with multiple types. Constraints limit generic types. Conditional types enable type-level programming. Mapped types transform existing types." },
  { title: "React Server Components", content: "RSC allows rendering components on the server, reducing client-side JavaScript. Server components can access databases directly. Client components handle interactivity. Mix both in the same tree." },
  { title: "The Zettelkasten Method", content: "A note-taking system developed by Niklas Luhmann. Each note is atomic - one idea per note. Notes are linked to related notes. Emergent structure through connections. Promotes creative thinking." },
  { title: "Markdown Parsing Strategies", content: "Options: regex (simple but fragile), unified/remark (AST-based, extensible), markdown-it (fast, plugin system). For our app: remark with custom plugins for wiki-links and embeds." },
  { title: "Local-First Software Principles", content: "Data lives on user's device. Works offline. Syncs when connected. User owns their data. No vendor lock-in. Fast because no network roundtrips. Privacy by default." },
  { title: "Understanding Transformers", content: "Transformer architecture uses self-attention to process sequences. Key innovation: parallel processing instead of sequential. Components: encoder, decoder, attention heads. Foundation for modern LLMs." },
  { title: "Database Indexing Strategies", content: "B-tree indexes for range queries. Hash indexes for equality. Composite indexes for multi-column queries. Partial indexes for filtered queries. Always analyze query patterns before indexing." },
  { title: "REST vs GraphQL", content: "REST: resource-based, multiple endpoints, over/under-fetching. GraphQL: single endpoint, client specifies data shape, type system. For our app: REST for simplicity, GraphQL if query flexibility needed." },
  { title: "Docker Best Practices", content: "Use multi-stage builds. Don't run as root. Pin base image versions. Use .dockerignore. Layer caching: put rarely changing steps first. Health checks. Limit container resources." },
  { title: "Git Branching Strategies", content: "Trunk-based: main branch, short-lived feature branches. GitHub Flow: simple, PR-based. GitFlow: complex, release branches. For small teams: trunk-based with feature flags." },
  { title: "Semantic Search vs Keyword Search", content: "Keyword search matches exact terms. Semantic search understands meaning. Example: searching 'automobile' finds notes about 'cars'. Hybrid combines both for best results. Trade-off: accuracy vs speed." },
  { title: "WebSocket vs Server-Sent Events", content: "WebSocket: bidirectional, persistent connection. SSE: server-to-client only, simpler. For our app: SSE for real-time search results, WebSocket if we add collaboration." },
  { title: "Functional Programming Concepts", content: "Pure functions: same input, same output. Immutability: don't mutate data. Higher-order functions: functions that take/return functions. Composition: build complex from simple." },
  { title: "OAuth 2.0 Flow Explained", content: "Authorization code flow: redirect to provider, user authorizes, receive code, exchange for token. PKCE for public clients. Refresh tokens for long sessions. Scopes limit access." },
  { title: "CAP Theorem", content: "Distributed systems can guarantee at most two of three: Consistency, Availability, Partition tolerance. In practice: choose between consistency and availability during network partitions." },

  // Reading highlights (20)
  { title: "Highlights - Building a Second Brain", content: "Key insight: capture everything that resonates. Use PARA method: Projects, Areas, Resources, Archives. Progressive summarization: highlight the highlights. Your notes are your extended mind." },
  { title: "Highlights - Designing Data-Intensive Apps", content: "Important: understand the trade-offs between consistency and performance. Log-structured storage engines are great for writes. LSM trees vs B-trees. Replication strategies: single-leader, multi-leader, leaderless." },
  { title: "Highlights - Clean Code", content: "Functions should do one thing. Meaningful names matter more than comments. Keep functions small. Error handling is important but shouldn't obscure logic. Tests are first-class code." },
  { title: "Highlights - Atomic Habits", content: "Make it obvious, attractive, easy, and satisfying. 1% improvement daily compounds to 37x in a year. Environment design shapes behavior. Identity-based habits are more sustainable than goal-based ones." },
  { title: "Highlights - The Pragmatic Programmer", content: "DRY: Don't Repeat Yourself. Tracer bullets: build end-to-end skeleton first. Rubber duck debugging. Estimate to avoid surprises. Keep knowledge in plain text." },
  { title: "Article - Why Local-First Matters", content: "Cloud apps create dependency. Data loss when companies shut down. Latency issues. Privacy concerns. Local-first solves these while keeping sync benefits. CRDTs make it possible." },
  { title: "Paper - Attention Is All You Need", content: "Introduced the Transformer architecture. Self-attention replaces recurrence. Multi-head attention allows learning different relationships. Positional encoding for sequence order. Revolutionized NLP." },
  { title: "Highlights - How to Take Smart Notes", content: "Writing is thinking. Permanent notes should be self-contained. The slip-box is a conversation partner. Don't organize by topic, organize by connection. Writing papers becomes assembling notes." },
  { title: "Blog - SQLite is Not a Toy Database", content: "SQLite handles billions of rows. Used in production by many large companies. WAL mode enables concurrent access. Perfect for single-server apps. Backup is just copying a file." },
  { title: "Highlights - Deep Work", content: "Deep work is rare and valuable. Shallow work fills time but doesn't create value. Schedule deep work blocks. Quit social media (or limit it). Embrace boredom. Be hard to reach." },
  { title: "Article - The Rise of AI-Native Apps", content: "AI-native apps are built with AI at the core, not bolted on. Examples: AI-powered search, automatic categorization, smart suggestions. Key: AI should feel natural, not forced." },
  { title: "Highlights - System Design Interview", content: "Start with requirements. Estimate scale. Design high-level architecture. Deep dive into components. Discuss trade-offs. Back-of-envelope calculations. CAP theorem considerations." },
  { title: "Paper - Word2Vec Explained", content: "Words represented as dense vectors. Similar words have similar vectors. Two architectures: CBOW and Skip-gram. Training on large corpus captures semantic relationships. King - Man + Woman = Queen." },
  { title: "Blog - Why TypeScript Won", content: "Type safety catches bugs early. Better IDE support with autocomplete. Self-documenting code. Gradual adoption possible. Large ecosystem of type definitions. Industry standard for web development." },
  { title: "Highlights - Staff Engineer", content: "Staff engineers operate beyond individual contribution. They set technical direction, mentor others, and solve cross-team problems. Writing and communication are key skills. Build a network of trust." },
  { title: "Article - Embeddings Are Underrated", content: "Embeddings capture meaning in numbers. Use cases beyond search: clustering, anomaly detection, recommendations. Local models like nomic-embed-text make it free and private. The building block of AI apps." },
  { title: "Highlights - Refactoring", content: "Refactoring improves code without changing behavior. Small, safe steps. Run tests after each change. Code smells indicate when to refactor. Extract method is the most common refactoring." },
  { title: "Blog - The Future of Note-Taking", content: "Notes are becoming AI-powered. Automatic linking, summarization, and retrieval. The best note is one you can find when you need it. Semantic search changes everything." },
  { title: "Highlights - Domain-Driven Design", content: "Ubiquitous language shared by developers and domain experts. Bounded contexts define model boundaries. Aggregates ensure consistency. Events for loose coupling between contexts." },
  { title: "Article - Personal Knowledge Management", content: "PKM is the practice of capturing, organizing, and retrieving information. Tools matter less than process. Build a system that works for your brain. Review regularly to reinforce connections." },
];

// --- Core Functions ---

function cosineSimilarity(a: number[], b: number[]): number {
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const normA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const normB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dot / (normA * normB);
}

async function generateEmbedding(text: string): Promise<{ embedding: number[]; timeMs: number }> {
  const start = performance.now();
  const res = await fetch(OLLAMA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: text }),
  });
  if (!res.ok) throw new Error(`Ollama error: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const timeMs = performance.now() - start;
  return { embedding: data.embeddings[0], timeMs };
}

async function main() {
  console.log("=== Ollama Embeddings Validation ===\n");
  console.log(`Model: ${MODEL}`);
  console.log(`Notes: ${testNotes.length}`);
  console.log("");

  // Step 1: Generate embeddings
  console.log("--- Generating Embeddings ---");
  const embeddings: number[][] = [];
  const times: number[] = [];
  
  for (let i = 0; i < testNotes.length; i++) {
    const note = testNotes[i];
    const text = `${note.title}\n${note.content}`;
    const { embedding, timeMs } = await generateEmbedding(text);
    embeddings.push(embedding);
    times.push(timeMs);
    if ((i + 1) % 20 === 0) console.log(`  Generated ${i + 1}/${testNotes.length}...`);
  }

  const totalEmbeddingTime = times.reduce((a, b) => a + b, 0);
  const avgEmbeddingTime = totalEmbeddingTime / times.length;
  const dimensions = embeddings[0].length;

  console.log(`\n  Total embedding time: ${(totalEmbeddingTime / 1000).toFixed(2)}s`);
  console.log(`  Average per embedding: ${avgEmbeddingTime.toFixed(1)}ms`);
  console.log(`  Embedding dimensions: ${dimensions}`);

  // Step 2: Similarity search
  console.log("\n--- Similarity Search Tests ---");
  const queryIndices = [3, 22, 45, 67, 85]; // spread across categories
  const searchLatencies: number[] = [];

  for (const qi of queryIndices) {
    const queryNote = testNotes[qi];
    const queryEmb = embeddings[qi];

    const searchStart = performance.now();
    const similarities: { index: number; score: number }[] = [];
    for (let i = 0; i < embeddings.length; i++) {
      if (i === qi) continue;
      similarities.push({ index: i, score: cosineSimilarity(queryEmb, embeddings[i]) });
    }
    similarities.sort((a, b) => b.score - a.score);
    const searchTime = performance.now() - searchStart;
    searchLatencies.push(searchTime);

    const top5 = similarities.slice(0, 5);
    console.log(`\n  Query: "${queryNote.title}"`);
    console.log(`  Search latency: ${searchTime.toFixed(2)}ms`);
    console.log(`  Top 5 similar:`);
    for (const r of top5) {
      console.log(`    ${r.score.toFixed(4)} - "${testNotes[r.index].title}"`);
    }
  }

  // Step 3: Report
  const avgSearchLatency = searchLatencies.reduce((a, b) => a + b, 0) / searchLatencies.length;
  const allSearchUnder200 = searchLatencies.every(l => l < 200);
  const pass = allSearchUnder200 && embeddings.length === testNotes.length;

  console.log("\n--- Final Report ---");
  console.log(`  Embedding dimensions: ${dimensions}`);
  console.log(`  Total embedding time: ${(totalEmbeddingTime / 1000).toFixed(2)}s`);
  console.log(`  Avg embedding time: ${avgEmbeddingTime.toFixed(1)}ms`);
  console.log(`  Avg search latency: ${avgSearchLatency.toFixed(2)}ms`);
  console.log(`  Max search latency: ${Math.max(...searchLatencies).toFixed(2)}ms`);
  console.log(`  All searches <200ms: ${allSearchUnder200}`);
  console.log(`\n  VERDICT: ${pass ? "✅ PASS" : "❌ FAIL"}`);
}

main().catch(console.error);
