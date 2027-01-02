// Baú da família: um só por conta, aberto no quarto em cima da Taverna. O servidor confere tudo; aqui só mostra e pede.
(function () {
    'use strict';

    const CSS = `
#bau-familia{width:min(560px,calc(100vw - 20px));max-width:none;height:min(720px,calc(100dvh - 24px));padding:0;box-sizing:border-box;border:2px solid #b98a3c;border-radius:14px;color:#f7eedb;background:#181311;box-shadow:0 14px 44px rgba(0,0,0,.65);font:400 15px/1.45 'Segoe UI',Arial,sans-serif;overflow:hidden}
#bau-familia[open]{display:flex;flex-direction:column}
#bau-familia::backdrop{background:rgba(3,5,10,.68)}
#bau-familia header{display:flex;align-items:center;gap:10px;padding:14px 16px 8px;background:none;border:0}
#bau-familia h2{flex:1;margin:0;color:#f3d38a;font:700 20px/1.2 Cinzel,Georgia,serif}
#bau-familia button{font:700 15px/1.2 Cinzel,Georgia,serif;border:0;border-radius:8px;min-height:46px;padding:10px 16px;color:#23150a;background:linear-gradient(#f3d38a,#d9a94a);cursor:pointer;touch-action:manipulation}
#bau-familia button:disabled{opacity:.5;cursor:default}
#bau-familia button:focus-visible,#bau-familia input:focus-visible{outline:3px solid #fff;outline-offset:2px}
#bau-familia .bau-fechar{min-width:46px;padding:0;color:#f7eedb;background:#3a2c22}
#bau-familia [role=tablist]{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 16px 10px}
#bau-familia [role=tab]{color:#e6d6b4;background:#33271e;font-size:14px}
#bau-familia [role=tab][aria-selected=true]{color:#23150a;background:#e0b65c}
#bau-familia .bau-itens{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:2px 16px 12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:9px;align-content:start}
#bau-familia .bau-item{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px 8px;min-height:104px;color:#f7eedb;background:#241c17;box-shadow:inset 0 0 0 2px var(--cor);font:600 12px/1.25 'Segoe UI',Arial,sans-serif;overflow-wrap:anywhere}
#bau-familia .bau-item[aria-pressed=true]{background:#4a3520;box-shadow:inset 0 0 0 3px #ffe1a0}
#bau-familia .bau-item img{width:46px;height:46px;object-fit:contain}
#bau-familia .bau-item b{position:absolute;right:6px;top:5px;padding:1px 6px;border-radius:8px;background:#0b0908;font-size:12px}
#bau-familia .bau-vazio{grid-column:1/-1;margin:34px auto;max-width:34ch;text-align:center;color:#cfc0a2}
#bau-familia footer{padding:10px 16px calc(env(safe-area-inset-bottom,0px) + 14px);background:#211915}
#bau-familia .bau-mover{display:grid;grid-template-columns:1fr auto;gap:8px 10px;align-items:center}
#bau-familia .bau-mover strong{grid-column:1/-1}
#bau-familia .bau-qtd{display:flex;gap:6px}
#bau-familia .bau-qtd input{width:72px;min-width:0;flex:1;max-width:110px;min-height:46px;box-sizing:border-box;border:2px solid #7a5f36;border-radius:8px;background:#0f0c0a;color:#fff;font:600 17px 'Segoe UI',Arial,sans-serif;text-align:center}
#bau-familia .bau-qtd button,#bau-familia .bau-ampliar{color:#f7eedb;background:#3f3025}
#bau-familia .bau-ampliar{width:100%;font-size:14px}
#bau-familia .bau-aviso{margin:0 0 8px;color:#ffd1a8}
#bau-familia .bau-aviso:empty{display:none}
#bau-familia .bau-oferta{flex:1;overflow-y:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:10px 24px;text-align:center}
#bau-familia .bau-oferta p{margin:0;max-width:38ch}
#bau-familia .bau-oferta svg{width:150px;height:auto}
#bau-familia .bau-preco{font:700 22px Cinzel,Georgia,serif;color:#f3d38a}`;
    const DESENHO = '<svg viewBox="0 0 150 110" aria-hidden="true"><path d="M12 52c0-30 18-42 63-42s63 12 63 42z" fill="#a86a3a"/><path d="M12 54h126v46H12z" fill="#8a5230"/><path d="M12 50h126v8H12z" fill="#5b3419"/><path d="M26 18h12v82H26zM112 18h12v82h-12z" fill="#d9ab4a"/><path d="M62 44h26v30H62z" fill="#f0cf78"/><path d="M73 54h4v11h-4z" fill="#2a1b10"/></svg>';

    let janela, bau, lado = 'itens', escolhido = null, ocupado = false;
    const $ = (s) => janela.querySelector(s);
    const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const botao = (texto, fn, classe) => { const b = novo('button', classe, texto); b.type = 'button'; b.onclick = fn; return b; };

    function montar() {
        document.head.appendChild(Object.assign(novo('style'), { textContent: CSS }));
        janela = novo('dialog'); janela.id = 'bau-familia'; janela.setAttribute('aria-labelledby', 'bau-titulo');
        janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); });
        document.body.appendChild(janela);
    }

    async function pedir(acao, dados = {}) {
        if (ocupado) return false;
        ocupado = true; janela.setAttribute('aria-busy', 'true');
        let erro = '';
        try {
            const headers = await window.portalSessionHeaders({ 'Content-Type': 'application/json' });
            const r = await fetch('/api/bau/' + acao, { method: 'POST', headers, body: JSON.stringify({ user_id: localStorage.getItem('jogadorEldoraID'), ...dados }) });
            const d = await r.json();
            if (!d.sucesso) throw new Error(d.erro);
            bau = d.bau;
        } catch (e) { erro = e.message || 'O baú não abriu. Tente novamente.'; }
        ocupado = false; janela.removeAttribute('aria-busy');
        if (!erro && acao !== 'ver') window.carregarMeuPerfil?.(); // mochila e gemas da tela
        desenhar(erro);
        return !erro;
    }

    function desenhar(erro = '') {
        const rolagem = $('.bau-itens')?.scrollTop || 0;
        janela.replaceChildren();
        const topo = novo('header'), titulo = novo('h2', '', 'Baú da família'), x = botao('✕', () => janela.close(), 'bau-fechar');
        titulo.id = 'bau-titulo'; x.setAttribute('aria-label', 'Fechar'); topo.append(titulo, x); janela.append(topo);
        const aviso = novo('p', 'bau-aviso', erro); aviso.setAttribute('role', 'status');
        if (!bau) { const p = novo('div', 'bau-oferta'); p.append(novo('p', '', erro || 'Abrindo…')); janela.append(p); return; }
        if (!bau.nivel) { oferta(aviso); return; }
        const abas = novo('div'); abas.setAttribute('role', 'tablist');
        for (const [id, texto] of [['itens', `No baú · ${bau.itens.length}/${bau.espacos}`], ['mochila', `Na mochila · ${bau.mochila.length}`]]) {
            const b = botao(texto, () => { lado = id; escolhido = null; desenhar(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(lado === id)); abas.append(b);
        }
        const lista = novo('div', 'bau-itens');
        if (!bau[lado].length) lista.append(novo('p', 'bau-vazio', lado === 'itens' ? 'O baú está vazio. Abra "Na mochila" e escolha o que guardar. Todos os seus heróis podem pegar.' : 'Nada para guardar. Peças equipadas e itens sem troca ficam com o herói.'));
        for (const item of bau[lado]) {
            const b = botao('', () => { escolhido = escolhido === item.chave ? null : item.chave; desenhar(); }, 'bau-item');
            b.style.setProperty('--cor', typeof mercadoCorRaridade === 'function' ? mercadoCorRaridade(item.raridade) : '#6b5a41'); b.setAttribute('aria-pressed', String(escolhido === item.chave));
            const img = novo('img'); img.alt = ''; if (typeof mercadoAplicarImagem === 'function') mercadoAplicarImagem(img, item);
            b.append(img, novo('span', '', item.nome + (item.refino ? ` +${item.refino}` : ''))); if (item.qtd > 1) b.append(novo('b', '', item.qtd)); lista.append(b);
        }
        const pe = novo('footer'), item = bau[lado].find(i => i.chave === escolhido); pe.append(aviso);
        if (item) pe.append(mover(item));
        else if (bau.proximo) pe.append(botao(`Ampliar para ${bau.proximo.espacos} espaços · ${bau.proximo.gemas} 💎`, comprar, 'bau-ampliar'));
        janela.append(abas, lista, pe); lista.scrollTop = rolagem;
    }

    function mover(item) {
        const acao = lado === 'itens' ? 'retirar' : 'guardar', linha = novo('div', 'bau-mover'), qtd = novo('div', 'bau-qtd'), campo = novo('input');
        campo.type = 'number'; campo.inputMode = 'numeric'; campo.min = 1; campo.max = item.qtd; campo.value = item.qtd; campo.setAttribute('aria-label', 'Quantidade');
        const soma = (n) => { campo.value = Math.min(item.qtd, Math.max(1, (parseInt(campo.value, 10) || 0) + n)); };
        if (item.qtd > 1) qtd.append(botao('−', () => soma(-1)), campo, botao('+', () => soma(1)));
        linha.append(novo('strong', '', item.nome), qtd, botao(acao === 'retirar' ? 'Retirar' : 'Guardar', async () => {
            if (await pedir(acao, { chave: item.chave, quantidade: parseInt(campo.value, 10) || 0 })) { if (!bau[lado].some(i => i.chave === item.chave)) escolhido = null; desenhar(); }
        }));
        return linha;
    }

    function oferta(aviso) {
        const c = novo('div', 'bau-oferta'), p = bau.proximo; c.innerHTML = DESENHO;
        c.append(novo('p', '', 'Um baú só para a casa toda: o que um herói seu guarda aqui, os outros podem pegar.'), novo('p', 'bau-preco', `${p.espacos} espaços · ${p.gemas} 💎`), aviso);
        c.append(botao(bau.gemas >= p.gemas ? 'Comprar o baú' : 'Conseguir Gemas', comprar), novo('p', '', `Você tem ${bau.gemas} 💎`)); janela.append(c);
    }

    async function comprar() {
        const p = bau.proximo;
        if (bau.gemas < p.gemas) { janela.close(); window.abrirLojaPremium?.(); return; }
        if (await window.confirmarEldora(`${p.espacos} espaços por ${p.gemas} Gemas?`, 'Baú da família')) pedir('comprar', { nivel: p.nivel });
    }

    window.abrirBauFamilia = function () {
        if (!janela) montar();
        bau = null; lado = 'itens'; escolhido = null; desenhar();
        if (!janela.open) janela.showModal();
        pedir('ver');
    };
})();
