// Test script for Phase 1 QA
import { db } from './src/lib/db/index.ts'
import { sql } from 'drizzle-orm'
import { 
  createNote, 
  getAllNotes, 
  updateNote, 
  deleteNote, 
  getOrCreateDailyJournal,
  getNoteById,
  searchNotes,
  getAllTags
} from './src/lib/db/actions.ts'

async function testCRUD() {
  console.log('=== Phase 1: Testing Note CRUD ===\n')
  
  // Get initial count
  const initialResult = db.select({ count: sql`count(*)` }).from({ tableName: 'notes' } as any).get()
  console.log(`Initial note count: ${initialResult?.count || 0}`)
  
  // Test CREATE
  console.log('\n1. Testing CREATE note...')
  const newNote = await createNote({
    title: 'Test Note - QA Phase 1',
    content: '<p>This is a test note for QA Phase 1 testing.</p>',
    type: 'note',
    tags: ['test', 'qa', 'phase1']
  })
  console.log(`✅ Created note: ${newNote.id}`)
  console.log(`   Title: ${newNote.title}`)
  console.log(`   Type: ${newNote.type}`)
  console.log(`   Tags: ${newNote.tags}`)
  
  // Test READ
  console.log('\n2. Testing READ note...')
  const fetchedNote = await getNoteById(newNote.id)
  if (fetchedNote) {
    console.log(`✅ Fetched note: ${fetchedNote.title}`)
  } else {
    console.log('❌ Failed to fetch note')
  }
  
  // Test UPDATE
  console.log('\n3. Testing UPDATE note...')
  const updatedNote = await updateNote(newNote.id, {
    title: 'Test Note - QA Phase 1 (Updated)',
    content: '<p>Updated content with #updated tag</p>',
    tags: ['test', 'qa', 'updated']
  })
  if (updatedNote) {
    console.log(`✅ Updated note: ${updatedNote.title}`)
    console.log(`   New tags: ${updatedNote.tags}`)
  } else {
    console.log('❌ Failed to update note')
  }
  
  // Test SEARCH
  console.log('\n4. Testing SEARCH...')
  const searchResults = await searchNotes('QA Phase 1')
  console.log(`✅ Search returned ${searchResults.length} results`)
  searchResults.forEach(note => {
    console.log(`   - ${note.title}`)
  })
  
  // Test TAGS
  console.log('\n5. Testing TAGS extraction...')
  const allTags = await getAllTags()
  console.log(`✅ Found ${allTags.length} unique tags: ${allTags.join(', ')}`)
  
  // Test DELETE
  console.log('\n6. Testing DELETE note...')
  const deleted = await deleteNote(newNote.id)
  if (deleted) {
    console.log(`✅ Deleted note: ${newNote.id}`)
  } else {
    console.log('❌ Failed to delete note')
  }
  
  // Verify deletion
  const afterDelete = await getNoteById(newNote.id)
  if (!afterDelete) {
    console.log('✅ Verified: Note no longer exists')
  } else {
    console.log('❌ Note still exists after deletion')
  }
  
  // Get final count
  const finalResult = db.select({ count: sql`count(*)` }).from({ tableName: 'notes' } as any).get()
  console.log(`\nFinal note count: ${finalResult?.count || 0}`)
  
  return { initialCount: initialResult?.count || 0, finalCount: finalResult?.count || 0 }
}

async function testDailyJournal() {
  console.log('\n=== Testing Daily Journal ===\n')
  
  try {
    const journal = await getOrCreateDailyJournal()
    console.log(`✅ Daily journal created/fetched: ${journal.id}`)
    console.log(`   Title: ${journal.title}`)
    console.log(`   Type: ${journal.type}`)
    return journal
  } catch (error) {
    console.log(`❌ Daily journal failed: ${error}`)
    return null
  }
}

async function main() {
  try {
    const crudResult = await testCRUD()
    const journalResult = await testDailyJournal()
    
    console.log('\n=== Test Summary ===')
    console.log(`CRUD Test: ${crudResult.initialCount === crudResult.finalCount ? '✅ PASSED' : '❌ FAILED'}`)
    console.log(`Daily Journal: ${journalResult ? '✅ PASSED' : '❌ FAILED'}`)
    
    process.exit(0)
  } catch (error) {
    console.error('Test failed:', error)
    process.exit(1)
  }
}

main()
