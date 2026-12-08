(() => {
  'use strict';
  const FENIX = 'https://fenixflix.fenixhub.online';
  const KEY = 'legado.twd';
  const $ = id => document.getElementById(id);
  const video = $('video');
  let data, season = 1, cur = null, session = 0, osdTimer = 0, nextTimer = 0, saveAt = 0;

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
  function renderSeasons() {
    const box = $('seasons');
    box.textContent = '';
    for (const s of data.seasons) {
      const b = document.createElement('button');
      b.className = 'season' + (s.season === season ? ' on' : '');
      b.textContent = 'Temporada ' + s.season;
      b.onclick = () => { season = s.season; renderSeasons(); renderEps(); box.children[s.season - 1].focus(); };
      box.appendChild(b);
    }
  }
  function renderEps() {
    const box = $('eps'), st = store.get();
    box.textContent = '';
    for (const e of data.seasons.find(x => x.season === season).episodes) {
      const b = document.createElement('button');
      b.className = 'ep' + (st.seen[season + ':' + e.n] ? ' seen' : '');
      const img = document.createElement('img');
      img.loading = 'lazy'; img.alt = ''; img.src = e.thumb;
      const n = document.createElement('b'); n.textContent = 'Episódio ' + e.n;
      const t = document.createElement('span'); t.textContent = e.title;
      b.append(img, n, t);
      b.onclick = () => play(season, e.n);
      box.appendChild(b);
    }
  }
  function renderResume() {
    const st = store.get();
    $('resume').textContent = st.last ? 'Continuar de ' + tag(st.last.s, st.last.n) : '';
    $('play').textContent = st.last ? 'Continuar' : 'Assistir';
  }

  /* ---------- fontes ---------- */
  async function fenixSources(s, n) {
    try {
      const r = await fetch(FENIX + '/stream/series/' + data.imdb + ':' + s + ':' + n + '.json', { signal: AbortSignal.timeout(12000) });
      const all = ((await r.json()).streams || []).filter(x => x.url);
      const dub = x => /dublado/i.test((x.title || '') + (x.name || ''));
      return all.filter(dub).concat(all.filter(x => !dub(x))).map(x => x.url);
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
      if (p && p.catch) p.catch(() => {});
    });
  }

  async function play(s, n, resumeAt) {
    const id = ++session;
    const ep = epOf(s, n);
    if (!ep) return close();
    cur = { s, n };
    clearTimeout(nextTimer);
    $('next').hidden = true;
    $('player').hidden = false;
    $('home').hidden = true;
    $('osd-title').textContent = 'The Walking Dead · ' + tag(s, n) + ' · ' + ep.title;
    status('Procurando fontes...');
    showOsd(true);
    const st = store.get();
    st.last = { s, n };
    store.set(st);
    if (resumeAt === undefined) resumeAt = st.pos && st.pos.k === s + ':' + n ? st.pos.t : 0;

    const list = await fenixSources(s, n);
    if (id !== session) return;
    if (ep.photo) list.push(ep.photo + '=m22');
    for (let i = 0; i < list.length; i++) {
      status('Carregando fonte ' + (i + 1) + ' de ' + list.length + '...');
      const ok = await tryUrl(list[i]);
      if (id !== session) return;
      if (ok) {
        if (resumeAt > 5) { try { video.currentTime = resumeAt; } catch (e) {} }
        status('');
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
    video.pause();
    video.removeAttribute('src');
    video.load();
    $('player').hidden = true;
    $('home').hidden = false;
    cur = null;
    renderEps();
    renderResume();
    $('play').focus();
  }

  function status(t) { $('osd-status').textContent = t; }
  function showOsd(keep) {
    $('osd').classList.remove('off');
    clearTimeout(osdTimer);
    if (!keep) osdTimer = setTimeout(() => $('osd').classList.add('off'), 4000);
  }

  /* ---------- automático ---------- */
  video.addEventListener('timeupdate', () => {
    if (!cur || !video.duration) return;
    $('bar').style.width = (100 * video.currentTime / video.duration) + '%';
    const now = Date.now();
    if (now - saveAt > 5000) {
      saveAt = now;
      const st = store.get();
      st.pos = { k: cur.s + ':' + cur.n, t: video.currentTime };
      store.set(st);
    }
  });
  video.addEventListener('ended', () => {
    if (!cur) return;
    const st = store.get();
    st.seen[cur.s + ':' + cur.n] = 1;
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
    if (video.paused) { const p = video.play(); if (p && p.catch) p.catch(() => {}); } else video.pause();
  }
  function goEp(p) { if (p) play(p.s, p.n, 0); }

  function moveFocus(dir) {
    const items = [...document.querySelectorAll('#home button')];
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
    if (k === 13 || k === 32 || k === 415 || k === 19 || k === 179 || k === 463) {
      ev.preventDefault();
      if (video.getAttribute('src')) toggle(); else play(cur.s, cur.n);
    } else if (k === 37 || k === 412) { ev.preventDefault(); seek(-10); }
    else if (k === 39 || k === 417) { ev.preventDefault(); seek(10); }
    else if (k === 38) { ev.preventDefault(); goEp(prevOf(cur.s, cur.n)); }
    else if (k === 40 || k === 427) { ev.preventDefault(); goEp(nextOf(cur.s, cur.n)); }
  });
  $('play').onclick = () => {
    const st = store.get();
    if (st.last) { season = st.last.s; play(st.last.s, st.last.n); } else play(1, 1);
  };

  /* ---------- início ---------- */
  fetch('data/series.json').then(r => r.json()).then(d => {
    data = d;
    $('desc').textContent = d.description || '';
    if (d.background) $('hero').style.setProperty('--bg-img', 'url(' + d.background + ')');
    const st = store.get();
    if (st.last) season = st.last.s;
    renderSeasons();
    renderEps();
    renderResume();
    $('play').focus();
  }).catch(() => { $('desc').textContent = 'Não foi possível carregar a lista de episódios.'; });
})();
