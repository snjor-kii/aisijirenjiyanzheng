(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const T = JSON.parse($('#content').textContent);
  const SPOTS = T.spots;
  const GROUPS = [[0, 4, 8], [1, 5, 6], [2, 3, 7]];
  const MOTIFS = window.AIRArt.names;
  const TRACKS = T.artworkTracks;
  const STORE = 'aisiji-checkin-v1';
  const COUNTER = window.AIRCounter;
  const COLOR = Object.fromEntries(['black', 'surface', 'surface-raised', 'green', 'green-deep', 'text', 'muted', 'line', 'white'].map(key => [key, getComputedStyle(document.documentElement).getPropertyValue('--' + key).trim()]));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const tpl = (str, vars) => String(str).replace(/\{(\w+)\}/g, (match, key) => key in vars ? vars[key] : match);
  const pad = n => String(n).padStart(2, '0');
  const wait = ms => new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : ms));
  let state = { spots: [], name: null, revealed: false }, busy = false, sound = false, audio = null, storageAvailable = true, resultUrl = '', toastTimer, returnFocus = null, resultGeneration = 0;
  function toast(text) {
    $('#toast').textContent = text;
    $('#toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3200);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && typeof saved === 'object') {
      state.spots = [...new Set(Array.isArray(saved.spots) ? saved.spots.filter(id => SPOTS.some(s => s.id === id)) : [])];
      state.name = typeof saved.name === 'string' ? [...saved.name].slice(0, 16).join('') : null;
      state.revealed = saved.revealed === true && state.spots.length === 3;
    }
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
  const owner = index => SPOTS[GROUPS.findIndex(group => group.includes(index))];

  // Artwork is separate from check-in state; one capped loop drives all nine tiles.
  let frame = 0, lastFrame = 0, artTime = 0, motionPaused = false, pageActive = true, boardVisible = true;
  const artCanvases = [];
  function motif(ctx, index, x, y, size, verified = false) {
    ctx.save(); ctx.translate(x, y); window.AIRArt.render(ctx, index, size, 0, verified); ctx.restore();
  }
  function paintArtwork() {
    artCanvases.forEach(({ canvas, ctx }, index) => {
      window.AIRArt.render(ctx, index, canvas.width, artTime, done(owner(index).id));
    });
  }
  const canAnimate = () => pageActive && boardVisible && !document.hidden && !reducedMotion.matches && !motionPaused && !state.revealed && !$('#modal').open && !$('#board').classList.contains('is-flipping');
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
    $('#motion').textContent = reducedMotion.matches ? '静态模式' : motionPaused ? '继续动态' : '暂停动态';
    $('#motion').setAttribute('aria-pressed', String(motionPaused || reducedMotion.matches));
    $('#motion').disabled = reducedMotion.matches || busy || state.revealed;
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
      await wait(1200);
      $('#board').classList.add('is-merging');
      await wait(720);
      state.revealed = true; save(); render();
      $('#postcard').focus({ preventScroll: true }); beep(true);
    } catch { toast('明信片暂未载入，请再次点击验证；九格进度仍保留。'); }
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
      button.addEventListener('click', () => details(owner(index), index));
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
      const checked = done(owner(index).id);
      button.classList.toggle('is-done', checked); button.disabled = busy || state.revealed;
      const track = TRACKS[index];
      button.querySelector('.song-tag').hidden = !checked;
      const song = checked ? `，曲序 ${track.order}《${track.title}》` : '';
      button.setAttribute('aria-label', `图块 ${index + 1}，${MOTIFS[index]}${song}，对应${owner(index).name}，${checked ? '已验证' : '尚未验证'}，点击查看站点${checked ? '与歌曲' : ''}`);
      button.tabIndex = state.revealed ? -1 : 0;
    });
    const count = state.spots.length;
    $('#verify').innerHTML = `${busy ? ($('#board').classList.contains('is-flipping') ? '翻面中' : '验证中') : state.revealed ? '保存留念' : '验证'}<span>${count * 3} / 9</span>`;
    $('#verify').classList.toggle('is-ready', count === 3 && !busy);
    $('#board').classList.toggle('is-revealed', state.revealed);
    if (!state.revealed && !busy) $('#board').classList.remove('is-merging');
    $('#postcard').hidden = !state.revealed;
    $('#grid').setAttribute('aria-hidden', String(state.revealed));
    $('#backToGrid').hidden = !state.revealed;
    $('#backToGrid').disabled = busy;
    $('#boardCaption').textContent = state.revealed ? '超级电脑 / 记忆已显影' : '内向的记忆 / 外向的冲撞';
    $('#visualCount').textContent = state.revealed ? '09—VERIFIED' : pad(count * 3) + '—09';
    fitGrid(); paintArtwork(); syncAnimation();
    $('#verify').disabled = busy; $('#reset').disabled = busy;
    $('#systemStatus').textContent = busy ? '正在验证，请稍候' : state.revealed ? '验证通过，已展示完整超级电脑明信片，可保存留念' : count === 3 ? '九格已完成，请点击验证翻面' : `已打卡 ${count} 站，共 ${count * 3} 格`; 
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
    if (canvas) { canvas.classList.toggle('is-locked', !verified); canvas.width = canvas.height = 360; motif(canvas.getContext('2d'), index, 0, 0, 360, verified); }
  }
  function details(spot, index = GROUPS[SPOTS.indexOf(spot)][0]) {
    if (busy) return;
    const checked = done(spot.id);
    openModal(`MODULE_${pad(index + 1)} / ${checked ? 'VERIFIED' : 'AWAITING'}`, `<section class="modal-content"><canvas class="modal-art" aria-hidden="true"></canvas><div class="modal-eyebrow">${checked ? 'CONNECTION VERIFIED' : 'OFFLINE CONNECTION'}</div><h2 id="modalTitle">${esc(spot.name)}</h2>${checked ? songDetails(index) : ''}<p class="lyric">“${esc(spot.lyric)}”</p><p>${esc(spot.place)}</p><p class="small-note">关联图块：${GROUPS[SPOTS.indexOf(spot)].map(i => pad(i + 1)).join(' / ')}<br>${checked ? '这一站已经验证成功，不会重复增加进度。' : '请到对应应援点，扫码或碰 NFC 打开该站打卡链接。仅点按图块不会增加进度。'}</p><button type="button" class="button" id="detailAction">回到九宫格</button></section>`);
    modalArt(index, checked);
    $('#detailAction').onclick = closeModal;
  }
  function beep(final = false) {
    if (!sound || !audio) return;
    try {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(final ? 880 : 440, audio.currentTime);
      gain.gain.setValueAtTime(.025, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .18);
      oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + .2);
    } catch { /* Audio is optional; verification is entirely visual. */ }
  }
  async function light(id) {
    const spot = SPOTS.find(s => s.id === id);
    if (!spot) return toast(T.toast.unknownSpot);
    if (busy) return;
    if (done(id)) { toast(tpl(T.toast.already, { name: spot.name })); return details(spot); }
    busy = true; render();
    if (innerWidth <= 700) $('#board').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'center' });
    const tiles = GROUPS[SPOTS.indexOf(spot)].map(index => $(`.tile[data-tile="${index}"]`));
    try {
      for (const tile of tiles) { tile.classList.add('scanning'); beep(); await wait(110); }
      await wait(620);
      try {
        const latest = JSON.parse(localStorage.getItem(STORE) || 'null');
        if (Array.isArray(latest?.spots)) state.spots = [...new Set([...state.spots, ...latest.spots.filter(value => SPOTS.some(s => s.id === value))])];
      } catch { /* The current page can continue without persistent storage. */ }
      if (!done(id)) state.spots.push(id);
      resultUrl = ''; save();
      render();
      tiles.forEach(tile => { tile.classList.remove('scanning'); tile.classList.add('pop'); setTimeout(() => tile.classList.remove('pop'), 700); });
      if (state.spots.length === 3) {
        const flash = document.createElement('div'); flash.className = 'completion-flash'; document.body.append(flash); setTimeout(() => flash.remove(), 700); beep(true);
      }
      await wait(250);
      showLit(spot);
    } catch {
      toast('验证动效未能完成，请重试这一站。');
    } finally { busy = false; tiles.forEach(tile => tile.classList.remove('scanning')); render(); }
  }
  function showLit(spot) {
    const count = state.spots.length, all = count === 3, rest = SPOTS.filter(s => !done(s.id));
    openModal(`CONNECTION_${pad(count)} / VERIFIED`, `<section class="modal-content"><canvas class="modal-art" aria-hidden="true"></canvas><div class="modal-eyebrow">第 ${count} 站 · 验证成功</div><h2 id="modalTitle">${esc(spot.name)}</h2><p class="lyric">“${esc(spot.lyric)}”</p><div class="modal-progress">${SPOTS.map((s, i) => `<span class="${done(s.id) ? 'on' : ''}">${pad(i + 1)} / ${done(s.id) ? 'OK' : 'WAIT'}</span>`).join('')}</div><button class="button" id="litNext" type="button">${esc(all ? '回到九宫格 · 点击验证' : T.litModal.next)}</button><p class="small-note">${esc(all ? '九格已经就绪。点击验证，一起翻面。' : tpl(T.litModal.left, { left: rest.length, names: rest.map(s => s.name).join(' · ') }))}<br>九宫格已验证 ${count * 3} / 9</p></section>`);
    modalArt(GROUPS[SPOTS.indexOf(spot)][0]);
    $('#litNext').onclick = () => { closeModal(); if (all) { $('#verify').focus({ preventScroll: true }); toast('九格就绪，点击验证。'); } };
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
      text('人机验证', left, 165, 72, COLOR.green);
      text('已完成', left, 225, 48);
      text('九格记忆完整显影', left, 275, 28, COLOR.muted);
    }
    ctx.textAlign = 'right';
    text('艾思集', right, 94, 32, COLOR.green);
    text(state.name ? '@' + state.name : '匿名热气球', right, 143, 26);
    text('03 CHECK-INS / 09 TILES', right, 194, 18, COLOR.muted, 'Consolas, monospace');
    ctx.strokeStyle = COLOR.line; ctx.beginPath(); ctx.moveTo(left, top + 317); ctx.lineTo(right, top + 317); ctx.stroke();
    text(rank ? '编号按匿名记录统计' : '完成编号未取得', right, 363, 18, COLOR.muted);
    ctx.textAlign = 'left'; text('SUPER AI / MEMORY MEMENTO', left, 363, 20, COLOR.muted, 'Consolas, monospace');
    return c.toDataURL('image/png');
  }
  async function showResult() {
    openModal('ACCESS GRANTED / 09 VERIFIED', `<section class="modal-content"><div class="modal-eyebrow">ALL LIT · 3 / 3</div><h2 id="modalTitle">超级电脑 · 记忆已显影</h2><div class="result-meta"><span>09 MODULES VERIFIED</span><span>CONCEPT MEMENTO</span></div><p class="rank-status" id="rankStatus" role="status">${esc(rankStatus())}</p><figure class="reward"><span class="reward-loading" id="resultLoading">${esc(T.done.loading)}</span><img id="resultImg" alt="超级电脑明信片完整原图，完成编号、个人ID和验证记录置于独立黑绿留念区" hidden></figure><p class="small-note">${esc(T.done.hint)}<br>编号按匿名浏览器记录统计，不代表实名认证或到场鉴权；纪念图不作为奖品核销凭证。</p><button class="button" id="saveImage" type="button" disabled>${esc(T.done.save)}</button><a class="button secondary" href="${esc(T.links.messages)}" target="_blank" rel="noopener">${esc(T.done.goMessage)}</a><button class="button secondary rank-retry" id="retryRank" type="button" hidden>重试领取编号</button><button class="button secondary" id="editId" type="button">修改 ID / 匿名</button></section>`);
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
  function help() {
    openModal('PROTOCOL / HOW TO CONNECT', `<section class="modal-content modal-body-left"><div class="modal-eyebrow">OFFLINE CHECK-IN / ONLINE MEMORY</div><h2 id="modalTitle">${esc(T.sheet.howTitle)}</h2><ol class="info-list">${T.sheet.howSteps.map(step => `<li>${esc(step)}</li>`).join('')}</ol><p>每一站关联三个图块，三站集齐后点击验证，九格会同步翻面拼成完整明信片。翻面后可填写 ID／匿名保存；翻回可以重看动态图块，不清空进度。这里不考察识图能力，也不会请求定位、相机或登录权限。</p><p>每一站有独立打卡链接，访问该链接会解锁对应三格；主页没有地点按钮，也不提供模拟打卡捷径。请用同一个浏览器打开三条链接。进度仅保存在本浏览器；换设备、切换微信内置浏览器或清除数据不能自动恢复。</p><button class="button" id="helpDone" type="button">回到验证台</button></section>`);
    $('#helpDone').onclick = closeModal;
  }
  function reset() {
    if (busy) return;
    openModal('LOCAL SESSION / RESET', `<section class="modal-content"><div class="modal-eyebrow">RESTART EXPERIENCE</div><h2 id="modalTitle">重新体验？</h2><p>将清空本页的三站进度和填写的 ID。完成编号会保留，重新体验不重复计数。<br>不会影响原版集星记录，已下载的纪念图仍保留。</p><button class="button" id="confirmReset" type="button">确认重置</button><button class="button secondary" id="cancelReset" type="button">继续保留</button></section>`);
    $('#cancelReset').onclick = closeModal;
    $('#confirmReset').onclick = () => {
      state = { spots: [], name: null, revealed: false }; resultUrl = ''; resultGeneration++; save(); closeModal(); render(); toast(T.toast.reset);
    };
  }
  $('#verify').onclick = () => {
    if (busy) return;
    if (state.spots.length === 3) return state.revealed ? toResult() : reveal();
    const next = SPOTS.find(s => !done(s.id));
    toast('还差 ' + (3 - state.spots.length) + ' 站；到站后才能验证，不需要选图。'); details(next);
  };
  $('#reset').onclick = reset; $('#help').onclick = help;
  $('#backToGrid').onclick = flipBack;
  $('#motion').onclick = () => { motionPaused = !motionPaused; syncAnimation(); };
  document.addEventListener('visibilitychange', syncAnimation);
  window.addEventListener('pagehide', () => { pageActive = false; syncAnimation(); });
  window.addEventListener('pageshow', () => { pageActive = true; syncAnimation(); });
  reducedMotion.addEventListener('change', () => { paintArtwork(); syncAnimation(); });
  new ResizeObserver(fitGrid).observe($('#artStage'));
  new IntersectionObserver(entries => { boardVisible = entries[0].isIntersecting; syncAnimation(); }).observe($('#board'));
  $('#sound').onclick = async () => {
    if (sound) { sound = false; }
    else {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw Error('unsupported');
        audio ||= new Audio(); await audio.resume(); sound = true; beep();
      } catch { sound = false; toast('当前浏览器无法启用声音，视觉验证不受影响。'); }
    }
    $('#sound').textContent = '声音 ' + (sound ? 'ON' : 'OFF'); $('#sound').setAttribute('aria-pressed', String(sound));
  };
  $('#about').onclick = () => {
    openModal('ABOUT / DEMO BUILD', `<section class="modal-content modal-body-left"><div class="modal-eyebrow">SUPER COMPUTER / CONCEPT EDITION</div><h2 id="modalTitle">关于这个演示</h2><p>以你提供的验证码与明信片为依据。向内：电脑、对讲机、真空、月亮，暖色的私人记忆；向外：墙、天空裂口、城市的嘴、兽化、天际线，向外的冲撞。宇宙、时间、故障、点云和旧胶片颗粒融入九种动态图形。沿用原版三站演示与寄语入口。</p><p>${esc(T.albumContext.lens)}<br>${esc(T.albumContext.sections)}</p><p>${esc(T.albumContext.source)}<br>${esc(T.albumContext.interview)}</p><p>交互节奏参考 <a class="reference-link" target="_blank" rel="noopener" href="https://github.com/StarFold146/nyx">Nyx 开源仓库</a> 的点击反馈、错峰出现与轻量浮层；本演示没有运行或接入它的服务。</p><p>这是艺术打卡体验，不是真实人机验证。城市与点位仍为旧版演示内容；访问链接不等于到场鉴权，也不提供奖品核销或跨设备同步。完成编号仅在独立服务成功返回后显示，按匿名浏览器记录统计，不等于真实人数。</p><button class="button" id="aboutDone" type="button">回到验证台</button></section>`);
    $('#aboutDone').onclick = closeModal;
  };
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
      const saved = JSON.parse(event.newValue || '{}');
      state.spots = [...new Set(Array.isArray(saved.spots) ? saved.spots.filter(id => SPOTS.some(s => s.id === id)) : [])];
      state.revealed = saved.revealed === true && state.spots.length === 3;
      state.name = typeof saved.name === 'string' ? [...saved.name].slice(0, 16).join('') : null;
      resultUrl = ''; closeModal(); render();
    } catch { /* Invalid external storage does not change the current session. */ }
  });
  build();
  const entry = new URL(location.href), arrivals = entry.searchParams.getAll('checkin');
  if (arrivals.length) {
    entry.searchParams.delete('checkin');
    try { history.replaceState(null, '', entry.href); } catch { /* File previews may disallow URL cleanup. */ }
    if (arrivals.length !== 1 || !SPOTS.some(spot => spot.id === arrivals[0])) toast('打卡链接无效，请使用对应应援点的完整链接。');
    else light(arrivals[0]);
  }
})();
