// Junta episódios do Cinemeta (títulos/miniaturas) com a reserva do Google Fotos -> data/series.json
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'public', 'data');

const SHOWS = [
  ['tt1520211', 'The Walking Dead'],
  ['tt3743822', 'Fear the Walking Dead'],
  ['tt10148174', 'The Walking Dead: World Beyond'],
  ['tt18546730', 'The Walking Dead: Dead City'],
  ['tt13062500', 'The Walking Dead: Daryl Dixon'],
  ['tt9859436', 'The Walking Dead: The Ones Who Live'],
  ['tt15669534', 'Tales of the Walking Dead']
];

async function show(id, photos) {
  const meta = (await (await fetch('https://v3-cinemeta.strem.io/meta/series/' + id + '.json')).json()).meta;
  const seasons = {};
  for (const v of meta.videos || []) {
    if (!v.season) continue; // sem especiais
    (seasons[v.season] = seasons[v.season] || []).push({
      n: v.episode, title: v.name || v.title || 'Episódio ' + v.episode,
      thumb: v.thumbnail || '', photo: photos[v.season + ':' + v.episode] || ''
    });
  }
  return {
    imdb: id, title: meta.name, poster: meta.poster, background: meta.background, description: meta.description,
    seasons: Object.keys(seasons).map(Number).sort((a, b) => a - b).map(n => ({ season: n, episodes: seasons[n].sort((a, b) => a.n - b.n) }))
  };
}

(async () => {
  const photos = {};
  for (const s of JSON.parse(fs.readFileSync(path.join(dir, 'photos.json'), 'utf8')).seasons) {
    for (const e of s.episodes) photos[s.season + ':' + e.n] = e.src; // reserva só da série principal
  }
  const shows = [];
  for (const [id] of SHOWS) {
    const s = await show(id, id === SHOWS[0][0] ? photos : {});
    console.log(s.title + ': ' + s.seasons.map(x => x.episodes.length).join('/'));
    shows.push(s);
  }
  fs.writeFileSync(path.join(dir, 'series.json'), JSON.stringify({ shows }));
})();
