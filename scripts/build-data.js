// Junta episódios do Cinemeta (títulos/miniaturas) com a reserva do Google Fotos -> data/series.json
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'public', 'data');

(async () => {
  const meta = (await (await fetch('https://v3-cinemeta.strem.io/meta/series/tt1520211.json')).json()).meta;
  const photos = JSON.parse(fs.readFileSync(path.join(dir, 'photos.json'), 'utf8'));
  const fallback = {};
  for (const s of photos.seasons) for (const e of s.episodes) fallback[s.season + ':' + e.n] = e.src;
  const seasons = {};
  for (const v of meta.videos) {
    if (!v.season) continue; // sem especiais
    (seasons[v.season] = seasons[v.season] || []).push({
      n: v.episode, title: v.name || v.title || 'Episódio ' + v.episode,
      thumb: v.thumbnail || '', overview: v.overview || v.description || '',
      photo: fallback[v.season + ':' + v.episode] || ''
    });
  }
  const out = {
    imdb: meta.imdb_id, title: meta.name, poster: meta.poster, background: meta.background, description: meta.description,
    seasons: Object.keys(seasons).map(Number).sort((a, b) => a - b).map(s => ({ season: s, episodes: seasons[s].sort((a, b) => a.n - b.n) }))
  };
  fs.writeFileSync(path.join(dir, 'series.json'), JSON.stringify(out));
  console.log(out.seasons.map(s => 'T' + s.season + ':' + s.episodes.length + '(' + s.episodes.filter(e => e.photo).length + ' reserva)').join(' '));
})();
