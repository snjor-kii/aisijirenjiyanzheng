(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const duration = name => parseFloat(token(name));
  const clean = node => {
    for (const e of [node, ...node.querySelectorAll('*')]) {
      e.removeAttribute('id'); e.removeAttribute('tabindex');
    }
    node.setAttribute('aria-hidden', 'true'); node.inert = true;
    return node;
  };
  function floating(source, rect, className) {
    const node = clean(source.cloneNode(true));
    node.classList.add('motion-layer', className);
    Object.assign(node.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    document.body.append(node);
    return node;
  }
  // Only transform/opacity change during the turn; the real page is laid out once underneath.
  async function turn(forward, commit) {
    if (reduced.matches || document.hidden || typeof Element.prototype.animate !== 'function') {
      commit(); return;
    }
    const page = $('#main'), board = $('#board'), grid = $('#grid');
    const start = (forward ? grid : $('#artStage')).getBoundingClientRect();
    const layers = [], animations = [];
    let finish, timer, interrupted = false, committed = false;
    const stopped = new Promise(resolve => { finish = resolve; });
    const stop = () => { interrupted = true; finish(); };
    const apply = () => { if (!committed) { commit(); committed = true; } };
    const animate = (node, frames, options) => {
      const animation = node.animate(frames, { fill: 'both', ...options });
      animations.push(animation); return animation;
    };
    try {
      const chrome = floating(board, board.getBoundingClientRect(), 'motion-chrome');
      chrome.querySelector('.art-stage').style.visibility = 'hidden';
      layers.push(chrome);
      const dock = $('.challenge-footer');
      layers.push(floating(dock, dock.getBoundingClientRect(), 'motion-chrome'));
      let layer, cells = [];
      if (forward) {
        layer = document.createElement('div');
        layer.className = 'motion-layer motion-grid'; layer.setAttribute('aria-hidden', 'true'); layer.inert = true;
        Object.assign(layer.style, { left: start.x + 'px', top: start.y + 'px', width: start.width + 'px', height: start.height + 'px' });
        for (const tile of grid.children) {
          const r = tile.getBoundingClientRect(), cell = document.createElement('div');
          cell.className = 'tile is-done motion-cell'; cell.dataset.position = tile.dataset.position;
          Object.assign(cell.style, { left: r.x - start.x + 'px', top: r.y - start.y + 'px', width: r.width + 'px', height: r.height + 'px' });
          const inner = clean(tile.querySelector('.tile-inner').cloneNode(true));
          const from = tile.querySelector('canvas'), to = inner.querySelector('canvas');
          to.width = from.width; to.height = from.height; to.getContext('2d').drawImage(from, 0, 0);
          cell.append(inner); layer.append(cell);
          cells.push({ cell, inner, rect: r, position: Number(tile.dataset.position) });
        }
        document.body.append(layer);
      } else layer = floating($('#artStage'), start, 'motion-poster');
      layers.push(layer);
      page.classList.add('is-transitioning');
      page.inert = true;
      document.addEventListener('visibilitychange', stop); window.addEventListener('pagehide', stop);
      reduced.addEventListener('change', stop);
      timer = setTimeout(stop, duration(forward ? '--flip-duration' : '--back-duration') + 500);
      apply();
      // Give ResizeObserver and the batched text fit a frame before the shell clone.
      const prepared = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await Promise.race([prepared, stopped]);
      if (interrupted) return;
      const target = (forward ? $('#artStage') : grid).getBoundingClientRect();
      const total = duration(forward ? '--flip-duration' : '--back-duration');
      const ease = token('--ease');
      const moved = `translate(${target.x - start.x}px,${target.y - start.y}px) scale(${target.width / start.width},${target.height / start.height})`;
      for (const node of layers.slice(0, 2)) animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: duration('--fast'), easing: ease });
      if (forward) {
        animate(layer, [{ transform: 'none', offset: 0 }, { transform: 'none', offset: .45 }, { transform: moved, offset: 1 }], { duration: total, easing: ease });
        for (const { cell, inner, rect, position } of cells) {
          const delay = 80 * (Math.abs(position % 3 - 1) + Math.abs(Math.floor(position / 3) - 1));
          animate(inner, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { delay, duration: total - 160, easing: 'cubic-bezier(.65,.02,.24,1)' });
          const x = position % 3 * start.width / 3 - (rect.x - start.x);
          const y = Math.floor(position / 3) * start.height / 3 - (rect.y - start.y);
          const merged = `translate(${x}px,${y}px) scale(${start.width / 3 / rect.width},${start.height / 3 / rect.height})`;
          animate(cell, [{ transform: 'none', offset: 0 }, { transform: 'none', offset: .55 }, { transform: merged, offset: 1 }], { duration: total, easing: ease });
        }
        const shell = floating($('#mementoShell'), target, 'motion-shell'); layers.push(shell);
        animate(shell, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: .8 }, { opacity: 1, offset: 1 }], { duration: total, easing: ease });
      } else animate(layer, [{ transform: 'none', opacity: 1 }, { transform: moved, opacity: 0 }], { duration: total, easing: ease });
      window.addEventListener('resize', stop, { passive: true });
      window.addEventListener('scroll', stop, { passive: true });
      await Promise.race([Promise.all(animations.map(a => a.finished.catch(() => {}))), stopped]);
    } catch {
      // An unsupported visual effect must not leave progress or the live page stuck.
      apply();
    } finally {
      clearTimeout(timer);
      window.removeEventListener('resize', stop); window.removeEventListener('scroll', stop); window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', stop); reduced.removeEventListener('change', stop);
      for (const animation of animations) animation.cancel();
      for (const node of layers) node.remove();
      page.classList.remove('is-transitioning'); page.inert = false;
    }
    if (!reduced.matches && !document.hidden) {
      const nodes = forward ? [$('.challenge-footer')] : [$('#challengeHead'), $('.challenge-footer')];
      for (const node of nodes) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration('--fast'), easing: token('--ease') });
    }
  }
  window.AIRMotion = { turn };
})();
