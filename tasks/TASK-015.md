# TASK-015: Background Sync (Cron)

## Status: Ready for Development

## Priority: P2
## Category: Feature
## Assigned: TBD
## Dependencies: TASK-012, TASK-013

---

## Description

Implement automatic background synchronization with Notion using a polling mechanism. Sync runs periodically without user intervention.

## Acceptance Criteria

- [ ] Background sync service/poller
- [ ] Configurable sync intervals (default: 5 min)
- [ ] Sync on app focus/visibility change
- [ ] Visual indicator when sync is in progress
- [ ] Last sync timestamp display
- [ ] Pause/resume sync toggle
- [ ] Handle offline gracefully (queue for later)

## Technical Details

### Sync Intervals (per ARCHITECTURE.md)

```typescript
const SYNC_INTERVALS = {
  tasks: 30_000,    // 30 seconds
  logs: 30_000,     // 30 seconds
  agents: 60_000,   // 1 minute
  projects: 120_000 // 2 minutes
}
```

For Second Brain, use:
```typescript
const SYNC_INTERVAL = 5 * 60 * 1000 // 5 minutes
```

### Implementation Options

**Option A: setInterval in useEffect (simpler)**
```typescript
// In layout or provider
useEffect(() => {
  if (!autoSyncEnabled) return
  
  const interval = setInterval(() => {
    if (document.visibilityState === 'visible') {
      syncNotesFromNotion()
    }
  }, SYNC_INTERVAL)
  
  return () => clearInterval(interval)
}, [autoSyncEnabled])
```

**Option B: Web Worker (better)**
Keep sync running even when tab is backgrounded.

**Option C: Service Worker (best)**
True background sync, works when app is closed.

Start with Option A for simplicity.

### Files to Create/Modify

1. `src/lib/sync/poller.ts` — Background sync logic
2. `src/components/sync/SyncStatus.tsx` — UI indicator
3. `src/stores/sync.ts` — Zustand store for sync state
4. `src/components/layout/AppLayout.tsx` — Integrate poller

### UI Components

```typescript
interface SyncState {
  isSyncing: boolean
  lastSyncAt: Date | null
  nextSyncAt: Date | null
  autoSyncEnabled: boolean
  pendingChanges: number
}
```

**SyncStatus component:**
- Spinner when syncing
- "Synced 2 min ago" text
- Dot indicator (green=synced, yellow=pending, red=error)
- Click to sync now
- Dropdown: Auto-sync toggle, sync interval

### Visibility API

```typescript
// Sync immediately when user returns to tab
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    syncNotesFromNotion()
  }
})
```

### Online/Offline Handling

```typescript
window.addEventListener('online', () => {
  // Trigger sync
})

window.addEventListener('offline', () => {
  // Show offline indicator, queue changes
})
```

## UI Mockup

```
Header:
┌────────────────────────────────────────┐
│ ☰  Second Brain    🔄 Synced 2m ago ⚙️ │
└────────────────────────────────────────┘
                      ↑
           Click to sync now / open settings

Dropdown:
┌─────────────────┐
│ Sync Now        │
│ ─────────────── │
│ ☑ Auto-sync     │
│ Every 5 minutes │
│ ─────────────── │
│ Last sync: 2m   │
│ Next sync: 3m   │
└─────────────────┘
```

## Estimated Effort

2-3 hours

## Related

- TASK-012: Bidirectional sync
- TASK-013: Token persistence (needed for background API calls)
