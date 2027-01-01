// Tela da Torre. Só mostra o que /api/torre/painel devolve e envia os pedidos: as regras ficam em modules/torre.py.
// A luta é a da caça (combate.js), que chama Torre.aoTerminar no fim.
(function () {
    'use strict';
    const meuId = () => localStorage.getItem('jogadorEldoraID') || '';
    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = n => Number(n || 0).toLocaleString('pt-BR');
    const premio = p => `${num(p.xp)} XP e ${num(p.gold)} de ouro`;
    let dados = null, modo = 'solo', ocupado = false, resumo = null, aviso = '', escolhendo = false;

    const CSS = `
#torre-tela{position:fixed;inset:0;z-index:100040;background:radial-gradient(ellipse at 50% 0,#2b3350,#0a0d17 62%);overflow-y:auto;-webkit-overflow-scrolling:touch;color:#e7e9f2;font-family:inherit}
#torre-tela .to-caixa{width:min(100%,460px);margin:0 auto;box-sizing:border-box;padding:14px 12px 32px}
#torre-tela .to-topo{display:flex;align-items:center;gap:8px;margin-bottom:10px}
#torre-tela h2{flex:1;margin:0 0 0 40px;text-align:center;font-family:'Cinzel',serif;font-size:20px;letter-spacing:2px;color:#e9c46a}
#torre-tela button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
#torre-tela button:disabled{opacity:.5;cursor:default}
#torre-tela button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#torre-tela .to-fechar{width:44px;height:44px;border-radius:50%;border:1px solid #e9c46a80;background:#10141f;color:#e9c46a;font-size:18px}
#torre-tela .to-abas{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
#torre-tela .to-abas button{min-height:46px;border-radius:10px;border:1px solid #3b455f;background:#161b29;font-weight:800}
#torre-tela .to-abas button[aria-pressed=true]{border-color:#e9c46a;background:#3a3016;color:#f6dc94}
#torre-tela section{background:#131827;border:1px solid #333d56;border-radius:14px;padding:12px;margin-bottom:12px}
#torre-tela h3{margin:0 0 8px;font-size:13px;color:#a9b4cf}
#torre-tela p{margin:0 0 8px;font-size:13.5px;line-height:1.45;color:#c3cadb}
#torre-tela p:last-child{margin-bottom:0}
#torre-tela .to-aviso{border-color:#e9c46a;background:#2b2412}
#torre-tela .to-aviso p{color:#f6e3b0}
#torre-tela .to-monstro{display:flex;gap:12px;align-items:center;margin-bottom:10px}
#torre-tela .to-monstro img{width:112px;height:112px;flex:none;object-fit:contain;border-radius:12px;background:#0b0f1a}
#torre-tela .to-monstro strong{display:block;font-size:17px;color:#fff;margin-bottom:6px;overflow-wrap:anywhere}
#torre-tela .to-monstro.chefe strong{color:#ff9d8a}
#torre-tela .to-andar{font-family:'Cinzel',serif;color:#e9c46a;font-size:15px}
#torre-tela .to-nums{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px;font-variant-numeric:tabular-nums}
#torre-tela .to-barra{height:10px;border-radius:6px;background:#0b0f1a;overflow:hidden;margin:3px 0 8px}
#torre-tela .to-barra i{display:block;height:100%}
#torre-tela .to-principal{width:100%;min-height:52px;border-radius:12px;border:0;background:#c9962f;color:#1a1304!important;font-weight:900;font-size:16px}
#torre-tela .to-bonus{display:grid;gap:8px}
#torre-tela .to-bonus button{display:flex;gap:12px;align-items:center;text-align:left;min-height:58px;padding:8px 12px;border-radius:12px;border:1px solid #55617f;background:#1b2234;width:100%}
#torre-tela .to-bonus b{display:block;color:#f6dc94}
#torre-tela .to-bonus span{font-size:13px;color:#c3cadb}
#torre-tela .to-bonus i{font-style:normal;font-size:24px}
#torre-tela .to-inicios{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
#torre-tela .to-inicios button,#torre-tela .to-segundo{min-height:46px;border-radius:10px;border:1px solid #55617f;background:#1b2234;font-weight:800}
#torre-tela .to-segundo{width:100%;margin-bottom:12px;font-weight:600}
#torre-tela ol{margin:0;padding:0;list-style:none;font-size:13.5px}
#torre-tela li{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #ffffff12}
#torre-tela li span:nth-child(2){flex:1;overflow-wrap:anywhere}
#torre-tela small{color:#a9b4cf}
#torre-tela summary{min-height:32px;cursor:pointer;font-weight:700;color:#a9b4cf;font-size:13px}`;

    async function pedir(acao, extra) {
        const tipo = { 'Content-Type': 'application/json' };
        const r = await fetch(`/api/torre/${acao}`, {
            method: 'POST', credentials: 'same-origin', headers: window.portalSessionHeaders ? await window.portalSessionHeaders(tipo) : tipo,
            body: JSON.stringify({ user_id: meuId(), modo, ...extra })
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.erro) throw new Error(j.erro || 'A Torre não respondeu. Tente de novo.');
        return j;
    }

    function textoDoResumo() {
        if (!resumo) return '';
        const r = resumo, linhas = [];
        if (r.venceu) {
            linhas.push(`<b>${r.chefe ? 'Chefe do andar' : 'Andar'} ${r.andar} vencido!</b>`);
            if (r.xp) linhas.push(`${r.primeira ? 'Primeira vez' : 'Prêmio da semana'}: ${premio(r)}.`);
            if (r.recuperado) linhas.push(`Você recuperou o que tinha ficado: ${premio(r.recuperado)}.`);
            if (r.entregue) linhas.push(`Recebido: ${premio(r.entregue)}${r.entregue.itens.length ? ` e ${r.entregue.itens.map(esc).join(', ')}` : ''}.`);
            if (r.titulo) linhas.push(`Novo título: <b>${esc(r.titulo)}</b>.`);
            if (r.chefe && r.andar < dados.andares) linhas.push('O prêmio já é seu. Pode parar aqui ou arriscar mais 10 andares.');
        } else {
            linhas.push(`<b>Você caiu no andar ${r.andar}.</b>`, `Recebido: ${premio(r.entregue)}.`);
            if (r.deixado) linhas.push(`Ficou no andar ${r.deixado.andar}: ${premio(r.deixado)}. Vença esse andar para pegar.`);
        }
        return `<section class="to-aviso" role="status">${linhas.map(l => `<p>${l}</p>`).join('')}</section>`;
    }

    const barra = (nome, parte, cor) => `<small>${nome} ${Math.round(parte * 100)}%</small><div class="to-barra"><i style="width:${parte * 100}%;background:${cor}"></i></div>`;
    const inicios = m => `<div class="to-inicios">${m.inicios.map(a => `<button type="button" data-comecar="${a}">Andar ${a}</button>`).join('')}</div>`;

    function subida(m) {
        const c = m.corrida, trava = modo === 'grupo' && m.aviso;
        if (!c) {
            return `<section><h3>Começar a subida</h3>${trava ? `<p>${esc(m.aviso)}</p>` : inicios(m)}</section>`;
        }
        const mob = c.monstro;
        const acao = trava ? `<p>${esc(m.aviso)} Quando ele começar, a luta abre aqui.</p>`
            : c.opcoes.length ? `<h3>Escolha um bônus até o próximo chefe${modo === 'grupo' ? ' (vale para o grupo todo)' : ''}</h3><div class="to-bonus">${c.opcoes.map(o => `<button type="button" data-bonus="${o.id}"><i aria-hidden="true">${o.icone}</i><span><b>${esc(o.nome)}</b>${esc(o.texto)}</span></button>`).join('')}</div>`
            : '<button type="button" class="to-principal" data-lutar>Lutar</button>';
        const outro = trava ? '' : escolhendo
            ? `<section><h3>Começar de outro ponto</h3><p>Sair desta subida vale como queda: metade do baú vem com você e metade fica na Torre.</p>${inicios(m)}</section>`
            : '<button type="button" class="to-segundo" data-outro>Começar de outro ponto</button>';
        return `<section><div class="to-monstro${mob.chefe ? ' chefe' : ''}"><img src="${esc(mob.imagem)}" alt=""><div><span class="to-andar">Andar ${c.andar}${mob.chefe ? ' · Chefe' : ''}</span>
            <strong>${esc(mob.nome)}</strong><div class="to-nums"><span>Vida ${num(mob.hp)}</span><span>Ataque ${num(mob.attack)}</span><span>Defesa ${num(mob.defense)}</span></div></div></div>
            ${barra('Sua vida', c.vida, '#c0392b')}${barra('Sua mana', c.mana, '#2f74c0')}
            <p>Baú desde o último ponto salvo: <b>${premio(c.bau)}</b></p>
            ${c.bencaos.length ? `<p>Bônus: ${c.bencaos.map(b => `${b.icone} ${esc(b.texto)}`).join(' · ')}</p>` : ''}${acao}</section>${outro}`;
    }

    function desenhar() {
        const t = document.getElementById('torre-tela');
        if (!t) return;
        const topo = '<div class="to-topo"><h2>TORRE</h2><button type="button" class="to-fechar" data-fechar aria-label="Fechar a Torre">✕</button></div>';
        const recado = aviso ? `<section class="to-aviso" role="alert"><p>${esc(aviso)}</p></section>` : '';
        if (!dados) { t.innerHTML = `<div class="to-caixa">${topo}${recado || '<section><p>Abrindo a Torre…</p></section>'}</div>`; return; }
        const m = dados.modos[modo];
        t.innerHTML = `<div class="to-caixa">${topo}
            <div class="to-abas"><button type="button" data-modo="solo" aria-pressed="${modo === 'solo'}">Sozinho</button><button type="button" data-modo="grupo" aria-pressed="${modo === 'grupo'}">Grupo</button></div>
            ${recado}${textoDoResumo()}
            ${dados.nivel < dados.nivel_minimo ? `<section><p>A Torre abre no nível ${dados.nivel_minimo}.</p></section>` : subida(m)}
            <section><h3>Seu progresso</h3><p>Recorde: <b>andar ${m.recorde}</b> de ${dados.andares} · Prêmios desta semana: ${m.semana_feitos} de ${dados.andares}</p>
            ${m.deixado ? `<p>Esperando você no andar ${m.deixado.andar}: <b>${premio(m.deixado)}</b></p>` : ''}
            ${m.equipe.length ? `<p>Grupo: ${m.equipe.map(esc).join(', ')}</p>` : ''}${dados.titulos.length ? `<p>Títulos: ${dados.titulos.map(esc).join(', ')}</p>` : ''}</section>
            <section><h3>Ranking ${modo === 'solo' ? 'sozinho' : 'em grupo'}</h3>${m.ranking.length ? `<ol>${m.ranking.map((r, i) => `<li><span>${i + 1}º</span><span>${esc(r.nome)} <small>nível ${r.nivel}${r.titulo ? ` · ${esc(r.titulo)}` : ''}</small></span><b>${r.andar}</b></li>`).join('')}</ol>` : '<p>Ninguém subiu ainda.</p>'}</section>
            <section><details><summary>Como funciona</summary><p>O andar mostra o nível indicado. A cada 10 andares há um chefe, e o andar dele vira ponto salvo.</p>
            <p>O prêmio vai para o baú e chega na sua conta quando o chefe cai. Se você cair antes, leva metade; a outra metade fica no andar da queda.</p>
            <p>Entre os andares você recupera 25% da vida e da mana. Curar fora da Torre não conta. Depois do chefe, volta tudo.</p>
            <p>A primeira vez em cada andar paga mais. Depois, cada andar paga uma vez por semana, e a semana vira na segunda-feira.</p></details></section></div>`;
    }

    async function fazer(tarefa) {
        if (ocupado) return;
        ocupado = true;
        aviso = '';
        document.querySelectorAll('#torre-tela button:not([data-fechar])').forEach(b => { b.disabled = true; });
        try { await tarefa(); } catch (e) { aviso = e.message || 'Sem conexão. Tente de novo.'; }
        ocupado = false;
        desenhar();
    }
    const carregar = async () => { dados = await pedir('painel'); };

    function tocar(ev) {
        const b = ev.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if ('fechar' in d) return fechar();
        if (d.modo) { modo = d.modo; resumo = null; aviso = ''; escolhendo = false; return desenhar(); }
        if ('outro' in d) { escolhendo = true; return desenhar(); }
        if (d.comecar) return fazer(async () => {
            resumo = null;
            const r = await pedir('comecar', { andar: Number(d.comecar) });
            escolhendo = false;
            await carregar();
            if (r.abandonou && (r.abandonou.xp || r.abandonou.gold)) aviso = `Você saiu da subida anterior com ${premio(r.abandonou)}.`;
        });
        if (d.bonus) return fazer(async () => { resumo = null; await pedir('bonus', { bonus: d.bonus }); await carregar(); });
        if ('lutar' in d) return fazer(async () => {
            const r = await pedir('lutar');
            fechar();
            window.iniciarCacadaApp(r.spawn_id, { mobData: { torre: true } });
        });
    }

    function abrir() {
        if (!document.getElementById('torre-estilo')) { const s = document.createElement('style'); s.id = 'torre-estilo'; s.textContent = CSS; document.head.append(s); }
        if (!document.getElementById('torre-tela')) {
            const t = document.createElement('div');
            t.id = 'torre-tela';
            t.setAttribute('role', 'dialog');
            t.setAttribute('aria-modal', 'true');
            t.setAttribute('aria-label', 'Torre');
            t.addEventListener('click', tocar);
            document.body.append(t);
        }
        desenhar();
        return fazer(carregar);
    }
    function fechar() { document.getElementById('torre-tela')?.remove(); resumo = null; aviso = ''; escolhendo = false; }
    function aoTerminar(luta, resumos) { modo = luta.modo; resumo = resumos?.[meuId()] || null; dados = null; return abrir(); }

    window.Torre = { abrir, fechar, aoTerminar };
})();
