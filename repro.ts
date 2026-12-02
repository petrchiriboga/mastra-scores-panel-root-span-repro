export {};

const base = process.env.MASTRA_URL ?? 'http://localhost:4111';

async function get(path: string) {
  const res = await fetch(`${base}${path}`);
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function post(path: string, body: unknown) {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const run = await post('/api/workflows/greet-workflow/start-async', { inputData: { message: 'hi' } });
console.log('workflow status:', run.status);

async function waitFor<T>(load: () => Promise<T | undefined>): Promise<T> {
  for (let i = 0; i < 30; i++) {
    const value = await load().catch(() => undefined);
    if (value) return value;
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('timed out');
}

const traceId: string = await waitFor(async () => (await get('/api/scores/scorer/always-one?perPage=1')).scores[0]?.traceId);
const spans: any[] = await waitFor(async () => {
  const { spans } = await get(`/api/observability/traces/${traceId}`);
  return spans.some((s: any) => s.spanType === 'agent_run') ? spans : undefined;
});
const root = spans.find((s: any) => !s.parentSpanId);
const agentSpan = spans.find((s: any) => s.spanType === 'agent_run');

console.log('trace:', traceId);
for (const s of spans) console.log(`  ${s.spanType.padEnd(16)} ${s.spanId} parent=${s.parentSpanId ?? '-'}  ${s.name}`);

const rootScores = await get(`/api/observability/traces/${traceId}/${root.spanId}/scores`);
const agentScores = await get(`/api/observability/traces/${traceId}/${agentSpan.spanId}/scores`);
console.log(`\nStudio trace Scores panel  GET /observability/traces/${traceId}/${root.spanId}/scores  -> ${rootScores.pagination.total} scores`);
console.log(`Agent span                 GET /observability/traces/${traceId}/${agentSpan.spanId}/scores  -> ${agentScores.pagination.total} scores`);
for (const s of agentScores.scores) console.log(`  ${s.scorerId} score=${s.score} spanId=${s.spanId} entityType=${s.entityType}`);
console.log(`\nStudio: ${base}/observability (open trace ${traceId}, Scores tab)`);
