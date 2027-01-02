// Presente do dia: sete prêmios, um por dia e por conta, mais as Gemas do herói Premium. O servidor diz qual é e entrega; aqui só mostra e pede.
(function () {
    'use strict';

    const CSS = `
#btn-presente-dia{top:calc(var(--eldora-atalho-topo) + 6 * var(--eldora-atalho-passo)) !important;background:none;cursor:pointer}
#btn-presente-dia svg{width:38px;height:38px;filter:drop-shadow(0 2px 2px #0009)}
#presente-dia{width:min(440px,calc(100vw - 20px));max-width:none;max-height:calc(100dvh - 24px);padding:0;box-sizing:border-box;overflow-y:auto;border:2px solid #b98a3c;border-radius:14px;color:#f7eedb;background:#181311;box-shadow:0 18px 60px #000b;font:16px/1.45 'Segoe UI',Arial,sans-serif}
#presente-dia::backdrop{background:rgba(3,5,10,.68)}
#presente-dia header{display:flex;align-items:center;gap:10px;padding:14px 16px 4px;background:none;border:0}
#presente-dia h2{flex:1;margin:0;color:#f3d38a;font:700 20px/1.2 Cinzel,Georgia,serif}
#presente-dia p{margin:0;padding:0 16px 12px;color:#dccfb4;font-size:15px}
#presente-dia button{font:700 16px/1.2 Cinzel,Georgia,serif;border:0;border-radius:8px;min-height:48px;padding:10px 16px;color:#23150a;background:linear-gradient(#f3d38a,#d9a94a);cursor:pointer;touch-action:manipulation}
#presente-dia button:disabled{opacity:.55;cursor:default}
#presente-dia button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#presente-dia .pd-fechar{min-width:46px;padding:0;color:#f7eedb;background:#3a2c22}
#presente-dia ol{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:0;padding:2px 16px 14px;list-style:none}
#presente-dia li{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 5px;border-radius:10px;background:#241c17;box-shadow:inset 0 0 0 1px #5a4630;text-align:center;font-size:13px;line-height:1.25}
#presente-dia li:last-child{grid-column:1/-1;background:linear-gradient(100deg,#3a2a14,#4a2f4d)}
#presente-dia li small{color:#cbb98f;font-size:13px}
#presente-dia li[aria-current]{background:#4a3520;box-shadow:inset 0 0 0 3px #ffd98a}
#presente-dia li.feito>div{opacity:.35}
#presente-dia li.feito::after{content:'✓';position:absolute;inset:0;display:grid;place-items:center;color:#9be38a;font-size:42px;font-weight:700;text-shadow:0 2px 6px #000}
#presente-dia li>div{display:flex;justify-content:center;gap:22px}
#presente-dia li span{display:flex;flex-direction:column;align-items:center;gap:3px}
#presente-dia img{width:44px;height:44px;object-fit:contain}
#presente-dia footer{position:sticky;bottom:0;padding:10px 16px calc(env(safe-area-inset-bottom,0px) + 14px);background:#211915}
#presente-dia footer button{width:100%}
#presente-dia .pd-premium{display:flex;align-items:center;gap:10px;margin:0 16px 14px;padding:8px 12px;border-radius:10px;background:#3a2a14;box-shadow:inset 0 0 0 2px #e0b65c;color:#ffe9b8;font-weight:600}
#presente-dia .pd-premium.feito{opacity:.55}
#presente-dia .pd-premium img{width:34px;height:34px}
#presente-dia .pd-aviso{padding:0 0 8px;color:#ffd1a8}
#presente-dia .pd-aviso:empty{display:none}`;
    const CAIXA = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 20h34v22a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="#a83244"/><path d="M4 14h40v8H4z" fill="#c9455a"/><path d="M20 14h8v31h-8z" fill="#f3cf6b"/><path d="M24 14c-4-9-15-11-15-5 0 5 9 5 15 5zm0 0c4-9 15-11 15-5 0 5-9 5-15 5z" fill="none" stroke="#f3cf6b" stroke-width="3.5"/><circle cx="40" cy="8" r="6" fill="#ff3b3b" stroke="#fff" stroke-width="1.5"/></svg>';
    const MOEDAS = 'https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/perfil/';

    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));

    let janela, dados, ocupado = false;
    const el = (id) => document.getElementById(id);
    const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const hoje = () => new Date().toLocaleDateString('sv');
    const pronto = () => dados.coletado_hoje && (!dados.premium || dados.premium.coletado); // nada mais a coletar hoje
    const visto = () => localStorage.getItem('eldora_presente_visto') === hoje();

    async function pedir(acao) {
        const headers = await window.portalSessionHeaders({ 'Content-Type': 'application/json' });
        const r = await fetch('/api/presente-do-dia/' + acao, { method: 'POST', headers, body: JSON.stringify({ user_id: localStorage.getItem('jogadorEldoraID') }) });
        const d = await r.json();
        if (!d.sucesso) throw new Error(d.erro || 'O presente não abriu. Tente novamente.');
        dados = d.presente; botao();
    }

    function botao() {
        const b = el('btn-presente-dia');
        if (pronto()) { b?.remove(); return; } // some do mapa até amanhã
        if (b) return;
        const n = novo('button', 'btn-social-mapa'); n.id = 'btn-presente-dia'; n.type = 'button'; n.title = 'Presente do dia'; n.setAttribute('aria-label', 'Presente do dia'); n.innerHTML = CAIXA; n.onclick = abrir;
        el('btn-mapa-geral')?.after(n);
    }

    function premio(p) {
        const s = novo('span'), img = novo('img'); img.alt = '';
        if (p.moeda) img.src = MOEDAS + p.moeda + '.png'; else window.mercadoAplicarImagem?.(img, p);
        s.append(img, document.createTextNode(p.moeda ? `${p.qtd} ${p.nome}` : p.qtd > 1 ? `${p.qtd}x ${p.nome}` : p.nome)); return s;
    }

    function desenhar(erro = '') {
        janela.replaceChildren();
        const topo = novo('header'), titulo = novo('h2', '', 'Presente do dia'), x = novo('button', 'pd-fechar', '✕'); titulo.id = 'pd-titulo'; x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.onclick = () => janela.close(); topo.append(titulo, x);
        const lista = novo('ol'), pe = novo('footer'), aviso = novo('p', 'pd-aviso', erro), pegar = novo('button', '', pronto() ? 'Volte amanhã' : 'Coletar'); aviso.setAttribute('role', 'status');
        dados.premios.forEach((itens, i) => {
            const li = novo('li', i < dados.feitos ? 'feito' : ''), caixa = novo('div'); if (i === dados.feitos && !dados.coletado_hoje) li.setAttribute('aria-current', 'step');
            caixa.append(...itens.map(premio)); li.append(novo('small', '', `Dia ${i + 1}`), caixa); lista.append(li);
        });
        pegar.type = 'button'; pegar.disabled = pronto(); pegar.onclick = coletar; pe.append(aviso, pegar);
        janela.append(topo, novo('p', '', 'Anselmo guarda algo para você todo dia. Se faltar um dia, você continua de onde parou.'), lista);
        if (dados.premium) {
            const p = dados.premium, faixa = novo('p', p.coletado ? 'pd-premium feito' : 'pd-premium'), coroa = novo('img'); coroa.src = '/static/assets/loja/coroa.svg'; coroa.alt = '';
            faixa.append(coroa, document.createTextNode(p.coletado ? `Premium: ${p.gemas} Gemas de hoje recebidas` : `Premium: +${p.gemas} Gemas hoje`)); janela.append(faixa);
        }
        janela.append(pe);
    }

    async function coletar() {
        if (ocupado) return;
        ocupado = true; let erro = '';
        try { await pedir('coletar'); window.AudioManager?.tocarSFX?.('som_moeda'); window.carregarMeuPerfil?.(); } catch (e) { erro = e.message; }
        ocupado = false; desenhar(erro);
    }

    function abrir() {
        if (!janela) {
            janela = novo('dialog'); janela.id = 'presente-dia'; janela.setAttribute('aria-labelledby', 'pd-titulo');
            janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); });
            document.body.appendChild(janela);
        }
        localStorage.setItem('eldora_presente_visto', hoje()); desenhar();
        if (!janela.open) janela.showModal();
    }

    // abre sozinho uma vez por dia, com o mapa pronto e nada na frente
    const livre = () => {
        const carga = el('tela-carregamento'), fala = el('rpg-dialogo-container'), cena = window.jogoEldora?.scene?.getScenes?.(true)[0];
        return (!carga || carga.style.display === 'none') && !el('cena-fundo') && !(fala && fala.style.display === 'block') && !document.querySelector('dialog[open]')
            && !document.body.classList.contains('combate-aberto') && !document.body.classList.contains('ui-modal-aberta') && !cena?.isDead && !window.EldoraCenas?.vaiAbrir();
    };

    let dia = '';
    async function conferir() {
        if (dia === hoje() || !localStorage.getItem('jogadorEldoraID')) return;
        dia = hoje();
        try { await pedir('ver'); } catch (e) { dia = ''; return; } // sem rede, tenta de novo quando a pessoa voltar ao jogo
        if (pronto() || visto()) return;
        const espera = setInterval(() => { if (pronto() || visto()) clearInterval(espera); else if (livre()) { clearInterval(espera); abrir(); } }, 1500);
    }
    window.addEventListener('load', () => setTimeout(conferir, 3000));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); }); // virou o dia com o jogo aberto
})();
