// Gera data/episodes.json a partir dos álbuns públicos do Google Fotos.
// Uso: node scripts/scrape-albums.js
const fs = require('fs');
const path = require('path');

const ALBUMS = [
  'GYPtNfwoYDyinghD7', 'UfLeJU6ohUuGWuHf8', 'grXQarmPp3Qn2ipx7', '6a8SDgd3LzDykPQF7',
  'Kv4xpZXL6vC2AGUa7', 'j3ttTSsjN6ib6URM8', 'HDXH5LPhct6CVTrC8', 'gkTKuyN54TbXCzLs5',
  'DCrbiz4CEGk125Mi9', 'tJJ4BwqHbKdEUePZ6', 'HyBjmgbRnUJGcHVT6'
];

async function album(code, season) {
  const res = await fetch('https://photos.app.goo.gl/' + code, { headers: { 'user-agent': 'Mozilla/5.0' } });
  const html = await res.text();
  const blocks = [...html.matchAll(/AF_initDataCallback\(\{key: 'ds:1', hash: '[^']*', data:([\s\S]*?), sideChannel/g)];
  if (!blocks.length) throw new Error('temporada ' + season + ': dados não encontrados');
  const d = JSON.parse(blocks[0][1]);
  if (d[2]) console.warn('temporada ' + season + ': álbum paginado, pode faltar episódio');
  const desc = (d[4] || []).map(t => {
    const x = t[1] && t[1]['99218341'] && t[1]['99218341'][0] && t[1]['99218341'][0][1];
    return x ? String(x[0]) : '';
  });
  const eps = [];
  d[1].forEach((it, i) => {
    const meta = it[10] && it[10]['76647426'];
    const m = /^\s*Epis[oó]dio\s*0*(\d+)\s*[-–:.]?\s*(?:Nome\s*[-–:.]?)?\s*([\s\S]*)$/i.exec(desc[i] || '');
    if (!meta || !m) return; // capa/sinopse
    const title = m[2].replace(/\[[^\]]*\]/g, '').replace(/[⤵‍️]/gu, '').replace(/^[\s(–-]+|[\s)–-]+$/g, '').replace(/\s+/g, ' ');
    eps.push({ n: +m[1], min: Math.round(meta[0] / 60000), title: title || 'Episódio ' + m[1], src: it[1][0] });
  });
  eps.sort((a, b) => a.n - b.n);
  return eps;
}

(async () => {
  const seasons = [];
  for (let i = 0; i < ALBUMS.length; i++) {
    const episodes = await album(ALBUMS[i], i + 1);
    console.log('T' + (i + 1) + ': ' + episodes.map(e => e.n).join(','));
    seasons.push({ season: i + 1, episodes });
  }
  fs.writeFileSync(path.join(__dirname, '..', 'public', 'data', 'photos.json'), JSON.stringify({ title: 'The Walking Dead', seasons }, null, 1));
})();
