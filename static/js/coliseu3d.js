// Liga a tela do duelo (arena_pvp.js) e a da guerra de clãs (clan_war_battle.js) à arena em 3D (static/capital3d/coliseu.js). Só visual: as regras continuam no servidor.
// Se a arena 3D não abrir, o duelo segue na tela antiga.
(function () {
    'use strict';
    const ESPERA = 20000, el = id => document.getElementById(id);
    const CORES = { fogo: 0xff8a3d, gelo: 0x7dd3fc, raio: 0xfde047, sagrado: 0xfcd34d, sombra: 0xc084fc, veneno: 0x86efac }; // sem elemento na magia, o golpe sai com a arma da mão

    // tela: onde a cena entra, por trás de tudo; caixa: o espaço da luta; topo: o que cobre o alto da caixa; eu e rival: marcas dos dois lutadores
    const criar = ({ tela, caixa, topo, eu: EU, rival: RIVAL }) => {
    let A = null, quadro = null, abrindo = Promise.resolve(), medido = 0, area = null; const ANTES = {};

    function fechar() { quadro?.remove(); quadro = A = area = null; el(tela).classList.remove('duelo-3d'); for (const id in ANTES) el(id).style.cssText = ANTES[id]; }
    function abrir(eu, ele) { // aparências: { corpo, arma, roupas }
        fechar(); const mapa = window.Capital3D; if (!mapa?.aparencia) return abrindo = Promise.resolve();
        for (const id of [EU, RIVAL]) ANTES[id] = ANTES[id] || el(id).style.cssText;
        const q = quadro = document.createElement('iframe'); q.id = 'coliseu3d'; q.title = 'Arena do Coliseu'; q.tabIndex = -1; q.setAttribute('aria-hidden', 'true'); q.src = '/static/capital3d/coliseu.html?v=2&qualidade=' + (mapa.estado().leve ? 'leve' : 'alta');
        el(tela).classList.add('duelo-3d'); el(tela).prepend(q);
        const pronta = new Promise((ok, erro) => { q.onload = () => { const j = q.contentWindow; if (!j?.Arena) return erro(new Error('a página não abriu')); j.document.getElementById('tela').addEventListener('webglcontextlost', () => { if (quadro === q) fechar(); }); j.Arena.abrir(eu, ele).then(() => ok(j.Arena), erro); }; setTimeout(() => erro(new Error('demorou demais')), ESPERA); });
        return abrindo = pronta.then(arena => { if (quadro !== q) return; A = arena; A.aoDesenhar = arrumar; medido = 0; }).catch(e => { console.warn('[Coliseu 3D] segue na tela antiga:', e); if (quadro === q) fechar(); });
    }
    // a cena fica no espaço acima dos botões, e as caixas dos dois vão para onde eles estão: números e efeitos caem no lugar
    function arrumar() {
        if (!A) return; const t = performance.now(); if (t - medido < 200) return; medido = t;
        const r = el(caixa).getBoundingClientRect(), y = Math.max(el(topo).getBoundingClientRect().bottom, r.top); if (!r.width) return;
        area = { x: r.left, y, w: r.width, h: Math.max(120, r.bottom - y) }; A.luta.area(area); const c = A.caixas(); if (!c) return;
        for (const [id, k] of [[EU, c.heroi], [RIVAL, c.mob]]) el(id).style.cssText = `position:absolute;visibility:hidden;left:${k.x - r.left}px;top:${k.y - r.top}px;width:${k.w}px;height:${k.h}px`;
    }

    return {
        abrir, fechar, trocar: (eu, ele) => A ? A.trocar(eu, ele) : Promise.resolve(), ativa: () => !!A, pronto: () => abrindo,
        // devolve a promessa do instante em que o golpe acerta
        golpear(eu, acao) { if (!A) return null; const cor = acao.tipo_skill === 'debuff' ? 0x8b5cf6 : CORES[elementoDaHabilidade(null, null, acao.anim_effect)]; return A.luta.golpear(cor ? 'conjurar' : 'arma', cor, !eu); },
        amparar: eu => A?.luta.amparar(undefined, !eu),
        reagir(eu, nome, forte) { if (!A) return false; A.luta.reagir(eu, nome, forte); if (forte || nome !== 'apanhar') A.torcer(forte ? 1 : .5); return true; },
        cair: eu => A?.luta.cair(!eu),
        fim(euVenci) { if (!A) return; A.luta.cair(euVenci); A.luta.vencer(!euVenci); A.torcer(6); }
    };
    };
    const duelo = criar({ tela: 'tela-pvp-global', caixa: 'pvp-arena-box', topo: 'hud-jogador-pvp', eu: 'sprite-jogador-pvp', rival: 'sprite-oponente-pvp' });
    window.Coliseu3D = { ...duelo, criar, abrir: estado => duelo.abrir(window.Capital3D?.minhaAparencia?.(), window.Capital3D?.aparencia?.(estado.oponente_skin, estado.oponente_equip)) };
})();
