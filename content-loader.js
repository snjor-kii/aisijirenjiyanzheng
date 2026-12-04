(() => {
  'use strict';
  const fallback = JSON.parse(document.querySelector('#content').textContent);
  const at = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
  const format = (text, values = {}) => String(text).replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
  const safeUrl = value => {
    try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
    catch { return ''; }
  };
  function apply(content) {
    document.title = document.body.dataset.demo === 'true' ? content.page.demoTitle : content.page.title;
    document.querySelector('meta[name="description"]').content = content.page.description;
    document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = at(content, node.dataset.copy); });
    for (const attribute of ['aria-label', 'alt']) {
      document.querySelectorAll(`[data-copy-${attribute}]`).forEach(node => { node.setAttribute(attribute, at(content, node.getAttribute(`data-copy-${attribute}`))); });
    }
    document.querySelector('#homeLink').href = safeUrl(content.links.home);
  }
  // Only known, type-correct fields are accepted; missing fields fall back individually.
  function merge(base, value, path = '') {
    if (Array.isArray(base)) {
      if (!Array.isArray(value) || value.length !== base.length) { incomplete = true; return base; }
      return base.map((item, index) => merge(item, value[index], `${path}.${index}`));
    }
    if (base && typeof base === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) { incomplete = true; return base; }
      return Object.fromEntries(Object.entries(base).map(([key, item]) => [key, merge(item, value[key], `${path}.${key}`)]));
    }
    if (typeof value !== typeof base || (path.endsWith('.id') && value !== base) || (typeof base === 'number' && value !== base)) {
      incomplete = true; return base;
    }
    return value;
  }
  let incomplete = false;
  apply(fallback);
  document.querySelector('#systemStatus').textContent = fallback.loading.initial;
  window.AIRContentReady = (async () => {
    let content = fallback, notice = '';
    if (document.body.dataset.contentInline !== 'true') {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('content.json', { signal: controller.signal, cache: 'no-store', credentials: 'omit' });
        if (!response.ok) throw Error('Content unavailable');
        const data = await response.json();
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid content');
        content = merge(fallback, data);
        if (incomplete) notice = content.loading.partial;
      } catch { notice = fallback.loading.fallback; }
      finally { clearTimeout(timer); }
    }
    apply(content);
    window.AIRContent = content;
    return { content, notice, copy: (path, values) => format(at(content, path), values), safeUrl };
  })();
})();
