(() => {
  'use strict';
  const palette = getComputedStyle(document.documentElement);
  const P = Object.fromEntries(['black', 'ink', 'green', 'pale', 'moss', 'warm', 'violet', 'terminalSide', 'vacuumDepth', 'moonTrail', 'moonMid', 'cement', 'cementCrack', 'sky', 'skyRays', 'mouthDepth', 'cityShade', 'beastShade', 'buildingSide', 'ground', 'perspectiveLine'].map(key => [key, palette.getPropertyValue('--art-' + key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())).trim()]));
  Object.assign(P, Object.fromEntries(['skylineGlow', 'skylineMid', 'skylineBg', 'skylineSun', 'skylineSunMid', 'skylineSunEnd', 'skylineStone', 'skylineStoneMid', 'skylineStoneEnd', 'skylineSide', 'skylineCap', 'skylineEdge', 'skylineGround', 'skylineLine', 'skylineGroundLine', 'skylineGrain', 'skylineRegister'].map(key => [key, palette.getPropertyValue('--art-' + key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())).trim()])));
  const TAU = Math.PI * 2;
  const grains = new Map();
  const seed = n => () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
  const fields = Array.from({ length: 9 }, (_, i) => {
    const random = seed(2713 + i * 193);
    return Array.from({ length: 164 }, () => ({ x: random(), y: random(), r: random(), p: random() * TAU, z: random() }));
  });
  const path = (c, points, fill, stroke, width = 1) => {
    c.beginPath(); points.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  };
  const line = (c, points, color, width = 1) => {
    c.beginPath(); points.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = color; c.lineWidth = width; c.stroke();
  };
  const ellipse = (c, x, y, rx, ry, color, stroke, rotation = 0) => {
    c.beginPath(); c.ellipse(x, y, rx, ry, rotation, 0, TAU);
    if (color) { c.fillStyle = color; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.stroke(); }
  };
  const glow = (c, x, y, r, color, alpha = .28) => {
    c.save(); c.globalAlpha = alpha;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  };
  const grain = index => {
    if (grains.has(index)) return grains.get(index);
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d'); const image = c.createImageData(256, 256); const random = seed(4981 + index * 773);
    for (let i = 0; i < image.data.length; i += 4) {
      const bright = random() > .49; const value = bright ? 229 : 3;
      image.data[i] = value; image.data[i + 1] = bright ? 239 : 8; image.data[i + 2] = bright ? 208 : 3;
      image.data[i + 3] = 17 + random() * 62;
    }
    c.putImageData(image, 0, 0); grains.set(index, canvas); return canvas;
  };
  const dust = (c, index, time, color = P.pale, alpha = .45) => {
    c.save(); c.fillStyle = color;
    fields[index].forEach((p, i) => {
      c.globalAlpha = alpha * (.24 + p.z * .76);
      const x = p.x * 300 + Math.sin(time * .11 + p.p) * 2;
      const y = p.y * 300 + Math.cos(time * .14 + p.p) * 3;
      const s = i % 19 === 0 ? 1.6 : .55 + p.r * .65; c.fillRect(x, y, s, s);
    }); c.restore();
  };
  const code = (c, index, x, y, width, color = P.pale) => {
    c.save(); c.fillStyle = color; c.globalAlpha = .58;
    const cells = fields[index];
    for (let i = 0; i < 29; i++) {
      const p = cells[i]; const w = (p.r > .45 ? 2 : 1) * width / 60;
      c.fillRect(x + i * width / 29, y, w, 4 + p.z * 8);
    } c.restore();
  };
  const stars = (c, index, time) => {
    dust(c, index, time, P.pale, .4);
    c.save(); c.strokeStyle = P.pale; c.lineWidth = .5; c.globalAlpha = .7;
    for (let i = 0; i < 3; i++) {
      const p = fields[index][i * 27 + 3], x = p.x * 300, y = p.y * 300;
      c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 3, y); c.moveTo(x, y - 3); c.lineTo(x, y + 3); c.stroke();
    } c.restore();
  };

  function computer(c, t) {
    glow(c, 116, 166, 154, P.warm, .28);
    path(c, [[34, 65], [243, 27], [278, 239], [56, 275], [20, 209]], P.moss);
    path(c, [[34, 65], [235, 38], [257, 213], [49, 252]], P.pale);
    path(c, [[235, 38], [267, 65], [287, 228], [257, 213]], P.green);
    path(c, [[49, 252], [257, 213], [287, 228], [80, 279]], P.terminalSide);
    const screen = [[56, 83], [218, 62], [237, 194], [70, 226]];
    c.save(); path(c, screen); c.clip(); c.fillStyle = P.black; c.fillRect(30, 50, 250, 200);
    glow(c, 152, 142, 98, P.warm, .5);
    for (let k = 0; k < 13; k++) {
      const q = k / 13, drift = Math.sin(t * .36 + k * .3) * 3;
      const inset = q * 67;
      line(c, [[58 + inset + drift, 86 + inset * .69], [215 - inset, 67 + inset], [230 - inset, 194 - inset * .72], [73 + inset, 223 - inset]], k % 3 === 0 ? P.warm : P.green, k === 0 ? 2 : .75);
    }
    ellipse(c, 151 + Math.sin(t * .32) * 4, 148, 18, 34, P.black, P.warm, -.3);
    c.fillStyle = P.green; c.globalAlpha = .16;
    for (let y = 63; y < 229; y += 3) c.fillRect(40, y + (t * 2 % 3), 210, .6);
    c.globalAlpha = .38;
    for (let k = 0; k < 7; k++) {
      const y = 84 + k * 19 + Math.sin(t * .4 + k) * 5;
      c.fillRect(59 + k % 3 * 10, y, 40 + fields[0][k].x * 118, .8);
    } c.restore();
    line(c, [[84, 238], [150, 226]], P.black, 2);
    for (let k = 0; k < 5; k++) line(c, [[169 + k * 9, 222 - k * 1.4], [173 + k * 9, 230 - k * 1.4]], P.black, 2);
    c.fillStyle = P.warm; c.fillRect(205, 217, 3, 3); code(c, 0, 37, 33, 72, P.warm);
    dust(c, 0, t, P.pale, .36);
  }

  function radio(c, t, clock = t) {
    glow(c, 198, 91, 137, P.warm, .3);
    c.save(); c.translate(147, 165); c.rotate(-.16 + Math.sin(clock * .23) * .025);
    path(c, [[-96, -59], [58, -85], [104, 49], [-39, 104], [-95, 75]], P.green);
    path(c, [[58, -85], [89, -71], [122, 52], [104, 49]], P.violet);
    path(c, [[-78, -48], [46, -64], [70, -7], [-61, 15]], P.black);
    c.save(); path(c, [[-78, -48], [46, -64], [70, -7], [-61, 15]]); c.clip();
    for (let k = 0; k < 22; k++) {
      const x = -80 + k * 7, h = 8 + 22 * Math.abs(Math.sin(k * .48 - t * .68));
      line(c, [[x, -23 - h], [x, -23 + h]], k % 4 === 0 ? P.warm : P.pale, 1.7);
    } c.restore();
    for (let k = 0; k < 10; k++) line(c, [[-47, 30 + k * 5], [53 + k * .8, 10 + k * 5]], P.black, 2);
    ellipse(c, -67, 31, 8, 8, P.black); ellipse(c, 65, -29, 5, 5, P.warm);
    line(c, [[-46, -70], [-70, -144]], P.pale, 5); line(c, [[-69, -139], [-78, -162]], P.green, 2);
    c.restore();
    c.save(); c.globalAlpha = .55;
    for (let k = 0; k < 6; k++) {
      c.beginPath(); const r = 27 + k * 15 + (t * 8 % 15);
      c.ellipse(77, 33, r, r * .51, -.5, -.6, 2.6); c.strokeStyle = k % 2 ? P.warm : P.pale; c.lineWidth = .65; c.stroke();
    } c.restore();
    line(c, [[215, 227], [244, 260], [227, 282], [192, 269]], P.warm, 1.5);
    code(c, 1, 19, 263, 89); dust(c, 1, t, P.warm, .42);
  }

  function vacuum(c, t) {
    glow(c, 150, 151, 161, P.green, .17);
    const x = 155 + Math.sin(t * .21) * 6, y = 147 + Math.cos(t * .19) * 5;
    c.save(); c.translate(x, y); c.rotate(-.33);
    for (let k = 11; k >= 0; k--) {
      const r = 29 + k * 10;
      c.beginPath();
      for (let a = 0; a <= 100; a++) {
        const angle = a / 100 * TAU;
        const ripple = Math.sin(angle * 3 + t * .25 + k * .21) * (4 + k * .6);
        const xx = Math.cos(angle) * (r + ripple), yy = Math.sin(angle) * (r * .69 + ripple * .8);
        a ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
      }
      c.closePath(); c.fillStyle = k % 4 === 0 ? P.pale : k % 3 === 0 ? P.green : P.vacuumDepth; c.fill();
      c.strokeStyle = k % 2 ? P.black : P.moss; c.lineWidth = 1.5; c.stroke();
    }
    ellipse(c, 0, 0, 28, 18, P.black); c.restore();
    c.save();
    fields[2].forEach((p, i) => {
      const phase = (p.r + t * .035) % 1, radius = 32 + (1 - phase) ** 1.45 * 170;
      const angle = p.p + phase * .95;
      const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius * .8;
      c.globalAlpha = .3 + phase * .6; c.fillStyle = i % 8 === 0 ? P.warm : P.pale;
      c.fillRect(px, py, .8 + p.z * 1.6, .8 + p.z * 1.6);
    }); c.restore();
    line(c, [[13, 77], [42, 88], [65, 77]], P.warm); code(c, 2, 216, 264, 62, P.green);
  }

  function moon(c, t) {
    glow(c, 150, 132, 151, P.warm, .55);
    path(c, [[-30, 255], [201, 14], [246, 14], [12, 287]], P.moonTrail);
    const x = 156 + Math.sin(t * .2) * 4, y = 140;
    ellipse(c, x, y, 111, 111, P.warm);
    c.save(); c.beginPath(); c.arc(x, y, 108, 0, TAU); c.clip();
    const g = c.createLinearGradient(47, 70, 259, 210); g.addColorStop(0, P.pale); g.addColorStop(.5, P.moonMid); g.addColorStop(1, P.moss);
    c.fillStyle = g; c.fillRect(34, 25, 235, 230);
    fields[3].slice(0, 64).forEach((p, i) => {
      c.globalAlpha = .09 + p.z * .13; const r = 1 + p.r * 13;
      ellipse(c, 46 + p.x * 222, 30 + p.y * 221, r, r * .65, i % 3 ? P.black : P.pale);
    }); c.globalAlpha = 1;
    ellipse(c, x + 54 + Math.sin(t * .3) * 10, y - 17, 99, 115, P.black);
    c.restore();
    c.save(); c.translate(x, y); c.rotate(-.36); c.lineWidth = .75;
    c.beginPath(); c.ellipse(0, 0, 142, 33, 0, 0, Math.PI); c.strokeStyle = P.pale; c.stroke();
    for (let k = 0; k < 43; k++) {
      const a = k / 43 * TAU + t * .016;
      line(c, [[Math.cos(a) * 127, Math.sin(a) * 127], [Math.cos(a) * (k % 5 ? 130 : 136), Math.sin(a) * (k % 5 ? 130 : 136)]], k % 5 ? P.moss : P.warm, .7);
    }
    const a = t * .17 + 1.7; ellipse(c, Math.cos(a) * 141, Math.sin(a) * 32, 4, 4, P.green);
    c.restore(); code(c, 3, 27, 265, 98, P.warm); stars(c, 3, t);
  }

  function concrete(c, t) {
    glow(c, 158, 165, 168, P.green, .17);
    const rub = Math.sin(t * .3) * 2.2;
    path(c, [[20, 26], [140, 19], [165, 63], [141, 93], [171, 128], [127, 156], [144, 184], [100, 219], [111, 268], [27, 274]], P.cement);
    path(c, [[161 + rub, 25], [275, 51], [267, 278], [134 + rub, 267], [129 + rub, 220], [159 + rub, 190], [151 + rub, 158], [193 + rub, 128], [164 + rub, 98], [185 + rub, 63]], P.green);
    path(c, [[265, 50], [288, 77], [282, 280], [267, 278]], P.violet);
    c.save(); c.globalAlpha = .16; c.fillStyle = P.black;
    fields[4].forEach((p, i) => {
      c.fillRect(22 + p.x * 254, 24 + p.y * 251, 2 + p.r * 10, .7 + p.z * 2);
      if (i % 8 === 0) line(c, [[p.x * 290, p.y * 280], [p.x * 290 + 23, p.y * 280 - 3]], P.black, .8);
    }); c.restore();
    line(c, [[37, 31], [47, 89], [87, 108], [77, 153], [108, 177]], P.cementCrack, .9);
    line(c, [[270, 210], [241, 205], [223, 166], [194, 181], [181, 159]], P.black, 1.1);
    c.save(); c.globalAlpha = .8;
    fields[4].slice(0, 30).forEach(p => {
      const x = 151 + Math.sin(p.p) * 14 + Math.sin(t * .25 + p.p) * 9;
      const y = 20 + p.y * 254 + Math.sin(t * .4 + p.p) * 7;
      path(c, [[x, y], [x + 2 + p.r * 5, y + 3], [x - 2, y + 7]], p.z > .5 ? P.pale : P.green);
    }); c.restore(); code(c, 4, 47, 247, 53, P.black);
    dust(c, 4, t, P.pale, .3);
  }

  function sky(c, t) {
    c.fillStyle = P.sky; c.fillRect(0, 0, 300, 300);
    c.save(); c.globalAlpha = .13;
    for (let k = 0; k < 35; k++) line(c, [[0, k * 9], [300, k * 9 - 16]], P.black, 1);
    c.restore();
    const opening = 13 + (Math.sin(t * .29) + 1) * 9;
    const edge = [[-10, 221], [43, 200], [61, 163], [92, 177], [111, 127], [143, 145], [157, 99], [179, 114], [205, 60], [231, 70], [266, 28], [309, 5]];
    path(c, [...edge.map(([x, y]) => [x - 3, y - opening]), [310, 309], [-10, 309]], P.pale);
    path(c, [...edge, [310, 309], [-10, 309]], P.black);
    glow(c, 164, 208, 144, P.violet, .35); stars(c, 5, t);
    c.save(); path(c, [...edge, [310, 309], [-10, 309]]); c.clip();
    for (let k = 0; k < 11; k++) {
      const slide = Math.sin(t * .26 + k * .3) * 11;
      line(c, [[35 + slide, 304], [293 + slide, 50 + k * 14]], k % 4 === 0 ? P.green : P.skyRays, k % 4 === 0 ? 1.3 : .5);
    }
    path(c, [[117, 254], [242, 141], [213, 248]], P.green);
    path(c, [[129, 257], [242, 141], [227, 250]], P.pale);
    c.restore(); code(c, 5, 23, 34, 94, P.black);
    line(c, [[31, 265], [90, 239], [118, 205]], P.warm, .7);
  }

  function mouth(c, t) {
    glow(c, 154, 168, 162, P.green, .32);
    const open = 64 + Math.sin(t * .43) * 9;
    c.save(); c.translate(148, 158); c.rotate(-.18);
    ellipse(c, 0, 0, 147, open + 24, P.moss);
    ellipse(c, 0, 0, 137, open + 13, P.green);
    ellipse(c, 0, 0, 126, open, P.black);
    c.save(); c.beginPath(); c.ellipse(0, 0, 126, open, 0, 0, TAU); c.clip();
    for (let k = 0; k < 13; k++) {
      const x = -130 + k * 21;
      const h = 28 + fields[6][k].r * 35, bottom = 21 + fields[6][k + 19].r * 31;
      path(c, [[x, -open], [x + 15, -open], [x + 17, -open + h], [x + 4, -open + h + 5]], k % 3 === 0 ? P.green : P.pale);
      path(c, [[x + 3, open], [x + 19, open], [x + 17, open - bottom], [x + 7, open - bottom - 6]], k % 3 === 0 ? P.violet : P.green);
      c.fillStyle = P.black; c.fillRect(x + 7, -open + 8, 3, 11);
    }
    const g = c.createLinearGradient(-100, 18, 100, 18); g.addColorStop(0, P.mouthDepth); g.addColorStop(.5, P.warm); g.addColorStop(1, P.mouthDepth);
    c.beginPath(); c.moveTo(-86, 30); c.bezierCurveTo(-28, 5, 41, 20 + Math.sin(t * .45) * 5, 86, 40); c.bezierCurveTo(20, 69, -25, 51, -86, 30); c.fillStyle = g; c.fill();
    line(c, [[-78, 28], [-31, 33], [0, 24], [48, 39], [84, 38]], P.black, 1);
    c.restore();
    for (let k = 0; k < 10; k++) {
      const x = -105 + k * 24, h = 7 + fields[6][k + 4].r * 46;
      c.fillStyle = k % 4 ? P.cityShade : P.pale; c.fillRect(x, -open - 23 - h, 9, h);
    }
    c.restore(); code(c, 6, 22, 262, 90); dust(c, 6, t, P.pale, .5);
  }

  function beast(c, t, clock = t) {
    glow(c, 143, 159, 154, P.violet, .34);
    const breath = Math.sin(t * .39) * 5;
    const body = [[25, 199], [48, 157], [18, 104], [77, 120], [54, 38], [122, 93], [162, 31], [167, 104], [252, 57], [218, 134], [284, 157], [247, 191], [267, 245], [201, 227], [158, 284], [130, 236], [48, 261], [69, 221]];
    c.save(); c.translate(150, 150); c.rotate(Math.sin(clock * .24) * .027); c.translate(-150, -150);
    path(c, body.map(([x, y], i) => [x + Math.sin(i * 1.5 + t * .37) * (i % 3 ? 2 : 5), y + Math.cos(i + t * .4) * 3]), P.green);
    path(c, [[25, 199], [95, 158], [91, 104], [134, 142], [180, 118], [218, 134], [199, 182], [243, 200], [166, 214 + breath], [155, 266], [130, 219], [68, 237]], P.beastShade);
    path(c, [[82, 161], [137, 147], [212, 155], [187, 193 + breath], [115, 209 + breath], [106, 185]], P.black);
    path(c, [[113, 164], [128, 157], [132, 180]], P.pale);
    path(c, [[164, 158], [180, 159], [167, 183]], P.pale);
    path(c, [[123, 203 + breath], [137, 185 + breath], [144, 202 + breath]], P.pale);
    line(c, [[77, 119], [114, 134], [129, 120], [159, 135], [190, 119]], P.pale, 1.7);
    line(c, [[169, 213], [202, 203], [239, 223]], P.violet, 3);
    c.save(); path(c, body); c.clip(); c.globalAlpha = .26;
    for (let k = 0; k < 45; k++) line(c, [[18 + k * 6, 68], [55 + k * 6, 276]], k % 5 === 0 ? P.pale : P.black, .9);
    c.restore(); c.restore();
    fields[7].slice(0, 32).forEach(p => {
      const x = p.x * 300, y = p.y * 300, offset = Math.sin(t * .34 + p.p) * 4;
      line(c, [[x, y], [x + offset + 2, y - 3 - p.r * 10]], p.z > .5 ? P.green : P.pale, .65);
    }); code(c, 7, 22, 23, 66, P.violet);
  }

  function skyline(c, t, clock = t, verified = false) {
    // Use the editable SVG's 320 x 270 artwork coordinates, not the song card.
    c.save(); c.scale(300 / 320, 300 / 270);
    c.save(); c.scale(320, 270);
    const skyGlow = c.createRadialGradient(.62, .43, 0, .62, .43, .7);
    skyGlow.addColorStop(0, P.skylineGlow); skyGlow.addColorStop(.58, P.skylineMid); skyGlow.addColorStop(1, P.skylineBg);
    c.fillStyle = skyGlow; c.fillRect(0, 0, 1, 1); c.restore();

    // Preserve the sunset silhouette and keep all five monuments still.
    const radius = 101 + Math.sin(clock * .12);
    const sunset = c.createLinearGradient(181, 123 - radius, 181, 123 + radius);
    sunset.addColorStop(0, P.skylineSun); sunset.addColorStop(.65, P.skylineSunMid); sunset.addColorStop(1, P.skylineSunEnd);
    ellipse(c, 181, 123, radius, radius, sunset);
    c.save(); c.globalAlpha = .16; c.lineWidth = 1;
    ellipse(c, 181, 123, radius + 7, radius + 7, null, P.skylineEdge); c.restore();
    if (verified && t !== 0) {
      c.save(); ellipse(c, 181, 123, radius, radius); c.clip();
      const y = 123 + Math.sin(t * .25) * 95;
      const scan = c.createLinearGradient(0, y - 24, 0, y + 24);
      scan.addColorStop(0, 'transparent'); scan.addColorStop(.5, P.skylineSun); scan.addColorStop(1, 'transparent');
      c.globalAlpha = .12 * (1 - Math.cos(t * .3));
      c.fillStyle = scan; c.fillRect(80, y - 24, 202, 48); c.restore();
    }

    const monuments = [
      {
        body: [[13, 240], [19, 164], [30, 151], [47, 151], [55, 164], [62, 240]],
        side: [[47, 151], [55, 164], [62, 240], [48, 240]],
        cap: [[19, 164], [30, 151], [47, 151], [48, 164]]
      },
      {
        body: [[68, 241], [74, 119], [91, 101], [111, 101], [119, 114], [126, 241]],
        side: [[111, 101], [119, 114], [126, 241], [112, 241]],
        cap: [[74, 119], [91, 101], [111, 101], [112, 117]]
      },
      {
        body: [[131, 241], [136, 66], [155, 44], [176, 44], [187, 63], [194, 241]],
        side: [[176, 44], [187, 63], [194, 241], [177, 241]],
        cap: [[136, 66], [155, 44], [176, 44], [177, 64]]
      },
      {
        body: [[205, 241], [210, 137], [226, 119], [244, 119], [252, 134], [258, 241]],
        side: [[244, 119], [252, 134], [258, 241], [244, 241]],
        cap: [[210, 137], [226, 119], [244, 119], [244, 136]]
      },
      {
        body: [[271, 241], [276, 187], [285, 174], [299, 174], [304, 188], [309, 241]],
        side: [[299, 174], [304, 188], [309, 241], [299, 241]],
        cap: [[276, 187], [285, 174], [299, 174], [299, 188]]
      }
    ];
    monuments.forEach(({ body, side, cap }) => {
      // SVG objectBoundingBox gradients must be normalized per stone.
      const left = body[0][0], top = body[2][1], right = body[5][0], bottom = body[0][1];
      c.save(); path(c, body); c.clip();
      c.translate(left, top); c.scale(right - left, bottom - top);
      const stone = c.createLinearGradient(0, 0, 1, 1);
      stone.addColorStop(0, P.skylineStone); stone.addColorStop(.5, P.skylineStoneMid); stone.addColorStop(1, P.skylineStoneEnd);
      c.fillStyle = stone; c.fillRect(0, 0, 1, 1); c.restore();
      path(c, side, P.skylineSide); path(c, cap, P.skylineCap);
      c.save(); c.globalAlpha = .58; line(c, [body[1], body[0]], P.skylineEdge, .8); c.restore();
    });

    const ground = c.createLinearGradient(0, 241, 0, 270);
    ground.addColorStop(0, P.skylineGround); ground.addColorStop(1, P.skylineBg);
    c.fillStyle = ground; c.fillRect(0, 241, 320, 29);
    line(c, [[0, 242], [320, 242]], P.skylineLine, .7);
    line(c, [[34, 258], [286, 258]], P.skylineGroundLine, .5);

    c.save(); c.globalAlpha = .32;
    for (let y = 25; y <= 50; y += 5) {
      for (let x = 17; x <= 47; x += 5) ellipse(c, x, y, .65, .65, P.skylineGrain);
    }
    for (let y = 183; y <= 208; y += 5) {
      for (let x = 278; x <= 298; x += 5) ellipse(c, x, y, .7, .7, P.skylineGrain);
    }
    c.restore();
    line(c, [[0, 15], [0, 0], [15, 0]], P.skylineRegister, .7);
    line(c, [[305, 270], [320, 270], [320, 255]], P.skylineRegister, .7);
    c.restore();
  }

  const scenes = [computer, radio, vacuum, moon, concrete, sky, mouth, beast, skyline];
  // Brisk signals, gentler breathing/orbits, and the slowest sunset scan.
  const verifiedSpeeds = [1.65, 1.8, 1.35, 1.2, 1.4, 1.3, 1.5, 1.55, 1.1];
  function render(ctx, index, size, time = 0, verified = false, height = size) {
    index = Math.max(0, Math.min(8, Math.trunc(Number(index) || 0)));
    time = Number.isFinite(time) ? time : 0;
    if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(height) || height <= 0) return;
    ctx.save();
    try {
      ctx.scale(size / 300, height / 300);
      ctx.beginPath(); ctx.rect(0, 0, 300, 300); ctx.clip();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = P.black; ctx.fillRect(0, 0, 300, 300);
      ctx.lineJoin = 'bevel'; ctx.lineCap = 'butt';
      // Reveal scene-specific internal motion; radio/beast/skyline keep the
      // original outer clock, with no new rotation or monument movement.
      // Zero time and all unverified scenes retain their original composition.
      scenes[index](ctx, verified ? time * verifiedSpeeds[index] : time, time, verified);
      // The emulsion is cached; only its slow drift changes between frames.
      ctx.save(); ctx.globalAlpha = verified ? .72 : .91;
      const offset = Math.sin(time * .2 + index) * 1.3;
      ctx.drawImage(grain(index), -2 + offset, -2, 304, 304); ctx.restore();
      ctx.save(); ctx.globalAlpha = .09; ctx.fillStyle = P.black;
      for (let y = 0; y < 300; y += 4) ctx.fillRect(0, y, 300, .5);
      ctx.restore();
      if (verified) {
        ctx.save(); ctx.globalAlpha = .55; ctx.strokeStyle = P.green; ctx.lineWidth = 1;
        line(ctx, [[9, 25], [9, 9], [25, 9]], P.green); line(ctx, [[275, 291], [291, 291], [291, 275]], P.green); ctx.restore();
      }
    } finally { ctx.restore(); }
  }
  window.AIRArt = { render };
})();
