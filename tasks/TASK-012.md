# TASK-012: Bidirectional Notion Sync

## Status: Ready for Development

## Priority: P1
## Category: Backend
## Assigned: TBD

---

## Description

Implement Notion → local sync to complete bidirectional synchronization. Currently only local → Notion works (TASK-011). This task enables importing notes from Notion and handling the full sync lifecycle.

## Acceptance Criteria

- [ ] Query Notion database for all pages
- [ ] Import new pages from Notion as local notes
- [ ] Detect duplicate notes (by title or notionId)
- [ ] Handle updated notes (Notion version newer than local)
- [ ] Store sync state for imported notes
- [ ] UI button to "Import from Notion"
- [ ] Show import progress/status
- [ ] Handle errors gracefully

## Technical Details

### Files to Modify

1. **src/lib/notion/sync.ts**
   - Implement full `syncNotesFromNotion()` function
   - Add duplicate detection logic
   - Add conflict detection (compare updatedAt timestamps)

2. **src/lib/db/actions.ts**
   - Add `createNoteFromNotion()` function
   - Handle Notion page properties mapping

3. **src/components/notion/NotionSyncButton.tsx**
   - Add "Import from Notion" button
   - Show import progress
   - Display imported count

### Implementation Hints

```typescript
// Pseudocode for import logic
async function syncNotesFromNotion() {
  const notionPages = await notion.databases.query({...})
  
  for (const page of notionPages.results) {
    const notionUpdatedAt = new Date(page.last_edited_time)
    const existingSync = await getSyncStateByNotionId(page.id)
    
    if (!existingSync) {
      // New note from Notion
      await createNoteFromNotion(page)
    } else {
      const localNote = await getNoteById(existingSync.localId)
      if (notionUpdatedAt > localNote.updatedAt) {
        // Notion has newer version
        await updateNoteFromNotion(localNote.id, page)
      }
    }
  }
}
```

### Conflict Resolution (Simplified for Chunk 1)

For this chunk, use "last-write-wins" based on timestamp:
- If Notion updatedAt > local updatedAt: update local
- If local updatedAt > Notion updatedAt: update Notion (already works)
- If equal: skip

Full conflict resolution UI comes in TASK-014.

## Testing Steps

1. Create a note in Notion database
2. Click "Import from Notion" in Second Brain
3. Verify note appears in local list
4. Edit in Notion, re-import
5. Verify local note updates

## Related

- Depends on: TASK-011 (OAuth and basic sync)
- Blocks: TASK-014 (Conflict resolution UI)
- See: TASK-011-REVIEW.md for OAuth implementation details

## Estimated Effort

2-3 hours
