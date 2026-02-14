#!/usr/bin/env tsx

const NOTION_TOKEN = process.env.NOTION_TOKEN;
if (!NOTION_TOKEN) { console.error("NOTION_TOKEN not set"); process.exit(1); }

const DATABASES = {
  TASKS:    { id: "30541d48-c73d-80fa-a7a1-e2d194b7efcb", intervalMs: 30_000 },
  LOGS:     { id: "30541d48-c73d-801a-87a3-e33879be5957", intervalMs: 30_000 },
  AGENTS:   { id: "30541d48-c73d-80cf-8870-c775b378163c", intervalMs: 60_000 },
  PROJECTS: { id: "30541d48-c73d-802a-897a-eff817f60864", intervalMs: 120_000 },
} as const;

const DURATION_MS = 5 * 60 * 1000;
const RATE_BUDGET = 180; // req/min max

interface PollRecord {
  db: string;
  timestamp: number;
  responseMs: number;
  status: number;
  error?: string;
}

const records: PollRecord[] = [];
let count429 = 0;
let count5xx = 0;
let countOther = 0;

async function poll(name: string, dbId: string) {
  const start = Date.now();
  try {
    const res = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${NOTION_TOKEN}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    const responseMs = Date.now() - start;
    const record: PollRecord = { db: name, timestamp: start, responseMs, status: res.status };
    if (res.status === 429) count429++;
    else if (res.status >= 500) count5xx++;
    else if (res.status >= 300) countOther++;
    records.push(record);
    const tag = res.status === 200 ? "✓" : `⚠ ${res.status}`;
    console.log(`[${new Date(start).toISOString()}] ${name.padEnd(10)} ${tag} ${responseMs}ms`);
  } catch (e: any) {
    const responseMs = Date.now() - start;
    countOther++;
    records.push({ db: name, timestamp: start, responseMs, status: 0, error: e.message });
    console.log(`[${new Date(start).toISOString()}] ${name.padEnd(10)} ✗ ${e.message}`);
  }
}

async function main() {
  console.log(`Starting tiered polling validation (${DURATION_MS / 60000} min)...\n`);
  const startTime = Date.now();
  const timers: NodeJS.Timeout[] = [];

  for (const [name, cfg] of Object.entries(DATABASES)) {
    // Poll immediately
    poll(name, cfg.id);
    // Then on interval
    timers.push(setInterval(() => poll(name, cfg.id), cfg.intervalMs));
  }

  await new Promise(resolve => setTimeout(resolve, DURATION_MS));
  timers.forEach(clearInterval);
  // Wait for in-flight
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Report
  const elapsed = (Date.now() - startTime) / 60000;
  const total = records.length;
  const avgPerMin = total / elapsed;

  // Per-minute buckets for peak
  const minuteBuckets: Record<number, number> = {};
  for (const r of records) {
    const min = Math.floor((r.timestamp - startTime) / 60000);
    minuteBuckets[min] = (minuteBuckets[min] || 0) + 1;
  }
  const peakPerMin = Math.max(...Object.values(minuteBuckets));

  // Avg response time per DB
  const dbStats: Record<string, { total: number; count: number }> = {};
  for (const r of records) {
    if (!dbStats[r.db]) dbStats[r.db] = { total: 0, count: 0 };
    dbStats[r.db].total += r.responseMs;
    dbStats[r.db].count++;
  }

  const pass = avgPerMin < RATE_BUDGET * 0.2 && count429 === 0;

  console.log(`\n${"=".repeat(50)}`);
  console.log("POLLING VALIDATION REPORT");
  console.log("=".repeat(50));
  console.log(`Duration:            ${elapsed.toFixed(1)} min`);
  console.log(`Total requests:      ${total}`);
  console.log(`Avg requests/min:    ${avgPerMin.toFixed(1)}`);
  console.log(`Peak requests/min:   ${peakPerMin}`);
  console.log(`Budget usage:        ${((avgPerMin / RATE_BUDGET) * 100).toFixed(1)}% of ${RATE_BUDGET} req/min`);
  console.log(`429 errors:          ${count429}`);
  console.log(`5xx errors:          ${count5xx}`);
  console.log(`Other errors:        ${countOther}`);
  console.log(`\nAvg response time per database:`);
  for (const [db, s] of Object.entries(dbStats)) {
    console.log(`  ${db.padEnd(10)} ${(s.total / s.count).toFixed(0)}ms (${s.count} polls)`);
  }
  console.log(`\nVerdict: ${pass ? "✅ PASS" : "❌ FAIL"}`);
  if (pass) console.log("  Under 20% rate budget, zero 429s.");
  else {
    if (count429 > 0) console.log("  FAIL: Got 429 rate limit errors.");
    if (avgPerMin >= RATE_BUDGET * 0.2) console.log(`  FAIL: Avg ${avgPerMin.toFixed(1)} req/min >= 20% budget (${RATE_BUDGET * 0.2}).`);
  }
}

main();
