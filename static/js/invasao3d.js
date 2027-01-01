// Liga a tela da luta da Invasão (combate.js) ao palco em 3D na frente do portão (static/capital3d/luta.js). Só visual: as regras continuam no servidor.
// Se o mapa 3D não estiver aberto, a luta segue na tela antiga. Precisa vir depois de combate.js.
(function () {
    'use strict';
    const el = id => document.getElementById(id), HEROI = 'raid-sprite-heroi', MOB = 'raid-sprite-mob', NOMES = { 'raid-heroi-nome': HEROI, 'raid-alvo-nome': MOB };
    const ESPECIAL = { 'Esmagamento Real': 'pulo_na_cabeca', 'Golpe Sepulcral': 'drenar_vida', 'Chamado da Horda': 'terremoto_local', 'Sopro Dracônico': 'bola_de_fogo_menor' }; // golpe do chefe -> jeito de encenar
    const CORES = { fogo: 0xff8a3d, gelo: 0x7dd3fc, raio: 0xfde047, sagrado: 0xfcd34d, sombra: 0xc084fc, veneno: 0x86efac };
    const TEMPO_MAXIMO = 900; // ms: o número do dano nunca espera mais que isso
    const ANTES = {}; // estilo de cada peça antes do 3D
    let luta = null, motor = null, area = null, medido = 0, impacto = Promise.resolve(), log = null;

    const CSS = `
#tela-raid-invasao.raid-3d,.raid-3d #raid-invasao-box{background:none!important}
.raid-3d #raid-invasao-box{height:100dvh!important;border-color:transparent!important;box-shadow:none!important}
.raid-3d #raid-palco{margin:0!important;flex:1 1 auto!important;min-height:200px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important}
.raid-3d #raid-palco>div:not([id]):not([class]):not(.num-raid){display:none}
.raid-3d #raid-sprite-heroi,.raid-3d #raid-sprite-mob{visibility:hidden!important}
.raid-3d #raid-heroi-nome,.raid-3d #raid-alvo-nome{right:auto!important;bottom:auto!important;padding:2px 7px!important;max-width:150px!important;transform:translate(-50%,-100%);pointer-events:none}
.raid-3d #raid-invasao-box>div:not(#raid-palco){background-color:#0b1224}
.raid-3d #raid-log{flex:0 0 110px!important;min-height:110px!important}
@media (max-height:740px){.raid-3d #raid-log{flex-basis:64px!important;min-height:64px!important}}
.raid-3d #raid-aviso-turno{top:86px!important}
.raid-3d:not(.raid-fim) #raid-menu-botoes{display:grid!important}
.raid-3d:not(.raid-fim) #raid-menu-botoes[style*="none"]{visibility:hidden}
.raid-3d #raid-menu-botoes,.raid-3d #raid-botoes-fim{padding-top:8px!important}`;
    { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

    const raid = () => window.raidInvasaoAtual, vivo = c => Number(c?.hp || 0) > 0;
    function entrar(estado) {
        sair(); const mapa = window.Capital3D, palco = estado?.metadata?.palco; if (!mapa?.lutarEmGrupo || !palco) return;
        const eu = raidMeuId(), herois = Object.values(estado.jogadores || {}).map(j => ({ id: String(j.id), alt: 2.1, raio: 0, ...mapa.aparencia(j.skin, j.equip) }));
        herois.sort((a, b) => (b.id === eu) - (a.id === eu)); herois.splice(Math.floor(herois.length / 2), 0, herois.shift()); // a pessoa fica no meio da fila
        const mobs = Object.values(estado.monstros || {}).map(m => ({ id: String(m.id), chefe: !!m.is_boss, alt: m.is_boss ? 3.1 : 1.35, raio: m.is_boss ? .7 : .1, nome: raidNormalizarMobId(m), imagem: raidUrlMob(m), reserva: raidImagemFallback(m.nome) }));
        luta = herois.length && mobs.length ? mapa.lutarEmGrupo(herois, mobs, ...palco) : null; if (!luta) return;
        for (const id of [HEROI, MOB, ...Object.keys(NOMES)]) if (el(id)) ANTES[id] = el(id).style.cssText;
        area = null; medido = 0; motor = null; impacto = Promise.resolve(); el('tela-raid-invasao').classList.add('raid-3d'); el('tela-raid-invasao').classList.remove('raid-fim');
    }
    function largar() {
        if (!luta) return; luta = null; el('tela-raid-invasao')?.classList.remove('raid-3d');
        for (const id in ANTES) if (el(id)) el(id).style.cssText = ANTES[id]; // a luta pode continuar na tela antiga
        if (!('raid-heroi-nome' in ANTES)) { el('raid-heroi-nome')?.remove(); if (raid()) raidAtualizarSprites(); } // combate.js cria de novo, no lugar dele
    }
    function sair() { if (!luta) return; window.Capital3D.pararLuta(); largar(); }

    // as caixas invisíveis dos dois que agem ficam em cima deles: números, magias e nomes caem no lugar
    function por(id, c) { const e = el(id); if (!e || !area) return; for (const [p, v] of [['left', c.x - area.x], ['top', c.y - area.y], ['width', c.w], ['height', c.h]]) e.style.setProperty(p, Math.round(v) + 'px', 'important'); for (const p of ['right', 'bottom']) e.style.setProperty(p, 'auto', 'important'); e.style.setProperty('max-height', 'none', 'important'); }
    function arrumar(M) {
        if (!luta) return; motor = M; const t = performance.now();
        if (t - medido > 300) { medido = t; const r = el('raid-palco').getBoundingClientRect(); if (r.width) luta.area(area = { x: r.left, y: r.top, w: r.width, h: r.height, topo: Math.min(90, r.height * .35) }); }
        const c = area && luta.caixas(M.paraTela); if (!c) return; por(HEROI, c.heroi); por(MOB, c.mob);
        for (const id in NOMES) { const e = el(id), k = NOMES[id] === HEROI ? c.heroi : c.mob; if (e) { const meio = e.offsetWidth / 2 + 4; e.style.left = Math.min(area.w - meio, Math.max(meio, k.x - area.x + k.w / 2)) + 'px'; e.style.top = Math.max(140, k.y - area.y - 4) + 'px'; } }
    }

    // quem age e quem recebe, pelo registro que o servidor mandou
    function escolherPar(l, pacote) {
        const r = raid(), ids = [l.autor_id, l.alvo_id].map(v => String(v ?? '')), alvo = ids[1], h = l.tipo === 'apoio' && r.jogadores?.[alvo] ? alvo : ids.find(i => r.jogadores?.[i]) || String(pacote?.atacante_id || ''), m = ids.find(i => r.monstros?.[i]);
        luta.par(luta.achar(h) || null, luta.achar(m) || null); if (motor) arrumar(motor);
    }
    // os que caíram caem na cena, os que voltaram se levantam, e no fim quem venceu comemora
    function conferir() {
        const r = raid(), g = luta.grupo(); if (!r || !g) return; const dela = luta;
        impacto.then(() => {
            if (luta !== dela || luta.grupo() !== g || g.acabou) return;
            for (const a of [...g.H, ...g.M]) { const c = (a.heroi ? r.jogadores : r.monstros)?.[a.id]; if (!vivo(c) && !a.fim) luta.derrubar(a); else if (a.heroi && vivo(c) && a.fim) luta.levantar(a); }
            const acabou = r.encerrada; if (acabou) { g.acabou = true; if (!g.M.some(a => vivo(r.monstros?.[a.id]))) luta.comemorar(); }
            luta.marcarAlvo(acabou ? null : luta.achar(String(window.raidInvasaoAlvoSelecionado || '')));
        });
    }

    // ---------- cada animação da tela antiga ganha a versão 3D ----------
    const trocar = (nome, fn) => { const antes = window[nome]; window[nome] = function (...a) { return luta ? fn(antes, a) : antes.apply(this, a); }; };
    const depois = fn => { const dela = luta, g = luta.grupo(); impacto.then(() => { if (luta === dela && luta.grupo() === g) fn(); }); };
    trocar('raidAnimarLogVisual', (antes, a) => {
        log = a[0] || {}; escolherPar(log, a[1]); impacto = Promise.resolve();
        if (log.tipo === 'apoio' || log.acao === 'defender' || log.necro === 'armadura' || (log.tipo === 'invocacao' && log.legiao === 'invocar')) { const quem = luta.achar(String(log.autor_id || '')); if (quem?.heroi) log.acao === 'defender' ? luta.reagir(quem, 'defender') : luta.amparar(log.cura ? undefined : log.necro || log.legiao ? 0xa64dff : 0xfcd34d); }
        else if (log.tipo === 'necro_efeito' && log.necro !== 'absorveu') luta.golpear('conjurar', 0x9be04a);
        antes(...a);
    });
    trocar('raidAnimarInvestida', (antes, [id]) => {
        const magia = String(log?.tipo_skill || '') === 'debuff' ? 0x8b5cf6 : CORES[window.elementoDaHabilidade?.(null, null, log?.anim_effect)];
        const golpe = id === HEROI ? luta.golpear(magia ? 'conjurar' : 'arma', magia) : luta.golpeDoMob(ESPECIAL[log?.golpe_nome]);
        impacto = Promise.race([Promise.resolve(golpe).catch(() => {}), new Promise(r => setTimeout(r, TEMPO_MAXIMO))]);
    });
    trocar('raidTremerSprite', (antes, [id]) => { const g = luta.grupo(), a = id === HEROI ? g.heroi : g.mob, forte = !!log?.critico || !!log?.golpe_nome, fraco = log?.acao === 'falha_skill' || log?.tipo === 'chefe_aviso'; depois(() => fraco ? luta.tremer(.05) : luta.reagir(a, 'apanhar', forte)); });
    trocar('raidAnimarNumero', (antes, a) => { const g = luta.grupo(), ator = a[0] === HEROI ? g.heroi : g.mob; depois(() => { if (motor && area) por(a[0], luta.caixa(ator, motor.paraTela)); antes(...a); }); });
    trocar('raidAtualizarSprites', antes => { antes(); if (raid()?.encerrada) el('tela-raid-invasao').classList.add('raid-fim'); conferir(); });

    // os esqueletos do Necromante ficam no chão livre, na frente da câmera, sem tampar o grupo
    { const L = window.LegiaoNecro, antes = L?.usarPalco, lugares = Array.from({ length: 10 }, (_, i) => ({ x: .1 + (i % 5) * .13 + (i > 4 ? .065 : 0), sobe: i > 4 ? -.3 : -.55, tam: .5 })); if (antes) L.usarPalco = novo => antes(novo && luta ? { ...novo, lugares, maxX: .9 } : novo); }

    { const antes = window.iniciarInterfaceRaid; window.iniciarInterfaceRaid = async function (estado) {
        raidCriarTelaSeNaoExiste(); entrar(estado); ligarToque(); return antes.call(this, estado);
    }; }
    { const antes = window.sairDaRaidInvasao; window.sairDaRaidInvasao = function (...a) { sair(); return antes.apply(this, a); }; }

    // tocar num inimigo da cena escolhe o alvo, como tocar no cartão dele
    function ligarToque() {
        const palco = el('raid-palco'); if (palco.dataset.toque) return; palco.dataset.toque = '1';
        palco.addEventListener('click', e => {
            const g = luta?.grupo(); if (!g || !motor || window.bloqueioTurnoRaid) return; let melhor = null, menor = 46;
            for (const a of g.M) { if (a.fim) continue; const c = luta.caixa(a, motor.paraTela), d = Math.hypot(Math.max(c.x - e.clientX, 0, e.clientX - c.x - c.w), Math.max(c.y - e.clientY, 0, e.clientY - c.y - c.h)) + Math.hypot(c.x + c.w / 2 - e.clientX, c.y + c.h / 2 - e.clientY) * .1; if (d < menor) { menor = d; melhor = a; } }
            if (melhor) { window.raidInvasaoAlvoSelecionado = raid().monstros[melhor.id].id; luta.par(null, melhor); raidRenderizar(); }
        });
    }
    window.Invasao3D = { entrar, sair, cair: largar, arrumar, ativa: () => !!luta };
})();
