(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const T = JSON.parse($('#content').textContent);
  const SPOTS = T.spots;
  const GROUPS = [[0, 4, 8], [1, 5, 6], [2, 3, 7]];
  const MOTIFS = window.AIRArt.names;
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
    setTimeout(() => toast('当前浏览器无法保存进度，本次仍可体验；关闭页面后可能丢失。'), 700);
  }
  function save() {
    if (!storageAvailable) return;
    try { localStorage.setItem(STORE, JSON.stringify(state)); }
    catch { storageAvailable = false; toast('进度暂未保存；当前页面仍可继续，请先保存完成后的纪念图。'); }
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
    artCanvases.forEach(({ canvas, ctx }, index) => {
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
      $('#postcard').focus({ preventScroll: true });    } catch { toast('明信片暂未载入，请再次点击验证；九格进度仍保留。'); }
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
    return `<div class="song-detail"><div class="modal-eyebrow">曲序 ${esc(track.order)} · ${esc(track.chapter)}</div><h3>《${esc(track.title)}》</h3><p class="song-credit">${esc(track.english)}${track.feat ? `<br>feat. ${esc(track.feat)}` : ''}</p>${track.note ? `<p class="song-context">${esc(track.note)}</p>` : ''}</div>`;
  }
  function build() {
    $('#grid').innerHTML = MOTIFS.map((name, i) => `<button type="button" class="tile" data-tile="${i}" aria-label="图块 ${i + 1}，${name}，对应${owner(i).name}，尚未验证"><span class="tile-inner"><span class="tile-front"><canvas aria-hidden="true"></canvas>${songTag(i)}<span class="tile-state" aria-hidden="true"></span></span><span class="tile-back" aria-hidden="true"></span></span></button>`).join('');
    $$('.tile').forEach(button => {
      const index = Number(button.dataset.tile);
      button.addEventListener('click', () => openTile(index));
      const canvas = button.querySelector('canvas'); canvas.width = canvas.height = 320;
      artCanvases.push({ canvas, ctx: canvas.getContext('2d') });
      const back = button.querySelector('.tile-back');
      back.style.backgroundImage = `url("${$('#postcard').src}")`;
      back.style.backgroundPosition = `${index % 3 * 50}% ${Math.floor(index / 3) * 50}%`;

    });
    render();
  }
  function $$(selector) { return [...document.querySelectorAll(selector)]; }
  function render() {
    $$('.tile').forEach((button, index) => {
      const checked = opened(index), ready = arrived(owner(index).id) && !checked;
      button.classList.toggle('is-done', checked); button.classList.toggle('is-ready', ready); button.disabled = busy || state.revealed;
      const track = TRACKS[index];
      button.querySelector('.song-tag').hidden = !checked;
      button.querySelector('.tile-state').textContent = ready ? '点开显影' : checked ? '已显影' : '';
      const song = checked ? `，曲序 ${track.order}《${track.title}》` : '';
      button.setAttribute('aria-label', `图块 ${index + 1}，${MOTIFS[index]}${song}，对应${owner(index).name}，${checked ? '已显影，点击重看' : ready ? '已到站，点击显影' : '未到站，点击查看扫码提示'}`);
      button.tabIndex = state.revealed ? -1 : 0;
    });
    const count = state.spots.length, tiles = state.opened.length;
    $('#verify').innerHTML = `${busy ? ($('#board').classList.contains('is-flipping') ? '翻面中' : '验证中') : state.revealed ? '保存留念' : '验证'}<span>${tiles} / 9</span>`;
    $('#verify').classList.toggle('is-ready', count === 3 && !busy);
    $('#board').classList.toggle('is-revealed', state.revealed);
    if (!state.revealed && !busy) $('#board').classList.remove('is-merging');
    $('#postcard').hidden = !state.revealed;
    $('#grid').setAttribute('aria-hidden', String(state.revealed));
    $('#backToGrid').hidden = !state.revealed;
    $('#backToGrid').disabled = busy;
    $('#boardCaption').textContent = state.revealed ? '记忆\n已显影' : state.arrivals.length > count ? '点开呼吸亮起的图块' : '内向的记忆 / 外向的冲撞';
    $('#visualCount').textContent = state.revealed ? '09—VERIFIED' : pad(tiles) + '—09';
    fitGrid(); paintArtwork(); syncAnimation();
    $('#verify').disabled = busy;
    if (DEMO) renderDemo();
    $('#systemStatus').textContent = busy ? '正在验证，请稍候' : state.revealed ? '已显影，可保存明信片' : count === 3 ? '九格已显影，请点击验证翻面' : `已到站 ${state.arrivals.length} 站，已完成 ${count} 站，已显影 ${tiles} 格；逐一点开呼吸亮起的图块`;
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
    return `<a href="${esc(spot.lyricSource.url)}" target="_blank" rel="noopener noreferrer">艾热 AIR《${esc(spot.lyricSource.title)}》</a>`;
  }
  function lyricQuote(spot) {
    return `<p class="lyric">“${esc(spot.line)}”</p><p class="lyric-credit">— ${lyricCredit(spot)}</p>`;
  }
  function details(spot, index = GROUPS[SPOTS.indexOf(spot)][0], fresh = false) {
    if (busy) return;
    const checked = opened(index), left = remaining(spot).length;
    const note = done(spot.id) ? '这一站三格已显影，点位打卡完成。' : arrived(spot.id) ? `本点位已显影 ${3 - left} / 3。回到九宫格，逐一点开剩余 ${left} 个呼吸亮起的图块。` : '请到对应应援点，扫码或碰 NFC 激活本站三格，再逐一点开显影。';
    openModal(`MODULE_${pad(index + 1)} / ${checked ? 'REVEALED' : 'AWAITING'}`, `<section class="modal-content"><canvas class="modal-art" aria-hidden="true"></canvas><div class="modal-eyebrow">${checked ? 'MEMORY REVEALED' : 'OFFLINE CONNECTION'}</div><h2 id="modalTitle">${esc(spot.name)}</h2>${checked ? songDetails(index) : ''}${lyricQuote(spot)}<p class="small-note">${esc(note)}${state.spots.length === 3 ? '<br>九格已就绪。回到九宫格后，手动点击验证。' : ''}</p><button type="button" class="button" id="detailAction">回到九宫格</button></section>`);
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
    toast(done(id) ? `${spot.name}：三格已显影，不会重复打卡。` : `${spot.name}：${repeat ? '继续' : '请'}点开呼吸亮起的 ${remaining(spot).length} 个图块。`);
    if (DEMO) $('#demoFeedback').textContent = `${spot.name}：已模拟到站扫码，逐一点开三格后才完成打卡。`;
  }
  function toResult() {
    if (state.spots.length !== 3) return toast('还差 ' + (3 - state.spots.length) + ' 站，请先到应援点完成验证。');
    if (!state.revealed) return reveal();
    if (state.name === null) askId(); else showResult();
  }
  function askId() {
    openModal('IDENTITY / OPTIONAL', `<form class="modal-content" id="idForm" autocomplete="off"><div class="modal-eyebrow">${esc(T.idModal.eyebrow)}</div><h2 id="modalTitle">${esc(T.idModal.title)}</h2><p>${esc(T.idModal.note)}</p><label class="id-field"><span aria-hidden="true">@</span><input type="text" id="idInput" maxlength="16" enterkeyhint="done" placeholder="${esc(T.idModal.placeholder)}" aria-label="${esc(T.idModal.placeholder)}" aria-describedby="inputError" value="${esc(state.name || '')}"></label><p id="inputError" class="input-error" role="status"></p><button class="button" type="submit">${esc(T.idModal.submit)}</button><button class="button secondary" type="button" id="idAnon">${esc(T.idModal.anonymous)}</button></form>`);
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
    if (DEMO) return 'DEMO · 演示完成，不领取正式编号';
    if (COUNTER.rank) return `你是第 ${COUNTER.rank} 位完成人机验证的人`;
    return ({ pending: '正在领取完成编号…', unconfigured: '编号服务未接入 · 验证记录已保存', storage: '当前浏览器无法保存编号，验证记录仍可留念', offline: '当前离线，暂未取得编号；可先保存无编号纪念图', error: '暂未取得编号；可重试，九格进度不会清空' })[COUNTER.status] || '完成编号尚未领取';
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
    const text = (value, x, y, size, color = COLOR.text, family = 'PingFang SC, Microsoft YaHei, sans-serif') => { ctx.fillStyle = color; ctx.font = `${size}px ${family}`; ctx.fillText(value, x, top + y); };
    text('VERIFICATION COMPLETE', left, 42, 18, COLOR.muted, 'Consolas, monospace');
    if (rank) {
      text('你是', left, 94, 32);
      text('第', left, 222, 36, COLOR.green);
      const number = String(rank);
      let size = 120;
      ctx.font = `italic ${size}px Georgia, serif`;
      while (ctx.measureText(number).width > 610 && size > 48) { size -= 4; ctx.font = `italic ${size}px Georgia, serif`; }
      ctx.fillStyle = COLOR.green; ctx.fillText(number, left + 52, top + 222);
      const width = ctx.measureText(number).width;
      text('位', left + 76 + width, 222, 36, COLOR.green);
      text('完成人机验证的人', left, 275, 32);
    } else {
      text('记忆', left, 165, 72, COLOR.green);
      text('已显影', left, 245, 72, COLOR.green);
    }
    ctx.textAlign = 'right';
    text(state.name ? '@' + state.name : '匿名热气球', right, 143, 26);
    text('03 CHECK-INS / 09 TILES', right, 194, 18, COLOR.muted, 'Consolas, monospace');
    ctx.strokeStyle = COLOR.line; ctx.beginPath(); ctx.moveTo(left, top + 317); ctx.lineTo(right, top + 317); ctx.stroke();
    text(DEMO ? 'DEMO / 不计入正式编号' : rank ? '编号按匿名记录统计' : '完成编号未取得', right, 363, 18, COLOR.muted);
    ctx.textAlign = 'left'; text('SUPER AI / MEMORY MEMENTO', left, 363, 20, COLOR.muted, 'Consolas, monospace');
    return c.toDataURL('image/png');
  }
  async function showResult() {
    openModal('ACCESS GRANTED / 09 VERIFIED', `<section class="modal-content"><h2 id="modalTitle">已显影</h2><p class="rank-status" id="rankStatus" role="status">${esc(rankStatus())}</p><figure class="reward"><span class="reward-loading" id="resultLoading">${esc(T.done.loading)}</span><img id="resultImg" alt="超级电脑明信片完整原图，完成编号、个人ID和验证记录置于独立黑绿留念区" hidden></figure><p class="small-note">${esc(T.done.hint)}<br>编号按匿名浏览器记录统计，不代表实名认证或到场鉴权；纪念图不作为奖品核销凭证。</p><button class="button" id="saveImage" type="button" disabled>${esc(T.done.save)}</button><a class="button secondary" href="${esc(T.links.messages)}" target="_blank" rel="noopener">${esc(T.done.goMessage)}</a><button class="button secondary rank-retry" id="retryRank" type="button" hidden>重试领取编号</button><button class="button secondary" id="editId" type="button">修改 ID / 匿名</button></section>`);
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
        const a = document.createElement('a'); a.href = resultUrl; a.download = '超级电脑-热爱验证-纪念图.png'; document.body.append(a); a.click(); a.remove(); toast(T.toast.saveHint);
      };
    } catch {
      if (generation !== resultGeneration || !$('#resultLoading')) return;
      $('#resultLoading').textContent = '纪念图未能生成，浏览器可能不支持图像导出；可以重试，打卡进度不会清空。';
      const retry = $('#saveImage'); retry.disabled = false; retry.textContent = '重新生成'; retry.onclick = showResult;
    }
  }
  function buildDemo() {
    $('#demoStations').innerHTML = SPOTS.map((spot, i) => `<fieldset class="demo-station" data-demo-station="${esc(spot.id)}"><legend>${pad(i + 1)} / ${esc(spot.name)}</legend><p>“${esc(spot.line)}”<br>— ${lyricCredit(spot)}</p><div class="demo-actions"><button type="button" class="utility" data-demo-id="${esc(spot.id)}" data-demo-action="success" aria-pressed="false">模拟扫码成功</button><button type="button" class="utility" data-demo-id="${esc(spot.id)}" data-demo-action="clear" aria-pressed="true">未打卡</button><button type="button" class="utility" data-demo-id="${esc(spot.id)}" data-demo-action="fail">模拟失败</button></div><span class="demo-state">未打卡</span></fieldset>`).join('');
    $('#demoStations').addEventListener('click', event => {
      const button = event.target.closest('[data-demo-action]');
      if (!button || busy) return;
      const id = button.dataset.demoId, spot = SPOTS.find(s => s.id === id);
      if (!spot) return;
      if (button.dataset.demoAction === 'success') return light(id);
      if (button.dataset.demoAction === 'fail') {
        $('#demoFeedback').textContent = `${spot.name}：模拟打卡失败，进度保持不变，可再次尝试。`;
        toast('模拟打卡失败，未增加进度。');
        return;
      }
      mergeProgress();
      state.arrivals = state.arrivals.filter(value => value !== id);
      state.opened = state.opened.filter(index => owner(index).id !== id);
      state.revealed = false; state = normalize(state); resultUrl = ''; closeModal(); save(); render();
      $('#demoFeedback').textContent = `${spot.name}：已恢复未打卡，对应三格重新朦胧。`;
    });
  }
  function renderDemo() {
    SPOTS.forEach(spot => {
      const row = $(`[data-demo-station="${spot.id}"]`), checked = done(spot.id);
      row.querySelector('.demo-state').textContent = checked ? '打卡完成 · 3 格已显影' : arrived(spot.id) ? `已到站 · ${3 - remaining(spot).length} / 3 格已显影` : '未到站 · 3 格待激活';
      row.querySelector('[data-demo-action="success"]').setAttribute('aria-pressed', String(arrived(spot.id)));
      row.querySelector('[data-demo-action="clear"]').setAttribute('aria-pressed', String(!arrived(spot.id)));
      row.querySelectorAll('button').forEach(button => { button.disabled = busy; });
    });
  }
  $('#verify').onclick = () => {
    if (busy) return;
    if (state.spots.length === 3) return state.revealed ? toResult() : reveal();
    toast(state.arrivals.length > state.spots.length ? `还有 ${9 - state.opened.length} 格待显影；先逐一点开呼吸亮起的图块。` : '请先到应援点扫码，再逐一点开本站三格。');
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
    if (event.key !== STORE || busy) return;
    try {
      state = normalize(JSON.parse(event.newValue || '{}'));
      resultUrl = ''; closeModal(); render();
    } catch { /* Invalid external storage does not change the current session. */ }
  });
  if (DEMO) buildDemo();
  build();
  const entry = new URL(location.href), arrivals = entry.searchParams.getAll('checkin');
  if (arrivals.length) {
    entry.searchParams.delete('checkin');
    try { history.replaceState(null, '', entry.href); } catch { /* File previews may disallow URL cleanup. */ }
    if (arrivals.length !== 1 || !SPOTS.some(spot => spot.id === arrivals[0])) toast('打卡链接无效，请使用对应应援点的完整链接。');
    else light(arrivals[0]);
  }
})();
