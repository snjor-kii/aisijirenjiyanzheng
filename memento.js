(() => {
  'use strict';
  const ordinal = rank => {
    if (!Number.isSafeInteger(rank) || rank <= 0) return '';
    const teen = rank % 100;
    const suffix = teen >= 11 && teen <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[rank % 10] || 'th');
    return String(rank) + suffix;
  };
  const normalizeTime = value => value && Number.isSafeInteger(value.at) && value.at > 0 && Number.isFinite(new Date(value.at).getTime()) && typeof value.hhmm === 'string' && /^(?:[01]\d|2[0-3])[0-5]\d$/.test(value.hhmm) ? { at: value.at, hhmm: value.hhmm } : null;
  function captureTime() {
    const date = new Date();
    return { at: date.getTime(), hhmm: String(date.getHours()).padStart(2, '0') + String(date.getMinutes()).padStart(2, '0') };
  }
  function firstTime(arrivals, times) {
    const records = arrivals.map(id => normalizeTime(times[id]));
    return records.length && records.every(Boolean) ? records.reduce((a, b) => a.at <= b.at ? a : b) : null;
  }
  const earlier = (a, b) => !a ? b : !b ? a : a.at <= b.at ? a : b;
  // The live HTML shell and saved PNG share the approved decoration coordinates.
  function decorate(p) {
    const { path, dot } = p;
    const dots = (x, y, cols, rows, pitch, radius, fade = false) => {
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) dot(x + col * pitch, y + row * pitch, radius * (fade ? .28 + .72 * row / (rows - 1) : 1), 'dots');
    };
    path('M16 16H1210L1264 70V1497L1218 1547H16Z', null, 'frame', 2);
    path('M24 110V24H118M1162 24H1204L1256 76V160M24 1450V1539H122M1152 1539H1214L1256 1494V1412', null, 'accent', 5);
    path('M58 24H778L811 78H58Z', 'plate');
    for (let i = 0; i < 6; i++) {
      const x = 1045 + i * 24;
      path(`M${x} 35L${x + 13} 35L${x - 13} 71L${x - 26} 71Z`, 'slash-dark');
    }
    path('M24 92H57V1323H24Z', 'rail-left');
    p.opacity(.92); dots(32, 937, 3, 38, 9, 2.7, true);
    p.opacity(.38); dots(32, 98, 3, 30, 9, 1.05); p.opacity(1);
    path('M1220 602H1256V1323H1220Z', 'rail-right');
    path('M1238 619V961L1229 980V1049L1238 1064V1273', null, 'circuit', 3);
    dot(1238, 619, 5, 'circuit-dot');
    for (const y of [862, 893, 924]) dot(1244, y, 4, 'circuit-dot');
    for (let y = 1082; y < 1265; y += 26) path(`M1227 ${y}L1235 ${y + 7}V${y + 24}L1227 ${y + 17}Z`, 'circuit-block');
    path('M58 1353H1196L1220 1377V1539H86L58 1511Z', 'plate');
    path('M58 1353H1196L1220 1377', null, 'plate-edge', 3);
    path('M682 1383V1516', null, 'divider', 2);
    let x = 728;
    const y = 1504, unit = 5;
    for (const letter of ['.-', '..', '.-.']) {
      for (const atom of letter) {
        if (atom === '.') { dot(x + unit / 2, y + unit / 2, unit / 2, 'morse'); x += unit; }
        else { path(`M${x} ${y}h${unit * 3}v${unit}h${-unit * 3}Z`, 'morse'); x += unit * 3; }
        x += unit;
      }
      x += unit * 2;
    }
    for (let i = 0; i < 5; i++) {
      const x = 1068 + i * 22;
      path(`M${x} 1501H${x + 10}L${x - 12} 1523H${x - 22}Z`, 'morse');
    }
  }
  function draw(ctx, image, copy) {
    const styles = getComputedStyle(document.documentElement);
    const color = key => styles.getPropertyValue('--memento-' + key).trim();
    const sans = styles.getPropertyValue('--poster-sans').trim(), mono = styles.getPropertyValue('--poster-mono').trim();
    ctx.drawImage(image, 0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.scale(ctx.canvas.width / 1280, ctx.canvas.height / 1563);
    decorate({
      path(d, fill, stroke, width = 1) {
        const shape = new Path2D(d);
        if (fill) { ctx.fillStyle = color(fill); ctx.fill(shape); }
        if (stroke) { ctx.strokeStyle = color(stroke); ctx.lineWidth = width; ctx.stroke(shape); }
      },
      dot(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color(fill); ctx.fill(); },
      opacity(value) { ctx.globalAlpha = value; }
    });
    ctx.restore();
    // Keep baselines anchored to the frame, but scale glyphs uniformly by width.
    const sx = ctx.canvas.width / 1280, sy = ctx.canvas.height / 1563;
    ctx.save();
    ctx.scale(sx, sx);
    const text = (value, x, y, size, fill, family, maxWidth) => {
      ctx.font = size + 'px ' + family;
      const width = ctx.measureText(value).width;
      if (width > maxWidth) ctx.font = size * maxWidth / width * .999 + 'px ' + family;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color(fill); ctx.fillText(value, x, y * sy / sx);
    };
    text(copy.eyebrow, 86, 60, 25, 'text', mono, 690);
    text(copy.identity, 91, 1425, 52, 'text', sans, 565);
    text(copy.completion, 91, 1491, 39, 'completion', sans, 565);
    text(copy.timeLabel, 728, 1393, 16, 'muted', mono, 454);
    text(copy.timeCode, 724, 1476, 76, 'text', mono, 472);
    ctx.restore();
  }
  function mount(parent) {
    const node = document.createElement('div');
    node.id = 'mementoShell'; node.className = 'memento-shell'; node.hidden = true;
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 1280 1563'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.setAttribute('preserveAspectRatio', 'none');
    node.append(svg);
    let alpha = 1;
    const shape = (tag, attrs, fill, stroke, width) => {
      const e = document.createElementNS(ns, tag);
      for (const [key, value] of Object.entries(attrs)) e.setAttribute(key, value);
      e.style.fill = fill ? `var(--memento-${fill})` : 'none';
      if (stroke) { e.style.stroke = `var(--memento-${stroke})`; e.setAttribute('stroke-width', width); }
      if (alpha !== 1) e.setAttribute('opacity', alpha);
      svg.append(e);
    };
    let dotFill;
    const dotPaths = [];
    const flushDots = () => {
      if (!dotPaths.length) return;
      shape('path', { d: dotPaths.join('') }, dotFill);
      dotPaths.length = 0;
    };
    // Batch only consecutive, non-overlapping dots with the same fill/alpha.
    // Two arcs retain decorate's exact circles; flush at painter-order boundaries.
    decorate({
      path(d, fill, stroke, width = 1) { flushDots(); shape('path', { d }, fill, stroke, width); },
      dot(x, y, r, fill) {
        if (fill !== dotFill) { flushDots(); dotFill = fill; }
        dotPaths.push(`M${x + r} ${y}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0Z`);
      },
      opacity(value) { if (value !== alpha) { flushDots(); alpha = value; } }
    });
    flushDots();
    const fields = {};
    for (const key of ['eyebrow', 'identity', 'completion', 'timeLabel', 'timeCode']) {
      const e = document.createElement('span'); e.className = 'memento-' + key; fields[key] = e; node.append(e);
    }
    parent.append(node);
    const entries = Object.entries(fields);
    const values = Object.fromEntries(entries.map(([key]) => [key, '']));
    const dirty = new Set();
    let width = 0, fitFrame = 0;
    const fit = () => {
      fitFrame = 0;
      // Keep invalidations pending while hidden or waiting for a nonzero size.
      if (node.hidden || width <= 0 || !dirty.size) return;
      const pending = Array.from(dirty);
      dirty.clear();
      // Reset all affected fields before any measurement, then batch shrink writes.
      for (const e of pending) if (e.style.fontSize) e.style.fontSize = '';
      const sizes = pending.map(e => {
        const available = e.clientWidth, natural = e.scrollWidth;
        return available > 0 && natural > available
          ? [e, parseFloat(getComputedStyle(e).fontSize) * available / natural * .99 + 'px']
          : null;
      });
      for (const result of sizes) if (result) result[0].style.fontSize = result[1];
    };
    const scheduleFit = () => {
      if (!fitFrame && !node.hidden && width > 0 && dirty.size) fitFrame = requestAnimationFrame(fit);
    };
    const invalidateFit = () => {
      for (const [, e] of entries) dirty.add(e);
      scheduleFit();
    };
    new ResizeObserver(([entry]) => {
      const nextWidth = entry.contentRect.width;
      if (nextWidth === width) return;
      width = nextWidth;
      invalidateFit();
    }).observe(node);
    if (document.fonts) {
      document.fonts.ready.then(invalidateFit);
      document.fonts.addEventListener('loadingdone', invalidateFit);
    }
    return {
      node,
      update(copy) {
        for (const [key, e] of entries) {
          const value = copy[key] == null ? '' : String(copy[key]);
          if (values[key] === value) continue;
          values[key] = value; e.textContent = value; dirty.add(e);
        }
        scheduleFit();
      }
    };
  }
  window.AIRMemento = { ordinal, normalizeTime, captureTime, firstTime, earlier, draw, mount };
})();
