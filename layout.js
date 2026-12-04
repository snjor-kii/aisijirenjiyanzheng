(() => {
  'use strict';
  const valid = record => record?.version === 1 && typeof record.seed === 'string' && /^\d{1,16}-[0-9a-f]{8}$/.test(record.seed);
  function shuffle(seed) {
    let n = 2166136261;
    for (const char of seed) n = Math.imul(n ^ char.charCodeAt(0), 16777619) >>> 0;
    const random = () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let t = Math.imul(n ^ n >>> 15, 1 | n);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    const order = Array.from({ length: 9 }, (_, index) => index);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  window.AIRLayout = {
    async create(store) {
      const key = store + '-layout-v1';
      let record, persistent = true;
      const read = () => {
        try { const saved = JSON.parse(localStorage.getItem(key) || 'null'); return valid(saved) ? saved : null; }
        catch { return null; }
      };
      const initialize = () => {
        record = read();
        if (record) return;
        const entropy = new Uint32Array(1);
        try { crypto.getRandomValues(entropy); } catch { entropy[0] = Math.floor(Math.random() * 4294967296); }
        record = { version: 1, seed: `${Date.now()}-${entropy[0].toString(16).padStart(8, '0')}` };
        try { localStorage.setItem(key, JSON.stringify(record)); record = read() || record; }
        catch { persistent = false; }
      };
      try { if (navigator.locks) await navigator.locks.request(key, initialize); else initialize(); }
      catch { initialize(); }
      let order = shuffle(record.seed);
      return {
        key,
        get persistent() { return persistent; },
        get order() { return [...order]; },
        refresh() {
          if (!persistent) return false;
          const latest = read();
          if (!latest || latest.seed === record.seed) return false;
          record = latest; order = shuffle(record.seed); return true;
        }
      };
    }
  };
})();
