# Second Brain — Agent Task Board

## Project Status: Phase 1.2 In Progress

### Completed ✅

| Task | Description | Assigned | Status |
|------|-------------|----------|--------|
| TASK-002 | Git repo + conventions | dev-lead-kimi | ✅ Done |
| TASK-004 | Drizzle + SQLite schema | dev-backend-kimi | ✅ Done |
| TASK-009 | Sidebar layout + theming | dev-frontend-kimi | ✅ Done |
| TASK-010 | FlexSearch + tag extraction | dev-frontend-kimi | ✅ Done |
| TASK-011 | Notion OAuth + sync (Chunk 1) | dev-backend-kimi | ✅ Done |
| TASK-013 | Token persistence (encrypted SQLite) | dev-backend-kimi | ✅ Done |

### Ready for Development 📋

| Task | Priority | Description | Assigned | Dependencies |
|------|----------|-------------|----------|--------------|
| TASK-012 | P1 | Bidirectional Notion sync (Notion → local) | dev-backend-kimi | TASK-011 | ✅ APPROVED |
| TASK-013 | P1 | Token persistence (encrypted SQLite) | dev-backend-kimi | TASK-011 | ✅ APPROVED |
| TASK-014 | P2 | Conflict resolution UI | dev-frontend-kimi | TASK-012 | In Progress |
| TASK-015 | P2 | Background sync (cron) | dev-frontend-kimi | TASK-012, TASK-013 | In Progress |
| TASK-016 | P2 | Knowledge graph visualization (React Flow) | dev-frontend-kimi | Phase 2.1 | In Progress |
| TASK-017 | P2 | Ollama embeddings integration | TBD | TASK-016 |
| TASK-018 | P3 | Export to markdown | TBD | — |
| TASK-019 | P3 | Mobile responsive polish | TBD | — |

### Active Reviews 🔍

None currently.

---

## Autonomous Agent Workflow

### For Dev Agents (Kimi)

1. **Pick up task:**
   ```bash
   # Check this file for ready tasks
   cat /home/shapi/.openclaw/workspace/second-brain/app/TASK-BOARD.md
   
   # Move to In Progress
   ```

2. **Before starting:**
   - Read PLAN.md and ARCHITECTURE.md
   - Check for existing review comments in TASK-XXX-REVIEW.md files
   - Create feature branch: `git checkout -b task/TASK-XXX-description`

3. **Development:**
   - Follow existing code patterns
   - Run `npm run build` before committing
   - Update this TASK-BOARD.md with status

4. **Submit for review:**
   - Create TASK-XXX-REVIEW.md with:
     - Summary
     - Files changed
     - Build status
     - Verification steps
   - Commit: `git commit -m "TASK-XXX: description"`
   - Trigger architect review via sessions_spawn

5. **Address feedback:**
   - Fix critical issues
   - Update REVIEW.md with fixes
   - Re-submit if major changes

### For Architect (Claude)

1. **Review criteria:**
   - Security (no secrets, proper auth)
   - Type safety (no `any`, strict TypeScript)
   - Architecture (follows project structure)
   - Performance (no N+1 queries, efficient renders)

2. **Review output:**
   - Verdict: APPROVED / CHANGES_REQUESTED
   - Critical issues (must fix)
   - Suggestions (optional)
   - Score: X/10

3. **Re-review:**
   - If CHANGES_REQUESTED, dev fixes and re-submits
   - If APPROVED, dev merges to main

---

## Quick Reference

### Project Location
`/home/shapi/.openclaw/workspace/second-brain/app/`

### Run Dev Server
```bash
cd /home/shapi/.openclaw/workspace/second-brain/app
npm run dev
```

### Build
```bash
npm run build
```

### Current Stack
- Next.js 15.5.12 + React + TypeScript
- Drizzle ORM + better-sqlite3
- TipTap editor + wiki-links
- shadcn/ui + Tailwind
- Zustand state management
- @notionhq/client for sync

### Environment Variables
Copy `.env.example` to `.env.local` and fill in:
```bash
NOTION_OAUTH_CLIENT_ID=
NOTION_OAUTH_CLIENT_SECRET=
NOTION_REDIRECT_URI=http://localhost:3000/api/notion/callback
NOTION_DATABASE_ID=
```

---

## Architecture Notes

- **Server Actions:** All DB operations via `src/lib/db/actions.ts`
- **Search:** In-memory index in `src/lib/search.ts`
- **Notion:** OAuth in `src/lib/notion/auth.ts`, sync in `src/lib/notion/sync.ts`
- **State:** Zustand stores in `src/stores/`
- **Components:** shadcn/ui components in `src/components/ui/`

---

Last Updated: 2026-02-14
