(() => {
  'use strict';
  const FENIX = 'https://fenixflix.fenixhub.online';
  const KEY = 'legado.twd';
  const $ = id => document.getElementById(id);
  const video = $('video');
  let catalog = [], data, cur = null, session = 0, osdTimer = 0, nextTimer = 0, saveAt = 0;

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || { seen: {} }; } catch (e) { return { seen: {} }; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  };
  const tag = (s, e) => 'T' + s + ' E' + e;
  const epOf = (s, n) => ((data.seasons.find(x => x.season === s) || {}).episodes || []).find(e => e.n === n);

  function nextOf(s, n) {
    if (epOf(s, n + 1)) return { s, n: n + 1 };
    return epOf(s + 1, 1) ? { s: s + 1, n: 1 } : null;
  }
  function prevOf(s, n) {
    if (n > 1) return { s, n: n - 1 };
    const p = data.seasons.find(x => x.season === s - 1);
    return p ? { s: s - 1, n: p.episodes[p.episodes.length - 1].n } : null;
  }

  /* ---------- tela inicial ---------- */
  function arrow(txt, row, dir) {
    const b = document.createElement('button');
    b.className = 'arrow ' + (dir < 0 ? 'l' : 'r');
    b.tabIndex = -1;
    b.textContent = txt;
    b.setAttribute('aria-label', dir < 0 ? 'Anterior' : 'Próximos');
    b.onclick = () => row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: 'smooth' });
    return b;
  }
  function renderFranchise() {
    const box = $('franchise');
    box.textContent = '';
    const h = document.createElement('h2');
    h.textContent = 'Mais da franquia The Walking Dead';
    const row = document.createElement('div');
    row.className = 'row';
    for (const sh of catalog) {
      const b = document.createElement('button');
      b.className = 'ep poster' + (sh === data ? ' on' : '');
      const img = document.createElement('img');
      img.loading = 'lazy'; img.alt = ''; img.src = sh.poster;
      const t = document.createElement('span');
      t.textContent = sh.title.replace('The Walking Dead: ', '');
      b.append(img, t);
      b.onclick = () => selectShow(sh.imdb, true);
      row.appendChild(b);
    }
    const wrap = document.createElement('div');
    wrap.className = 'rowwrap';
    wrap.append(arrow('‹', row, -1), row, arrow('›', row, 1));
    box.append(h, wrap);
  }
  function selectShow(id, top) {
    data = catalog.find(x => x.imdb === id) || catalog[0];
    document.querySelector('#hero h1').textContent = data.title;
    $('desc').textContent = data.description || '';
    $('hero').style.setProperty('--bg-img', data.background ? 'url(' + data.background + ')' : 'none');
    document.title = 'Legado - ' + data.title;
    renderRows();
    renderFranchise();
    renderResume();
    if (top) { window.scrollTo(0, 0); $('play').focus(); }
  }
  function renderRows() {
    const box = $('rows'), st = store.get();
    box.textContent = '';
    for (const sn of data.seasons) {
      const h = document.createElement('h2');
      h.textContent = 'Temporada ' + sn.season;
      const row = document.createElement('div');
      row.className = 'row';
      for (const ep of sn.episodes) {
        const b = document.createElement('button');
        b.className = 'ep' + (st.seen[data.imdb + ':' + sn.season + ':' + ep.n] ? ' seen' : '');
        const img = document.createElement('img');
        img.loading = 'lazy'; img.alt = ''; img.src = ep.thumb;
        const num = document.createElement('i'); num.className = 'num'; num.textContent = ep.n;
        const ok = document.createElement('i'); ok.className = 'ok'; ok.textContent = '✓';
        const t = document.createElement('span'); t.textContent = ep.title;
        b.append(img, num, ok, t);
        b.onclick = () => play(sn.season, ep.n);
        row.appendChild(b);
      }
      const wrap = document.createElement('div');
      wrap.className = 'rowwrap';
      wrap.append(arrow('‹', row, -1), row, arrow('›', row, 1));
      box.append(h, wrap);
    }
  }
  function renderResume() {
    const st = store.get();
    const go = st.last && st.last.i === data.imdb;
    $('resume').textContent = go ? 'Continuar de ' + tag(st.last.s, st.last.n) : '';
    $('play').textContent = go ? '▶ Continuar' : '▶ Assistir';
  }

  /* ---------- fontes ---------- */
  async function fenixSources(s, n) {
    try {
      const r = await fetch(FENIX + '/stream/series/' + data.imdb + ':' + s + ':' + n + '.json', { signal: AbortSignal.timeout(12000) });
      const streams = (await r.json()).streams || [];
      const all = streams.filter(x => x.url);
      const dub = x => /dublado/i.test((x.title || '') + (x.name || ''));
      const list = all.filter(dub).concat(all.filter(x => !dub(x))).map(x => x.url);
      if (!list.length && streams.some(x => /muitas requisi/i.test((x.name || '') + (x.title || '')))) list.limited = true;
      return list;
    } catch (e) { return []; }
  }
  function tryUrl(url) {
    return new Promise(resolve => {
      let done = false;
      const end = ok => {
        if (done) return;
        done = true;
        clearTimeout(t);
        video.removeEventListener('playing', onOk);
        video.removeEventListener('error', onErr);
        resolve(ok);
      };
      const onOk = () => end(true), onErr = () => end(false);
      const t = setTimeout(() => end(false), 20000);
      video.addEventListener('playing', onOk);
      video.addEventListener('error', onErr);
      video.src = url;
      video.load();
      const p = video.play();
      if (p && p.catch) {
        p.catch(err => {
          // iPhone/Safari bloqueia autoplay com som fora do toque: tenta mudo e o toque na tela liga o som
          if (err && err.name === 'NotAllowedError' && !video.muted) {
            video.muted = true;
            const q = video.play();
            if (q && q.catch) q.catch(() => {});
          }
        });
      }
    });
  }

  async function play(s, n, resumeAt) {
    const id = ++session;
    const ep = epOf(s, n);
    if (!ep) return close();
    cur = { s, n };
    clearTimeout(nextTimer);
    $('next').hidden = true;
    $('hint').hidden = true;
    const pl = $('player');
    // tela cheia automática só onde o elemento suporta (no iPhone só o vídeo nativo, que esconderia os controles)
    if (pl.hidden && !fsEl() && (pl.requestFullscreen || pl.webkitRequestFullscreen)) toggleFs();
    $('player').hidden = false;
    $('home').hidden = true;
    $('osd-title').textContent = data.title + ' · ' + tag(s, n) + ' · ' + ep.title;
    status('Procurando fontes...');
    showOsd(true);
    const st = store.get();
    st.last = { i: data.imdb, s, n };
    store.set(st);
    if (resumeAt === undefined) resumeAt = st.pos && st.pos.k === data.imdb + ':' + s + ':' + n ? st.pos.t : 0;

    let list = await fenixSources(s, n);
    // o servidor limita pedidos em sequência: espera e tenta de novo
    for (let t = 1; list.limited && t <= 4 && id === session; t++) {
      status('Servidor ocupado, tentando de novo (' + t + '/4)...');
      await new Promise(r => setTimeout(r, 6000));
      if (id !== session) return;
      list = await fenixSources(s, n);
    }
    if (id !== session) return;
    if (ep.photo) list.push(ep.photo + '=m22');
    for (let i = 0; i < list.length; i++) {
      status('Carregando fonte ' + (i + 1) + ' de ' + list.length + '...');
      const ok = await tryUrl(list[i]);
      if (id !== session) return;
      if (ok) {
        if (resumeAt > 5) { try { video.currentTime = resumeAt; } catch (e) {} }
        status('');
        $('hint').hidden = !video.muted;
        showOsd();
        return;
      }
    }
    status('Nenhuma fonte funcionou. OK tenta de novo · ▼ pula episódio');
    showOsd(true);
  }

  function close() {
    session++;
    clearTimeout(nextTimer);
    clearTimeout(osdTimer);
    exitFs();
    video.pause();
    video.removeAttribute('src');
    video.load();
    $('player').hidden = true;
    $('home').hidden = false;
    cur = null;
    renderRows();
    renderFranchise();
    renderResume();
    $('play').focus();
  }

  function status(t) { $('spin-text').textContent = t; $('spin').hidden = !t; }
  const ICON = {"play":"<svg viewBox=\"0 0 24 24\"><path d=\"M8 5v14l11-7z\"/></svg>","pause":"<svg viewBox=\"0 0 24 24\"><path d=\"M6 5h4v14H6zM14 5h4v14h-4z\"/></svg>","full":"<svg viewBox=\"0 0 24 24\"><path d=\"M5 5h5v2H7v3H5zM14 5h5v5h-2V7h-3zM5 14h2v3h3v2H5zM17 14h2v5h-5v-2h3z\"/></svg>","exit":"<svg viewBox=\"0 0 24 24\"><path d=\"M8 5h2v5H5V8h3zM14 5h2v3h3v2h-5zM5 14h5v5H8v-3H5zM14 14h5v2h-3v3h-2z\"/></svg>"};
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  video.addEventListener('waiting', () => { if (cur) { $('spin-text').textContent = ''; $('spin').hidden = false; } });
  video.addEventListener('playing', () => { $('spin').hidden = true; $('c-play').innerHTML = ICON.pause; });
  video.addEventListener('pause', () => { $('c-play').innerHTML = ICON.play; showOsd(true); });
  function showOsd(keep) {
    $('osd').classList.remove('off'); $('top').classList.remove('off');
    clearTimeout(osdTimer);
    if (!keep && !video.paused) osdTimer = setTimeout(() => { $('osd').classList.add('off'); $('top').classList.add('off'); }, 4000);
  }

  /* ---------- automático ---------- */
  video.addEventListener('timeupdate', () => {
    if (!cur || !video.duration) return;
    $('bar').style.width = (100 * video.currentTime / video.duration) + '%';
    $('t-cur').textContent = fmt(video.currentTime);
    $('t-dur').textContent = fmt(video.duration);
    const now = Date.now();
    if (now - saveAt > 5000) {
      saveAt = now;
      const st = store.get();
      st.pos = { k: data.imdb + ':' + cur.s + ':' + cur.n, t: video.currentTime };
      store.set(st);
    }
  });
  video.addEventListener('ended', () => {
    if (!cur) return;
    const st = store.get();
    st.seen[data.imdb + ':' + cur.s + ':' + cur.n] = 1;
    delete st.pos;
    store.set(st);
    const nx = nextOf(cur.s, cur.n);
    if (!nx) return close();
    let left = 5;
    $('next').hidden = false;
    $('next-now').focus();
    const tick = () => {
      $('next-text').textContent = 'Próximo: ' + tag(nx.s, nx.n) + ' em ' + left + 's';
      if (left-- <= 0) return play(nx.s, nx.n, 0);
      nextTimer = setTimeout(tick, 1000);
    };
    tick();
  });
  video.addEventListener('error', () => {
    // queda no meio do episódio: reabre do ponto atual
    if (!cur || !video.getAttribute('src') || $('player').hidden) return;
    const t = video.currentTime;
    if (t > 5) play(cur.s, cur.n, t);
  });
  $('next-now').onclick = () => { const nx = nextOf(cur.s, cur.n); if (nx) play(nx.s, nx.n, 0); };
  $('next-cancel').onclick = () => { clearTimeout(nextTimer); $('next').hidden = true; };

  /* ---------- controle remoto ---------- */
  const BACK = [8, 27, 461, 10009, 166];
  function seek(d) { if (video.duration) video.currentTime = Math.max(0, Math.min(video.duration - 1, video.currentTime + d)); }
  function toggle() {
    video.muted = false; // toque do usuário libera o som
    $('hint').hidden = true;
    if (video.paused) { const p = video.play(); if (p && p.catch) p.catch(() => {}); } else video.pause();
  }
  function goEp(p) { if (p) play(p.s, p.n, 0); }

  function moveFocus(dir) {
    const items = [...document.querySelectorAll('#home button:not(.arrow)')];
    const a = document.activeElement;
    if (!items.includes(a)) return items[0] && items[0].focus();
    const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bd = Infinity;
    for (const el of items) {
      if (el === a) continue;
      const q = el.getBoundingClientRect();
      const dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
      const ok = dir === 'left' ? dx < -2 && Math.abs(dy) < r.height
        : dir === 'right' ? dx > 2 && Math.abs(dy) < r.height
        : dir === 'up' ? dy < -2 : dy > 2;
      if (!ok) continue;
      const d = dir === 'left' || dir === 'right' ? Math.abs(dx) + Math.abs(dy) * 3 : Math.abs(dy) * 3 + Math.abs(dx);
      if (d < bd) { bd = d; best = el; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'center', inline: 'center' }); }
  }

  document.addEventListener('keydown', ev => {
    const k = ev.keyCode;
    const dir = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' }[k];
    if ($('player').hidden) {
      if (dir) { ev.preventDefault(); moveFocus(dir); }
      return;
    }
    if (BACK.includes(k) || ev.key === 'GoBack') { ev.preventDefault(); return close(); }
    if (!$('next').hidden) {
      if (k === 37 || k === 39) { ev.preventDefault(); (document.activeElement === $('next-now') ? $('next-cancel') : $('next-now')).focus(); }
      return; // OK aciona o botão focado
    }
    showOsd();
    if (k === 70) { ev.preventDefault(); toggleFs(); return; }
    if (k === 13 || k === 32 || k === 415 || k === 19 || k === 179 || k === 463) {
      ev.preventDefault();
      if (video.getAttribute('src')) toggle(); else play(cur.s, cur.n);
    } else if (k === 37 || k === 412) { ev.preventDefault(); seek(-10); }
    else if (k === 39 || k === 417) { ev.preventDefault(); seek(10); }
    else if (k === 38) { ev.preventDefault(); goEp(prevOf(cur.s, cur.n)); }
    else if (k === 40 || k === 427) { ev.preventDefault(); goEp(nextOf(cur.s, cur.n)); }
  });
  // transmitir para Chromecast / Google Cast (Remote Playback) ou AirPlay (Safari)
  const canCast = !!(video.remote || video.webkitShowPlaybackTargetPicker);
  $('cast').hidden = !canCast;
  $('cast').onclick = async () => {
    showOsd(true);
    try {
      if (video.remote) await video.remote.prompt();
      else video.webkitShowPlaybackTargetPicker();
    } catch (e) {
      if (e && e.name !== 'AbortError' && e.name !== 'NotAllowedError') {
        status('Não foi possível transmitir (' + (e.name || 'erro') + '). Use Chrome ou Edge na mesma rede da TV.');
        setTimeout(() => status(''), 5000);
      }
    }
  };
  // tela cheia
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function exitFs() {
    if (!fsEl()) return;
    try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
  }
  function toggleFs() {
    const p = $('player');
    if (fsEl()) return exitFs();
    if (p.requestFullscreen) p.requestFullscreen().catch(() => {});
    else if (p.webkitRequestFullscreen) p.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen) { try { video.webkitEnterFullscreen(); } catch (e) {} } // iPhone
  }
  const onFs = () => { $('fs').innerHTML = fsEl() ? ICON.exit : ICON.full; };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);
  $('fs').onclick = () => { showOsd(); toggleFs(); };
  video.ondblclick = toggleFs;
  $('back').onclick = close;
  $('c-play').onclick = () => { showOsd(); toggle(); };
  $('c-back').onclick = () => { showOsd(); seek(-10); };
  $('c-fwd').onclick = () => { showOsd(); seek(10); };
  $('c-prev').onclick = () => cur && goEp(prevOf(cur.s, cur.n));
  $('c-next').onclick = () => cur && goEp(nextOf(cur.s, cur.n));
  $('seekbar').onclick = ev => {
    const r = $('seekbar').getBoundingClientRect();
    if (video.duration) video.currentTime = video.duration * (ev.clientX - r.left) / r.width;
    showOsd();
  };
  $('player').addEventListener('mousemove', () => showOsd());
  $('player').addEventListener('touchstart', () => showOsd(), { passive: true });
  video.onclick = () => { showOsd(); toggle(); };
  $('play').onclick = () => {
    const st = store.get();
    if (st.last && st.last.i === data.imdb) play(st.last.s, st.last.n); else play(data.seasons[0].season, 1);
  };

  /* ---------- início ---------- */
  fetch('data/series.json').then(r => r.json()).then(d => {
    catalog = d.shows;
    selectShow((store.get().last || {}).i);
    $('play').focus();
  }).catch(() => { $('desc').textContent = 'Não foi possível carregar a lista de episódios.'; });
  // roda do mouse rola as fileiras na horizontal
  document.addEventListener('wheel', ev => {
    const row = ev.target.closest && ev.target.closest('.row');
    if (row && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { row.scrollLeft += ev.deltaY; ev.preventDefault(); }
  }, { passive: false });
})();
