# TASK-014 Review: Conflict Resolution UI

## Summary
Implemented a complete conflict resolution UI for the Second Brain Notion sync feature. When notes are modified both locally and in Notion, conflicts are detected and users can resolve them through a visual side-by-side diff interface.

## Files Created

### 1. `src/components/conflict/ConflictBadge.tsx`
- Shows a badge count on the sync button when conflicts exist
- Uses the `useConflictCount` hook for reactive updates
- Polls for changes every 30 seconds

### 2. `src/components/conflict/ConflictList.tsx`
- Displays a list of all pending conflicts
- Shows note title and modification timestamps for both versions
- Compact version available for small spaces

### 3. `src/components/conflict/ConflictResolver.tsx`
- Main modal dialog for resolving conflicts
- Tabs: Side-by-Side diff, Local Only, Notion Only, Edit Merge
- Resolution options: Keep Local, Keep Notion, Edit Merge
- Progress tracking through multiple conflicts

### 4. `src/components/conflict/DiffViewer.tsx`
- Side-by-side diff view using the `diff` library
- Inline diff for compact display
- Text diff with inline highlighting
- Color-coded additions (green) and removals (red)

### 5. `src/lib/notion/conflicts.ts`
- Server-side conflict resolution logic
- Functions: `getPendingConflicts()`, `getConflictCount()`, `markConflict()`, `resolveConflictKeepLocal()`, `resolveConflictKeepNotion()`, `resolveConflictWithMerge()`

### 6. `src/components/conflict/index.ts`
- Barrel export file for all conflict components

### 7. `src/components/ui/tabs.tsx`
- Tabs UI component using Radix UI

### 8. `src/components/notion/NotionSyncButton.tsx` (Modified)
- Added conflict badge to sync button
- Integrated conflict resolver dialog
- Shows compact conflict alert in sync dialog

## Dependencies Added
```bash
npm install diff
npm install -D @types/diff
```

## Features Implemented

### Conflict Detection
- Conflicts detected when both local and Notion versions modified since last sync
- Stored in `sync_state` table with `conflictData` JSON field

### UI Components
- **Badge**: Shows conflict count on sync button
- **List**: Scrollable list of all conflicts
- **Resolver**: Full-featured resolution modal with tabs
- **Diff Viewer**: Side-by-side and inline diff views

### Resolution Actions
- **Keep Local**: Preserves local version, marks for sync to Notion
- **Keep Notion**: Overwrites local with Notion version
- **Edit Merge**: Allows manual editing of merged content

## Technical Details

### Conflict Data Structure
```typescript
interface ConflictData {
  localVersion: { title, content, updatedAt }
  notionVersion: { title, content, updatedAt }
  detectedAt: string
}
```

### Diff Library Usage
```typescript
import { diffLines } from 'diff'
const differences = diffLines(localContent, notionContent)
```

## Integration Points

1. **NotionSyncButton** now shows conflict badge and launches resolver
2. **Sync functions** should call `markConflict()` when detecting conflicts
3. **Database** uses existing `sync_state.conflictData` field

## Testing Notes

- Test conflict detection by modifying the same note in both places
- Verify badge updates when conflicts are resolved
- Check diff highlighting for various content changes
- Verify all three resolution options work correctly

## Known Limitations

- Build currently fails due to pre-existing type error in `GraphView.tsx` (unrelated)
- Conflict detection logic needs to be added to sync.ts (marked in TASK-012)

## Future Enhancements

- Keyboard shortcuts for resolution actions
- Bulk resolution options
- Auto-merge for non-conflicting changes
- Conflict history/log
