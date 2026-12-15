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
  const MEMORY = window.AIRMemento;
  // Keep the clean artwork detached. Only flattened PNGs enter the page.
  const poster = $('#postcard');
  for (const type of ['contextmenu', 'dragstart']) {
    $('#artStage').addEventListener(type, event => {
      if (busy || (state.revealed && !poster.classList.contains('saveable'))) event.preventDefault();
    }, true);
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const pad = n => String(n).padStart(2, '0');
  let state = { schema: 3, arrivals: [], arrivalTimes: {}, verifiedAt: null, opened: [], spots: [], name: null, revealed: false }, busy = false, storageAvailable = true, posterKey = '', toastTimer, returnFocus = null, resultGeneration = 0;
  function normalize(saved) {
    const ids = values => [...new Set(Array.isArray(values) ? values.filter(id => SPOTS.some(s => s.id === id)) : [])];
    const arrivals = ids([2, 3].includes(saved?.schema) ? saved.arrivals : saved?.spots);
    const candidates = [2, 3].includes(saved?.schema) ? saved.opened : arrivals.flatMap(id => GROUPS[SPOTS.findIndex(s => s.id === id)]);
    const opened = [...new Set(Array.isArray(candidates) ? candidates.filter(index => Number.isInteger(index) && index >= 0 && index < 9 && arrivals.includes(SPOTS[GROUPS.findIndex(group => group.includes(index))].id)) : [])];
    const spots = SPOTS.filter((spot, i) => arrivals.includes(spot.id) && GROUPS[i].every(index => opened.includes(index))).map(spot => spot.id);
    // A missing old arrival time remains unknown; a later scan must not invent it.
    const arrivalTimes = Object.fromEntries(arrivals.map(id => [id, MEMORY.normalizeTime(saved?.arrivalTimes?.[id])]));
    const verifiedAt = spots.length === 3 ? MEMORY.normalizeTime(saved?.verifiedAt) : null;
    return { schema: 3, arrivals, arrivalTimes, verifiedAt, opened, spots, name: typeof saved?.name === 'string' ? [...saved.name].slice(0, 16).join('') : null, revealed: saved?.revealed === true && spots.length === 3 };
  }
  function mergeProgress() {
    if (!storageAvailable) return;
    try {
      const latest = normalize(JSON.parse(localStorage.getItem(STORE) || 'null'));
      const arrivals = [...new Set([...state.arrivals, ...latest.arrivals])];
      const arrivalTimes = Object.fromEntries(arrivals.map(id => {
        const local = state.arrivals.includes(id), remote = latest.arrivals.includes(id);
        const a = state.arrivalTimes[id], b = latest.arrivalTimes[id];
        return [id, (local && !a) || (remote && !b) ? null : MEMORY.earlier(a, b)];
      }));
      state = normalize({ ...state, arrivals, arrivalTimes, verifiedAt: MEMORY.earlier(state.verifiedAt, latest.verifiedAt), opened: [...state.opened, ...latest.opened] });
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

  // Artwork is separate from check-in state; one capped loop drives either the board or the open song.
  let frame = 0, lastFrame = 0, activeCover = null, pageActive = true, boardVisible = true, paintedProgress = null;
  const artCanvases = [];
  const sceneTimes = new Float64Array(TRACKS.length);
  function drawScene({ canvas, ctx, index }, elapsed = 0) {
    sceneTimes[index] += elapsed;
    window.AIRArt.render(ctx, index, canvas.width, sceneTimes[index], opened(index), canvas.height);
  }
  function paintArtwork(elapsed = 0) {
    if (activeCover) {
      drawScene(activeCover, elapsed);
      return;
    }
    paintedProgress = state.opened.join(',');
    artCanvases.forEach(scene => drawScene(scene, elapsed));
  }
  const canAnimate = () => pageActive && !document.hidden && !reducedMotion.matches && !busy && !state.revealed
    && ($('#modal').open ? !!activeCover : boardVisible);
  function tick(now) {
    frame = 0;
    if (!canAnimate()) { lastFrame = 0; return; }
    if (!lastFrame || now - lastFrame >= 1000 / 24) {
      const elapsed = lastFrame ? Math.min((now - lastFrame) / 1000, .1) : 0;
      lastFrame = now; paintArtwork(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function syncAnimation() {
    $('#grid').classList.toggle('glow-paused', $('#modal').open || !canAnimate());
    cancelAnimationFrame(frame); frame = 0; lastFrame = 0;
    if (canAnimate()) frame = requestAnimationFrame(tick);
  }
  function fitGrid() {
    const grid = $('#grid');
    const height = grid.clientWidth * (state.revealed ? Number($('#postcard').getAttribute('height')) / Number($('#postcard').getAttribute('width')) : 1) + 'px';
    if (grid.style.height !== height) grid.style.height = height;
  }
  // The load event plus valid dimensions is sufficient when Safari rejects
  // decode() for an otherwise usable image. Never expose the source in the DOM.
  function loadImage(image, url) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const valid = () => image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
      const finish = stage => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        image.onload = image.onerror = null;
        if (stage) reject(new Error(stage));
        else resolve(image);
      };
      const timer = setTimeout(() => {
        if (valid()) return finish();
        finish('timeout');
        image.removeAttribute('src');
      }, 20000);
      image.onerror = () => finish('load');
      image.onload = async () => {
        try { await image.decode?.(); } catch { /* Check the decoded dimensions below. */ }
        finish(valid() ? null : 'decode');
      };
      image.src = url;
    });
  }
  let postcardTask;
  function ensurePostcard() {
    if (!postcardTask) {
      postcardTask = (async () => {
        // One automatic retry using the original PNG, including on older iOS.
        for (const url of [poster.dataset.source, poster.dataset.fallback]) {
          const image = new Image();
          image.fetchPriority = 'high';
          try { return await loadImage(image, url); }
          catch (error) {
            if (url === poster.dataset.fallback) throw error;
          }
        }
      })().catch(error => { postcardTask = null; throw error; });
    }
    return postcardTask;
  }
  function posterError(error) {
    console.warn('Poster preparation failed', error);
    switch (error.message) {
      case 'timeout': return '插画加载超时，请检查网络后重试。打卡进度已保留。';
      case 'load': return '插画加载失败，请联网后重试。打卡进度已保留。';
      case 'decode': return '图片解码失败，请重新生成海报。';
      case 'compose': return '海报合成失败，请重试。打卡进度已保留。';
      default: return '海报显示失败，请重试。打卡进度已保留。';
    }
  }
  async function reveal() {
    if (busy || state.spots.length !== 3 || state.revealed) return;
    const clickedAt = MEMORY.captureTime();
    mergeProgress();
    busy = true; render();
    try {
      await ensurePostcard();
      if (!state.verifiedAt) state.verifiedAt = clickedAt;
      save();
      COUNTER.request();
      const composite = await composePoster();
      const board = $('#board');
      const tilt = getComputedStyle(board).transform;
      board.classList.add('is-flipping');
      if (!reducedMotion.matches && board.animate && !document.hidden) {
        await board.animate([{transform:tilt}, {transform:'none'}], {duration:180, easing:'ease-out'}).finished.catch(() => {});
      }
      await window.AIRMotion.turn(true, () => { state.revealed = true; render(); }, composite);
      save();
      $('#postcard').focus({ preventScroll: true });
    } catch (error) { toast(posterError(error)); }
    finally { $('#board').classList.remove('is-flipping'); busy = false; render(); }
  }
  async function flipBack() {
    if (busy || !state.revealed) return;
    busy = true; render();
    try {
      await window.AIRMotion.turn(false, () => { state.revealed = false; paintedProgress = ''; render(); paintArtwork(); });
      save();
    } finally { busy = false; render(); $('#verify').focus({ preventScroll: true }); }
  }
  function songTag(index) {
    const track = TRACKS[index];
    return `<span class="song-tag" hidden aria-hidden="true"><span class="song-primary"><span class="song-order">${esc(track.order)}</span><strong class="song-name">${esc(track.title)}</strong></span></span>`;
  }
  function songDetails(index) {
    const track = TRACKS[index];
    return `<div class="song-header"><span class="song-order">${esc(track.order)}</span><h2 id="modalTitle">${esc(copy('detail.headerTitle', track))}</h2></div><p class="song-performers">${esc(track.performers)}</p>`;
  }
  function build() {
    $('#grid').innerHTML = layout.order.map(i => `<button type="button" class="tile" data-tile="${i}" ><span class="tile-inner"><span class="tile-front"><canvas aria-hidden="true"></canvas><span class="halo" aria-hidden="true"></span>${songTag(i)}<span class="tile-state" aria-hidden="true"></span></span><span class="tile-back" aria-hidden="true"></span></span></button>`).join('');
    $$('#grid .tile').forEach(button => {
      const index = Number(button.dataset.tile);
      button.addEventListener('click', () => openTile(index));
      const canvas = button.querySelector('canvas'); canvas.width = canvas.height = 320;
      artCanvases.push({ canvas, ctx: canvas.getContext('2d'), index });
    });
    arrangeTiles(); render();
  }
  function arrangeTiles() {
    const tiles = new Map($$('#grid .tile').map(button => [Number(button.dataset.tile), button]));
    layout.order.forEach((index, position) => {
      const button = tiles.get(index);
      if (!button) return;
      button.dataset.position = position;
      button.querySelector('.tile-back').style.backgroundPosition = `${position % 3 * 50}% ${Math.floor(position / 3) * 50}%`;
      $('#grid').append(button);
    });
  }
  function $$(selector) { return [...document.querySelectorAll(selector)]; }
  let progressCopy;
  function updateProgress() {
    const pending = SPOTS.filter(spot => arrived(spot.id)).map(spot => remaining(spot).length);
    const left = pending.reduce((total, count) => total + count, 0);
    const tiles = state.opened.length;
    const step = left ? (pending.some(count => count > 0 && count < 3) ? 'pending' : 'ready')
      : tiles === 9 ? 'finish' : tiles ? 'next' : 'start';
    const text = copy('page.' + step, { left });
    if (text === progressCopy) return;
    const animate = progressCopy !== undefined;
    progressCopy = text;
    const note = $('.instruction-note');
    const keyword = /\[\[([^\]]+)\]\]/.exec(text);
    if (!keyword) { note.textContent = text; return; }
    const selection = document.createElement('span');
    selection.className = 'instruction-selection' + (animate ? ' is-selecting' : '');
    selection.textContent = keyword[1];
    note.replaceChildren(text.slice(0, keyword.index), selection, text.slice(keyword.index + keyword[0].length));
  }
  function render() {
    updateProgress();
    if (!busy && layout.refresh()) arrangeTiles();
    $$('#grid .tile').forEach(button => {
      const index = Number(button.dataset.tile), position = Number(button.dataset.position);
      const checked = opened(index), ready = arrived(owner(index).id) && !checked;
      button.classList.toggle('collected', checked && done(owner(index).id));
      button.classList.toggle('is-done', checked); button.classList.toggle('is-ready', ready); button.disabled = busy || state.revealed;
      const track = TRACKS[index];
      button.querySelector('.song-tag').hidden = !checked;
      const indicator = button.querySelector('.tile-state');
      indicator.textContent = ready ? copy('tile.ready') : '';
      indicator.hidden = !ready;
      const song = checked ? copy('tile.songLabel', track) : '';
      button.setAttribute('aria-label', copy('tile.aria', { position: position + 1, motif: MOTIFS[index], song, name: owner(index).name, state: copy(checked ? 'tile.stateDone' : ready ? 'tile.stateReady' : 'tile.stateLocked') }));
      button.tabIndex = state.revealed ? -1 : 0;
    });
    const count = state.spots.length, tiles = state.opened.length;
    $('#verify').textContent = copy(busy ? ($('#board').classList.contains('is-flipping') ? 'page.flipBusy' : 'page.verifyBusy')
      : state.revealed ? 'page.save' : tiles === 9 ? 'page.verify' : 'page.waiting');
    $('#verify').classList.toggle('is-ready', count === 3 && !busy);
    $('#board').classList.toggle('is-revealed', state.revealed);
    if (!state.revealed && !busy) $('#board').classList.remove('is-merging');
    poster.hidden = !state.revealed;
    if (busy || state.name === null || posterKey !== JSON.stringify(currentFields())) poster.classList.remove('saveable');
    if (state.revealed) refreshPoster();
    $('#challengeHead').hidden = state.revealed;
    $('.verification-label').hidden = state.revealed;
    $('.terminal-decor').hidden = state.revealed;
    $('.board-foot').hidden = state.revealed;
    $('#grid').setAttribute('aria-hidden', String(state.revealed));
    $('#backToGrid').hidden = !state.revealed;
    $('#backToGrid').disabled = busy;
    $('#visualCount').textContent = copy(state.revealed ? 'page.visualVerified' : 'page.visualCount', { count: tiles });
    fitGrid();
    if (!busy && !state.revealed && paintedProgress !== state.opened.join(',')) paintArtwork();
    syncAnimation();
    $('#verify').disabled = busy || count < 3;
    if (DEMO) renderDemo();
    $('#systemStatus').textContent = copy(busy ? 'page.statusBusy' : state.revealed ? 'page.statusRevealed' : count === 3 ? 'page.statusComplete' : 'page.statusProgress', { tiles, hint: $('.instruction-note').textContent });
  }
  let modalExit = null;
  function openModal(code, content, songIndex = null) {
    if (modalExit) { modalExit.cancel(); modalExit = null; }
    if ($('#modal').open) $('#modal').close();
    activeCover = null;
    returnFocus = document.activeElement;
    const song = Number.isInteger(songIndex);
    $('#modal').classList.toggle('song-modal', song);
    $('#closeModal').textContent = copy(song ? 'detail.closeGlyph' : 'page.close');
    $('#closeModal').setAttribute('aria-label', copy('page.close'));
    if (song) $('#modalCode').innerHTML = songDetails(songIndex);
    else $('#modalCode').textContent = code;
    $('#modalBody').innerHTML = content;
    $('#modal').classList.toggle('identity-modal', !!$('#idForm'));
    $('#modal').showModal(); $('#modal').scrollTop = 0; syncAnimation();
    // Native dialog contains Tab focus and makes the rest of the page inert.
    const first = $('#modalBody').querySelector('input, button, a');
    (first || $('#closeModal')).focus({ preventScroll: true });
  }
  function closeModal(animated = false) {
    resultGeneration++;
    const modal = $('#modal');
    if (modalExit) { modalExit.cancel(); modalExit = null; }
    if (!animated || reducedMotion.matches || !modal.open || !modal.animate) { modal.close(); return; }
    const animation = modal.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(var(--space-2))' }], { duration: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--modal-exit-duration')), easing: 'ease-out' });
    modalExit = animation;
    animation.finished.then(() => { if (modalExit === animation) { modalExit = null; modal.close(); } }).catch(() => {});
  }
  $('#closeModal').addEventListener('click', () => closeModal(true));
  $('#modal').addEventListener('click', event => { if (event.target === $('#modal')) { const rect = $('#modal').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal(true); } });
  $('#modal').addEventListener('cancel', event => { event.preventDefault(); closeModal(true); });
  $('#modal').addEventListener('close', () => {
    if ($('#modal').open) return;
    activeCover = null;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    syncAnimation();
  });
  function modalArt(index, verified = true) {
    const canvas = $('#modalBody .modal-art');
    if (canvas) {
      canvas.classList.toggle('is-locked', !verified);
      canvas.width = 640; canvas.height = verified && index === 8 ? 540 : 640;
      const scene = { canvas, ctx: canvas.getContext('2d'), index };
      drawScene(scene);
      if (verified) {
        activeCover = scene;
        syncAnimation();
      }
    }
  }
  function lyricCredit(spot) {
    return `<a href="${esc(safeUrl(spot.lyricSource.url))}" target="_blank" rel="noopener noreferrer">${esc(copy('detail.lyricCredit', spot.lyricSource))}</a>`;
  }
  function lyricQuote(spot) {
    return `<p class="lyric">${esc(copy('detail.lyricQuote', spot))}</p><p class="lyric-credit">${esc(copy('detail.creditPrefix'))}${lyricCredit(spot)}</p>`;
  }
  // AIR: use geometry rather than punctuation baselines for a common centre line.
  const airMorse = `<svg class="air-morse" viewBox="0 0 84 8" width="84" height="8" aria-hidden="true" fill="currentColor">
    <circle cx="3" cy="4" r="2.5"/><rect x="9" y="2" width="14" height="4" rx="2"/>
    <circle cx="33" cy="4" r="2.5"/><circle cx="42" cy="4" r="2.5"/>
    <circle cx="53" cy="4" r="2.5"/><rect x="59" y="2" width="14" height="4" rx="2"/><circle cx="79" cy="4" r="2.5"/>
  </svg>`;
  function songLyrics(index) {
    const track = TRACKS[index];
    const accent = [2,0,1,2,2,0,3,1,2][index];
    const lines = track.lyrics.split('\n').map((line,i) => i === accent ? `<em>${esc(line)}</em>` : esc(line));
    return `<p class="lyric song-lyric">${lines.join('\n')}</p><div class="record-edge" aria-hidden="true">AIR  /  艾·思集 ${airMorse}</div>`;
  }
  function details(spot, index) {
    if (busy) return;
    const checked = opened(index);
    if (checked) {
      openModal('', `<section class="song-card${index === 8 ? ' skyline-card' : ''}"><canvas class="modal-art" aria-hidden="true"></canvas>${songLyrics(index)}</section>`, index);
    } else {
      openModal(copy('detail.code', { index: pad(index + 1), state: copy('detail.codeLocked') }), `<section class="modal-content"><canvas class="modal-art" aria-hidden="true"></canvas><div class="modal-eyebrow">${esc(copy('detail.eyebrowLocked'))}</div><h2 id="modalTitle">${esc(spot.name)}</h2>${lyricQuote(spot)}<p class="small-note">${esc(copy('detail.lockedNote'))}</p></section>`);
    }
    modalArt(index, checked);
    if (checked) {
      const source = $(`.tile[data-tile="${index}"]`);
      const art = $('.song-card canvas');
      returnFocus = source;
      if (!reducedMotion.matches && art.animate) {
        const from = source.getBoundingClientRect(), to = art.getBoundingClientRect();
        const x = from.left - to.left + (from.width - to.width)/2;
        const y = from.top - to.top + (from.height - to.height)/2;
        art.animate([{transform:`translate(${x}px,${y}px) scale(${from.width/to.width},${from.height/to.height}) rotate(var(--grid-angle))`,opacity:.52}, {transform:'none',opacity:1}], {duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
      }
    }
  }
  function openTile(index) {
    if (busy || state.revealed) return;
    mergeProgress();
    const spot = owner(index);
    if (!arrived(spot.id) || opened(index)) {
      render();
      details(spot, index);
      return;
    }
    state.opened.push(index);
    state = normalize(state);
    save();
    render();
    if (!reducedMotion.matches && Element.prototype.animate) {
      const tile = $(`.tile[data-tile="${index}"]`);
      tile.animate([{scale:'.96'}, {scale:'1'}], {duration:300, easing:'ease-out'});
    }
  }
  function light(id) {
    const spot = SPOTS.find(s => s.id === id);
    if (!spot) return toast(T.toast.unknownSpot);
    if (busy) return;
    mergeProgress();
    const repeat = arrived(id);
    if (!repeat) {
      state.arrivals.push(id); state.arrivalTimes[id] = MEMORY.captureTime();
    }
    state = normalize(state); save(); render();
    if (innerWidth <= 700 && !state.revealed) $('#board').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'center' });
    if (!reducedMotion.matches && !repeat && Element.prototype.animate) {
      $$('.tile.is-ready').filter(el => owner(+el.dataset.tile).id === id).forEach((el, i) => {
        el.animate([{opacity:.45, scale:'.94'}, {opacity:1, scale:'1'}], {duration:380, delay:i*90, fill:'backwards'});
      });
    }
    if (repeat) toast(copy(done(id) ? 'toast.repeatComplete' : 'toast.repeatArrived', { name: spot.name, left: remaining(spot).length }));
    if (DEMO) $('#demoFeedback').textContent = copy('demo.arrivedFeedback', spot);
  }
  function toResult() {
    if (state.spots.length !== 3) return toast(copy('toast.missingSpots', { left: 3 - state.spots.length }));
    if (!state.revealed) return reveal();
    askId();
  }
  function askId() {
    openModal(copy('idModal.code'), `<form class="modal-content" id="idForm" autocomplete="off"><div class="modal-eyebrow">${esc(T.idModal.eyebrow)}</div><h2 id="modalTitle">${esc(T.idModal.title)}</h2><p>${esc(T.idModal.note)}</p><div class="plate-preview" aria-hidden="true"><small>VERIFICATION COMPLETE</small><strong id="signature"></strong><div>${airMorse}<span>${esc(mementoCopy(null).timeCode)}</span></div></div>
      <label class="id-field"><span aria-hidden="true">${esc(copy('idModal.prefix'))}</span><input type="text" id="idInput" maxlength="16" enterkeyhint="done" placeholder="${esc(T.idModal.placeholder)}" aria-label="${esc(T.idModal.placeholder)}" aria-describedby="inputError" value="${esc(state.name || '')}"><small id="idLength"></small></label><p id="inputError" class="input-error" role="status"></p><button class="button" type="submit">${esc(T.idModal.submit)}</button><button class="button secondary" type="button" id="idAnon">${esc(T.idModal.anonymous)}</button></form>`);
    const input = $('#idInput');
    const draft = () => [...input.value.trim().replace(/^[@＠]+/, '').trim()].slice(0, 16).join('');
    function preview() {
      const name = draft();
      $('#signature').textContent = name ? copy('export.identity', { name }) : 'ID : —';
      $('#signature').style.fontSize = '';
      const plate = $('#signature');
      if (plate.scrollWidth > plate.clientWidth) plate.style.fontSize = (parseFloat(getComputedStyle(plate).fontSize) * plate.clientWidth / plate.scrollWidth) + 'px';
      $('#idLength').textContent = `${input.value.length}/16`;
    }
    preview();
    $('#idForm').onsubmit = event => {
      event.preventDefault();
      const name = draft();
      if (!name) { $('#inputError').textContent = T.idModal.empty; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      setId(name);
    };
    input.oninput = () => { preview(); $('#inputError').textContent = ''; input.removeAttribute('aria-invalid'); };
    $('#idAnon').onclick = () => setId('');
  }
  function setId(name) { state.name = name; save(); render(); closeModal(); showResult(); }
  function rankStatus() {
    if (DEMO) return copy('rank.demo');
    if (COUNTER.rank) return copy('rank.ready', { rank: COUNTER.rank });
    return copy('rank.' + (Object.hasOwn(T.rank, COUNTER.status) ? COUNTER.status : 'idle'));
  }
  function mementoCopy(rank) {
    const first = MEMORY.firstTime(state.arrivals, state.arrivalTimes);
    const ordinal = DEMO ? '' : MEMORY.ordinal(rank);
    return {
      eyebrow: copy('export.eyebrow'),
      identity: state.name === null ? 'ID : —' : state.name ? copy('export.identity', { name: state.name }) : copy('export.anonymous'),
      completion: DEMO ? copy('export.demoCompletion') : ordinal ? copy('export.completion', { ordinal }) : copy('export.completed'),
      timeLabel: copy(first && state.verifiedAt ? 'export.timeLabel' : 'export.timeMissing'),
      timeCode: (first?.hhmm || '----') + (state.verifiedAt?.hhmm || '----')
    };
  }
  async function encodePoster(image, fields) {
    const canvas = document.createElement('canvas');
    try {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Canvas unavailable');
      MEMORY.draw(ctx, image, fields);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob?.size) throw Error('PNG unavailable');
      return URL.createObjectURL(blob);
    } catch (cause) {
      throw new Error('compose', { cause });
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  const currentFields = () => mementoCopy(DEMO ? null : COUNTER.rank);
  let posterTask = null, activeUrl = '';
  async function updatePoster() {
    const [image] = await Promise.all([ensurePostcard(), document.fonts?.ready]);
    // A rank or signature may change while the PNG is being encoded.
    for (;;) {
      const fields = currentFields();
      const key = JSON.stringify(fields);
      if (key === posterKey) return activeUrl;
      poster.classList.remove('saveable');
      const url = await encodePoster(image, fields);
      try {
        await loadImage(new Image(), url);
      } catch (cause) {
        URL.revokeObjectURL(url);
        throw new Error('decode', { cause });
      }
      if (key !== JSON.stringify(currentFields())) {
        URL.revokeObjectURL(url);
        continue;
      }
      const previous = activeUrl;
      poster.src = activeUrl = url;
      posterKey = key;
      // Keep the old URL alive while the flip animation or a download finishes.
      if (previous) setTimeout(() => URL.revokeObjectURL(previous), 30000);
      return url;
    }
  }
  function composePoster() {
    if (!posterTask) posterTask = updatePoster().finally(() => { posterTask = null; });
    return posterTask;
  }
  async function refreshPoster() {
    try {
      const url = await composePoster();
      if (state.revealed && activeUrl === url) poster.classList.toggle('saveable', !busy && state.name !== null);
    } catch (error) {
      if (state.revealed && !$('#modal').open) toast(posterError(error));
    }
  }
  async function showResult() {
    openModal(copy('done.code'), `<section class="modal-content"><h2 id="modalTitle">${esc(copy('done.title'))}</h2><p class="rank-status" id="rankStatus" role="status">${esc(rankStatus())}</p><figure class="reward"><span class="reward-loading" id="resultLoading">${esc(T.done.loading)}</span><img id="resultImg" alt="${esc(copy('done.imageAlt'))}" hidden></figure><p class="small-note">${esc(T.done.hint)}<br>${esc(copy('done.disclaimer'))}</p><button class="button" id="saveImage" type="button" disabled>${esc(T.done.save)}</button><a class="button secondary" href="${esc(safeUrl(T.links.messages))}" target="_blank" rel="noopener">${esc(T.done.goMessage)}</a><button class="button secondary rank-retry" id="retryRank" type="button" hidden>${esc(copy('done.retryRank'))}</button><button class="button secondary" id="editId" type="button">${esc(copy('done.editId'))}</button></section>`);
    const generation = ++resultGeneration;
    $('#editId').onclick = askId;
    $('#retryRank').onclick = showResult;
    try {
      await COUNTER.request();
      if (generation !== resultGeneration || !$('#modal').open || !$('#resultImg')) return;
      const resultUrl = await composePoster();
      if (generation !== resultGeneration || !$('#modal').open || !$('#resultImg')) return;
      poster.classList.toggle('saveable', !busy && state.name !== null);
      $('#rankStatus').textContent = rankStatus();
      $('#retryRank').hidden = Boolean(COUNTER.rank) || !COUNTER.configured;
      $('#resultImg').src = resultUrl; $('#resultImg').hidden = false; $('#resultLoading').hidden = true;
      const saveButton = $('#saveImage'); saveButton.disabled = false;
      saveButton.onclick = () => {
        const a = document.createElement('a'); a.href = resultUrl; a.download = copy('export.filename').replace(/[\/\\]/g, '_'); document.body.append(a); a.click(); a.remove(); toast(T.toast.saveHint);
      };
    } catch (error) {
      if (generation !== resultGeneration || !$('#resultLoading')) return;
      $('#resultLoading').textContent = posterError(error);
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
      delete state.arrivalTimes[id]; state.verifiedAt = null;
      state.revealed = false; state = normalize(state); closeModal(); save(); render();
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
  $('#verify').onclick = () => { if (!busy && state.spots.length === 3) toResult(); };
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
    if (state.revealed && COUNTER.status === 'ready') refreshPoster();
    if ($('#rankStatus')) $('#rankStatus').textContent = rankStatus();
  });
  window.addEventListener('storage', event => {
    if (event.key === layout.key) { if (!busy) render(); return; }
    if (event.key !== STORE || busy) return;
    try {
      state = normalize(JSON.parse(event.newValue || '{}'));
      closeModal(); render();
    } catch { /* Invalid external storage does not change the current session. */ }
  });
  if (DEMO) buildDemo();
  build();
  ensurePostcard().catch(() => { /* Preparation failure never blocks the nine artworks; verify can retry. */ });
  if (notice) setTimeout(() => toast(notice), 900);
  const entry = new URL(location.href), arrivals = entry.searchParams.getAll('checkin');
  if (arrivals.length) {
    entry.searchParams.delete('checkin');
    try { history.replaceState(null, '', entry.href); } catch { /* File previews may disallow URL cleanup. */ }
    if (arrivals.length !== 1 || !SPOTS.some(spot => spot.id === arrivals[0])) toast(copy('toast.invalidLink'));
    else light(arrivals[0]);
  }
})();
