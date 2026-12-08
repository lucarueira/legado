# Legado

The Walking Dead dublado, site estático feito para rodar na TV (navegador da Smart TV) e no celular/PC.

- `public/` é o site (o Netlify publica essa pasta, ver `netlify.toml`).
- Fonte principal: addon FenixFlix (Stremio, CORS aberto, roda direto no navegador, sem extensão). Reserva: vídeos dos álbuns do Google Fotos (`public/data/photos.json`; alguns episódios não existem nos álbuns).
- Controle: setas navegam, OK abre/pausa, ◀ ▶ avançam 10s, ▲ ▼ trocam de episódio, Voltar fecha. Ao terminar, o próximo episódio começa sozinho em 5s. O progresso fica salvo no navegador.
- Atualizar dados: `node scripts/scrape-albums.js` e depois `node scripts/build-data.js`.
- Testar local: `npx serve public`.

Franquia: Fear the Walking Dead, World Beyond, Dead City, Daryl Dixon, The Ones Who Live e Tales (só FenixFlix, sem reserva do Google Fotos). Não existem filmes oficiais da franquia.

Tradução: para gerar títulos, sinopses e imagens em português, rode `build-data.js` com a variável `TMDB_KEY` definida (a chave fica só no seu computador, não no repositório).
