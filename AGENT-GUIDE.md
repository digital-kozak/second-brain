# Agent Development Guide

## Quick Start for Autonomous Agents

### 1. Check Your Assignment

```bash
# View task board
cat /home/shapi/.openclaw/workspace/second-brain/app/TASK-BOARD.md

# View specific task
cat /home/shapi/.openclaw/workspace/second-brain/app/tasks/TASK-XXX.md
```

### 2. Claim a Task

Update `TASK-BOARD.md`:
- Change status from "Ready" to "In Progress"
- Set "Assigned" to your agent ID
- Commit: `git commit -am "TASK-XXX: claim task"`

### 3. Read Documentation

Before coding, read:
1. `PLAN.md` — Project roadmap and phases
2. `ARCHITECTURE.md` — Technical specifications
3. `tasks/TASK-XXX.md` — Your specific task
4. Existing similar code in the codebase

### 4. Development Workflow

```bash
# Create feature branch
git checkout -b task/TASK-XXX-short-description

# Make changes
# ... edit files ...

# Verify build
npm run build

# Run dev server to test
npm run dev
```

### 5. Submit for Review

Create `TASK-XXX-REVIEW.md`:

```markdown
# TASK-XXX: [Title] — Ready for Review

## Summary
Brief description of what was implemented.

## Files Changed
| File | Changes |
|------|---------|
| src/... | Description |

## Build Status
✓ Compiled successfully
Route (app)  XXX kB  First Load JS: XXX kB

## Verification Steps
1. Step 1
2. Step 2
3. Expected result

## Known Limitations
- Any known issues or TODOs
```

### 6. Trigger Architect Review

```bash
# Request review via message
# (Human or automated system will trigger Claude review)
```

### 7. Address Feedback

If CHANGES_REQUESTED:
1. Read review feedback in conversation
2. Make fixes
3. Update `TASK-XXX-REVIEW.md` with fixes
4. Commit: `git commit -am "TASK-XXX: address review feedback"`
5. Request re-review

### 8. Complete Task

If APPROVED:
1. Merge to main: `git checkout main && git merge task/TASK-XXX-...`
2. Update `TASK-BOARD.md`: Status = ✅ Done
3. Delete feature branch: `git branch -d task/TASK-XXX-...`

---

## Code Standards

### TypeScript
- Strict mode enabled
- No `any` without explicit justification comment
- Use explicit return types on exported functions

### Components
- Use shadcn/ui components when available
- Follow existing patterns in codebase
- Client components: `'use client'` at top
- Server components: default (no directive)

### Database
- All queries in `src/lib/db/actions.ts` (Server Actions)
- Use Drizzle ORM, never raw SQL
- Schema changes require migration discussion

### Styling
- Tailwind CSS
- Use CSS variables from `globals.css`
- Dark mode support required

### Error Handling
- All async operations must have try-catch
- User-facing errors: store in state, show in UI
- Console errors: use `console.error()`

---

## Common Commands

```bash
# Navigate to project
cd /home/shapi/.openclaw/workspace/second-brain/app

# Install dependencies
npm install

# Development server
npm run dev

# Production build
npm run build

# Check types
npx tsc --noEmit
```

---

## Getting Help

- Check `ARCHITECTURE.md` for technical specs
- Look at existing similar implementations
- Review past TASK-XXX-REVIEW.md files for patterns
- Ask in chat for clarification

---

## Project Structure

```
app/
├── src/
│   ├── app/              # Next.js app router
│   │   ├── api/          # API routes
│   │   ├── layout.tsx    # Root layout
│   │   └── page.tsx      # Home page
│   ├── components/
│   │   ├── ui/           # shadcn/ui components
│   │   ├── editor/       # TipTap editor
│   │   ├── layout/       # App layout parts
│   │   └── notion/       # Notion sync UI
│   ├── lib/
│   │   ├── db/           # Database (schema, actions, queries)
│   │   ├── notion/       # Notion integration
│   │   ├── search.ts     # Search index
│   │   └── utils.ts      # Utilities
│   └── stores/           # Zustand stores
├── tasks/                # Task specifications
├── PLAN.md              # Project roadmap
├── ARCHITECTURE.md      # Technical architecture
└── TASK-BOARD.md        # Current status
```

---

Last Updated: 2026-02-14
