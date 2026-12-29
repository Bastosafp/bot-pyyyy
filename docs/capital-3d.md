# Mapas em 3D (Capital e Pradaria Inicial)

- A cidade fica em `static/capital3d/` e roda num iframe atrás do Phaser. `static/js/capital3d.js` liga os dois: o Phaser continua cuidando de servidor, jogadores, menus e monstros; a cidade cuida de imagem, câmera e paredes.
- A posição do jogo continua em pixels do mapa 2D. `para3d` e `para2d`, em `capital3d.js`, convertem.
- O servidor confere os passos de quem joga em 3D por `static/capital3d/colisoes.json` (`modules/map_movement.py`). O limite de velocidade é o mesmo do 2D.
- Mudou casa, muro, rio ou a conversão? Gere a tabela de novo: entre na Capital 3D, rode `copy(JSON.stringify(Capital3D.colisoes()))` no console do navegador, salve em `static/capital3d/colisoes.json` (na Pradaria, `colisoes_pradaria.json`) e reinicie o servidor.
- Mudou um arquivo da cidade? Aumente o `?v=` dele em `static/capital3d/index.html`. Mudou `capital3d.js`? Aumente em `templates/index.html`.
- Se o 3D falhar, ou se a pessoa desligar "Capital em 3D" nos ajustes do analógico, abre o mapa 2D antigo.

## Pradaria e próximas regiões

- Cada região tem uma página (`index.html` é a Capital, `pradaria.html` é a Pradaria) e usa o mesmo `motor.js`. O que é só dela fica em `window.Mundo` (limites, moradores, velocidade).
- `pradaria_terreno.js` cuida de morros, montanhas, estradas, água e ponte; `pradaria.js`, de tumba, moinho, vila e árvores. As posições estão em blocos do Tiled: 1 bloco = 1,3 m.
- Região nova: crie a página, acrescente em `REGIOES` (`static/js/capital3d.js`) e em `FILES_3D` (`modules/map_movement.py`) e gere a tabela de paredes.
