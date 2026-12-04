const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BODY_LIMIT = 2048;

function headers(origin) {
  const value = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin'
  };
  if (origin) value['Access-Control-Allow-Origin'] = origin;
  return value;
}

function json(status, body, origin) {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}

function allowedOrigins(value) {
  return new Set(String(value || '').split(',').map(origin => origin.trim()).filter(origin => {
    try {
      const url = new URL(origin);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === origin;
    } catch { return false; }
  }));
}

async function readBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > BODY_LIMIT) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/complete') return json(404, { error: 'not_found' });
    const origins = allowedOrigins(env.ALLOWED_ORIGINS);
    if (!origins.size) return json(503, { error: 'counter_not_configured' });
    const origin = request.headers.get('Origin');
    if (!origin || !origins.has(origin)) return json(403, { error: 'origin_not_allowed' });
    if (request.method === 'OPTIONS') {
      const result = headers(origin);
      result['Access-Control-Allow-Methods'] = 'POST';
      result['Access-Control-Allow-Headers'] = 'Content-Type';
      return new Response(null, { status: 204, headers: result });
    }
    if (request.method !== 'POST') {
      const response = json(405, { error: 'method_not_allowed' }, origin);
      response.headers.set('Allow', 'POST, OPTIONS');
      return response;
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) {
      return json(415, { error: 'json_required' }, origin);
    }
    let body;
    try {
      const text = await readBody(request);
      if (text === null) return json(413, { error: 'body_too_large' }, origin);
      body = JSON.parse(text);
    } catch { return json(400, { error: 'invalid_json' }, origin); }
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => !['completionId', 'spots'].includes(key)) ||
        typeof body.completionId !== 'string' || !UUID.test(body.completionId) ||
        !Array.isArray(body.spots) || body.spots.length !== 3 ||
        new Set(body.spots).size !== 3 || !body.spots.every(spot => ['1', '2', '3'].includes(spot))) {
      return json(400, { error: 'invalid_completion' }, origin);
    }
    if (!env.DB) return json(503, { error: 'counter_not_configured' }, origin);
    const completionId = body.completionId.toLowerCase();
    try {
      // D1 batch is transactional: repeated IDs select their existing rank, without consuming a number.
      const results = await env.DB.batch([
        env.DB.prepare(`INSERT INTO completions (completion_id, rank)
          SELECT ?, (SELECT COALESCE(MAX(rank), 0) + 1 FROM completions)
          WHERE NOT EXISTS (SELECT 1 FROM completions WHERE completion_id = ?)`)
          .bind(completionId, completionId),
        env.DB.prepare('SELECT rank FROM completions WHERE completion_id = ?').bind(completionId)
      ]);
      const rank = results[1]?.results?.[0]?.rank;
      if (!Number.isSafeInteger(rank) || rank < 1) throw Error('Invalid result');
      return json(200, { rank, completionId }, origin);
    } catch {
      return json(503, { error: 'counter_unavailable' }, origin);
    }
  }
};
