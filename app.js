(async () => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const { content: T, copy, safeUrl, notice } = await window.AIRContentReady;
  await window.AIRCounterReady;
  const SPOTS = T.spots;
  const GROUPS = [[0, 4, 8], [1, 5, 6], [2, 3, 7]];
  const MOTIFS = T.artworkNames;
  const TRACKS = T.artworkTracks;
  const DEMO = document.body.dataset.demo === 'true';
  const STORE = DEMO ? 'aisiji-demo-checkin-v1' : 'aisiji-checkin-v1';
  const COUNTER = window.AIRCounter;
  const COLOR = Object.fromEntries(['black', 'surface', 'surface-raised', 'green', 'green-deep', 'text', 'muted', 'line', 'white'].map(key => [key, getComputedStyle(document.documentElement).getPropertyValue('--' + key).trim()]));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const pad = n => String(n).padStart(2, '0');
  const wait = ms => new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : ms));
  let state = { schema: 2, arrivals: [], opened: [], spots: [], name: null, revealed: false }, busy = false, storageAvailable = true, resultUrl = '', toastTimer, returnFocus = null, resultGeneration = 0;
  function normalize(saved) {
    const ids = values => [...new Set(Array.isArray(values) ? values.filter(id => SPOTS.some(s => s.id === id)) : [])];
    const arrivals = ids(saved?.schema === 2 ? saved.arrivals : saved?.spots);
    const candidates = saved?.schema === 2 ? saved.opened : arrivals.flatMap(id => GROUPS[SPOTS.findIndex(s => s.id === id)]);
    const opened = [...new Set(Array.isArray(candidates) ? candidates.filter(index => Number.isInteger(index) && index >= 0 && index < 9 && arrivals.includes(SPOTS[GROUPS.findIndex(group => group.includes(index))].id)) : [])];
    const spots = SPOTS.filter((spot, i) => arrivals.includes(spot.id) && GROUPS[i].every(index => opened.includes(index))).map(spot => spot.id);
    return { schema: 2, arrivals, opened, spots, name: typeof saved?.name === 'string' ? [...saved.name].slice(0, 16).join('') : null, revealed: saved?.revealed === true && spots.length === 3 };
  }
  function mergeProgress() {
    if (!storageAvailable) return;
    try {
      const latest = normalize(JSON.parse(localStorage.getItem(STORE) || 'null'));
      state = normalize({ ...state, arrivals: [...state.arrivals, ...latest.arrivals], opened: [...state.opened, ...latest.opened] });
    } catch { /* The current page can continue without persistent storage. */ }
  }
  function toast(text) {
    $('#toast').textContent = text;
    $('#toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3200);
  }
  try {
    const raw = localStorage.getItem(STORE);
    let saved = null;
    try { saved = JSON.parse(raw || 'null'); } catch { /* Corrupt progress is reset without disabling working storage. */ }
    state = normalize(saved);
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    storageAvailable = false;
    setTimeout(() => toast(copy('toast.storageUnavailable')), 700);
  }
  const layout = await window.AIRLayout.create(STORE);
  if (!layout.persistent && storageAvailable) setTimeout(() => toast(copy('toast.storageUnavailable')), 700);
  function save() {
    if (!storageAvailable) return;
    try { localStorage.setItem(STORE, JSON.stringify(state)); }
    catch { storageAvailable = false; toast(copy('toast.saveFailed')); }
  }
  const done = id => state.spots.includes(id);
  const opened = index => state.opened.includes(index);
  const owner = index => SPOTS[GROUPS.findIndex(group => group.includes(index))];
  const arrived = id => state.arrivals.includes(id);
  const remaining = spot => GROUPS[SPOTS.indexOf(spot)].filter(index => !opened(index));
  const duration = token => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(token));

  // Artwork is separate from check-in state; one capped loop drives all nine tiles.
  let frame = 0, lastFrame = 0, artTime = 0, pageActive = true, boardVisible = true;
  const artCanvases = [];
  function motif(ctx, index, x, y, size, verified = false) {
    ctx.save(); ctx.translate(x, y); window.AIRArt.render(ctx, index, size, 0, verified); ctx.restore();
  }
  function paintArtwork() {
    artCanvases.forEach(({ canvas, ctx, index }) => {
      window.AIRArt.render(ctx, index, canvas.width, artTime, opened(index));
    });
  }
  const canAnimate = () => pageActive && boardVisible && !document.hidden && !reducedMotion.matches && !state.revealed && !$('#modal').open && !$('#board').classList.contains('is-flipping');
  function tick(now) {
    frame = 0;
    if (!canAnimate()) { lastFrame = 0; return; }
    if (!lastFrame || now - lastFrame >= 1000 / 24) {
      if (lastFrame) artTime += Math.min((now - lastFrame) / 1000, .1);
      lastFrame = now; paintArtwork();
    }
    frame = requestAnimationFrame(tick);
  }
  function syncAnimation() {
    cancelAnimationFrame(frame); frame = 0; lastFrame = 0;
    if (canAnimate()) frame = requestAnimationFrame(tick);
  }
  function fitGrid() {
    const expanded = state.revealed || $('#board').classList.contains('is-flipping');
    $('#grid').style.height = ($('#grid').clientWidth * (expanded ? Number($('#postcard').getAttribute('height')) / Number($('#postcard').getAttribute('width')) : 1)) + 'px';
  }
  function ensurePostcard() {
    const image = $('#postcard');
    if (image.complete && image.naturalWidth) return Promise.resolve(image);
    return new Promise((resolve, reject) => {
      const finish = ok => { clearTimeout(timer); image.removeEventListener('load', loaded); image.removeEventListener('error', failed); ok ? resolve(image) : reject(Error('Postcard unavailable')); };
      const loaded = () => finish(true), failed = () => finish(false);
      const timer = setTimeout(failed, 8000);
      image.addEventListener('load', loaded, { once: true }); image.addEventListener('error', failed, { once: true });
    });
  }
  async function reveal() {
    if (busy || state.spots.length !== 3 || state.revealed) return;
    busy = true; render();
    try {
      await ensurePostcard();
      COUNTER.request();
      $('#board').classList.add('is-flipping'); render();
      await wait(duration('--flip-duration'));
      $('#board').classList.add('is-merging');
      await wait(duration('--merge-duration'));
      state.revealed = true; save(); render();
      $('#postcard').focus({ preventScroll: true });    } catch { toast(copy('toast.postcardFailed')); }
    finally { $('#board').classList.remove('is-flipping'); busy = false; render(); }
  }
  function flipBack() {
    if (busy || !state.revealed) return;
    state.revealed = false; save(); $('#board').classList.remove('is-flipping', 'is-merging'); render();
    $('#verify').focus({ preventScroll: true });
  }
  function songTag(index) {
    const track = TRACKS[index];
    return `<span class="song-tag" hidden aria-hidden="true"><span class="song-primary"><span class="song-order">${esc(track.order)}</span><strong class="song-name">${esc(track.title)}</strong></span></span>`;
  }
  function songDetails(index) {
    const track = TRACKS[index];
    return `<div class="song-detail"><div class="modal-eyebrow">${esc(copy('detail.songEyebrow', track))}</div><h3>${esc(copy('detail.songTitle', track))}</h3><p class="song-credit">${esc(track.english)}${track.feat ? `<br>${esc(copy('detail.feat', { name: track.feat }))}` : ''}</p>${track.note ? `<p class="song-context">${esc(track.note)}</p>` : ''}</div>`;
  }
  function build() {
    $('#grid').innerHTML = layout.order.map(i => `<button type="button" class="tile" data-tile="${i}" ><span class="tile-inner"><span class="tile-front"><canvas aria-hidden="true"></canvas>${songTag(i)}<span class="tile-state" aria-hidden="true"></span></span><span class="tile-back" aria-hidden="true"></span></span></button>`).join('');
    $$('.tile').forEach(button => {
      const index = Number(button.dataset.tile);
      button.addEventListener('click', () => openTile(index));
      const canvas = button.querySelector('canvas'); canvas.width = canvas.height = 320;
      artCanvases.push({ canvas, ctx: canvas.getContext('2d'), index });
      const back = button.querySelector('.tile-back');
      back.style.backgroundImage = `url("${$('#postcard').src}")`;


    });
    arrangeTiles(); render();
  }
  function arrangeTiles() {
    const tiles = new Map($$('.tile').map(button => [Number(button.dataset.tile), button]));
    layout.order.forEach((index, position) => {
      const button = tiles.get(index);
      if (!button) return;
      button.dataset.position = position;
      button.querySelector('.tile-back').style.backgroundPosition = `${position % 3 * 50}% ${Math.floor(position / 3) * 50}%`;
      $('#grid').append(button);
    });
  }
  function $$(selector) { return [...document.querySelectorAll(selector)]; }
  function render() {
    if (!busy && layout.refresh()) arrangeTiles();
    $$('.tile').forEach(button => {
      const index = Number(button.dataset.tile), position = Number(button.dataset.position);
      const checked = opened(index), ready = arrived(owner(index).id) && !checked;
      button.classList.toggle('is-done', checked); button.classList.toggle('is-ready', ready); button.disabled = busy || state.revealed;
      const track = TRACKS[index];
      button.querySelector('.song-tag').hidden = !checked;
      button.querySelector('.tile-state').textContent = ready ? copy('tile.ready') : checked ? copy('tile.done') : '';
      const song = checked ? copy('tile.songLabel', track) : '';
      button.setAttribute('aria-label', copy('tile.aria', { position: position + 1, motif: MOTIFS[index], song, name: owner(index).name, state: copy(checked ? 'tile.stateDone' : ready ? 'tile.stateReady' : 'tile.stateLocked') }));
      button.tabIndex = state.revealed ? -1 : 0;
    });
    const count = state.spots.length, tiles = state.opened.length;
    $('#verify').innerHTML = `${esc(copy(busy ? ($('#board').classList.contains('is-flipping') ? 'page.flipBusy' : 'page.verifyBusy') : state.revealed ? 'page.save' : 'page.verify'))}<span>${esc(copy('page.progress', { count: tiles }))}</span>`;
    $('#verify').classList.toggle('is-ready', count === 3 && !busy);
    $('#board').classList.toggle('is-revealed', state.revealed);
    if (!state.revealed && !busy) $('#board').classList.remove('is-merging');
    $('#postcard').hidden = !state.revealed;
    $('#grid').setAttribute('aria-hidden', String(state.revealed));
    $('#backToGrid').hidden = !state.revealed;
    $('#backToGrid').disabled = busy;
    $('#boardCaption').textContent = copy(state.revealed ? 'page.captionRevealed' : state.arrivals.length > count ? 'page.captionReady' : 'page.captionIdle');
    $('#visualCount').textContent = copy(state.revealed ? 'page.visualVerified' : 'page.visualCount', { count: pad(tiles) });
    fitGrid(); paintArtwork(); syncAnimation();
    $('#verify').disabled = busy;
    if (DEMO) renderDemo();
    $('#systemStatus').textContent = copy(busy ? 'page.statusBusy' : state.revealed ? 'page.statusRevealed' : count === 3 ? 'page.statusComplete' : 'page.statusProgress', { arrivals: state.arrivals.length, spots: count, tiles });
  }
  function openModal(code, content) {
    if ($('#modal').open) $('#modal').close();
    returnFocus = document.activeElement;
    $('#modalCode').textContent = code;
    $('#modalBody').innerHTML = content;
    $('#modal').showModal(); syncAnimation();
    // Native dialog contains Tab focus and makes the rest of the page inert.
    const first = $('#modalBody').querySelector('input, button, a');
    if (first) first.focus({ preventScroll: true });
  }
  function closeModal() { resultGeneration++; $('#modal').close(); }
  $('#closeModal').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', event => { if (event.target === $('#modal')) { const rect = $('#modal').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal(); } });
  $('#modal').addEventListener('cancel', () => { resultGeneration++; });
  $('#modal').addEventListener('close', () => { if ($('#modal').open) return; if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); syncAnimation(); });
  function modalArt(index, verified = true) {
    const canvas = $('#modalBody .modal-art');
    if (canvas) { canvas.classList.toggle('is-locked', !verified); canvas.width = canvas.height = 640; motif(canvas.getContext('2d'), index, 0, 0, canvas.width, verified); }
  }
  function lyricCredit(spot) {
    return `<a href="${esc(safeUrl(spot.lyricSource.url))}" target="_blank" rel="noopener noreferrer">${esc(copy('detail.lyricCredit', spot.lyricSource))}</a>`;
  }
  function lyricQuote(spot) {
    return `<p class="lyric">${esc(copy('detail.lyricQuote', spot))}</p><p class="lyric-credit">${esc(copy('detail.creditPrefix'))}${lyricCredit(spot)}</p>`;
  }
  function songLyrics(index) {
    const track = TRACKS[index];
    return `<p class="lyric song-lyric">${esc(track.lyrics)}</p><p class="lyric-credit">${esc(copy('detail.creditPrefix'))}${esc(copy('detail.lyricCredit', track))}</p>`;
  }
  function details(spot, index = GROUPS[SPOTS.indexOf(spot)][0], fresh = false) {
    if (busy) return;
    const checked = opened(index), left = remaining(spot).length;
    const note = copy(done(spot.id) ? 'detail.completeNote' : arrived(spot.id) ? 'detail.partialNote' : 'detail.lockedNote', { opened: 3 - left, left });
    openModal(copy('detail.code', { index: pad(index + 1), state: copy(checked ? 'detail.codeDone' : 'detail.codeLocked') }), `<section class="modal-content"><canvas class="modal-art" aria-hidden="true"></canvas><div class="modal-eyebrow">${esc(copy(checked ? 'detail.eyebrowDone' : 'detail.eyebrowLocked'))}</div><h2 id="modalTitle">${esc(spot.name)}</h2>${checked ? songDetails(index) + songLyrics(index) : lyricQuote(spot)}<p class="small-note">${esc(note)}${state.spots.length === 3 ? '<br>' + esc(copy('detail.allReadyNote')) : ''}</p><button type="button" class="button" id="detailAction">${esc(copy('detail.back'))}</button></section>`);
    modalArt(index, checked);
    if (fresh) $('#modalBody .modal-art').classList.add('is-opening');
    $('#detailAction').onclick = closeModal;
  }
  function openTile(index) {
    if (busy || state.revealed) return;
    mergeProgress();
    const spot = owner(index), fresh = arrived(spot.id) && !opened(index);
    if (fresh) {
      state.opened.push(index); state = normalize(state); resultUrl = ''; save();
    }
    render(); details(spot, index, fresh);
  }
  function light(id) {
    const spot = SPOTS.find(s => s.id === id);
    if (!spot) return toast(T.toast.unknownSpot);
    if (busy) return;
    mergeProgress();
    const repeat = arrived(id);
    if (!repeat) state.arrivals.push(id);
    state = normalize(state); save(); render();
    if (innerWidth <= 700 && !state.revealed) $('#board').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'center' });
    toast(copy(done(id) ? 'toast.repeatComplete' : repeat ? 'toast.repeatArrived' : 'toast.arrived', { name: spot.name, left: remaining(spot).length }));
    if (DEMO) $('#demoFeedback').textContent = copy('demo.arrivedFeedback', spot);
  }
  function toResult() {
    if (state.spots.length !== 3) return toast(copy('toast.missingSpots', { left: 3 - state.spots.length }));
    if (!state.revealed) return reveal();
    if (state.name === null) askId(); else showResult();
  }
  function askId() {
    openModal(copy('idModal.code'), `<form class="modal-content" id="idForm" autocomplete="off"><div class="modal-eyebrow">${esc(T.idModal.eyebrow)}</div><h2 id="modalTitle">${esc(T.idModal.title)}</h2><p>${esc(T.idModal.note)}</p><label class="id-field"><span aria-hidden="true">${esc(copy('idModal.prefix'))}</span><input type="text" id="idInput" maxlength="16" enterkeyhint="done" placeholder="${esc(T.idModal.placeholder)}" aria-label="${esc(T.idModal.placeholder)}" aria-describedby="inputError" value="${esc(state.name || '')}"></label><p id="inputError" class="input-error" role="status"></p><button class="button" type="submit">${esc(T.idModal.submit)}</button><button class="button secondary" type="button" id="idAnon">${esc(T.idModal.anonymous)}</button></form>`);
    const input = $('#idInput');
    $('#idForm').onsubmit = event => {
      event.preventDefault();
      const name = [...input.value.trim().replace(/^[@＠]+/, '').trim()].slice(0, 16).join('');
      if (!name) { $('#inputError').textContent = T.idModal.empty; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      setId(name);
    };
    input.oninput = () => { $('#inputError').textContent = ''; input.removeAttribute('aria-invalid'); };
    $('#idAnon').onclick = () => setId('');
  }
  function setId(name) { state.name = name; resultUrl = ''; save(); closeModal(); showResult(); }
  function rankStatus() {
    if (DEMO) return copy('rank.demo');
    if (COUNTER.rank) return copy('rank.ready', { rank: COUNTER.rank });
    return copy('rank.' + (Object.hasOwn(T.rank, COUNTER.status) ? COUNTER.status : 'idle'));
  }
  async function makeResult() {
    if (document.fonts?.ready) await document.fonts.ready;
    const image = await ensurePostcard();
    const rank = await COUNTER.request();
    const c = document.createElement('canvas'), footer = 400;
    c.width = image.naturalWidth; c.height = image.naturalHeight + footer;
    const ctx = c.getContext('2d'), top = image.naturalHeight, left = 64, right = c.width - 64;
    if (!ctx) throw Error('Canvas unavailable');
    ctx.fillStyle = COLOR.white; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(image, 0, 0);
    // A separate typographic strip protects the portrait and the supplied calligraphy.
    ctx.fillStyle = COLOR.black; ctx.fillRect(0, top, c.width, footer);
    const fitFont = (value, size, family, maxWidth, style = '') => {
      ctx.font = `${style} ${size}px ${family}`;
      const width = ctx.measureText(value).width;
      if (width > maxWidth) ctx.font = `${style} ${size * maxWidth / width * .999}px ${family}`;
      return ctx.measureText(value).width;
    };
    const text = (value, x, y, size, color = COLOR.text, family = 'PingFang SC, Microsoft YaHei, sans-serif', maxWidth = right - left) => {
      ctx.fillStyle = color;
      const width = fitFont(value, size, family, maxWidth);
      ctx.fillText(value, x, top + y);
      return width;
    };
    const mainWidth = (right - left) * .58, sideWidth = right - left - mainWidth - 48;
    text(copy('export.eyebrow'), left, 42, 18, COLOR.muted, 'Consolas, monospace');
    if (rank) {
      text(copy('export.rankIntro'), left, 94, 32, COLOR.text, undefined, mainWidth);
      const prefixWidth = text(copy('export.rankPrefix'), left, 222, 36, COLOR.green, undefined, mainWidth * .25);
      const unitWidth = fitFont(copy('export.rankUnit'), 36, 'PingFang SC, Microsoft YaHei, sans-serif', mainWidth * .16);
      const number = String(rank), numberX = left + prefixWidth + 16;
      const width = fitFont(number, 120, 'Georgia, serif', mainWidth - prefixWidth - unitWidth - 40, 'italic');
      ctx.fillStyle = COLOR.green; ctx.fillText(number, numberX, top + 222);
      text(copy('export.rankUnit'), numberX + width + 24, 222, 36, COLOR.green, undefined, mainWidth * .16);
      text(copy('export.rankSuffix'), left, 275, 32, COLOR.text, undefined, mainWidth);
    } else {
      text(copy('export.memory'), left, 165, 72, COLOR.green, undefined, mainWidth);
      text(copy('export.revealed'), left, 245, 72, COLOR.green, undefined, mainWidth);
    }
    ctx.textAlign = 'right';
    text(state.name ? copy('export.identity', { name: state.name }) : copy('export.anonymous'), right, 143, 26, COLOR.text, undefined, sideWidth);
    text(copy('export.progress'), right, 194, 18, COLOR.muted, 'Consolas, monospace', sideWidth);
    ctx.strokeStyle = COLOR.line; ctx.beginPath(); ctx.moveTo(left, top + 317); ctx.lineTo(right, top + 317); ctx.stroke();
    const footerWidth = (right - left) / 2 - 16;
    text(copy(DEMO ? 'export.demo' : rank ? 'export.numbered' : 'export.unnumbered'), right, 363, 18, COLOR.muted, undefined, footerWidth);
    ctx.textAlign = 'left'; text(copy('export.footer'), left, 363, 20, COLOR.muted, 'Consolas, monospace', footerWidth);
    return c.toDataURL('image/png');
  }
  async function showResult() {
    openModal(copy('done.code'), `<section class="modal-content"><h2 id="modalTitle">${esc(copy('done.title'))}</h2><p class="rank-status" id="rankStatus" role="status">${esc(rankStatus())}</p><figure class="reward"><span class="reward-loading" id="resultLoading">${esc(T.done.loading)}</span><img id="resultImg" alt="${esc(copy('done.imageAlt'))}" hidden></figure><p class="small-note">${esc(T.done.hint)}<br>${esc(copy('done.disclaimer'))}</p><button class="button" id="saveImage" type="button" disabled>${esc(T.done.save)}</button><a class="button secondary" href="${esc(safeUrl(T.links.messages))}" target="_blank" rel="noopener">${esc(T.done.goMessage)}</a><button class="button secondary rank-retry" id="retryRank" type="button" hidden>${esc(copy('done.retryRank'))}</button><button class="button secondary" id="editId" type="button">${esc(copy('done.editId'))}</button></section>`);
    const generation = ++resultGeneration;
    $('#editId').onclick = askId;
    $('#retryRank').onclick = () => { resultUrl = ''; showResult(); };
    try {
      const generated = resultUrl || await makeResult();
      if (generation !== resultGeneration || !$('#modal').open || !$('#resultImg')) return;
      resultUrl = generated;
      $('#rankStatus').textContent = rankStatus();
      $('#retryRank').hidden = Boolean(COUNTER.rank) || !COUNTER.configured;
      $('#resultImg').src = resultUrl; $('#resultImg').hidden = false; $('#resultLoading').hidden = true;
      const saveButton = $('#saveImage'); saveButton.disabled = false;
      saveButton.onclick = () => {
        const a = document.createElement('a'); a.href = resultUrl; a.download = copy('export.filename').replace(/[\/\\]/g, '_'); document.body.append(a); a.click(); a.remove(); toast(T.toast.saveHint);
      };
    } catch {
      if (generation !== resultGeneration || !$('#resultLoading')) return;
      $('#resultLoading').textContent = copy('done.failed');
      const retry = $('#saveImage'); retry.disabled = false; retry.textContent = copy('done.regenerate'); retry.onclick = showResult;
    }
  }
  function buildDemo() {
    $('#demoStations').innerHTML = SPOTS.map((spot, i) => `<fieldset class="demo-station" data-demo-station="${esc(spot.id)}"><legend>${esc(copy('demo.stationLabel', { index: pad(i + 1), name: spot.name }))}</legend><p>${esc(copy('detail.lyricQuote', spot))}<br>${esc(copy('detail.creditPrefix'))}${lyricCredit(spot)}</p><div class="demo-actions"><button type="button" class="utility" data-demo-id="${esc(spot.id)}" data-demo-action="success" aria-pressed="false">${esc(copy('demo.success'))}</button><button type="button" class="utility" data-demo-id="${esc(spot.id)}" data-demo-action="clear" aria-pressed="true">${esc(copy('demo.clear'))}</button><button type="button" class="utility" data-demo-id="${esc(spot.id)}" data-demo-action="fail">${esc(copy('demo.fail'))}</button></div><span class="demo-state"></span></fieldset>`).join('');
    $('#demoStations').addEventListener('click', event => {
      const button = event.target.closest('[data-demo-action]');
      if (!button || busy) return;
      const id = button.dataset.demoId, spot = SPOTS.find(s => s.id === id);
      if (!spot) return;
      if (button.dataset.demoAction === 'success') return light(id);
      if (button.dataset.demoAction === 'fail') {
        $('#demoFeedback').textContent = copy('demo.failFeedback', spot);
        toast(copy('demo.failToast'));
        return;
      }
      mergeProgress();
      state.arrivals = state.arrivals.filter(value => value !== id);
      state.opened = state.opened.filter(index => owner(index).id !== id);
      state.revealed = false; state = normalize(state); resultUrl = ''; closeModal(); save(); render();
      $('#demoFeedback').textContent = copy('demo.clearFeedback', spot);
    });
  }
  function renderDemo() {
    SPOTS.forEach(spot => {
      const row = $(`[data-demo-station="${spot.id}"]`), checked = done(spot.id);
      row.querySelector('.demo-state').textContent = copy(checked ? 'demo.stateDone' : arrived(spot.id) ? 'demo.statePartial' : 'demo.stateLocked', { opened: 3 - remaining(spot).length });
      row.querySelector('[data-demo-action="success"]').setAttribute('aria-pressed', String(arrived(spot.id)));
      row.querySelector('[data-demo-action="clear"]').setAttribute('aria-pressed', String(!arrived(spot.id)));
      row.querySelectorAll('button').forEach(button => { button.disabled = busy; });
    });
  }
  $('#verify').onclick = () => {
    if (busy) return;
    if (state.spots.length === 3) return state.revealed ? toResult() : reveal();
    toast(copy(state.arrivals.length > state.spots.length ? 'toast.missingTiles' : 'toast.scanFirst', { left: 9 - state.opened.length }));
  };
  $('#backToGrid').onclick = flipBack;
  document.addEventListener('visibilitychange', syncAnimation);
  window.addEventListener('pagehide', () => { pageActive = false; syncAnimation(); });
  window.addEventListener('pageshow', () => { pageActive = true; syncAnimation(); });
  reducedMotion.addEventListener('change', () => { paintArtwork(); syncAnimation(); });
  new ResizeObserver(fitGrid).observe($('#artStage'));
  new IntersectionObserver(entries => { boardVisible = entries[0].isIntersecting; syncAnimation(); }).observe($('#board'));
  // Pointer feedback is non-blocking; it never writes check-in state.
  let lastTap = 0;
  document.addEventListener('pointerdown', event => {
    if (event.button > 0 || !event.target.closest('button,a') || reducedMotion.matches || performance.now() - lastTap < 40) return;
    lastTap = performance.now(); const ring = document.createElement('span'); ring.className = 'tap-ring'; ring.style.left = event.clientX + 'px'; ring.style.top = event.clientY + 'px'; document.body.append(ring); setTimeout(() => ring.remove(), 650);
  }, { passive: true, capture: true });
  window.addEventListener('counterstatus', () => {
    if (COUNTER.status === 'ready') resultUrl = '';
    if ($('#rankStatus')) $('#rankStatus').textContent = rankStatus();
  });
  window.addEventListener('storage', event => {
    if (event.key === layout.key) { if (!busy) render(); return; }
    if (event.key !== STORE || busy) return;
    try {
      state = normalize(JSON.parse(event.newValue || '{}'));
      resultUrl = ''; closeModal(); render();
    } catch { /* Invalid external storage does not change the current session. */ }
  });
  if (DEMO) buildDemo();
  build();
  if (notice) setTimeout(() => toast(notice), 900);
  const entry = new URL(location.href), arrivals = entry.searchParams.getAll('checkin');
  if (arrivals.length) {
    entry.searchParams.delete('checkin');
    try { history.replaceState(null, '', entry.href); } catch { /* File previews may disallow URL cleanup. */ }
    if (arrivals.length !== 1 || !SPOTS.some(spot => spot.id === arrivals[0])) toast(copy('toast.invalidLink'));
    else light(arrivals[0]);
  }
})();
