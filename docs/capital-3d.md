# Mapas em 3D (Capital e Pradaria Inicial)

- A cidade fica em `static/capital3d/` e roda num iframe atrás do Phaser. `static/js/capital3d.js` liga os dois: o Phaser continua cuidando de servidor, jogadores, menus e monstros; a cidade cuida de imagem, câmera e paredes.
- A posição do jogo continua em pixels do mapa 2D. `para3d` e `para2d`, em `capital3d.js`, convertem.
- O servidor confere os passos de quem joga em 3D por `static/capital3d/colisoes.json` (`modules/map_movement.py`). O limite de velocidade é o mesmo do 2D.
- Mudou casa, muro, rio ou a conversão? Gere a tabela de novo: entre na Capital 3D, rode `copy(JSON.stringify(Capital3D.colisoes()))` no console do navegador, salve em `static/capital3d/colisoes.json` (na Pradaria, `colisoes_pradaria.json`) e reinicie o servidor.
- Mudou um arquivo da cidade? Aumente o `?v=` dele em `static/capital3d/index.html`. Mudou `capital3d.js`? Aumente em `templates/index.html`.
- O mapa 2D não aparece mais para o jogador; o Phaser segue por baixo, cuidando de posição, monstros e toques. Se o 3D falhar, o jogo tenta de novo sozinho duas vezes, no modo leve, e depois mostra o botão "Tentar de novo", sempre na tela de carregamento.

## Pradaria e próximas regiões

- Cada região tem uma página (`index.html` é a Capital, `pradaria.html` é a Pradaria, `floresta.html` é a Floresta Sombria, `pedreira.html` é a Pedreira de Granito, `linho.html` são os Campos de Linho, `pico.html` é o Pico do Grifo, `mina1.html`, `mina2.html` e `mina3.html` são os andares da Mina de Ferro, `dungeon.html` são as Catacumbas do Rei Caído, `pantano.html` é o Pântano Maldito, `forja.html` é a Forja Abandonada, `valdhar.html` são as Ruínas de Valdhar, `picos.html` são os Picos Gelados, `deserto.html` é o Deserto Ancestral) e usa o mesmo `motor.js`. O que é só dela fica em `window.Mundo` (limites, moradores, velocidade).
- Comum a todas: `terreno.js` (morros, montanhas, estradas, água e ponte, a partir dos dados da região) e `natureza.js` (pinheiros, flores, cogumelos, galhos). O que é só da região fica no arquivo dela: `pradaria.js` tem a tumba, o moinho e a vila; `floresta.js`, a árvore anciã, os espíritos, a ruína e o ninho do cristal; `pedreira.js`, os paredões, as escadarias e o entulho; `linho.js`, o celeiro, os chalés, a torre-moinho, os canteiros e a clareira lilás. As posições estão em blocos do Tiled: 1 bloco = 1,3 m.
- Opcionais em `window.Mundo`: `horas` (luz própria), `longe` (alcance da névoa), `acoes` (botões em pontos fixos) e `aves: null` (sem pássaros).
- `pedreira_dados.js` guarda o relevo da Pedreira, extraído do desenho do mapa 2D. Se o mapa mudar no Tiled, esse arquivo precisa ser gerado de novo com `tools/gerar_relevo_pedreira.py`.
- `pico_dados.js` é o mesmo para o Pico do Grifo, com `tools/gerar_relevo_pico.py` (trilhas, rios e alturas são listas no começo do arquivo). As duas regiões usam `rochedo.js` para erguer os paredões e `tools/relevo_mapa.py` para ler o desenho.
- Mina de Ferro: `mina1_dados.js`, `mina2_dados.js` e `mina3_dados.js` saem de `tools/gerar_relevo_mina.py`. `mina.js` tem a caverna, a luz e as peças (trilho, vagonete, escora, tenda, porta dos anões); `mina1.js`, `mina2.js` e `mina3.js` só dizem onde fica cada coisa. A parede é a do mapa 2D, e lá dentro não há dia nem noite.
- Catacumbas: `dungeon_dados.js` sai de `tools/gerar_relevo_dungeon.py` (muros, piso e recortes da arte do mapa usados nos túmulos e estandartes); `dungeon.js` ergue as salas e usa as peças de `mina.js`. As pedras rúnicas, os baús e o Rei Caído são do Phaser: `static/js/capital3d.js` só os põe em pé e leva o toque até a área deles.
- Pântano Maldito: aqui o 3D é o original (`pantano.js` tem as ilhas, as passarelas e a água própria). Mudou algo? Gere `colisoes_pantano.json` e rode `tools/gerar_mapa_3d.py`, que escreve o `.tmj` com as mesmas paredes. O fundo 2D, `pantano_maldito_base.jpg`, é a página vista de cima. A saída da Forja está fechada por uma barreira; a passarela do oeste leva ao Deserto.
- Forja Abandonada: também nasce no 3D. As medidas (salas, lava, pontes e móveis) são as listas de `tools/gerar_relevo_forja.py`, que escreve `forja_dados.js`; `forja.js` só desenha. Mudou algo? Rode esse script, gere `colisoes_forja.json` e rode `tools/gerar_mapa_3d.py`. A entrada é a porta dos anões da Mina, andar 3.
- Ruínas de Valdhar: nasce no 3D, e a planta são as listas do começo de `valdhar.js` (salas, ruas e cais, em blocos); tudo fora delas é parede. Mudou algo? Gere `colisoes_valdhar.json` e rode `tools/gerar_mapa_3d.py`. A entrada é a estrada antiga no leste do Pico do Grifo (última trilha de `gerar_relevo_pico.py`). A saída do Cais da Bruma está fechada e ainda não há monstros.
- Picos Gelados: nasce no 3D, e a planta são as listas do começo de `picos.js` (vales, trilhas e a rampa para o norte, em blocos); tudo fora delas é montanha, sempre baixa o bastante para não tapar quem anda atrás. Mudou algo? Gere `colisoes_picos.json` e rode `tools/gerar_mapa_3d.py`. A entrada é a estrada à direita do lago, no norte da Pradaria. A trilha do noroeste desce para o Deserto.
- Deserto Ancestral: nasce no 3D, e a planta são as listas do começo de `deserto.js` (vales, trilhas e a rampa para a pirâmide, em blocos); fora delas são dunas e mesas de rocha. Mudou algo? Gere `colisoes_deserto.json` e rode `tools/gerar_mapa_3d.py`. As entradas são os Picos Gelados e o Pântano, as duas a partir do nível 95. A porta da pirâmide está selada.
- Acabamento comum a todas: sombra de nuvem no chão (`NUVEM` em `construtor.js`), pedrinhas na beira das estradas (`beiras` em `terreno.js`), capim em moitas e borboletas (`borboletas: [cores]` em `window.Mundo`). Nada disso tem parede. Lugar fechado usa `coberto: true`.
- Lanterna com cor própria: ponha `.cor` no ponto de `Cidade.LAMPADAS`. Região sem portal: não chame `Marcos.portal`.
- Região nova: crie a página, acrescente em `REGIOES` (`static/js/capital3d.js`) e em `FILES_3D` (`modules/map_movement.py`) e gere a tabela de paredes.

