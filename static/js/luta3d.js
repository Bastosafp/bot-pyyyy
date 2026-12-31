// Liga a tela de combate (combate.js) à luta em cima do mapa 3D (static/capital3d/luta.js). Só visual: as regras continuam no servidor.
// Quem ainda não tem corpo 3D, grupos e chefes seguem na tela antiga. Precisa vir depois de combate.js e antes de transicao_combate.js.
(function () {
    'use strict';
    const el = id => document.getElementById(id), HEROI = 'sprite-player', ehHeroi = id => id === HEROI;
    let luta = null, jeito = 'arma', cor, medido = 0, area = null; const posto = {};

    const CSS = `
#tela-combate-global.luta-3d{background:none!important}
.luta-3d #combate-loading,.luta-3d #arena-background,.luta-3d .arena-plataforma,.luta-3d .combate-fumaca{display:none!important}
.luta-3d #arena-box{background:none!important;box-shadow:none!important}
.luta-3d #sprite-player,.luta-3d #sprite-mob,body.combate-aberto #btn-quest-log{visibility:hidden!important}
.luta-3d .vitoria-overlay,.luta-3d~.vitoria-overlay{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}`;
    { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

    // devolve true quando a luta vai acontecer no mapa: aí não há tela de VS
    function entrar(spawnId, opcoes = {}) {
        if (luta || opcoes.modoGrupo || opcoes.salaId) return false;
        luta = window.Capital3D?.lutar(spawnId) || null; if (!luta) return false;
        jeito = 'arma'; area = null; medido = 0; el('tela-combate-global').classList.add('luta-3d'); return true;
    }
    function largar() {
        luta = null; el('tela-combate-global').classList.remove('luta-3d');
        for (const id in posto) { const e = el(id); for (const p of ['left', 'top', 'width', 'height', 'right', 'bottom', 'margin', 'max-height']) e.style.removeProperty(p); delete posto[id]; }
    }
    function sair() { if (!luta) return false; window.Capital3D.pararLuta(); largar(); return true; }

    // a cada quadro: a cena ocupa o espaço acima dos botões e as caixas dos dois bonecos vão para onde eles estão, para números e efeitos caírem no lugar
    function por(id, c) {
        const k = [c.x - area.x, c.y - area.y, c.w, c.h].map(Math.round), e = el(id); if (posto[id] === k.join()) return; posto[id] = k.join();
        ['left', 'top', 'width', 'height'].forEach((p, i) => e.style.setProperty(p, k[i] + 'px', 'important')); for (const p of ['right', 'bottom']) e.style.setProperty(p, 'auto', 'important'); e.style.setProperty('margin', '0', 'important'); e.style.setProperty('max-height', 'none', 'important');
    }
    function arrumar(M) {
        if (!luta) return; const t = performance.now();
        if (t - medido > 300) { medido = t; const r = el('arena-box').getBoundingClientRect(); if (r.width) luta.area(area = { x: r.left, y: r.top, w: r.width, h: r.height }); }
        const c = area && luta.caixas(M.paraTela); if (c) { por(HEROI, c.heroi); por('sprite-mob', c.mob); }
    }

    // ---------- cada animação da tela antiga ganha a versão 3D ----------
    const trocar = (nome, fn) => { const antes = window[nome]; window[nome] = function (...a) { if (!luta) return antes.apply(this, a); const r = fn(...a); return r === antes ? antes.apply(this, a) : r; }; };
    trocar('animarInvestidaSprite', id => ehHeroi(id) ? luta.golpear(jeito, cor) : luta.golpeDoMob());
    trocar('animarEsquivaCombate', id => { luta.reagir(ehHeroi(id), 'esquivar'); return Promise.resolve(); });
    trocar('animarDefesaCombate', id => { luta.reagir(ehHeroi(id), 'defender'); return Promise.resolve(); });
    trocar('animarDanoSprite', (id, critico) => luta.reagir(ehHeroi(id), 'apanhar', critico));
    trocar('animarQuedaHeroi', () => luta.cair());
    trocar('animarMorteMonstro', () => luta.matar());
    trocar('tremerArena', () => luta.tremer(.12));
    trocar('animarEntradaCombate', () => {});
    trocar('eldoraAlinharPlataforma', () => {});
    { const antes = window.animarEfeitoVisual; window.animarEfeitoVisual = function (id, tipo, c, ...r) { if (luta && ehHeroi(id) && tipo === 'cura') luta.amparar(c && Number('0x' + c.slice(1))); return antes.call(this, id, tipo, c, ...r); }; }
    // magia de verdade é lançada de longe; habilidade física e ataque comum usam a arma da mão
    { const antes = window.executarAcaoTurno; window.executarAcaoTurno = function (acao, skillId, nome, ...r) {
        if (luta && !window.bloqueioDeTurno) { const magia = acao === 'magia', tipo = magia && categoriaHabilidade(skillId, nome), fisica = tipo === 'lamina' || tipo === 'redemoinho'; jeito = magia && !fisica ? 'conjurar' : 'arma'; cor = magia && CORES_ELEMENTO[tipo] ? Number('0x' + CORES_ELEMENTO[tipo].slice(1)) : undefined; }
        return antes.call(this, acao, skillId, nome, ...r);
    }; }

    // magias do Necromante que não dão dano direto
    const conjurar = efeito => { if (!luta) return; if (efeito === 'maldicao') luta.golpear('conjurar', 0x9be04a); else if (efeito === 'armadura') luta.amparar(0xe8e0c8); else if (efeito === 'legiao') luta.amparar(0xa64dff); };
    window.Luta3D = { entrar, sair, cair: largar, arrumar, ativa: () => !!luta, conjurar, golpeDoMob: skill => luta ? luta.golpeDoMob(skill) : null };
})();
