// Decorar o quarto e descansar na cama. A prévia aparece no próprio quarto; preço, posse e descanso são do servidor.
(function () {
    'use strict';

    const CSS = `
#decorar-quarto{position:fixed;inset:auto 0 0 0;width:min(620px,100vw);max-width:none;max-height:min(56dvh,430px);margin:0 auto;padding:0;box-sizing:border-box;border:2px solid #b98a3c;border-bottom:0;border-radius:16px 16px 0 0;color:#f7eedb;background:#181311;box-shadow:0 -12px 40px #000a;font:16px/1.4 'Segoe UI',Arial,sans-serif}
#decorar-quarto[open]{display:flex;flex-direction:column}
#decorar-quarto::backdrop{background:none}
#decorar-quarto header{display:flex;align-items:center;gap:10px;padding:10px 14px 6px;background:none;border:0}
#decorar-quarto h2{flex:1;margin:0;color:#f3d38a;font:700 18px/1.2 Cinzel,Georgia,serif}
#decorar-quarto .dq-saldo{font-size:14px;color:#e6d6b4;white-space:nowrap}
#decorar-quarto button{font:700 15px/1.2 Cinzel,Georgia,serif;border:0;border-radius:8px;min-height:44px;padding:8px 14px;color:#f7eedb;background:#33271e;cursor:pointer;touch-action:manipulation}
#decorar-quarto button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#decorar-quarto .dq-fechar{min-width:44px;padding:0}
#decorar-quarto [role=tablist]{display:flex;gap:7px;flex:none;overflow-x:auto;padding:4px 14px 10px;scrollbar-width:none}
#decorar-quarto [role=tab]{flex:none;color:#e6d6b4;font-size:14px}
#decorar-quarto [role=tab][aria-selected=true]{color:#23150a;background:#e0b65c}
#decorar-quarto .dq-opcoes{flex:1;min-height:0;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:2px 14px 10px;align-content:start}
#decorar-quarto .dq-opcao{display:flex;align-items:center;gap:10px;min-height:58px;padding:8px 10px;text-align:left;background:#241c17;box-shadow:inset 0 0 0 1px #5a4630;font:600 15px/1.25 'Segoe UI',Arial,sans-serif}
#decorar-quarto .dq-opcao[aria-pressed=true]{background:#4a3520;box-shadow:inset 0 0 0 3px #ffe1a0}
#decorar-quarto .dq-opcao i{flex:none;width:30px;height:30px;border-radius:50%;background:var(--cor);box-shadow:inset 0 0 0 2px #fff5}
#decorar-quarto .dq-opcao small{display:block;color:#dcc994;font-size:14px;font-weight:600}
#decorar-quarto .dq-trofeus{grid-column:1/-1;margin:0;padding:0 0 0 2px;list-style:none;line-height:1.6}
#decorar-quarto footer{padding:8px 14px calc(env(safe-area-inset-bottom,0px) + 12px);background:#211915}
#decorar-quarto footer button{width:100%;min-height:48px;color:#23150a;background:linear-gradient(#f3d38a,#d9a94a)}
#decorar-quarto footer button:disabled{opacity:.55;cursor:default}
#decorar-quarto .dq-aviso{margin:0 0 6px;color:#ffd1a8}
#decorar-quarto .dq-aviso:empty{display:none}
@media (orientation:landscape) and (max-height:560px){#decorar-quarto{inset:0 0 0 auto;width:min(380px,48vw);max-height:none;height:100dvh;border-radius:16px 0 0 16px}}
#quarto-sono{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:#05070d;color:#f6e7c1;font:700 22px/1.4 Cinzel,Georgia,serif;text-align:center;opacity:0;transition:opacity .8s;pointer-events:all}
#quarto-aviso{position:fixed;left:50%;bottom:24%;z-index:9001;width:max-content;max-width:min(340px,calc(100vw - 40px));margin-left:max(-170px,calc(-50vw + 20px));padding:12px 18px;box-sizing:border-box;border:1px solid #b98a3c;border-radius:10px;background:#181311f2;color:#f7eedb;font:600 16px/1.4 'Segoe UI',Arial,sans-serif;text-align:center}`;
    const TEMAS = { '': ['De casa', 'linear-gradient(135deg,#b98a52 50%,#3f6f8f 50%)'], aconchego: ['Aconchego', 'linear-gradient(135deg,#a3423a 50%,#efe3c6 50%)'], bosque: ['Bosque Encantado', 'linear-gradient(135deg,#4f7f3c 50%,#f2a7c8 50%)'], real: ['Salão Real', 'linear-gradient(135deg,#5b2f80 50%,#e0b04a 50%)'] };
    const ABAS = [['tudo', 'Tema completo'], ['cama', 'Cama'], ['tapete', 'Tapete'], ['parede', 'Parede'], ['luz', 'Luzes'], ['canto', 'Cantinho'], ['trofeus', 'Troféus']];
    // para onde a câmera olha em cada aba; y baixo sobe o quarto para a parte livre da tela
    const MIRA = { tudo: [0, 0, .8, 1.3], cama: [-2, -.5, -.6, .85], tapete: [.6, -1, .6, .95], parede: [0, .3, 0, 1.3], luz: [-.9, .2, -.4, 1.1], canto: [-2.9, -.7, 2.1, .85], trofeus: [-2.5, 1.5, -1.2, .8] };

    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
    let M, q, janela, aba = 'tudo', tema = '', confirma = false, ocupado = false;
    const $ = (s) => janela.querySelector(s);
    const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const botao = (texto, fn, classe) => { const b = novo('button', classe, texto); b.type = 'button'; b.onclick = fn; return b; };
    const moeda = (m) => (m === 'gems' ? '💎' : '🪙');

    async function pedir(acao, dados = {}) {
        const headers = await window.portalSessionHeaders({ 'Content-Type': 'application/json' });
        const r = await fetch('/api/quarto/' + acao, { method: 'POST', headers, body: JSON.stringify({ user_id: localStorage.getItem('jogadorEldoraID'), ...dados }) });
        const d = await r.json();
        if (!d.sucesso) throw new Error(d.erro || 'O quarto não abriu. Tente novamente.');
        q = d.quarto;
    }
    const mostrar = (uso) => M.decorar(uso, q.trofeus);
    const pecas = () => (aba === 'tudo' ? q.pecas : [aba]);
    const previa = () => ({ ...q.em_uso, ...Object.fromEntries(pecas().map(p => [p, tema])) });
    const emUso = (t) => pecas().every(p => (q.em_uso[p] || '') === t);
    const tenho = (t) => !t || pecas().every(p => q.tem.includes(`${t}_${p}`));
    const preco = (t) => { const d = q.temas.find(x => x.id === t); return [aba === 'tudo' ? d.completo : d.precos[aba], d.moeda]; };

    function avisar(texto) {
        document.getElementById('quarto-aviso')?.remove(); const a = novo('div', '', texto); a.id = 'quarto-aviso'; a.setAttribute('role', 'status'); document.body.append(a); setTimeout(() => a.remove(), 4200);
    }

    // internet lenta: depois de um instante sem resposta, mostra que o toque valeu
    async function pedirComEspera(acao, texto) {
        const espera = setTimeout(() => avisar(texto), 500);
        try { await pedir(acao); document.getElementById('quarto-aviso')?.remove(); } finally { clearTimeout(espera); }
    }

    function trofeus(lista) {
        const ul = novo('ul', 'dq-trofeus'), { torre, bestiario } = M.MARCAS, prox = (marcas, n) => marcas.find(m => m > n);
        const a = prox(torre, q.trofeus.torre), b = prox(bestiario, q.trofeus.bestiario);
        ul.append(novo('li', '', `Torre: ${torre.filter(m => m <= q.trofeus.torre).length} de ${torre.length} taças. ${a ? `A próxima vem ao vencer o chefe do andar ${a}.` : 'Coleção completa!'}`),
            novo('li', '', `Bestiário: ${bestiario.filter(m => m <= q.trofeus.bestiario).length} de ${bestiario.length} troféus. ${b ? `O próximo vem com ${b} ${b > 1 ? 'monstros diferentes dominados' : 'monstro dominado'} (50 vitórias em cada). Você tem ${q.trofeus.bestiario}.` : 'Coleção completa!'}`),
            novo('li', '', 'Contam os feitos de todos os seus heróis. Troféu não se compra.'));
        lista.append(ul);
    }

    function desenhar(erro = '') {
        const rolagem = $('[role=tablist]')?.scrollLeft || 0, deitada = matchMedia('(orientation:landscape) and (max-height:560px)').matches, [x, y, z, zoom] = MIRA[aba];
        M.mirar(deitada ? { x: x + 2.6 * zoom, y: y + 1.4, z, zoom } : { x, y, z, zoom }); mostrar(aba === 'trofeus' ? q.em_uso : previa());
        janela.replaceChildren();
        const topo = novo('header'), titulo = novo('h2', '', 'Decorar o quarto'), x2 = botao('✕', () => janela.close(), 'dq-fechar'); titulo.id = 'dq-titulo'; x2.setAttribute('aria-label', 'Fechar');
        topo.append(titulo, novo('span', 'dq-saldo', `🪙 ${q.ouro.toLocaleString('pt-BR')}  💎 ${q.gemas.toLocaleString('pt-BR')}`), x2);
        const abas = novo('div'); abas.setAttribute('role', 'tablist');
        for (const [id, texto] of ABAS) { const b = botao(texto, () => { aba = id; tema = escolhaInicial(); confirma = false; desenhar(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === aba)); abas.append(b); }
        const lista = novo('div', 'dq-opcoes'); janela.append(topo, abas, lista); abas.scrollLeft = rolagem; abas.querySelector('[aria-selected=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (aba === 'trofeus') { trofeus(lista); return; }
        for (const t of Object.keys(TEMAS)) {
            const b = botao('', () => { tema = t; confirma = false; desenhar(); }, 'dq-opcao'), cor = novo('i'), nome = novo('span', '', TEMAS[t][0]); cor.style.setProperty('--cor', TEMAS[t][1]); b.setAttribute('aria-pressed', String(t === tema));
            const [v, m] = t ? preco(t) : []; nome.append(novo('small', '', emUso(t) ? 'Em uso' : tenho(t) ? (t ? 'É sua' : 'Grátis') : `${moeda(m)} ${v.toLocaleString('pt-BR')}`)); b.append(cor, nome); lista.append(b);
        }
        const pe = novo('footer'), aviso = novo('p', 'dq-aviso', erro), ok = tenho(tema), [v, m] = ok ? [] : preco(tema), falta = !ok && v > (m === 'gems' ? q.gemas : q.ouro); aviso.setAttribute('role', 'status');
        const acao = botao(ok ? (emUso(tema) ? 'Em uso' : 'Usar') : falta ? (m === 'gems' ? `Conseguir Gemas · faltam ${v - q.gemas}` : `Faltam ${(v - q.ouro).toLocaleString('pt-BR')} de ouro`) : `${confirma ? 'Toque de novo para confirmar' : 'Comprar'} · ${moeda(m)} ${v.toLocaleString('pt-BR')}`, () => agir(ok, falta, v));
        acao.disabled = (ok && emUso(tema)) || (falta && m !== 'gems'); pe.append(aviso, acao); janela.append(pe);
    }

    async function agir(ok, falta, v) {
        if (ocupado) return;
        if (falta) { janela.close(); window.abrirLojaPremium?.(); return; }
        if (!ok && !confirma) { confirma = true; desenhar(); return; }
        ocupado = true; confirma = false; let erro = '';
        try {
            if (ok) await pedir('usar', { escolha: Object.fromEntries(pecas().map(p => [p, tema || null])) });
            else { await pedir('comprar', { tema, peca: aba === 'tudo' ? null : aba, preco: v }); window.AudioManager?.tocarSFX?.('som_moeda'); window.carregarMeuPerfil?.(); }
        } catch (e) { erro = e.message; }
        ocupado = false; if (janela.open) desenhar(erro);
    }

    // abre no que já está em uso; com peças misturadas, a aba do tema completo abre no primeiro tema que falta
    const escolhaInicial = () => (aba === 'trofeus' ? '' : aba === 'tudo' ? Object.keys(TEMAS).find(t => emUso(t)) ?? '' : q.em_uso[aba] || '');

    window.Decoracao = {
        async carregar(motor) { M = motor; try { await pedir('ver'); mostrar(q.em_uso); } catch (e) { console.warn('Quarto sem decoração:', e.message); } },
        async abrir(motor) {
            if (ocupado) return; M = motor; ocupado = true;
            try { await pedirComEspera('ver', 'Abrindo a decoração...'); } catch (e) { avisar(e.message); return; } finally { ocupado = false; }
            if (!janela) {
                janela = novo('dialog'); janela.id = 'decorar-quarto'; janela.setAttribute('aria-labelledby', 'dq-titulo');
                janela.addEventListener('close', () => { M.mirar(null); mostrar(q.em_uso); }); document.body.append(janela);
            }
            aba = 'tudo'; tema = escolhaInicial(); confirma = false; if (!janela.open) janela.showModal(); desenhar();
        },
        async descansar(motor) {
            if (ocupado) return; M = motor; ocupado = true;
            try { await pedirComEspera('descansar', 'Arrumando a cama...'); } catch (e) { ocupado = false; avisar(e.message); return; }
            const pausa = (ms) => new Promise(r => setTimeout(r, ms)), noite = novo('div', '', ''); noite.id = 'quarto-sono'; noite.setAttribute('role', 'status');
            try {
                M.deitar(true); document.body.append(noite); await pausa(1500); noite.style.opacity = 1; noite.textContent = 'Você descansa...'; await pausa(2000);
                window.carregarMeuPerfil?.(); window.AudioManager?.tocarSFX?.('som_cura'); noite.style.opacity = 0; await pausa(900);
            } finally { noite.remove(); M.levantar(); ocupado = false; }
            avisar('Você dormiu bem. Vida e mana cheias!');
        }
    };
})();
