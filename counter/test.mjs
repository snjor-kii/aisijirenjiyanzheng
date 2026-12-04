import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import worker from './worker.mjs';

const origin = 'https://snjor-kii.github.io';
const directory = await mkdtemp(join(tmpdir(), 'aisiji-counter-test-'));
const bridge = spawn('python3', ['-I', fileURLToPath(new URL('./sqlite-test-bridge.py', import.meta.url)),
  join(directory, 'counter.sqlite'), fileURLToPath(new URL('./schema.sql', import.meta.url))],
  { stdio: ['pipe', 'pipe', 'ignore'] });
const pending = new Map();
let next = 0, checks = 0;
createInterface({ input: bridge.stdout }).on('line', line => {
  const message = JSON.parse(line), item = pending.get(message.id);
  if (!item) return;
  pending.delete(message.id);
  clearTimeout(item.timer);
  message.error ? item.reject(Error(message.error)) : item.resolve(message.results);
});
bridge.on('error', error => { for (const item of pending.values()) item.reject(error); });
bridge.on('exit', () => { for (const item of pending.values()) item.reject(Error('Test adapter exited')); });
const DB = {
  prepare(sql) { return { bind(...values) { return { sql, values }; } }; },
  batch(statements) {
    return new Promise((resolve, reject) => {
      const id = ++next;
      const timer = setTimeout(() => { pending.delete(id); reject(Error('SQLite timeout')); }, 5000);
      pending.set(id, { resolve, reject, timer });
      bridge.stdin.write(JSON.stringify({ id, statements }) + '\n');
    });
  }
};
const env = { DB, ALLOWED_ORIGINS: origin + ', https://aircans.top' };
const uuid = number => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const payload = id => ({ completionId: id, spots: ['1', '2', '3'] });
async function request(body, options = {}) {
  const method = options.method || 'POST';
  const requestHeaders = { Origin: options.origin ?? origin, 'Content-Type': options.type || 'application/json' };
  if (options.noOrigin) delete requestHeaders.Origin;
  const request = new Request('https://counter.example/complete' + (options.path || ''), {
    method, headers: requestHeaders,
    ...(!['GET', 'OPTIONS'].includes(method) ? { body: options.raw ?? JSON.stringify(body) } : {})
  });
  return worker.fetch(request, options.env || env);
}
function check(condition, label) {
  assert.ok(condition, label);
  checks++;
  console.log('PASS ' + label);
}
async function rejected(body, status, options, label) {
  const response = await request(body, options);
  check(response.status === status, label);
  return response;
}
try {
  let response = await request(payload(uuid(1)));
  check(response.status === 200 && (await response.json()).rank === 1, 'first valid completion receives rank 1');
  check(response.headers.get('Access-Control-Allow-Origin') === origin && response.headers.get('Cache-Control') === 'no-store', 'allowed origin and uncached response');
  response = await request({ completionId: uuid(1), spots: ['3', '1', '2'] });
  check((await response.json()).rank === 1, 'retry and reordered spots retain original rank');
  response = await request(payload(uuid(2)));
  check((await response.json()).rank === 2, 'retry does not consume the next number');
  const caseId = 'abcdefab-abcd-4abc-8abc-abcdefabcdef';
  response = await request(payload(caseId.toUpperCase()));
  let body = await response.json();
  check(body.rank === 3 && body.completionId === caseId, 'UUID normalized before persistence');
  response = await request(payload(caseId));
  check((await response.json()).rank === 3, 'UUID case changes do not increment');
  await rejected({ completionId: uuid(4), spots: ['1', '2'] }, 400, {}, 'incomplete stations rejected');
  await rejected({ completionId: uuid(4), spots: ['1', '1', '3'] }, 400, {}, 'duplicate stations rejected');
  await rejected({ completionId: uuid(4), spots: [1, 2, 3] }, 400, {}, 'numeric stations rejected');
  await rejected({ completionId: uuid(4), spots: ['1', '2', '4'] }, 400, {}, 'unknown station rejected');
  await rejected(payload('not-a-uuid'), 400, {}, 'malformed completion ID rejected');
  await rejected({ ...payload(uuid(4)), name: 'not stored' }, 400, {}, 'unexpected personal fields rejected');
  await rejected(null, 400, {}, 'null completion rejected');
  await rejected([], 400, {}, 'array body rejected');
  await rejected({}, 400, { raw: '{' }, 'invalid JSON rejected');
  await rejected({}, 413, { raw: ' '.repeat(2049) }, 'oversized body rejected before JSON decoding');
  await rejected(payload(uuid(4)), 415, { type: 'text/plain' }, 'non-JSON content type rejected');
  response = await rejected(payload(uuid(4)), 403, { origin: 'https://other.example' }, 'unlisted origin rejected');
  check(!response.headers.has('Access-Control-Allow-Origin'), 'rejected origin is not reflected');
  await rejected(payload(uuid(4)), 403, { noOrigin: true }, 'missing origin rejected');
  await rejected(payload(uuid(4)), 403, { origin: 'null' }, 'opaque origin rejected');
  response = await request(null, { method: 'OPTIONS' });
  check(response.status === 204 && response.headers.get('Access-Control-Allow-Methods') === 'POST' && response.headers.get('Access-Control-Allow-Headers') === 'Content-Type', 'preflight allows only expected method and header');
  await rejected(null, 405, { method: 'GET' }, 'read request cannot increment');
  await rejected(payload(uuid(4)), 404, { path: '/unknown' }, 'unknown route rejected');
  await rejected(payload(uuid(4)), 503, { env: { DB, ALLOWED_ORIGINS: '*' } }, 'wildcard origin is not accepted as deployment configuration');
  await rejected(payload(uuid(4)), 503, { env: { ALLOWED_ORIGINS: origin } }, 'missing DB is explicit configuration failure');
  response = await rejected(payload(uuid(4)), 503, { env: { ALLOWED_ORIGINS: origin, DB: { prepare: DB.prepare, batch() { throw Error('sensitive details must not escape'); } } } }, 'database failure has retryable status');
  check((await response.json()).error === 'counter_unavailable', 'database error response hides implementation details');
  const distinct = await Promise.all(Array.from({ length: 12 }, (_, i) => request(payload(uuid(i + 100)))));
  const ranks = await Promise.all(distinct.map(async item => (await item.json()).rank));
  check(ranks.sort((a, b) => a - b).join(',') === Array.from({ length: 12 }, (_, i) => i + 4).join(','), 'concurrent distinct completions have gapless unique ranks');
  const duplicates = await Promise.all(Array.from({ length: 20 }, () => request(payload(uuid(500)))));
  const duplicateRanks = await Promise.all(duplicates.map(async item => (await item.json()).rank));
  check(duplicateRanks.every(rank => rank === 16), 'concurrent duplicate requests receive one stable rank');
  response = await request(payload(uuid(501)));
  check((await response.json()).rank === 17, 'concurrent duplicates and invalid requests consume no extra numbers');
  const rows = await DB.batch([DB.prepare('SELECT COUNT(*) AS count, MIN(rank) AS first_rank, MAX(rank) AS last_rank FROM completions').bind()]);
  check(rows[0].results[0].count === 17 && rows[0].results[0].first_rank === 1 && rows[0].results[0].last_rank === 17, 'real persistent SQLite contains exactly the unique completions');
  // Force a second-statement failure to confirm that an entire batch rolls back.
  const rollbackId = uuid(999);
  let failed = false;
  try {
    await DB.batch([
      DB.prepare('INSERT INTO completions (completion_id, rank) VALUES (?, ?)').bind(rollbackId, 18),
      DB.prepare('SELECT missing_column FROM completions').bind()
    ]);
  } catch { failed = true; }
  response = await request(payload(rollbackId));
  check(failed && (await response.json()).rank === 18, 'failed transactional batch leaves no partial insertion or numbering gap');
  console.log(JSON.stringify({ passed: checks, implementation: 'actual Worker handler + persistent SQLite transactional D1 adapter', cloudflareDeploymentTested: false }));
} finally {
  bridge.stdin.end();
  await new Promise(resolve => { if (bridge.exitCode !== null) resolve(); else bridge.once('exit', resolve); });
}
