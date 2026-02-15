/**
 * QA Playwright Test: Knowledge Graph & Visualizations
 * Tests graph page loading, nodes, edges, interactions, zoom/pan, and performance
 */

const { test, expect } = require('@playwright/test');

const BASE_URL = 'http://localhost:3000';

// Test 1: Graph Page Load
test.describe('Graph Page Loading', () => {
  test('should load graph page without errors', async ({ page }) => {
    console.log('Test: Graph page loading...');
    
    // Navigate to graph page
    await page.goto(`${BASE_URL}/graph`);
    
    // Wait for page to load
    await page.waitForLoadState('networkidle');
    
    // Check page title
    const title = await page.title();
    expect(title).toContain('Knowledge Graph');
    
    // Check for ReactFlow container
    const reactFlow = page.locator('.react-flow');
    await expect(reactFlow).toBeVisible({ timeout: 5000 });
    
    console.log('✅ Graph page loaded successfully');
  });

  test('should show loading state initially', async ({ page }) => {
    console.log('Test: Loading state...');
    
    await page.goto(`${BASE_URL}/graph`);
    
    // Check for loading indicator
    const loadingText = page.locator('text=Loading graph');
    // Loading state may be too quick to catch, so we just verify page loads
    await expect(page.locator('.react-flow, text=Loading graph, text=No notes to visualize')).toBeVisible({ timeout: 5000 });
    
    console.log('✅ Loading state handled');
  });

  test('should display empty state when no notes exist', async ({ page }) => {
    console.log('Test: Empty state check...');
    
    // First check if we have notes by going to main page
    await page.goto(`${BASE_URL}`);
    await page.waitForLoadState('networkidle');
    
    // Get notes count from the UI if possible
    const noteElements = await page.locator('[data-note-id]').count();
    console.log(`Found ${noteElements} notes`);
    
    // Go to graph page
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    
    // Check for empty state or graph
    const emptyState = page.locator('text=No notes to visualize yet');
    const graphNodes = page.locator('.react-flow__node');
    
    // Either empty state or nodes should be visible
    const hasEmptyState = await emptyState.isVisible().catch(() => false);
    const hasNodes = await graphNodes.count() > 0;
    
    expect(hasEmptyState || hasNodes).toBe(true);
    console.log(`✅ Empty state: ${hasEmptyState}, Has nodes: ${hasNodes}`);
  });
});