## Mapa geral

O botão do mapa (abaixo do pergaminho) abre `static/js/mapa_geral.js`: regiões, posição do herói e caminho a pé. Só mostra; ninguém viaja por ele.
A imagem `static/images/mapa_geral.webp` junta as vistas de cima das regiões nas posições pedidas pelas saídas dos `.tmj`. Ao criar uma região ou saída, acrescente-a em `REGIOES` e `ESTRADAS`; o teste `test_mapa_geral_tem_todas_as_estradas_do_jogo_e_nenhuma_a_mais` acusa o que faltar.
- Monstros em 3D: `modelos/mob_<id>.json` e `.webp`, gerados com `python preparar_modelo.py entrada.glb mob_<id>` (em `prototipos/capital-3d/`), e o id na lista `MOBS_3D` do `motor.js`. Sem modelo, ou se ele falhar, vale o desenho do Phaser. Hoje só há o movimento de gelatina (pular, tremer, derreter), feito para slimes; a tela de combate continua com o desenho 2D.
- Rosto do monstro: se a IA borrar os olhos, passe o desenho de frente como 5º argumento (`... mob_<id> 4000 768 desenho.jpg`) e meça os mesmos pontos nos dois em `ROSTO`, no `preparar_modelo.py`.

## O que o jogador baixa (30/12/2026)

- O chão em 2D não é mais baixado: `TEXTURAS_MAPA_2D`, em `mapa.js`, cria texturas vazias no lugar dos tilesets. Capital, Linho e Pico do Grifo baixavam de 6,7 a 11 MB só disso.
- `static/sw.js` guarda imagens, códigos com `?v=`, modelos 3D e letras no aparelho e confere mudanças a cada 6 horas. Mudou um `.js` ou `.css`? Suba o `?v=`. Trocou uma imagem com o mesmo nome? Ela pode levar até 6 horas para aparecer a quem já jogou. Para limpar tudo, mude `CACHE_ARQUIVOS`.
- `node tools/check_sw_cache.cjs` confere que conta, API, mapas e páginas nunca são guardados.
