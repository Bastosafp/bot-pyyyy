# Mapas em 3D (Capital e Pradaria Inicial)

- A cidade fica em `static/capital3d/` e roda num iframe atrás do Phaser. `static/js/capital3d.js` liga os dois: o Phaser continua cuidando de servidor, jogadores, menus e monstros; a cidade cuida de imagem, câmera e paredes.
- A posição do jogo continua em pixels do mapa 2D. `para3d` e `para2d`, em `capital3d.js`, convertem.
- O servidor confere os passos de quem joga em 3D por `static/capital3d/colisoes.json` (`modules/map_movement.py`). O limite de velocidade é o mesmo do 2D.
- Mudou casa, muro, rio ou a conversão? Gere a tabela de novo: entre na Capital 3D, rode `copy(JSON.stringify(Capital3D.colisoes()))` no console do navegador, salve em `static/capital3d/colisoes.json` (na Pradaria, `colisoes_pradaria.json`) e reinicie o servidor.
- Mudou um arquivo da cidade? Aumente o `?v=` dele em `static/capital3d/index.html`. Mudou `capital3d.js`? Aumente em `templates/index.html`.
- Se o 3D falhar, ou se a pessoa desligar "Capital em 3D" nos ajustes do analógico, abre o mapa 2D antigo.

## Pradaria e próximas regiões

- Cada região tem uma página (`index.html` é a Capital, `pradaria.html` é a Pradaria, `floresta.html` é a Floresta Sombria, `pedreira.html` é a Pedreira de Granito, `linho.html` são os Campos de Linho, `pico.html` é o Pico do Grifo, `mina1.html`, `mina2.html` e `mina3.html` são os andares da Mina de Ferro, `dungeon.html` são as Catacumbas do Rei Caído, `pantano.html` é o Pântano Maldito, `forja.html` é a Forja Abandonada) e usa o mesmo `motor.js`. O que é só dela fica em `window.Mundo` (limites, moradores, velocidade).
- Comum a todas: `terreno.js` (morros, montanhas, estradas, água e ponte, a partir dos dados da região) e `natureza.js` (pinheiros, flores, cogumelos, galhos). O que é só da região fica no arquivo dela: `pradaria.js` tem a tumba, o moinho e a vila; `floresta.js`, a árvore anciã, os espíritos, a ruína e o ninho do cristal; `pedreira.js`, os paredões, as escadarias e o entulho; `linho.js`, o celeiro, os chalés, a torre-moinho, os canteiros e a clareira lilás. As posições estão em blocos do Tiled: 1 bloco = 1,3 m.
- Opcionais em `window.Mundo`: `horas` (luz própria), `longe` (alcance da névoa), `acoes` (botões em pontos fixos) e `aves: null` (sem pássaros).
- `pedreira_dados.js` guarda o relevo da Pedreira, extraído do desenho do mapa 2D. Se o mapa mudar no Tiled, esse arquivo precisa ser gerado de novo com `tools/gerar_relevo_pedreira.py`.
- `pico_dados.js` é o mesmo para o Pico do Grifo, com `tools/gerar_relevo_pico.py` (trilhas, rios e alturas são listas no começo do arquivo). As duas regiões usam `rochedo.js` para erguer os paredões e `tools/relevo_mapa.py` para ler o desenho.
- Mina de Ferro: `mina1_dados.js`, `mina2_dados.js` e `mina3_dados.js` saem de `tools/gerar_relevo_mina.py`. `mina.js` tem a caverna, a luz e as peças (trilho, vagonete, escora, tenda, porta dos anões); `mina1.js`, `mina2.js` e `mina3.js` só dizem onde fica cada coisa. A parede é a do mapa 2D, e lá dentro não há dia nem noite.
- Catacumbas: `dungeon_dados.js` sai de `tools/gerar_relevo_dungeon.py` (muros, piso e recortes da arte do mapa usados nos túmulos e estandartes); `dungeon.js` ergue as salas e usa as peças de `mina.js`. As pedras rúnicas, os baús e o Rei Caído são do Phaser: `static/js/capital3d.js` só os põe em pé e leva o toque até a área deles.
- Pântano Maldito: aqui o 3D é o original (`pantano.js` tem as ilhas, as passarelas e a água própria). Mudou algo? Gere `colisoes_pantano.json` e rode `tools/gerar_mapa_3d.py`, que escreve o `.tmj` com as mesmas paredes. O fundo 2D, `pantano_maldito_base.jpg`, é a página vista de cima. As saídas da Forja e do Deserto estão fechadas por barreiras.
- Forja Abandonada: também nasce no 3D. As medidas (salas, lava, pontes e móveis) são as listas de `tools/gerar_relevo_forja.py`, que escreve `forja_dados.js`; `forja.js` só desenha. Mudou algo? Rode esse script, gere `colisoes_forja.json` e rode `tools/gerar_mapa_3d.py`. A entrada é a porta dos anões da Mina, andar 3.
- Lanterna com cor própria: ponha `.cor` no ponto de `Cidade.LAMPADAS`. Região sem portal: não chame `Marcos.portal`.
- Região nova: crie a página, acrescente em `REGIOES` (`static/js/capital3d.js`) e em `FILES_3D` (`modules/map_movement.py`) e gere a tabela de paredes.