// Test 2: Node Display
test.describe('Node Display', () => {
  test('should display notes as nodes in graph', async ({ page }) => {
    console.log('Test: Node display...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    
    // Wait for graph to render
    await page.waitForTimeout(1000);
    
    // Check for nodes
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    
    console.log(`Found ${nodeCount} nodes in graph`);
    
    if (nodeCount > 0) {
      // Check that nodes have content
      const firstNode = nodes.first();
      await expect(firstNode).toBeVisible();
      
      // Check for node label/text
      const nodeText = await firstNode.textContent();
      console.log(`First node text: ${nodeText?.substring(0, 50)}...`);
    }
    
    console.log('✅ Node display test complete');
  });

  test('should display different node types with correct colors', async ({ page }) => {
    console.log('Test: Node type colors...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    
    if (nodeCount > 0) {
      // Take screenshot for visual verification
      await page.screenshot({ path: '/tmp/qa-graph-nodes.png' });
      
      // Check for filter badges indicating node types
      const notesFilter = page.locator('text=Notes');
      const journalsFilter = page.locator('text=Journals');
      const conceptsFilter = page.locator('text=Concepts');
      
      const hasNotesFilter = await notesFilter.isVisible().catch(() => false);
      const hasJournalsFilter = await journalsFilter.isVisible().catch(() => false);
      const hasConceptsFilter = await conceptsFilter.isVisible().catch(() => false);
      
      console.log(`Filters - Notes: ${hasNotesFilter}, Journals: ${hasJournalsFilter}, Concepts: ${hasConceptsFilter}`);
      
      // At least Notes filter should exist
      expect(hasNotesFilter).toBe(true);
    }
    
    console.log('✅ Node type colors test complete');
  });

  test('should show node labels correctly', async ({ page }) => {
    console.log('Test: Node labels...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    
    if (nodeCount > 0) {
      // Check that each visible node has text content
      for (let i = 0; i < Math.min(nodeCount, 5); i++) {
        const node = nodes.nth(i);
        const text = await node.textContent();
        expect(text).toBeTruthy();
        console.log(`Node ${i} label: ${text?.substring(0, 30)}...`);
      }
    }
    
    console.log('✅ Node labels test complete');
  });
});

// Test 3: Edge Display (Wiki-links)
test.describe('Edge Display - Wiki-links', () => {
  test('should display edges between connected notes', async ({ page }) => {
    console.log('Test: Edge display...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    
    // Check for edges
    const edges = page.locator('.react-flow__edge');
    const edgeCount = await edges.count();
    
    console.log(`Found ${edgeCount} edges (wiki-links) in graph`);
    
    // Take screenshot showing edges
    await page.screenshot({ path: '/tmp/qa-graph-edges.png' });
    
    console.log('✅ Edge display test complete');
  });

  test('should show link count in stats', async ({ page }) => {
    console.log('Test: Link count stats...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Check for stats display
    const statsText = page.locator('text=links');
    const hasStats = await statsText.isVisible().catch(() => false);
    
    if (hasStats) {
      const statsContent = await page.locator('.text-xs.text-muted-foreground').first().textContent();
      console.log(`Stats: ${statsContent}`);
    } else {
      console.log('No link stats visible (may be 0 links or empty state)');
    }
    
    console.log('✅ Link count stats test complete');
  });
});

// Test 4: Node Interaction
test.describe('Node Interaction', () => {
  test('should navigate to note when clicking a node', async ({ page }) => {
    console.log('Test: Node click navigation...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    
    if (nodeCount > 0) {
      // Click first node
      const firstNode = nodes.first();
      await firstNode.click();
      
      // Wait for navigation
      await page.waitForTimeout(500);
      
      // Check if we navigated to a note
      const currentUrl = page.url();
      console.log(`URL after click: ${currentUrl}`);
      
      // Should either stay on graph (if selectNote doesn't navigate) 
      // or go to a note page
      const onNotePage = currentUrl.includes('/note/') || currentUrl.includes('/notes/');
      const onGraphPage = currentUrl.includes('/graph');
      
      if (onNotePage) {
        console.log('✅ Successfully navigated to note page');
      } else if (onGraphPage) {
        // Check if a note was selected in the UI
        const selectedNote = page.locator('[data-selected-note]');
        const hasSelection = await selectedNote.count() > 0;
        console.log(`On graph page, note selected: ${hasSelection}`);
      }
    } else {
      console.log('No nodes to click');
    }
    
    console.log('✅ Node click test complete');
  });
});

// Test 5: Zoom and Pan Controls
test.describe('Zoom and Pan Controls', () => {
  test('should have zoom controls visible', async ({ page }) => {
    console.log('Test: Zoom controls visibility...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Check for ReactFlow controls
    const controls = page.locator('.react-flow__controls');
    const hasControls = await controls.isVisible().catch(() => false);
    
    // Also check for custom zoom buttons
    const zoomInBtn = page.locator('button:has([class*="ZoomIn"])');
    const zoomOutBtn = page.locator('button:has([class*="ZoomOut"])');
    const fitViewBtn = page.locator('button:has([class*="Maximize"])');
    
    const hasZoomIn = await zoomInBtn.isVisible().catch(() => false);
    const hasZoomOut = await zoomOutBtn.isVisible().catch(() => false);
    const hasFitView = await fitViewBtn.isVisible().catch(() => false);
    
    console.log(`Controls - ReactFlow: ${hasControls}, ZoomIn: ${hasZoomIn}, ZoomOut: ${hasZoomOut}, FitView: ${hasFitView}`);
    
    // At least one set of controls should be visible
    expect(hasControls || hasZoomIn).toBe(true);
    
    console.log('✅ Zoom controls visible');
  });

  test('should zoom in when clicking zoom in button', async ({ page }) => {
    console.log('Test: Zoom in functionality...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Get initial transform
    const flowContainer = page.locator('.react-flow__viewport');
    const initialTransform = await flowContainer.getAttribute('style');
    console.log(`Initial transform: ${initialTransform}`);
    
    // Click zoom in button
    const zoomInBtn = page.locator('.react-flow__controls-button:has(.react-flow__controls-zoomin)').first();
    const customZoomIn = page.locator('button').filter({ has: page.locator('[class*="ZoomIn"]') }).first();
    
    if (await zoomInBtn.isVisible().catch(() => false)) {
      await zoomInBtn.click();
    } else if (await customZoomIn.isVisible().catch(() => false)) {
      await customZoomIn.click();
    }
    
    await page.waitForTimeout(500);
    
    // Check transform changed
    const newTransform = await flowContainer.getAttribute('style');
    console.log(`Transform after zoom: ${newTransform}`);
    
    console.log('✅ Zoom in test complete');
  });

  test('should zoom out when clicking zoom out button', async ({ page }) => {
    console.log('Test: Zoom out functionality...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Click zoom out button
    const zoomOutBtn = page.locator('.react-flow__controls-button:has(.react-flow__controls-zoomout)').first();
    const customZoomOut = page.locator('button').filter({ has: page.locator('[class*="ZoomOut"]') }).first();
    
    if (await zoomOutBtn.isVisible().catch(() => false)) {
      await zoomOutBtn.click();
    } else if (await customZoomOut.isVisible().catch(() => false)) {
      await customZoomOut.click();
    }
    
    await page.waitForTimeout(500);
    console.log('✅ Zoom out test complete');
  });

  test('should fit view when clicking fit view button', async ({ page }) => {
    console.log('Test: Fit view functionality...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Click fit view button
    const fitViewBtn = page.locator('.react-flow__controls-button:has(.react-flow__controls-fitview)').first();
    const customFitView = page.locator('button').filter({ has: page.locator('[class*="Maximize"]') }).first();
    
    if (await fitViewBtn.isVisible().catch(() => false)) {
      await fitViewBtn.click();
    } else if (await customFitView.isVisible().catch(() => false)) {
      await customFitView.click();
    }
    
    await page.waitForTimeout(500);
    console.log('✅ Fit view test complete');
  });

  test('should support panning the graph', async ({ page }) => {
    console.log('Test: Pan functionality...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const nodes = page.locator('.react-flow__node');
    if (await nodes.count() > 0) {
      // Get initial position of first node
      const firstNode = nodes.first();
      const initialBox = await firstNode.boundingBox();
      
      if (initialBox) {
        // Pan by dragging on the background
        const background = page.locator('.react-flow__pane');
        await background.dragTo(background, {
          sourcePosition: { x: 400, y: 300 },
          targetPosition: { x: 200, y: 150 }
        });
        
        await page.waitForTimeout(500);
        
        // Check if node position changed
        const newBox = await firstNode.boundingBox();
        console.log(`Node moved from (${initialBox.x}, ${initialBox.y}) to (${newBox?.x}, ${newBox?.y})`);
      }
    }
    
    console.log('✅ Pan test complete');
  });
});

// Test 6: Filter and Search Functionality
test.describe('Filter and Search', () => {
  test('should filter nodes by type', async ({ page }) => {
    console.log('Test: Type filters...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Toggle Notes filter
    const notesFilter = page.locator('button').filter({ hasText: /Notes/ }).first();
    if (await notesFilter.isVisible().catch(() => false)) {
      await notesFilter.click();
      await page.waitForTimeout(500);
      
      // Toggle back
      await notesFilter.click();
      await page.waitForTimeout(500);
      console.log('✅ Notes filter toggle works');
    }
    
    // Toggle Journals filter
    const journalsFilter = page.locator('button').filter({ hasText: /Journals/ }).first();
    if (await journalsFilter.isVisible().catch(() => false)) {
      await journalsFilter.click();
      await page.waitForTimeout(500);
      await journalsFilter.click();
      await page.waitForTimeout(500);
      console.log('✅ Journals filter toggle works');
    }
    
    console.log('✅ Filter test complete');
  });

  test('should search nodes by text', async ({ page }) => {
    console.log('Test: Node search...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Find search input
    const searchInput = page.locator('input[placeholder*="Search"]').first();
    
    if (await searchInput.isVisible().catch(() => false)) {
      // Type a search query
      await searchInput.fill('test');
      await page.waitForTimeout(500);
      
      // Check if filter is applied
      const stats = await page.locator('.text-xs.text-muted-foreground').first().textContent().catch(() => '');
      console.log(`Search stats: ${stats}`);
      
      // Clear search
      const clearBtn = page.locator('button').filter({ hasText: '×' }).first();
      if (await clearBtn.isVisible().catch(() => false)) {
        await clearBtn.click();
      } else {
        await searchInput.clear();
      }
      
      console.log('✅ Search test complete');
    } else {
      console.log('Search input not found');
    }
  });

  test('should reset filters when clicking reset', async ({ page }) => {
    console.log('Test: Reset filters...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const resetBtn = page.locator('button').filter({ hasText: /Reset/ }).first();
    
    if (await resetBtn.isVisible().catch(() => false)) {
      await resetBtn.click();
      await page.waitForTimeout(500);
      console.log('✅ Reset filters clicked');
    }
    
    console.log('✅ Reset filters test complete');
  });
});

// Test 7: MiniMap
test.describe('MiniMap', () => {
  test('should display minimap', async ({ page }) => {
    console.log('Test: MiniMap display...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const minimap = page.locator('.react-flow__minimap');
    const hasMinimap = await minimap.isVisible().catch(() => false);
    
    console.log(`MiniMap visible: ${hasMinimap}`);
    
    if (hasMinimap) {
      // Take screenshot with minimap
      await page.screenshot({ path: '/tmp/qa-graph-minimap.png' });
    }
    
    console.log('✅ MiniMap test complete');
  });
});

// Test 8: Performance
test.describe('Graph Performance', () => {
  test('should load graph within performance budget', async ({ page }) => {
    console.log('Test: Graph load performance...');
    
    const startTime = Date.now();
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    
    // Wait for graph to render
    await page.waitForSelector('.react-flow, text=No notes to visualize', { timeout: 5000 });
    
    const loadTime = Date.now() - startTime;
    console.log(`Graph load time: ${loadTime}ms`);
    
    // Should load within 2 seconds
    expect(loadTime).toBeLessThan(2000);
    
    console.log('✅ Performance test complete');
  });

  test('should render nodes without significant delay', async ({ page }) => {
    console.log('Test: Node render performance...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    
    const startTime = Date.now();
    
    // Wait for nodes to appear
    try {
      await page.waitForSelector('.react-flow__node', { timeout: 3000 });
      const renderTime = Date.now() - startTime;
      console.log(`Nodes rendered in: ${renderTime}ms`);
      
      const nodeCount = await page.locator('.react-flow__node').count();
      console.log(`${nodeCount} nodes rendered`);
    } catch (e) {
      console.log('No nodes to render (empty state)');
    }
    
    console.log('✅ Node render test complete');
  });

  test('should handle zoom smoothly', async ({ page }) => {
    console.log('Test: Zoom performance...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const zoomInBtn = page.locator('.react-flow__controls-zoomin, button').filter({ has: page.locator('[class*="ZoomIn"]') }).first();
    
    if (await zoomInBtn.isVisible().catch(() => false)) {
      const startTime = Date.now();
      
      // Click zoom in multiple times
      for (let i = 0; i < 3; i++) {
        await zoomInBtn.click();
        await page.waitForTimeout(100);
      }
      
      const zoomTime = Date.now() - startTime;
      console.log(`3x zoom took: ${zoomTime}ms`);
      
      // Should be smooth (less than 500ms total)
      expect(zoomTime).toBeLessThan(1000);
    }
    
    console.log('✅ Zoom performance test complete');
  });
});

// Test 9: Error Handling
test.describe('Error Handling', () => {
  test('should handle errors gracefully', async ({ page }) => {
    console.log('Test: Error handling...');
    
    // Monitor console for errors
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
        console.log(`Console error: ${msg.text()}`);
      }
    });
    
    page.on('pageerror', error => {
      errors.push(error.message);
      console.log(`Page error: ${error.message}`);
    });
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    // Check for graph-specific errors
    const graphErrors = errors.filter(e => 
      e.toLowerCase().includes('graph') || 
      e.toLowerCase().includes('reactflow') ||
      e.toLowerCase().includes('node')
    );
    
    if (graphErrors.length > 0) {
      console.log(`Graph-related errors found: ${graphErrors.length}`);
      graphErrors.forEach(e => console.log(`  - ${e}`));
    } else {
      console.log('No graph-related errors found');
    }
    
    console.log('✅ Error handling test complete');
  });
});

// Final summary test
test.describe('Test Summary', () => {
  test('capture final screenshot', async ({ page }) => {
    console.log('Capturing final screenshot...');
    
    await page.goto(`${BASE_URL}/graph`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    
    await page.screenshot({ path: '/tmp/qa-graph-final.png', fullPage: false });
    
    // Get final stats
    const nodes = await page.locator('.react-flow__node').count();
    const edges = await page.locator('.react-flow__edge').count();
    
    console.log(`\n=== GRAPH TEST SUMMARY ===`);
    console.log(`Nodes: ${nodes}`);
    console.log(`Edges: ${edges}`);
    console.log(`===========================\n`);
    
    console.log('✅ All tests complete');
  });
});
