
## O que o jogador baixa (30/12/2026)

- O chão em 2D não é mais baixado: `TEXTURAS_MAPA_2D`, em `mapa.js`, cria texturas vazias no lugar dos tilesets. Capital, Linho e Pico do Grifo baixavam de 6,7 a 11 MB só disso.
- `static/sw.js` guarda imagens, códigos com `?v=`, modelos 3D e letras no aparelho e confere mudanças a cada 6 horas. Mudou um `.js` ou `.css`? Suba o `?v=`. Trocou uma imagem com o mesmo nome? Ela pode levar até 6 horas para aparecer a quem já jogou. Para limpar tudo, mude `CACHE_ARQUIVOS`.
- `node tools/check_sw_cache.cjs` confere que conta, API, mapas e páginas nunca são guardados.
