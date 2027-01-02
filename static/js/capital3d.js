// Mapas em 3D (Capital, Pradaria Inicial, Floresta Sombria, Pedreira de Granito, Campos de Linho, Pico do Grifo, os três andares da Mina de Ferro, as Catacumbas, o Pântano Maldito, a Forja Abandonada, as Ruínas de Valdhar, os Picos Gelados e o Deserto Ancestral). O Phaser continua mandando no jogo (servidor, chat, jogadores, menus e invasões, tudo em
// pixels do mapa 2D); aqui a posição é convertida para o mundo 3D, que cuida da imagem, da câmera e de por onde se anda.
// A cidade roda num iframe atrás do Phaser, para não misturar nomes, teclas e estilos com os do jogo.
(function () {
    'use strict';

    // ---------- conversão entre o mapa 2D (pixels) e a cidade 3D (metros) ----------
    // As duas cidades têm a mesma ordem de ruas, com larguras diferentes: a conta liga pontos conhecidos por retas.
    // Mudou um ponto daqui? Gere de novo static/capital3d/colisoes.json (docs/capital-3d.md).
    const TILE = 32;
    const X2 = [0, 10, 24.5, 43, 48.6, 51.4, 58, 93, 97, 100], X3 = [-58, -44.5, -27.3, -14, -1.8, 1.8, 12, 44, 53, 58];
    const Z3 = [-50, -40.5, -32, -21, -3.6, 3.1, 12.6, 17, 31.6, 43, 44.5, 54.5, 69.5, 71];
    const Y_CENTRO = [0, 10.2, 16, 26.8, 39.2, 45.5, 50, 52, 66, 79.8, 81, 95.3, 99.2, 99.9];
    const Y_OESTE = [0, 5, 9.5, 26.8, 39.2, 45.5, 48, 49, 56.8, 79.8, 81, 95.3, 99.2, 99.9]; // coluna do coliseu e da guilda
    function linha(v, de, para) {
        let i = 1;
        while (i < de.length - 1 && v > de[i]) i++;
        return para[i - 1] + (v - de[i - 1]) * (para[i] - para[i - 1]) / (de[i] - de[i - 1]);
    }
    const colunaY = x3 => { const k = Math.min(1, Math.max(0, (-28 - x3) / 8)); return Y_CENTRO.map((y, i) => y + (Y_OESTE[i] - y) * k); };
    const BLOCO = 1.3; // metros de cada bloco fora da Capital, o mesmo de static/capital3d/terreno.js
    // letreiros: textos do mapa 2D que a cidade 3D já tem nas portas. pontos: avisos presos a um lugar.
    const RETA = { para3d: (x, y) => [(x / TILE - 30) * BLOCO, (y / TILE - 30) * BLOCO], para2d: (x3, z3) => [(x3 / BLOCO + 30) * TILE, (z3 / BLOCO + 30) * TILE], letreiros: [], pontos: {} }; // mapas de 60 x 60 blocos
    const REGIOES = {
        capital_eldora: {
            pagina: 'index.html', titulo: 'Capital de Eldora em 3D', lado: 200,
            para3d: (x, y) => { const x3 = linha(x / TILE, X2, X3); return [x3, linha(y / TILE, colunaY(x3), Z3)]; },
            para2d: (x3, z3) => [linha(x3, X3, X2) * TILE, linha(z3, Z3, colunaY(x3)) * TILE],
            seguro: (x, z) => z < 45 || Math.hypot(x, z - 69.5) < 6, // dentro dos muros e na saída para a Pradaria nenhum monstro persegue
            letreiros: [[256, 228], [1374, 1823], [1792, 2074], [1921, 1152], [1921, 1189], [371, 1159]],
            pontos: { coliseu: { p2: [320, 1794], x: -46, y: 3.2, z: 32.4 }, estatua: { p2: [1601, 1181], x: 0, y: 6, z: 0 }, cla: { p2: [2978, 2008], x: 43, y: 5, z: 34.5 }, merlin: { p2: [785, 1828], npc: 'merlin' }, flora: { p2: [1344, 625], npc: 'flora' } },
            toques: [{ x: 6.2, z: -8, w: 1.6, h: 3.6, r: 3, z1: -6.2, ac: { tipo: 'portal' } }, { x: -46, z: 31.6, w: 2, h: 4, r: 2.8, z1: 32.6, ac: { tipo: 'coliseu' } }, { x: 55.4, z: 27.2, w: 2.4, h: 5, r: 3, z1: 30.4, ac: { tipo: 'torre' } }, { x: 0, z: 0, w: 1.8, h: 6, r: 4.5, z1: 0, ac: { tipo: 'cristal' } }]
        },
        pradaria_inicial: {
            pagina: 'pradaria.html', titulo: 'Pradaria Inicial em 3D', lado: 120, ...RETA,
            toques: [{ x: 21.45, z: -20.54, w: 1.6, h: 3.6, r: 3, z1: -18.7, ac: { tipo: 'portal' } }]
        },
        floresta_sombria: {
            pagina: 'floresta.html', titulo: 'Floresta Sombria em 3D', lado: 120, ...RETA,
            toques: [{ x: -7.15, z: 33.28, w: 1.6, h: 3.6, r: 3, z1: 35.1, ac: { tipo: 'portal' } }]
        },
        pedreira_granito: {
            pagina: 'pedreira.html', titulo: 'Pedreira de Granito em 3D', lado: 120, ...RETA,
            toques: [{ x: -16.25, z: -30.03, w: 1.6, h: 3.6, r: 3, z1: -28.2, ac: { tipo: 'portal' } }]
        },
        campos_linho: {
            pagina: 'linho.html', titulo: 'Campos de Linho em 3D', lado: 120, ...RETA,
            toques: [{ x: 4.94, z: -14.3, w: 1.6, h: 3.6, r: 3, z1: -12.5, ac: { tipo: 'portal' } }]
        },
        pico_grifo: {
            pagina: 'pico.html', titulo: 'Pico do Grifo em 3D', lado: 120, ...RETA,
            toques: [{ x: 9.49, z: 35.36, w: 1.6, h: 3.6, r: 3, z1: 37.2, ac: { tipo: 'portal' } }]
        },
        mina_ferro: {
            pagina: 'mina1.html', titulo: 'Mina de Ferro em 3D', lado: 120, ...RETA,
            toques: [{ x: 5.98, z: 16.38, w: 1.6, h: 3.6, r: 3, z1: 18.22, ac: { tipo: 'portal' } }]
        },
        mina_ferro_2: { pagina: 'mina2.html', titulo: 'Mina de Ferro, segundo andar, em 3D', lado: 120, ...RETA, toques: [] },
        mina_ferro_3: { pagina: 'mina3.html', titulo: 'Mina de Ferro, terceiro andar, em 3D', lado: 120, ...RETA, toques: [] },
        dungeon_01: { pagina: 'dungeon.html', titulo: 'Catacumbas do Rei Caído em 3D', lado: 120, ...RETA, toques: [], pontos: { guardiao: { p2: [384, 89], x: -23.4, y: 2.6, z: -34.4 } } },
        pantano_maldito: {
            pagina: 'pantano.html', titulo: 'Pântano Maldito em 3D', lado: 120, ...RETA,
            toques: [{ x: 6.5, z: 33.54, w: 1.6, h: 3.6, r: 3, z1: 35.4, ac: { tipo: 'portal' } }]
        },
        forja_abandonada: {
            pagina: 'forja.html', titulo: 'Forja Abandonada em 3D', lado: 120, ...RETA,
            toques: [{ x: 6.11, z: 32.63, w: 1.6, h: 3.6, r: 3, z1: 34.5, ac: { tipo: 'portal' } }]
        },
        ruinas_valdhar: {
            pagina: 'valdhar.html', titulo: 'Ruínas de Valdhar em 3D', lado: 120, ...RETA,
            toques: [{ x: 7.28, z: 29.38, w: 1.6, h: 3.6, r: 3, z1: 31.2, ac: { tipo: 'portal' } }]
        },
        picos_gelados: {
            pagina: 'picos.html', titulo: 'Picos Gelados em 3D', lado: 120, ...RETA,
            toques: [{ x: 6.76, z: 29.38, w: 1.6, h: 3.6, r: 3, z1: 31.2, ac: { tipo: 'portal' } }]
        },
        deserto_ancestral: {
            pagina: 'deserto.html', titulo: 'Deserto Ancestral em 3D', lado: 120, ...RETA,
            toques: [{ x: 28.08, z: 29.9, w: 1.6, h: 3.6, r: 3, z1: 31.72, ac: { tipo: 'portal' } }]
        }
    };
    let R = REGIOES.capital_eldora; // região aberta; só há uma por vez
    const para3d = (x, y) => R.para3d(x, y), para2d = (x, z) => R.para2d(x, z);

    if (typeof module !== 'undefined' && module.exports) { module.exports = { REGIOES }; return; }

    const CORPOS = { aventureiro: 'aventureiro', aventureiro_m: 'aventureiro', aventureiro_base: 'aventureiro', necromante_m: 'necromante', necromante_f: 'necromante_f', cacador_m: 'cacador', cacador_f: 'cacador_f', guerreiro_m: 'guerreiro', guerreiro_f: 'guerreiro_f', mago_m: 'mago', mago_f: 'mago_f', assassino_m: 'assassino', assassino_f: 'assassino_f', curandeiro_m: 'curandeiro', curandeiro_f: 'curandeiro_f', samurai_m: 'samurai', samurai_f: 'samurai_f', berserker_m: 'berserker', berserker_f: 'berserker_f', monge_m: 'monge', monge_f: 'monge_f', bardo_m: 'bardo', bardo_f: 'bardo_f', aventureiro_f: 'aventureira' }; // aparência do jogo -> corpo 3D
    const ARMAS = { alaude_simples_bardo: 'alaude_simples', cajado_vigilia_necromante: 'cajado_necromante', cajado_aprendiz_mago: 'cajado_aprendiz', arco_batedor_cacador: 'arco_batedor', espada_ferro_guerreiro: 'espada_ferro', adaga_sorrateira_assassino: 'adaga_sorrateira', cajado_esperanca_curandeiro: 'cajado_esperanca', machado_rustico_berserker: 'machado_rustico', katana_laminada_samurai: 'katana_laminada' }; // arma equipada (base_id) -> modelo 3D
    const ROUPAS = { peitoral_batedor_cacador: 'peitoral_batedor', calcas_batedor_cacador: 'calcas_batedor', botas_batedor_cacador: 'botas_batedor', luvas_batedor_cacador: 'luvas_batedor', capuz_batedor_cacador: 'capuz_batedor',
        peitoral_ferro_guerreiro: 'peitoral_ferro', calcas_ferro_guerreiro: 'calcas_ferro', botas_ferro_guerreiro: 'botas_ferro', luvas_ferro_guerreiro: 'luvas_ferro', elmo_ferro_guerreiro: 'elmo_ferro', veste_vigilia_necromante: 'veste_vigilia', capuz_vigilia_necromante: 'capuz_vigilia', calcas_vigilia_necromante: 'calcas_vigilia', botas_vigilia_necromante: 'botas_vigilia', luvas_vigilia_necromante: 'luvas_vigilia', tunica_seda_mago: 'tunica_seda', chapeu_seda_mago: 'chapeu_seda', calcas_seda_mago: 'calcas_seda', do_laminado_samurai: 'do_laminado', kabuto_laminado_samurai: 'kabuto_laminado', haidate_laminado_samurai: 'haidate_laminado', suneate_laminado_samurai: 'suneate_laminado', kote_laminado_samurai: 'kote_laminado', botas_seda_mago: 'botas_seda', luvas_seda_mago: 'luvas_seda', couraca_sorrateira_assassino: 'couraca_sorrateira', mascara_sorrateira_assassino: 'mascara_sorrateira', calcas_sorrateiras_assassino: 'calcas_sorrateiras', botas_sorrateiras_assassino: 'botas_sorrateiras', luvas_sorrateiras_assassino: 'luvas_sorrateiras', veste_linho_curandeiro: 'veste_linho', capuz_linho_curandeiro: 'capuz_linho', calcas_linho_curandeiro: 'calcas_linho', botas_linho_curandeiro: 'botas_linho', luvas_linho_curandeiro: 'luvas_linho', peitoral_placas_berserker: 'peitoral_placas', elmo_chifres_berserker: 'elmo_chifres', calcas_placas_berserker: 'calcas_placas', botas_couro_berserker: 'botas_placas', luvas_couro_berserker: 'luvas_placas', colete_viajante_bardo: 'colete_viajante', chapeu_elegante_bardo: 'chapeu_elegante', calcas_linho_bardo: 'calcas_viajante', luvas_sem_dedos_bardo: 'luvas_sem_dedos', botas_macias_bardo: 'botas_macias', gi_iniciado_monge: 'gi_iniciado', bandana_iniciado_monge: 'bandana_iniciado', calcas_iniciado_monge: 'calcas_iniciado', sandalias_iniciado_monge: 'sandalias_iniciado', faixas_iniciado_monge: 'faixas_iniciado', manoplas_iniciado_monge: 'manoplas_iniciado' }; // roupa equipada (base_id) -> modelo 3D
    const roupasDe = (vestido, corpo) => (vestido || []).map(id => ROUPAS[id]).filter(Boolean).map((r, i, todas) => corpo === 'monge_f' && r === 'bandana_iniciado' ? r + '_f' : r === 'faixas_iniciado' && todas.includes('manoplas_iniciado') ? r + '_punho' : r); // a cabeça dela pede uma bandana maior; debaixo da manopla só aparece o punho das faixas
    const armaDe = vestido => ARMAS[(vestido || []).find(id => ARMAS[id])];
    // corpo, arma e roupas de alguém, para a arena do Coliseu; classe ainda sem corpo 3D aparece como aventureiro
    function aparencia(skin, vestido) { const s = window.resolverArquivoSkinGenero(skin); const corpo = CORPOS[s] || (/_f$/.test(s) ? 'aventureira' : 'aventureiro'); return { corpo, arma: armaDe(vestido), roupas: roupasDe(vestido, corpo) }; }
    const VIZINHOS_3D = 6; // os mais próximos ganham corpo 3D; o resto da multidão fica no desenho, que é leve
    const VERSAO = 53, QUALIDADE = 'eldora_capital3d_qualidade';
    const METRO = 0.045;             // um pixel do desenho 2D em metros
    const VEL_2D = 150, VEL_MAX = 175; // px/s: velocidade do teclado e o máximo que o servidor aceita com folga
    const el = id => document.getElementById(id);
    const ESPERAS = [1500, 4000];    // ms antes de cada nova tentativa; depois delas, só pelo botão
    const LENTO = 45000, DESISTE = 150000; // ms: avisa que a internet está lenta; dá a tentativa por perdida
    let falhas = 0;                  // seguidas; a partir da primeira, abre no modo leve
    let vigia = 0;                   // mantém a tela de carregamento aberta enquanto há aviso
    let C = null;                    // tudo o que vale enquanto a cidade está aberta

    // ---------- abrir e fechar ----------
    function preparar(cena) {
        if (!REGIOES[cena.regiaoAtual] || C) return;
        falhas = 0; cena.events.once('shutdown', () => fechar(C)); cena.events.once('destroy', () => fechar(C));
        abrir(cena);
    }
    function abrir(cena) {
        R = REGIOES[cena.regiaoAtual];
        const quadro = document.createElement('iframe');
        quadro.id = 'capital3d'; quadro.title = R.titulo; quadro.tabIndex = -1; quadro.setAttribute('aria-hidden', 'true');
        quadro.style.cssText = 'position:absolute;inset:0;z-index:-1;width:100%;height:100%;border:0;pointer-events:none;visibility:hidden';
        const q = falhas || navigator.deviceMemory <= 2 ? 'leve' : localStorage.getItem(QUALIDADE);
        cena.game.canvas.style.visibility = falhas ? 'hidden' : '';
        quadro.src = '/static/capital3d/' + R.pagina + '?v=' + VERSAO + (q ? '&qualidade=' + q : '');
        const c = C = { cena, quadro, M: null, pronta: false, figuras: new Map(), vizinhos: new Map(), cacadores: new Map(), folga: 0, telaDe: new Map(), salvos: [], ouvintes: [] };
        el('game-container').prepend(quadro);
        const contar = t => window.atualizarCarregamento?.(92, t + '...');
        c.prazo = setTimeout(() => { avisar('A internet está lenta. O mapa ainda está carregando, aguarde...'); c.prazo = setTimeout(() => falhar(c, 'demorou demais'), DESISTE - LENTO); }, LENTO);
        quadro.onload = () => {
            const j = quadro.contentWindow;
            if (C !== c) return;
            if (!j || !j.Motor) { falhar(c, 'a página não carregou'); return; }
            j.Motor.passo = contar;
            j.Motor.pronto.then(() => { if (C === c && !c.caiu) { c.M = j.Motor; ativar(c); } }).catch(e => falhar(c, e));
            j.document.getElementById('tela').addEventListener('webglcontextlost', () => falhar(c, 'a placa de vídeo derrubou o mapa'));
        };
    }
    // o mapa 2D nunca aparece: tenta de novo sozinho e, se não der, espera o toque no botão
    function falhar(c, motivo) {
        if (C !== c || c.caiu) return;
        console.warn('[Mapa 3D] falhou:', motivo);
        if (c.pronta && performance.now() - c.desde > 60000) falhas = 0;
        fechar(c); C = c; c.caiu = true; c.pronta = false; // segue valendo como região aberta até a próxima tentativa
        c.cena.game.canvas.style.visibility = 'hidden';
        if (c.cena.player?.body) c.cena.player.body.enable = false; // ninguém anda sem ver o mapa
        const espera = ESPERAS[falhas++], denovo = () => { if (C !== c) return; fechar(c); abrir(c.cena); avisar('Carregando o mapa de novo...'); };
        window.atualizarCarregamento?.(92);
        if (espera) {
            avisar('Carregando o mapa de novo...');
            c.prazo = setTimeout(() => { if (!document.hidden) denovo(); else ouvir(c, document, 'visibilitychange', () => { if (!document.hidden) denovo(); }); }, espera);
        } else avisar('Não deu para carregar o mapa. Confira a internet e feche outros aplicativos.', () => { falhas = 1; denovo(); });
    }
    // aviso na tela de carregamento, no lugar das dicas; no meio de uma luta, a tela só volta quando ela acaba
    function avisar(texto, tentar) {
        const tela = el('tela-carregamento'), barra = tela?.querySelector('.loading-barra-container'); if (!barra) return;
        calarAviso(); estilo();
        const a = document.createElement('div'), h = document.createElement('div'), p = document.createElement('div');
        a.id = 'c3d-aviso'; a.className = 'eldora-dica'; a.setAttribute('role', 'status'); h.className = 'eldora-dica-titulo'; h.textContent = 'AVISO'; p.className = 'eldora-dica-texto'; p.textContent = texto; a.append(h, p);
        if (tentar) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Tentar de novo'; b.onclick = tentar; a.append(b); }
        barra.append(a);
        const abrirTela = () => { if (!document.body.classList.contains('combate-aberto') && (tela.style.display === 'none' || tela.style.opacity === '0')) { tela.style.display = 'flex'; tela.style.opacity = '1'; } };
        abrirTela(); vigia = setInterval(abrirTela, 250);
    }
    function calarAviso() { clearInterval(vigia); el('c3d-aviso')?.remove(); }
    function fechar(c) {
        if (!c || C !== c) return;
        C = null; clearTimeout(c.prazo); if (c.luta) (c.luta.grupo ? window.Invasao3D : window.Luta3D)?.cair(); // a luta segue na tela antiga
        c.ouvintes.forEach(f => f()); c.ouvintes.length = 0; c.quadro.remove();
        el('c3d-acao')?.remove(); el('c3d-fala')?.remove(); calarAviso();
    }

    const segurar = cena => !!C && C.cena === cena && !C.pronta;
    const ativa = () => !!C && C.pronta;

    function ouvir(c, alvo, nome, fn, op) {
        if (alvo.addEventListener) { alvo.addEventListener(nome, fn, op); c.ouvintes.push(() => alvo.removeEventListener(nome, fn, op)); }
        else { alvo.on(nome, fn); c.ouvintes.push(() => alvo.off(nome, fn)); }
    }

    function ativar(c) {
        const { cena, M } = c, cam = cena.cameras.main;
        c.pronta = true; c.desde = performance.now(); clearTimeout(c.prazo); calarAviso(); cena.game.canvas.style.visibility = '';
        if (falhas && cena.carregamentoMapaFinalizado) window.finalizarCarregamento?.(); // voltou no meio do jogo
        for (const o of cena.children.list) if (/Tilemap/.test(o.type) || (o.type === 'Image' && /^tiles_/.test(o.texture.key))) o.setVisible(false); // o chão 2D, em blocos ou em imagem inteira
        // com a câmera do Phaser parada em 0,0, posição no mundo e posição na tela são a mesma coisa
        cam.stopFollow(); cam.removeBounds(); cam.setScroll(0, 0); cam.transparent = true;
        if (cena.motorCacada) cena.motorCacada.autoCacadaObterGrade = () => null; // o desvio é feito pela cidade 3D
        M.por(...para3d(cena.player.x, cena.player.y)); c.ultimo = [cena.player.x, cena.player.y]; escreverPosicao(c);
        ouvir(c, cena.events, 'postupdate', (t, dt) => passo(c, t, dt));
        ouvir(c, cena.events, 'prerender', () => projetar(c));
        ouvir(c, cena.events, 'render', () => devolver(c));
        ligarDedos(c); criarBotoes(c);
        c.quadro.style.visibility = 'visible';
        if (cena.isRespawn && M.renascer) { cena.isRespawn = false; c.renasce = 'espera'; M.renascer.preparar(); c.ultimo = [cena.player.x, cena.player.y]; }
        if (window.EldoraCenas?.vaiAbrir()) { M.deitar?.(); escreverPosicao(c); } // jogador novo: a tela de carregamento já abre no quarto
        cena.tentarFinalizarCarregamentoMapa?.();
    }

    // ---------- a cada quadro ----------
    function coberto() {
        const hud = el('hud-moderno'), luta = el('tela-combate-global');
        return !hud || hud.offsetParent === null || document.body.classList.contains('combate-aberto') || !!(luta && luta.style.display && luta.style.display !== 'none');
    }
    const morto = cena => !!cena.isDead && !cena.player.visible;
    const telaAberta = () => { const t = el('tela-carregamento'); return !t || t.style.display === 'none' || t.style.opacity === '0'; };
    function renasceu() { estilo(); const d = document.createElement('div'); d.id = 'c3d-renasceu'; d.setAttribute('role', 'status'); d.textContent = 'Você renasceu'; el('game-container').append(d); setTimeout(() => d.remove(), 4200); }
    function bloqueado(cena) {
        if (el('cena-fundo')) return true; const taverna = el('hub-social'), fala = el('rpg-dialogo-container');
        return !!(cena.isDead || cena.travadoNoPortal || cena.confirmacaoTransicaoAberta || cena.player?.isGathering || window.BruxaPocoes?.aberta || window.__mercadoAberto || window.__guildaAberta ||
            window.combateAbertoBloqueandoMapa || window.__eldoraDialogAberto || window.__oficinaRunasAberta || window.__coliseuPvPAb || window.__painelStatusAberto ||
            el('eldora-portal-overlay') || (taverna && getComputedStyle(taverna).display !== 'none') || (fala && fala.style.display === 'block'));
    }
    function posicao2d(c) {
        const s = c.M.SALAS[c.M.lugar()]; // dentro de um prédio, para os outros a pessoa está na porta
        return s ? para2d(s.porta.x, s.porta.z + 1) : para2d(c.M.heroi.x, c.M.heroi.z);
    }
    function escreverPosicao(c) {
        const p = c.cena.player, [x, y] = posicao2d(c); p.x = x; p.y = y; c.ultimo = [x, y];
        if (p.body) { p.body.enable = false; p.body.updateFromGameObject?.(); } // as paredes agora são as da cidade 3D
    }
    // o servidor confere a velocidade em pixels: onde o mapa 2D é mais comprido que a rua 3D, o passo encolhe
    function ritmo(x, z, vx, vz) { const a = para2d(x, z), b = para2d(x + vx * .05, z + vz * .05), v = Math.hypot(b[0] - a[0], b[1] - a[1]) / .05; return Math.min(1, VEL_MAX / Math.max(1, v)); }

    function passo(c, tempo, dt) {
        const { cena, M } = c, p = cena.player;
        if (!p || !p.active) return;
        if (!c.quarto && /^(taverna|quarto)$/.test(M.lugar())) { c.quarto = true; window.Decoracao?.carregar(M); } // quem sobe passa pela Taverna: o quarto já abre decorado
        // o jogo pôs o herói em outro lugar (renasceu, foi puxado para um evento): a cidade acompanha
        if (Math.hypot(p.x - c.ultimo[0], p.y - c.ultimo[1]) > 2 && !M.viajando()) {
            const d = para3d(p.x, p.y); c.depois = null;
            if (M.lugar() !== 'cidade') { M.ir('cidade'); setTimeout(() => { if (C === c) M.por(...d); }, 420); } else M.por(...d);
        }
        M.heroi.sumido = morto(cena) || (!!M.renascer?.ativo() && M.heroi.sumido); // virou lápide: o corpo 3D some junto com o boneco
        if (c.renasce === 'espera' && telaAberta()) { c.renasce = 'agora'; window.AudioManager?.tocarSFX('som_spawn'); M.renascer.comecar(() => { c.renasce = null; }); renasceu(); }
        const oculto = coberto(), preso = bloqueado(cena) || c.falando, v = p.body ? p.body.velocity : { x: 0, y: 0 };
        let x = 0, y = 0;
        if (preso) c.depois = null;
        else if (cena.isMoving) {
            const alvo = cena.target.x + ',' + cena.target.y;
            if (alvo !== c.alvo) { c.alvo = alvo; c.depois = null; M.irAte(...M.maisPerto(...para3d(cena.target.x, cena.target.y))); }
            else if (!M.indo()) { c.alvo = null; cena.pararPersonagem(); }
        } else {
            if (c.alvo) { c.alvo = null; M.parar(); }
            x = v.x / VEL_2D; y = v.y / VEL_2D; if (Math.hypot(x, y) > .04) c.depois = null;
        }
        const vestido = window.perfilDadosGlobais?.equipamentos?.map(e => e.base_id);
        M.corpo3d(CORPOS[cena.skinBaseAtual || cena.skinAtiva], armaDe(vestido), roupasDe(vestido, CORPOS[cena.skinBaseAtual || cena.skinAtiva]), cena.efeitos);
        moverNpcs(c);
        const andava = M.heroi.anda;
        M.quadro(tempo, dt / 1000, { x, y, preso: !!preso }, ritmo);
        if (!M.viajando()) escreverPosicao(c);
        if (andava && !M.heroi.anda && !cena.isMoving) cena.salvarPosicaoServidor?.();
        const d = c.depois;
        if (d && Math.hypot(M.heroi.x - d.x, M.heroi.z - d.z) < d.r) { c.depois = null; M.parar(); d.fn(); }
        else if (d && !M.indo()) c.depois = null;
        if (tempo - (c.minuto || -1e9) > 30000) { c.minuto = tempo; M.hora(horaDoDia(new Date())); }
        espelharEstatua(c); atualizarBotao(c, preso); perseguir(c, tempo, Math.min(.1, dt / 1000), oculto, preso);
        if (oculto && !c.luta && !M.luta.ativa()) return;
        desenharFiguras(c, tempo); M.pintar(); if (c.luta) (c.luta.grupo ? window.Invasao3D : window.Luta3D).arrumar(M);
    }
    function horaDoDia(d) { const h = d.getHours() + d.getMinutes() / 60; return h >= 19.6 || h < 5.5 ? 'noite' : h >= 16.5 || h < 7.5 ? 'tarde' : 'dia'; }

    // os moradores do Phaser acompanham os da cidade: seta de missão, marcadores e distância usam a posição deles
    const portaDe = (M, k) => Object.values(M.SALAS || {}).find(s => s.gente.some(g => g[0] === k))?.porta; // quem trabalha num prédio só ganha corpo quando alguém entra: até lá, está na porta
    function moverNpcs(c) {
        const npcs = c.cena.motorNPC?.npcs || {}, dentro = c.M.lugar();
        if (c.cena.motorNPC?.npcs) for (const k of MORADORES) npcs[k] ||= { active: true, x: -9999, y: -9999, setPosition(x, y) { this.x = x; this.y = y; } }; // só existem em 3D: aqui vão apenas o lugar, para a seta do guia e a marca de missão
        for (const k in npcs) {
            const n = npcs[k]; if (!n || !n.active) continue;
            const a = c.M.atores.find(o => o.id === k), porta = (!a || a.lugar !== 'cidade') && portaDe(c.M, k); if (!a && !porta) continue;
            const [x, y] = a?.lugar === dentro && porta ? posicao2d(c) : porta ? para2d(porta.x, porta.z) : para2d(a.x, a.z);
            n.setPosition(x, y); n.label?.setPosition(x, y - 30);
        }
    }

    // ---------- monstros que veem a pessoa e vão atrás dela (só os que o servidor marca com "persegue") ----------
    // Aparece só na tela de quem é perseguido. Distâncias em metros (um bloco da Capital tem perto de 1), tempos em ms. ve: cabe na tela do celular em pé.
    const CACA = { ve: 5, larga: 13, encosta: 1.1, desiste: 12000, folga: 5000, passo: .68 }; // passo: o analógico anda a .8, então dá para fugir
    const NIVEL_FRACO = 10; // tantos níveis abaixo da pessoa (etiqueta cinza), o monstro nem liga para ela
    const marcar = (o, texto, tamanho = 1) => o.indicadorAlvo?.setText(texto).setScale(tamanho);
    function perseguir(c, tempo, dt, oculto, preso) {
        const { cena, M } = c, h = M.heroi, motor = cena.motorCacada, longe = p => Math.hypot(p[0] - h.x, p[1] - h.z);
        if (oculto) { c.folga = tempo + CACA.folga; for (const v of c.cacadores.values()) v.atras = false; return; } // lutando ou carregando
        if (!motor || preso || M.viajando()) { for (const v of c.cacadores.values()) v.ate += dt * 1000; return; } // com um menu aberto, ele espera
        const salvo = tempo < c.folga || M.lugar() !== 'cidade' || motor.autoCacadaAtiva || !!R.seguro?.(h.x, h.z);
        let ocupado = false;
        for (const [o, v] of c.cacadores) {
            if (!o.active) { c.cacadores.delete(o); continue; }
            if (v.atras && (salvo || tempo > v.ate || longe(v.casa) > CACA.larga)) { v.atras = false; v.refaz = 0; c.folga = tempo + CACA.folga; marcar(o, v.texto); }
            if (v.atras && longe(v.pos) < CACA.encosta) {
                v.atras = false; c.folga = tempo + CACA.folga; marcar(o, v.texto);
                motor.cancelarAlvoManual(); c.depois = null; M.parar(); window.resetarJoyVector?.(); cena.pararPersonagem(); window.iniciarCacadaApp?.(o.spawn_id, { mobData: o.mobData }); return;
            }
            ocupado = ocupado || v.atras;
            const alvo = v.atras ? [h.x, h.z] : v.casa;
            if (tempo > v.refaz) { v.refaz = tempo + 400; v.rota = M.rota(v.pos, ...alvo, CACA.larga * 1.5) || []; const fim = v.rota[v.rota.length - 1] || v.pos; if (v.atras && longe(fim) > 1.5) v.ate = 0; } // sem caminho até a pessoa, desiste
            for (let anda = M.velocidade * CACA.passo * dt; anda > 0 && v.rota.length;) {
                const [x, z] = v.rota[0], dx = x - v.pos[0], dz = z - v.pos[1], d = Math.hypot(dx, dz), k = d && M.velocidade * .8 / d, p = Math.min(d, anda * (d ? ritmo(...v.pos, dx * k, dz * k) : 1));
                if (d - p < .02) v.rota.shift(); if (d) v.pos = [v.pos[0] + dx / d * p, v.pos[1] + dz / d * p]; if (p < d) break; anda -= p || anda;
            }
            const emCasa = !v.atras && Math.hypot(v.pos[0] - v.casa[0], v.pos[1] - v.casa[1]) < .1, [x, y] = emCasa ? [o.casa.x, o.casa.y] : para2d(...v.pos);
            o.setPosition(x, y); o.corruptionAura?.setPosition(x, y);
            if (emCasa) { o.casa = null; c.cacadores.delete(o); }
        }
        if (salvo || ocupado || tempo < (c.olhar || 0)) return; c.olhar = tempo + 200;
        const nivel = Number(window.perfilDadosGlobais?.level); if (!nivel) return; // perfil ainda não chegou
        for (const o of motor.mobsNoMapa.getChildren()) {
            if (!o.active || !o.mobData?.persegue || nivel - o.mobData.level >= NIVEL_FRACO) continue;
            let v = c.cacadores.get(o); const pos = v ? v.pos : lugarDe(c, o); if (longe(pos) > CACA.ve) continue;
            if (!v) { c.cacadores.set(o, v = { casa: pos, pos: [...pos], texto: o.indicadorAlvo?.text }); o.casa = { x: o.x, y: o.y }; }
            Object.assign(v, { atras: true, ate: tempo + CACA.desiste, refaz: 0, rota: [] }); marcar(o, '❗ ' + v.texto, 1.35); return; // um de cada vez
        }
    }

    // ---------- desenhos do Phaser que viram gente em pé na cidade ----------
    const DECORACAO = /^(estatua_pedroca|portal_regiao|npc_merlin|npc_atendente|npc_varek|npc_selene|npc_thorek|npc_paracelso|item_forja|item_fornalha|icone_loja_skins|icone_guilda|__DEFAULT|amb_)/;
    const FIXO = /^dungeon_(pedra|bau)_/; // pedras rúnicas e baús das Catacumbas: ficam onde o mapa manda, mesmo em chão fechado
    const desvio = o => FIXO.test(o.texture.key) ? (.5 - o.originX) * o.displayWidth : 0; // eles são presos pelo canto esquerdo
    function areaDoEvento(c, o) { // o toque deles é numa área invisível do Phaser
        const m = c.cena.dungeonEventManager; if (!m || !FIXO.test(o.texture.key)) return null;
        for (const [id, v] of m.visuais) if (v.sprite === o) return m.logicos.get(id)?.hitbox;
        for (const [id, v] of m.chestVisuals) if (v.sprite === o) return m.chests.get(id)?.hitbox;
        return null;
    }
    const ehDesenho = o => o.type === 'Sprite' || o.type === 'Image';
    const noMundo = o => o.depth < 20 || /^(npc|quest)_/.test(o.texture.key); // a viajante da caravana usa a altura do mapa como profundidade
    const ehFigura = o => ehDesenho(o) && o.scrollFactorX !== 0 && noMundo(o) && !DECORACAO.test(o.texture.key);
    // [colunas, ângulo de cada linha] da folha de quem anda, para virar o desenho junto com a câmera
    function folha(o) {
        const perfil = window.PERFIS_SPRITE_PERSONAGEM?.[o.texture.key], A = { down: 0, left: -Math.PI / 2, right: Math.PI / 2, up: Math.PI };
        if (perfil) { const l = []; for (const d in perfil.linhas) l[perfil.linhas[d]] = A[d]; return [4, l]; }
        return o.texture.frameTotal === 13 ? [3, [A.down, A.left, A.right, A.up]] : null;
    }
    function quadroVirado(o, giro, olha, coluna) {
        const f = folha(o), n = Number(o.frame.name);
        if (!f || !Number.isInteger(n)) return o.frame;
        const [cols, linhas] = f, ang = (olha ?? linhas[Math.floor(n / cols)] ?? 0) - giro;
        let melhor = 0, maior = -2; linhas.forEach((a, i) => { const s = Math.cos(a - ang); if (s > maior + .01) { maior = s; melhor = i; } });
        return o.texture.get(melhor * cols + (coluna ?? n % cols));
    }
    function lugarDe(c, o) { // ponto da rua onde a figura aparece; quem ficou dentro de uma casa 3D vai para o lado dela
        const k = (o.x >> 3) + ',' + (o.y >> 3); c.vagas = c.vagas || new Map(); let v = c.vagas.get(k);
        const [x, z] = para3d(o.x, o.y); if (c.M.lugar() !== 'cidade') return [x, z]; // dentro de um prédio, livre() mede as paredes dele, não as da rua
        if (v === undefined) { v = c.M.livre(x, z, .15) ? null : c.M.maisPerto(x, z); if (c.vagas.size > 4000) c.vagas.clear(); c.vagas.set(k, v); }
        return v || [x, z];
    }
    const corpoDoOutro = o => o.playerId !== undefined && CORPOS[window.resolverArquivoSkinGenero(o.skinBaseKey)];
    function escolherVizinhos(c, tempo) { // de tempo em tempo, para ninguém ficar trocando de aparência a cada passo
        if (tempo < c.escolhe) return c.perto; c.escolhe = tempo + 500;
        const h = c.M.heroi, longe = o => { const [x, z] = para3d(o.x, o.y); return Math.hypot(x - h.x, z - h.z); };
        return c.perto = new Set((c.cena.outrosJogadores?.getChildren() || []).filter(corpoDoOutro).map(o => [longe(o), o]).sort((a, b) => a[0] - b[0]).slice(0, VIZINHOS_3D).map(v => v[1]));
    }
    function vizinhoEm3d(c, o, x, z) {
        const nome = corpoDoOutro(o); let v = c.vizinhos.get(o);
        if (v?.nome !== nome) { v?.tirar(); c.vizinhos.set(o, v = c.M.vizinho(nome)); }
        return v.por(x, z, armaDe(o.equip), o.alpha, roupasDe(o.equip, nome), o.efeitos);
    }
    function desenharFiguras(c, tempo) {
        const { cena, M } = c, h = M.heroi, giro = M.giro(), vivos = new Set(), perto = escolherVizinhos(c, tempo), juntos = new Set();
        c.gente = []; const com3d = new Set(M.atores.map(a => a.id && cena.motorNPC?.npcs?.[a.id])); // moradores do mapa: quem aparece é o corpo 3D, não o desenho
        for (const o of cena.children.list) {
            if (o.type === 'Zone' || !ehFigura(o)) continue;
            c.cena.cameras.main.ignore(o);
            const eu = o === cena.player, img = o.frame?.source?.image;
            if (!o.visible || !o.active || o.alpha <= .02 || !img) continue;
            const [x, z] = eu ? [h.x, h.z] : FIXO.test(o.texture.key) ? para3d(o.x + desvio(o), o.y) : lugarDe(c, o), porte = M.porte(o.texture.key), alt = Math.abs(o.displayHeight) * METRO * porte, larg = Math.abs(o.displayWidth) * METRO * porte;
            if (com3d.has(o)) continue;
            const bruxa = o.texture.key === 'npc_bruxa_pocoes' && M.atores.find(a => a.id === 'bruxa'); c.gente.push({ o, x, z, alt: bruxa ? bruxa.alt * 1.12 : alt, eu }); if (bruxa) continue; // o corpo 3D fica no lugar do desenho
            if (eu && h.corpo) continue;
            if (c.luta?.o === o && c.figuras.has(o)) { vivos.add(o); continue; } // quem luta é movido por luta.js
            if (c.luta && !eu && M.luta.noPalco(x, z)) { if (c.figuras.has(o)) { vivos.add(o); c.figuras.get(o).esconder(); } if (c.vizinhos.has(o)) { juntos.add(o); c.vizinhos.get(o).esconder(); } continue; }
            if (perto.has(o) && corpoDoOutro(o)) { juntos.add(o); if (vizinhoEm3d(c, o, x, z)) continue; }
            vivos.add(o); let f = c.figuras.get(o); if (!f) c.figuras.set(o, f = M.figura(o.texture.key));
            const cols = eu && folha(o)?.[0], outro = o.playerId !== undefined;
            const q = eu ? quadroVirado(o, giro, h.olha, h.anda ? (cols === 3 ? [0, 1, 2, 1] : [0, 1, 2, 3])[Math.floor(tempo / 110) % 4] : cols === 3 ? 1 : undefined) : outro ? quadroVirado(o, giro) : o.frame;
            const s = q.source, m = .4; let u0 = (q.cutX + m) / s.width, u1 = (q.cutX + q.cutWidth - m) / s.width; if (o.flipX) [u0, u1] = [u1, u0];
            f.por(s.image, [u0, 1 - (q.cutY + q.cutHeight - m) / s.height, u1, 1 - (q.cutY + m) / s.height], x, z, larg, alt, o.alpha, o.isTinted ? o.tintTopLeft : 0xffffff, eu ? M.lugar() : 'cidade');
        }
        for (const [o, v] of c.vizinhos) if (!juntos.has(o)) { v.tirar(); c.vizinhos.delete(o); }
        for (const [o, f] of c.figuras) if (!vivos.has(o) && c.luta?.o !== o) { f.tirar(); c.figuras.delete(o); }
        for (const a of M.atores) if (a.id && a.lugar === M.lugar()) c.gente.push({ npc: a.id, x: a.x, z: a.z, alt: a.alt * 1.12 + (a.piso || 0) });
    }

    // ---------- nomes, balões e avisos do Phaser no lugar certo da tela ----------
    function donoDe(c, o) {
        const { cena } = c;
        if (o === cena.playerNameText) return c.gente.find(g => g.eu);
        const direto = c.gente.find(g => g.o && (g.o.nomeTexto === o || g.o.indicadorAlvo === o || (FIXO.test(g.o.texture?.key) && o.text && !/Nv/.test(o.text) && Math.abs(o.x - g.o.x - desvio(g.o)) < 14 && g.o.y > o.y && g.o.y - o.y < 110))); if (direto) return direto;
        let melhor = null, menor = 1e9;
        for (const g of c.gente) { if (!g.o) continue; const dx = Math.abs(o.x - g.o.x), dy = g.o.y - o.y; if (dx > 60 || dy < 8 || dy > 130) continue; const d = dx + Math.abs(dy - 40) * .5; if (d < menor) { menor = d; melhor = g; } }
        return melhor;
    }
    function naTela(c, o) {
        const { M, cena } = c, rua = M.lugar() === 'cidade';
        for (const k in cena.motorNPC?.npcs || {}) { // nome e marca de missão dos moradores
            const n = cena.motorNPC.npcs[k]; if (!n || (o !== n.label && o !== n.marcadorMissao)) continue;
            const g = c.gente.find(q => q.npc === k), porta = !g && rua && portaDe(M, k);
            if (!g && !(porta && o === n.marcadorMissao)) return null;
            const t = g ? M.paraTela(g.x, g.alt, g.z) : M.paraTela(porta.x, 3.4, porta.z), sobe = o === n.label ? 10 : n.y - 40 - o.y + (n.label ? 24 : 6);
            return t.ve && t.frente < 34 ? { x: t.x, y: t.y - sobe } : null;
        }
        for (const k in R.pontos) { // presos a um ponto fixo da cidade
            const q = R.pontos[k], dx = o.x - q.p2[0], dy = o.y - q.p2[1]; if (Math.abs(dx) > 40 || Math.abs(dy) > (k === 'cla' ? 70 : 24)) continue;
            const g = q.npc ? c.gente.find(n => n.npc === q.npc) : q; if (!g || !rua) return null;
            const t = M.paraTela(g.x, q.npc ? g.alt : q.y, g.z); if (!t.ve || t.frente > 40) return null;
            const y = t.y + (q.npc ? -4 : dy), topo = o.getBounds ? o.getBounds().y - o.y : 0; return { x: t.x + dx, y: Math.max(y, 8 - topo) }; // a mensagem da estátua não some por cima da tela
        }
        const g = donoDe(c, o);
        if (g) { if (!rua && !g.eu) return null; const t = M.paraTela(g.x, g.alt, g.z); const de = (o === g.o.indicadorAlvo && g.o.casa) || g.o; return t.ve && t.frente < 44 ? { x: t.x + o.x - de.x - desvio(g.o), y: t.y + o.y - de.y + Math.abs(g.o.displayHeight) * g.o.originY + 4 } : null; }
        if (!rua) return null;
        if (!o.x && !o.y) { const t = M.paraTela(M.heroi.x, 1, M.heroi.z); return { x: t.x - cena.player.x, y: t.y - cena.player.y }; } // desenho feito em pontos do mundo
        const [x, z] = para3d(o.x, o.y), t = M.paraTela(x, .6, z); return t.ve && t.frente < 34 ? t : null;
    }
    function projetar(c) {
        const { cena } = c; c.salvos.length = 0; c.telaDe.clear();
        if (!c.gente || coberto()) return;
        const fechado = c.M.viajando();
        for (const o of cena.children.list) {
            const tp = o.type;
            if (tp === 'Zone' || !o.visible || o.scrollFactorX === 0 || o.scrollFactorX === undefined || /Tilemap/.test(tp)) continue;
            if (ehDesenho(o) && (noMundo(o) || DECORACAO.test(o.texture.key))) { if (o.cameraFilter === 0) cena.cameras.main.ignore(o); continue; }
            if (((tp === 'Ellipse' || tp === 'Arc') && o.depth < 30) || (tp === 'ParticleEmitter' && /^amb_/.test(o.texture?.key || '')) || (tp === 'Rectangle' && (o.depth === 940 || o.depth === 90 || o.alpha < .01 || o.fillAlpha < .01)) || R.letreiros.some(l => Math.hypot(o.x - l[0], o.y - l[1]) < 14)) { cena.cameras.main.ignore(o); continue; }
            const t = fechado ? null : naTela(c, o); c.salvos.push(o, o.x, o.y);
            if (t) { c.telaDe.set(o, t); o.x = Math.round(t.x); o.y = Math.round(t.y); } else { o.x = -9999; o.y = -9999; }
        }
    }
    function devolver(c) { const s = c.salvos; for (let i = 0; i < s.length; i += 3) { s[i].x = s[i + 1]; s[i].y = s[i + 2]; } s.length = 0; }

    // ---------- toque e mouse: tocar anda ou interage, arrastar gira a câmera ----------
    function ligarDedos(c) {
        const caixa = el('game-container'), dedos = new Map(); let pinca = 0;
        const parar = e => { if (e.target === c.cena.game.canvas) e.stopPropagation(); };
        ['mousedown', 'mousemove', 'touchstart', 'touchmove', 'touchend'].forEach(n => ouvir(c, caixa, n, parar, { capture: true, passive: true })); // o Phaser não vê o toque: quem responde é a cidade
        c.cena.game.canvas.style.touchAction = 'none'; c.ouvintes.push(() => { c.cena.game.canvas.style.touchAction = ''; });
        ouvir(c, caixa, 'pointerdown', e => { if (e.target !== c.cena.game.canvas) return; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), arrasta: dedos.size > 0 }); });
        ouvir(c, window, 'pointermove', e => {
            const d = dedos.get(e.pointerId); if (!d) return;
            if (!d.arrasta && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 10) d.arrasta = true;
            if (d.arrasta) {
                if (dedos.size > 1) { d.x = e.clientX; d.y = e.clientY; const [a, b] = [...dedos.values()], s = Math.hypot(a.x - b.x, a.y - b.y); if (pinca) c.M.aproximar(pinca / s); pinca = s; return; }
                c.M.girar(e.clientX - d.x, e.clientY - d.y);
            }
            d.x = e.clientX; d.y = e.clientY;
        });
        const solta = e => { const d = dedos.get(e.pointerId); dedos.delete(e.pointerId); pinca = 0; if (d && !d.arrasta && e.type === 'pointerup' && performance.now() - d.t < 700) tocar(c, e.clientX, e.clientY); };
        ouvir(c, window, 'pointerup', solta); ouvir(c, window, 'pointercancel', solta);
        ouvir(c, caixa, 'wheel', e => { if (e.target === c.cena.game.canvas) { e.preventDefault(); c.M.aproximar(1 + Math.sign(e.deltaY) * .09); } }, { passive: false });
    }
    // dispara o toque de verdade do objeto do Phaser; com perto (true ou [x, y]), o herói conta como estando ao lado dele
    function acionar(c, o, perto) {
        const { cena } = c, p = cena.player, antes = [p.x, p.y], ev = { cancelled: false, stopPropagation() { this.cancelled = true; } }, ponteiro = { x: 0, y: 0, worldX: o.x, worldY: o.y, event: { stopPropagation() {}, preventDefault() {} } };
        if (perto) [p.x, p.y] = perto === true ? [o.x, o.y + 1] : perto;
        try { o.emit('pointerdown', ponteiro, 0, 0, ev); if (!ev.cancelled && !o.listenerCount('pointerdown')) cena.input.emit('gameobjectdown', ponteiro, o, ev); } finally { if (perto) { p.x = antes[0]; p.y = antes[1]; } }
    }
    function chegar(c, x, z, r, fn) {
        const { M, cena } = c; if (cena.isMoving) cena.pararPersonagem(); c.alvo = null; cena.motorCacada?.cancelarAlvoManual?.(); if (cena.motorCacada?.autoCacadaAtiva) cena.motorCacada.pararAutoCacada?.('clique manual no mapa', false);
        if (Math.hypot(M.heroi.x - x, M.heroi.z - z) < r) { fn(); return; }
        M.irAte(...M.maisPerto(x, z)); c.depois = { x, z, r, fn };
    }
    function tocar(c, px, py) {
        const { M, cena } = c; if (bloqueado(cena) || c.falando || M.viajando() || coberto()) return;
        for (const o of [...cena.children.list].reverse()) { // botões do Phaser presos à tela
            if (o.scrollFactorX !== 0 || !o.visible || !o.input?.enabled || !o.getBounds) continue;
            if (o.getBounds().contains(px, py)) { acionar(c, o); return; }
        }
        const rua = M.lugar() === 'cidade';
        for (const [o, t] of c.telaDe) if (o.input?.enabled && Math.abs(px - t.x) < Math.max(24, o.displayWidth / 2) && Math.abs(py - t.y + 14) < Math.max(30, (o.displayHeight || 0) / 2)) {
            const [x, z] = para3d(o.x, o.y), pt = Object.values(R.pontos).find(q => !q.npc && Math.hypot(o.x - q.p2[0], o.y - q.p2[1]) < 80);
            chegar(c, pt ? pt.x : x, pt ? pt.z : z, pt && pt === R.pontos.estatua ? 4.8 : 3.2, () => acionar(c, o, true)); return;
        }
        for (const e of M.SALAS[M.lugar()]?.escadas || []) for (const [x, y, z] of e.toque) { // degraus e porta: um toque leva até lá e passa
            const a = M.paraTela(x, y - .6, z), b = M.paraTela(x, y + .6, z); if (!a.ve || Math.hypot(px - (a.x + b.x) / 2, py - (a.y + b.y) / 2) > Math.max(22, (a.y - b.y) * .6)) continue;
            chegar(c, e.x, e.z, e.r, () => agir(c, { tipo: 'entrar', sala: e.para })); return;
        }
        // pessoas e criaturas, da mais perto da câmera para a mais longe
        const alvos = c.gente.filter(g => !g.eu && (g.npc || (rua && (g.o.input?.enabled || areaDoEvento(c, g.o))))).map(g => ({ g, a: M.paraTela(g.x, 0, g.z), b: M.paraTela(g.x, g.alt, g.z) })).filter(q => q.a.ve).sort((p, q) => p.a.frente - q.a.frente);
        for (const { g, a, b } of alvos) {
            const h = Math.max(44, a.y - b.y), cy = (a.y + b.y) / 2; if (Math.abs(px - a.x) > Math.max(22, h * .4) || Math.abs(py - cy) > h / 2 + 4) continue;
            if (g.npc) chegar(c, g.x, g.z, 2.6, () => falar(c, g.npc)); else if (g.o.playerId !== undefined) acionar(c, g.o); else { const area = areaDoEvento(c, g.o); chegar(c, g.x, g.z, area ? 3 : 2.4, () => acionar(c, area || g.o, true)); }
            return;
        }
        if (rua) {
            const portas = Object.entries(M.SALAS).filter(([, s]) => !s.dentroDe).map(([k, s]) => ({ x: s.porta.x, z: s.porta.z, w: 1.4, h: 4, r: 1.7, z1: s.porta.z + 1, ac: { tipo: 'entrar', sala: k } }));
            for (const p of portas.concat(R.toques)) {
                const a = M.paraTela(p.x - p.w, 0, p.z), b = M.paraTela(p.x + p.w, p.h, p.z); if (!a.ve && !b.ve) continue;
                if (px > Math.min(a.x, b.x) && px < Math.max(a.x, b.x) && py > b.y && py < a.y) { chegar(c, p.x, p.z1, p.r, () => agir(c, p.ac)); return; }
            }
        } else if (!M.SALAS[M.lugar()].dentroDe && Math.hypot(...(d => d ? [d[0], d[1] - 5] : [99, 0])(M.doDedo(px, py))) < 1.2) { chegar(c, 0, 5, 1.6, () => agir(c, { tipo: 'sair' })); return; }
        const d = M.doDedo(px, py); if (!d) return;
        c.depois = null;
        if (!rua) { M.irAte(...M.maisPerto(...d)); return; }
        const [wx, wy] = para2d(...d); cena.input.emit('pointerdown', { x: px, y: py, get worldX() { return wx; }, set worldX(_) {}, get worldY() { return wy; }, set worldY(_) {} }); // o Phaser tenta trocar pelo ponto da tela
    }

    // ---------- o que cada pessoa e lugar faz: sempre as telas e regras do próprio jogo ----------
    const RETRATO = id => id === 'anselmo' ? '/static/capital3d/gente/anselmo.webp' : c3dSprites()['rosto_' + id];
    const c3dSprites = () => C?.quadro.contentWindow.SPRITES || {};
    const chamar = (nome, ...a) => { if (typeof window[nome] === 'function') window[nome](...a); else window.avisoEldora?.('Esta tela ainda não abriu. Tente de novo em instantes.'); };
    const objeto = (c, teste) => c.cena.children.list.find(o => o.input && teste(o));
    const npcDoJogo = (c, id) => { const n = c.cena.motorNPC?.npcs?.[id]; if (n) acionar(c, n, true); };
    const MORADORES = ['flora', 'costureira', 'barda', 'paracelso', 'refinador', 'merlin', 'lyria', 'mercadora', 'intendente'];
    const PEDIDO = { '!': ['Que bom que você passou aqui. Pode me fazer um favor?', 'Ouvir o pedido'], '?': ['Você voltou! Me conte tudo.', 'Entregar a missão'], ativa: ['E então, como vai aquele favor?', 'Ver a missão'] };
    // "!" nova, "?" pronta (o servidor manda) ou "ativa"; o id da missão é mNN_<morador>_<assunto>
    function missaoDe(id) {
        if (!MORADORES.includes(id)) return null;
        const p = window.perfilDadosGlobais || {};
        return p.marcadores_npc?.[id] || (Object.entries(p.quests || {}).some(([q, v]) => /^m\d/.test(q) && q.split('_')[1] === id && ['ativa', 'em_andamento'].includes(v?.status)) ? 'ativa' : null);
    }
    const GENTE = {
        varek: c => npcDoJogo(c, 'varek'), selene: c => npcDoJogo(c, 'selene'), paracelso: c => npcDoJogo(c, 'paracelso'), grom: c => npcDoJogo(c, 'grom'), elara: c => npcDoJogo(c, 'elara'), sylas: c => npcDoJogo(c, 'sylas'), borin: c => npcDoJogo(c, 'borin'),
        bruxa: c => { const o = objeto(c, q => q.texture?.key === 'npc_bruxa_pocoes'); if (o) acionar(c, o, true); },
        flora: () => chamar('abrirLojaReino'), merlin: () => chamar('abrirLojaAventureiro'),
        thorek: { texto: 'O forno está quente e a bigorna não descansa. O que vai ser?', op: [['Abrir a forja', () => chamar('abrirUIForja')], ['Conversar com Thorek', c => npcDoJogo(c, 'thorek')]] },
        refinador: { texto: 'Minério, couro, tecido ou osso: traga bruto que eu devolvo pronto para a forja.', op: [['Abrir o refino', () => chamar('abrirUIRefinaria')]] },
        lyria: { texto: 'Boas-vindas à Guilda! As missões ficam no quadro.', op: [['Ver a Guilda', c => { const o = objeto(c, q => q.texture?.key === 'icone_guilda'); if (o) acionar(c, o, [o.x, 300]); }]] },
        intendente: { texto: 'Clã forte se faz com gente e com organização.', op: [['Abrir o clã', () => chamar('abrirTelaCla')]] },
        mercadora: { texto: 'Aqui um aventureiro vende e o outro compra.', op: [['Abrir o mercado', c => c.cena.abrirMercadoReal()]] },
        costureira: { texto: 'Traga seus fragmentos de skin e saia daqui com cara de lenda.', op: [['Ver as skins', c => { const o = objeto(c, q => /^icone_loja_skins/.test(q.texture?.key || '')); if (o) acionar(c, o, true); }]] },
        anselmo: { get texto() { return window.EldoraCenas?.bento() === 'contado' ? 'Hoje a sopa é a que o Bento gostava. Senta, come primeiro.' : 'A sopa está no fogo e a sua cama está feita. Precisa de alguma coisa?'; }, get op() { const b = window.EldoraCenas?.bento(); return [
            b === 'contar' ? ['Contar sobre o Bento', () => window.EldoraCenas.contarBento(window.perfilDadosGlobais?.gender)]
                : ['Perguntar do quarto', c => dizer(c, b ? 'É dos dois. Ele ia gostar de você. Ia esconder as suas botas, mas ia gostar.' : 'Era do meu mais velho. Saiu com uma caravana da Guarda faz dois invernos. Deixei a cama feita.')], ['Perguntar do sonho', c => dizer(c, 'Você fala dormindo. Assobia também. Nunca te ensinei esse assobio.')]]; } },
        barda: { texto: 'Puxe uma cadeira! O fogo está bom e a noite ainda tem muita história.', op: [['Conversar com os aventureiros', () => el('btn-chat-mapa')?.click()], ['Ouvir os rumores', c => dizer(c, 'Os viajantes juram que a estrada sussurra à noite. Desde que a caravana parou de chegar, ninguém quer passar por lá sem companhia.')]] }
    };
    function falar(c, id) {
        let g = GENTE[id]; if (!g) return; const { M } = c, a = M.atores.find(o => o.id === id);
        if (a) M.heroi.olha = Math.atan2(a.x - M.heroi.x, a.z - M.heroi.z);
        const pedido = PEDIDO[missaoDe(id)];
        if (pedido) g = { texto: pedido[0], op: [[pedido[1], () => window.motorMissoesNPC?.interagir(id, M.NOMES[id], RETRATO(id))], ...(g.op || [[id === 'paracelso' ? 'Conversar' : 'Ver a loja', g]])] };
        if (typeof g === 'function') { g(c); return; }
        c.falando = id; M.falar(id); const f = el('c3d-fala'); const foto = f.querySelector('img'); foto.src = RETRATO(id) || ''; foto.hidden = !RETRATO(id); f.querySelector('h2').textContent = M.NOMES[id]; dizer(c, g.texto, g.op); f.hidden = false;
    }
    function dizer(c, texto, op = []) {
        const f = el('c3d-fala'), ops = f.querySelector('.c3d-op'); f.querySelector('p').textContent = texto; ops.textContent = '';
        for (const [t, fn] of [...op, ['Até logo', null]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { if (fn && /^(Ouvir os rumores|Perguntar d)/.test(t)) { fn(c); return; } calar(c); fn?.(c); }; ops.append(b); }
    }
    function calar(c) { c.falando = null; c.M.falar(null); el('c3d-fala').hidden = true; }
    function agir(c, a) {
        const { cena, M } = c;
        if (a.tipo === 'npc') falar(c, a.id);
        else if (a.tipo === 'entrar') M.ir(a.sala);
        else if (a.tipo === 'bau') chamar('abrirBauFamilia');
        else if (a.tipo === 'decorar') window.Decoracao?.abrir(M);
        else if (a.tipo === 'cama') window.Decoracao?.descansar(M);
        else if (a.tipo === 'sair') M.ir('cidade');
        else if (a.tipo === 'portal') { const p = cena.portalManager?.portais?.[0]; if (p) comHeroiEm(c, p.sprite.x + p.sprite.displayWidth / 2, p.sprite.y - 20, () => cena.portalManager.usarPortal(p)); }
        else if (a.tipo === 'coliseu') { const o = cena.interativo?.objetosInterativos.find(q => q.acao === 'abrir_coliseu_pvp'); if (o) cena.interativo.interagirComObjeto(o); }
        else if (a.tipo === 'torre') window.Torre?.abrir();
        else if (a.tipo === 'cristal') { const o = cena.interativo?.objetosInterativos.find(q => q.eEstatuaPedroca); if (o) cena.interativo.interagirComObjeto(o); }
    }
    function comHeroiEm(c, x, y, fn) { const p = c.cena.player, a = [p.x, p.y]; p.x = x; p.y = y; try { fn(); } finally { p.x = a[0]; p.y = a[1]; } }
    function espelharEstatua(c) { const o = c.cena.interativo?.objetosInterativos.find(q => q.eEstatuaPedroca); c.M.estatua.alvo = o && (o.estatuaTransformada || o.transicaoEstatua) ? 1 : 0; }

    // ---------- botão de ação e conversa ----------
    const CSS = `#c3d-acao,#c3d-fala button,#c3d-aviso button{font:700 16px/1.2 Cinzel,Georgia,serif;border:0;border-radius:8px;min-height:48px;padding:10px 18px;cursor:pointer;color:#23150a;background:linear-gradient(#f3d38a,#d9a94a);box-shadow:0 2px 0 #7a5520,0 6px 18px rgba(0,0,0,.45);touch-action:manipulation}
#c3d-acao{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);transform:translateX(-50%);z-index:40;max-width:calc(100vw - 32px)}
@media (max-width:700px),(max-height:500px){#c3d-acao{left:auto;right:16px;transform:none;max-width:calc(100vw - 216px)}} /* o analógico fica à esquerda */
#c3d-renasceu{position:absolute;left:0;right:0;top:60%;z-index:5;text-align:center;pointer-events:none;color:#ffe9b0;font:700 26px Cinzel,Georgia,serif;letter-spacing:2px;text-shadow:0 2px 8px #000,0 0 18px rgba(255,190,80,.7);opacity:0;animation:c3d-renasceu 4.2s ease both}
@keyframes c3d-renasceu{20%,70%{opacity:1}100%{opacity:0}}
#c3d-acao:focus-visible,#c3d-fala button:focus-visible,#c3d-aviso button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#c3d-fala{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 20px);transform:translateX(-50%);z-index:60;box-sizing:border-box;width:min(640px,calc(100vw - 24px));display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;align-items:end;padding:16px 18px;border-radius:12px;background:rgba(24,19,17,.96);color:#f7eedb;box-shadow:inset 0 0 0 2px #b98a3c,0 12px 34px rgba(0,0,0,.55)}
#c3d-aviso{pointer-events:auto;z-index:4}#c3d-aviso button{margin-top:10px}.eldora-dica:not(:last-child){visibility:hidden} /* o aviso fica no lugar da dica */
#c3d-fala[hidden],#c3d-acao[hidden]{display:none}
#c3d-fala img{width:clamp(84px,22vw,136px);height:clamp(84px,22vw,136px);object-fit:contain;object-position:bottom;margin:-44px 0 -16px -4px}
#c3d-fala h2{margin:0;font:700 20px/1.2 Cinzel,Georgia,serif;color:#f3d38a}#c3d-fala p{margin:6px 0 12px;font:500 16px/1.45 system-ui,sans-serif}
#c3d-fala .c3d-op{display:flex;flex-wrap:wrap;gap:8px}#c3d-fala .c3d-op button:last-child{color:#f7eedb;background:#4b382c;box-shadow:none}`;
    function estilo() { if (!el('c3d-estilo')) { const s = document.createElement('style'); s.id = 'c3d-estilo'; s.textContent = CSS; document.head.append(s); } }
    function criarBotoes(c) {
        estilo();
        const b = document.createElement('button'); b.id = 'c3d-acao'; b.type = 'button'; b.hidden = true; b.onclick = () => { const a = c.M.acao(); if (a) { b.blur(); agir(c, a); } };
        const f = document.createElement('section'); f.id = 'c3d-fala'; f.hidden = true; f.setAttribute('aria-live', 'polite'); f.innerHTML = '<img alt=""><div><h2></h2><p></p><div class="c3d-op"></div></div>';
        el('aba-reino').append(b, f);
        ouvir(c, window, 'keydown', e => {
            if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable) return;
            if (e.code === 'Escape' && c.falando) calar(c); else if (e.code === 'KeyE' && !e.repeat && !c.falando && !b.hidden) b.click();
        });
    }
    function atualizarBotao(c, preso) {
        const b = el('c3d-acao'), a = preso || c.M.viajando() ? null : c.M.acao(), t = a ? a.texto : ''; if (!b) return;
        if (b.hidden === !!a) b.hidden = !a; if (a && b.textContent !== t) b.textContent = t;
    }

    // ---------- para o resto do jogo ----------
    window.Capital3D = {
        deitar: () => ativa() && !C.M.heroi.cama ? C.M.deitar?.() : null, levantar: () => { if (ativa()) C.M.levantar(); },
        retrato: nome => RETRATO(String(nome).toLowerCase()),
        preparar, segurar, ativa, usando: () => !!C, // usando: vale desde a abertura, para o servidor já conferir pela cidade 3D
        // posição na tela de um ponto do mapa 2D, para o que é desenhado em HTML
        paraTela(x, y) { if (!ativa()) return null; const p = C.cena.player, eu = Math.hypot(x - p.x, y - p.y) < 30, [a, b] = eu ? [C.M.heroi.x, C.M.heroi.z] : para3d(x, y), t = C.M.paraTela(a, 1, b); return { x: t.x, y: t.y }; },
        // direção na tela (radianos) de um ponto do mapa 2D para outro, com a câmera girada
        angulo(x1, y1, x2, y2) { const a = para3d(x1, y1), b = para3d(x2, y2), dx = b[0] - a[0], dz = b[1] - a[1], g = C.M.giro(); return Math.atan2(dx * Math.sin(g) + dz * Math.cos(g), dx * Math.cos(g) - dz * Math.sin(g)); },
        qualidade(leve) { localStorage.setItem(QUALIDADE, leve ? 'leve' : 'alta'); if (ativa()) C.M.qualidade(leve); },
        estado: () => ({ leve: ativa() ? C.M.leve() : localStorage.getItem(QUALIDADE) !== 'alta' }),
        // paredes do mapa 3D aberto, para o servidor conferir os passos (docs/capital-3d.md)
        colisoes: () => C.M.colisoes(para3d, R.lado),
        aparencia, minhaAparencia: () => aparencia(C?.cena.skinBaseAtual || C?.cena.skinAtiva || localStorage.getItem('skinEquipada'), window.perfilDadosGlobais?.equipamentos?.map(e => e.base_id)),
        // luta em cima do mapa: devolve o motor da luta, ou null quando algum dos dois ainda não tem corpo 3D
        lutar(spawnId) {
            if (!ativa() || C.M.lugar() !== 'cidade' || C.M.viajando() || !C.M.heroi.corpo) return null;
            const o = C.cena.motorCacada?.mobsNoMapa?.getChildren().find(m => m.active && m.spawn_id === spawnId), f = o && C.figuras.get(o)?.lutador(); if (!f) return null;
            C.luta = { o }; C.M.parar(); C.M.luta.abrir(f, C.M.giro()); C.cena.game.canvas.style.visibility = 'hidden'; return C.M.luta;
        },
        // luta em grupo na frente do portão (x, y: ponto do mapa 2D). A câmera olha da cidade para fora.
        lutarEmGrupo(herois, mobs, x, y) {
            if (!ativa() || C.M.lugar() !== 'cidade' || C.M.viajando() || C.luta) return null;
            const [a, b] = para3d(x, y); C.luta = { grupo: true }; C.M.parar(); C.M.abrirGrupo(herois, mobs, a, b, b > 0 ? Math.PI : 0); C.cena.game.canvas.style.visibility = 'hidden'; return C.M.luta;
        },
        pararLuta() { if (!C?.luta) return; if (C.luta.grupo) C.M.fecharGrupo(); C.luta = null; C.M.luta.fechar(); C.cena.game.canvas.style.visibility = ''; },
        teste: () => C && Object.assign(C, { para2d, ritmo })
    };
})();
