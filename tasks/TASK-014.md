# TASK-014: Conflict Resolution UI

## Status: Ready for Development

## Priority: P2
## Category: Feature
## Assigned: TBD
## Dependencies: TASK-012, TASK-013

---

## Description

Build UI for resolving conflicts when the same note has been modified both locally and in Notion. Show side-by-side diff and let user choose which version to keep.

## Acceptance Criteria

- [ ] Detect conflicts during sync (local modified vs Notion modified since last sync)
- [ ] Conflict indicator in UI (badge on sync button)
- [ ] Conflict resolution modal/dialog
- [ ] Side-by-side diff view (local vs Notion)
- [ ] Actions: Keep Local, Keep Notion, Merge Manually
- [ ] Update sync state after resolution

## Technical Details

### Conflict Detection

```typescript
// In syncNotesFromNotion()
if (localNote.updatedAt > lastSyncAt && notionUpdatedAt > lastSyncAt) {
  // Conflict! Both modified since last sync
  await markConflict(localNote.id, notionId, localNote, notionData)
}
```

### Conflict State in DB

```typescript
// sync_state table already has conflictData field
interface ConflictData {
  localVersion: { title, content, updatedAt }
  notionVersion: { title, content, updatedAt }
  detectedAt: string
}
```

### UI Components

1. **ConflictBadge** — Shows count on NotionSyncButton
2. **ConflictList** — List of all conflicts
3. **ConflictResolver** — Side-by-side diff + action buttons
4. **DiffViewer** — Highlight differences between versions

### Files to Create/Modify

1. `src/components/conflict/ConflictBadge.tsx`
2. `src/components/conflict/ConflictList.tsx`
3. `src/components/conflict/ConflictResolver.tsx`
4. `src/components/conflict/DiffViewer.tsx`
5. `src/lib/notion/conflicts.ts` — Conflict detection/resolution logic
6. `src/lib/db/actions.ts` — Add `resolveConflict()` action

## UI Mockup

```
┌─────────────────────────────────────────────────────────┐
│ ⚠️ 3 Conflicts Detected                          [Resolve All] │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ ┌─────────────┐                    ┌─────────────┐     │
│ │ 📄 Meeting  │                    │ 📄 Meeting  │     │
│ │ Local       │      vs            │ Notion      │     │
│ │ 2:30 PM     │                    │ 3:45 PM     │     │
│ ├─────────────┤                    ├─────────────┤     │
│ │ Discuss...  │                    │ Discuss...  │     │
│ │ + New point │                    │ + Different │     │
│ └─────────────┘                    └─────────────┘     │
│                                                         │
│     [Keep Local]  [Keep Notion]  [Edit Merge]          │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

## Diff Algorithm

Use a simple line-based diff or existing library:
```bash
npm install diff
```

```typescript
import { diffLines } from 'diff'

const differences = diffLines(localContent, notionContent)
```

## Estimated Effort

3-4 hours

## Related

- TASK-012: Bidirectional sync (provides conflict detection)
- TASK-013: Token persistence (for Notion API calls)
