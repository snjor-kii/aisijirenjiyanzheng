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
  function draw(ctx, image, copy) {
    // Coordinates come from the approved 1280 x 1563 SVG, not an added footer.
    const styles = getComputedStyle(document.documentElement);
    const color = key => styles.getPropertyValue('--memento-' + key).trim();
    const sans = styles.getPropertyValue('--poster-sans').trim(), mono = styles.getPropertyValue('--poster-mono').trim();
    ctx.save();
    ctx.scale(ctx.canvas.width / 1280, ctx.canvas.height / 1563);
    ctx.drawImage(image, 0, 0, 1280, 1563);
    const path = (d, fill, stroke, width = 1) => {
      const shape = new Path2D(d);
      if (fill) { ctx.fillStyle = color(fill); ctx.fill(shape); }
      if (stroke) { ctx.strokeStyle = color(stroke); ctx.lineWidth = width; ctx.stroke(shape); }
    };
    const dot = (x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color(fill); ctx.fill(); };
    const dots = (x, y, cols, rows, pitch, radius, fade = false) => {
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) dot(x + col * pitch, y + row * pitch, radius * (fade ? .28 + .72 * row / (rows - 1) : 1), 'dots');
    };
    const text = (value, x, y, size, fill, family, maxWidth) => {
      ctx.font = size + 'px ' + family;
      const width = ctx.measureText(value).width;
      if (width > maxWidth) ctx.font = size * maxWidth / width * .999 + 'px ' + family;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color(fill); ctx.fillText(value, x, y);
    };
    path('M16 16H1210L1264 70V1497L1218 1547H16Z', null, 'frame', 2);
    path('M24 110V24H118M1162 24H1204L1256 76V160M24 1450V1539H122M1152 1539H1214L1256 1494V1412', null, 'accent', 5);
    path('M58 24H778L811 78H58Z', 'plate');
    text(copy.eyebrow, 86, 60, 25, 'text', mono, 690);
    for (let i = 0; i < 6; i++) {
      const x = 1045 + i * 24;
      path(`M${x} 35L${x + 13} 35L${x - 13} 71L${x - 26} 71Z`, 'slash-dark');
    }
    path('M24 92H57V1323H24Z', 'rail-left');
    ctx.globalAlpha = .92; dots(32, 937, 3, 38, 9, 2.7, true);
    ctx.globalAlpha = .38; dots(32, 98, 3, 30, 9, 1.05); ctx.globalAlpha = 1;
    path('M1220 602H1256V1323H1220Z', 'rail-right');
    path('M1238 619V961L1229 980V1049L1238 1064V1273', null, 'circuit', 3);
    dot(1238, 619, 5, 'circuit-dot');
    for (const y of [862, 893, 924]) dot(1244, y, 4, 'circuit-dot');
    for (let y = 1082; y < 1265; y += 26) path(`M1227 ${y}L1235 ${y + 7}V${y + 24}L1227 ${y + 17}Z`, 'circuit-block');
    path('M58 1336H1196L1220 1360V1522H86L58 1494Z', 'plate');
    path('M58 1336H1196L1220 1360', null, 'plate-edge', 3);
    path('M682 1366V1499', null, 'divider', 2);
    text(copy.identity, 91, 1408, 52, 'text', sans, 565);
    text(copy.completion, 91, 1474, 39, 'completion', sans, 565);
    text(copy.timeLabel, 728, 1376, 16, 'muted', mono, 454);
    text(copy.timeCode, 724, 1459, 76, 'text', mono, 472);
    // AIR: dots are 1 unit, dashes 3; gaps inside letters 1, between letters 3.
    let x = 728;
    const y = 1487, unit = 5;
    for (const letter of ['.-', '..', '.-.']) {
      for (const atom of letter) {
        if (atom === '.') { dot(x + unit / 2, y + unit / 2, unit / 2, 'morse'); x += unit; }
        else { ctx.fillStyle = color('morse'); ctx.fillRect(x, y, unit * 3, unit); x += unit * 3; }
        x += unit;
      }
      x += unit * 2;
    }
    for (let i = 0; i < 5; i++) {
      const x = 1068 + i * 22;
      path(`M${x} 1484H${x + 10}L${x - 12} 1506H${x - 22}Z`, 'morse');
    }
    ctx.restore();
  }
  window.AIRMemento = { ordinal, normalizeTime, captureTime, firstTime, earlier, draw };
})();
