window.AIRCounterReady = (async () => {
  'use strict';
  const { content: T } = await window.AIRContentReady;
  // Demo never reads the live identity or submits a completion, even if an endpoint is configured.
  if (document.body.dataset.demo === 'true') {
    window.AIRCounter = { rank: null, status: 'demo', configured: false, request: () => Promise.resolve(null) };
    return;
  }
  const STORE = 'aisiji-completion-v1';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  let record = { completionId: null, rank: null }, pending = null;
  let status = T.counterEndpoint ? 'idle' : 'unconfigured';
  function restore() {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && UUID.test(saved.completionId)) record = { completionId: saved.completionId.toLowerCase(), rank: Number.isSafeInteger(saved.rank) && saved.rank > 0 ? saved.rank : null };
  }
  try { restore(); } catch { /* Numbering is optional; check-in and image export still work. */ }
  function update(next) {
    status = next;
    window.dispatchEvent(new CustomEvent('counterstatus'));
  }
  async function submit() {
    try { restore(); } catch { update('storage'); return null; }
    if (record.rank) { update('ready'); return record.rank; }
    if (!T.counterEndpoint) { update('unconfigured'); return null; }
    let endpoint;
    try {
      endpoint = new URL(T.counterEndpoint, location.href);
      if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname))) throw Error('Unsupported endpoint');
    } catch { update('error'); return null; }
    try {
      record.completionId ||= crypto.randomUUID();
      // Persist the id before sending. Lost responses can safely retry the same submission.
      localStorage.setItem(STORE, JSON.stringify(record));
      if (JSON.parse(localStorage.getItem(STORE)).completionId !== record.completionId) throw Error('Storage unavailable');
    } catch { update('storage'); return null; }
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
    update('pending');
    try {
      const response = await fetch(endpoint.href, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ completionId: record.completionId, spots: ['1', '2', '3'] }), signal: controller.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw Error('Number unavailable');
      const data = await response.json();
      if (data.completionId !== record.completionId || !Number.isSafeInteger(data.rank) || data.rank < 1) throw Error('Invalid response');
      record.rank = data.rank;
      try { localStorage.setItem(STORE, JSON.stringify(record)); } catch { /* Persisted UUID still makes a later retry idempotent. */ }
      update('ready'); return record.rank;
    } catch { update(navigator.onLine === false ? 'offline' : 'error'); return null; }
    finally { clearTimeout(timer); }
  }
  window.AIRCounter = {
    get rank() { return record.rank; },
    get status() { return status; },
    get configured() { return Boolean(T.counterEndpoint); },
    request() {
      if (pending) return pending;
      // Same-origin tabs share the same anonymous completion identity where Web Locks exists.
      pending = (navigator.locks ? navigator.locks.request(STORE, submit) : submit()).catch(() => { update('error'); return null; }).finally(() => { pending = null; });
      return pending;
    }
  };
})();
