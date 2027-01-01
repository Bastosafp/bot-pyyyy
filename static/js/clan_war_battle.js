// Batalha da Guerra de Clãs: 5 contra 5 na arena em 3D. O servidor decide tudo; aqui só se mostra e se envia a ação.
// O turno chega pelo socket (guerra_cla_turno); a consulta a cada 15 s é só para quem perdeu algum aviso.
(function () {
    'use strict';
    const IMG = 'https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/', CONSULTA = 15000, EU = 'guerra-sprite-eu', RIVAL = 'guerra-sprite-rival';
    const el = id => document.getElementById(id), espera = ms => new Promise(r => setTimeout(r, ms)), meuId = () => String(localStorage.getItem('jogadorEldoraID') || '');
    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), som = nome => window.AudioManager?.tocarSFX?.(nome);
    let batalha = null, nomes = {}, alvoId = '', enviando = false, aberta = false, fila = Promise.resolve(), naFila = 0, arena = null, emCena = {}, prazo = 0, relogios = [], texto = '', ligado = null;
    const vistos = new Set();

    const por = id => batalha?.combatentes.find(c => c.user_id === String(id || '')), eu = () => por(meuId()), vivo = c => !!c && c.hp_atual > 0;
    const meuLado = c => c.lado === eu()?.lado, acabou = () => batalha?.estado === 'finalizada', minhaVez = () => !acabou() && !naFila && !enviando && vivo(eu()) && batalha.turno_user_id === meuId();
    const inimigos = () => batalha.combatentes.filter(c => !meuLado(c) && vivo(c));

    function montar() {
        if (el('tela-guerra-clans')) return;
        document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/static/css/guerra_cla.css?v=1">');
        document.body.insertAdjacentHTML('beforeend', `<div id="tela-guerra-clans" role="dialog" aria-modal="true" aria-label="Batalha da Guerra de Clãs">
            <div id="guerra-topo"><div><strong id="guerra-titulo"></strong><br><span id="guerra-placar"></span></div><button type="button" id="guerra-sair" aria-label="Sair da tela da batalha">✕</button></div>
            <div class="guerra-time rival" id="guerra-rivais"></div>
            <div id="guerra-palco"><div id="guerra-aviso" role="status"></div><img id="${EU}" alt=""><img id="${RIVAL}" alt=""></div>
            <div id="guerra-log" aria-live="polite"></div>
            <div class="guerra-time" id="guerra-aliados"></div>
            <div id="guerra-botoes"><button type="button" id="guerra-atacar">⚔️ Atacar</button><button type="button" id="guerra-magias">✨ Magias</button><button type="button" id="guerra-auto" aria-pressed="false" title="Lutar no automático">🤖 Auto</button></div></div>`);
        el('guerra-sair').onclick = window.fecharBatalhaGuerraCla; el('guerra-atacar').onclick = () => agir('ataque', { alvo_id: alvoId }); el('guerra-magias').onclick = abrirMagias;
        el('guerra-auto').onclick = () => agir('automatico', { ligado: !eu()?.ausente });
        el('guerra-rivais').onclick = e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id && vivo(por(id))) { alvoId = id; desenhar(); } };
    }

    // ---------- desenho ----------
    function cartao(c) {
        const vida = Math.max(0, c.hp_atual) / Math.max(1, c.stats.max_hp), mana = Math.max(0, c.mp_atual) / Math.max(1, c.stats.max_mana), rival = !meuLado(c), classes = ['guerra-lutador', c.user_id === meuId() && 'eu', !vivo(c) && 'caiu', batalha.turno_user_id === c.user_id && 'vez', rival && minhaVez() && c.user_id === alvoId && 'alvo'].filter(Boolean).join(' ');
        const dentro = `<span class="guerra-nome">${esc(c.nome)}</span><span class="guerra-vida ${vida < .3 ? 'baixa' : ''}"><i style="transform:scaleX(${vida})"></i></span><span class="guerra-mana"><i style="transform:scaleX(${mana})"></i></span><span class="guerra-estado"><span>${vivo(c) ? Math.max(0, c.hp_atual) : 'Caiu'}</span><span>${c.atordoado ? '💫' : ''}${c.efeitos?.length ? '🛡️' : ''}${c.ausente && vivo(c) ? '🤖' : ''}</span></span>`;
        return rival ? `<button type="button" class="${classes}" data-id="${esc(c.user_id)}" aria-pressed="${c.user_id === alvoId}" aria-label="Alvo: ${esc(c.nome)}, ${Math.round(vida * 100)}% de vida" ${vivo(c) ? '' : 'disabled'}>${dentro}</button>` : `<div class="${classes}">${dentro}</div>`;
    }
    function desenhar() {
        if (!aberta || !batalha) return; const minha = minhaVez(), lados = [batalha.combatentes.filter(c => !meuLado(c)), batalha.combatentes.filter(meuLado)], conta = l => l.filter(vivo).length;
        if (!vivo(por(alvoId)) || meuLado(por(alvoId))) alvoId = inimigos().sort((a, b) => a.hp_atual - b.hp_atual)[0]?.user_id || '';
        el('guerra-titulo').textContent = `Frente ${nomes.frente || 1} · Rodada ${batalha.rodada}`; el('guerra-placar').textContent = `${nomes.meu || 'Seu clã'} ${conta(lados[1])} x ${conta(lados[0])} ${nomes.rival || 'Rival'}`;
        el('guerra-rivais').innerHTML = lados[0].map(cartao).join(''); el('guerra-aliados').innerHTML = lados[1].map(cartao).join('');
        el('guerra-log').textContent = texto || (minha ? 'Toque em um inimigo para trocar o alvo.' : 'A batalha começou.');
        el('guerra-atacar').disabled = !minha || !alvoId; el('guerra-magias').disabled = !minha; const auto = el('guerra-auto'), sozinho = !!eu()?.ausente; auto.disabled = enviando || acabou() || !vivo(eu()); auto.setAttribute('aria-pressed', sozinho); auto.textContent = sozinho ? '✋ Assumir' : '🤖 Auto';
        avisar();
    }
    function avisar() {
        if (!aberta || !batalha) return; const a = el('guerra-aviso'), s = Math.max(0, Math.ceil((prazo - performance.now()) / 1000)), minha = minhaVez(); a.hidden = acabou(); a.className = minha && !eu().ausente ? 'minha' : '';
        a.textContent = !vivo(eu()) ? '💀 Você caiu. Torça pelo seu clã!' : naFila ? 'Em luta...' : eu().ausente && batalha.turno_user_id === meuId() ? `🤖 Você joga sozinho em ${s} s` : minha ? `Sua vez! ${s} s` : `Vez de ${por(batalha.turno_user_id)?.nome || '...'} · ${s} s`;
    }

    // ---------- cena ----------
    const aparencia = c => window.Capital3D?.aparencia?.(c.skin, c.equip), foto = c => IMG + 'classes_costa/' + (window.resolverArquivoSkinGenero?.(c.skin) || 'aventureiro_m') + '.png';
    async function porEmCena(autor, alvo) {
        const novo = { ...emCena }; for (const c of [alvo, autor]) if (c) novo[meuLado(c) ? 'nosso' : 'deles'] = c.user_id;
        if (novo.nosso === emCena.nosso && novo.deles === emCena.deles) return; emCena = novo; const a = por(novo.nosso), b = por(novo.deles);
        for (const [id, c] of [[EU, a], [RIVAL, b]]) { el(id).onerror = function () { this.onerror = null; this.src = IMG + 'classes_costa/aventureiro_m.png'; }; if (!arena?.ativa()) el(id).src = foto(c); }
        if (arena?.ativa()) await arena.trocar(aparencia(a), aparencia(b)).catch(e => console.warn('[Guerra] sem o modelo 3D:', e));
    }
    async function encenar(linha) {
        const autor = por(linha.autor_sid), alvo = por(linha.alvo_sid), ataque = linha.is_attack_event, feitico = linha.tipo_skill === 'debuff', apoio = linha.tipo_skill === 'support', dano = Math.max(0, Number(linha.dano) || 0);
        if (ataque || dano || linha.caiu) await porEmCena(autor, alvo);
        const nosso = !!autor && meuLado(autor), marca = alvo && meuLado(alvo) ? EU : RIVAL, escapou = linha.esquivou || linha.defendeu;
        if (ataque && !apoio && arena?.ativa()) await arena.golpear(nosso, linha);
        for (const [id, hp] of Object.entries(linha.vidas || {})) if (por(id)) por(id).hp_atual = hp;
        texto = linha.caiu ? linha.texto : `${autor?.nome || ''}${alvo && ataque && !apoio ? ' ➜ ' + alvo.nome : ''}: ${linha.texto || ''}`; desenhar();
        if (linha.caiu) { arena?.cair(meuLado(por(linha.caiu))); return espera(900); }
        if (linha.atordoado) window.mostrarNumeroDano?.(meuLado(por(linha.atordoado)) ? EU : RIVAL, '💫 ATORDOADO');
        if (apoio) { if (ataque) { arena?.amparar(nosso); som('som_cura'); } return espera(ataque ? 800 : 350); }
        if (escapou && ataque) { arena?.reagir(marca === EU, linha.esquivou ? 'esquivar' : 'defender'); window.mostrarNumeroDano?.(marca, linha.esquivou ? 'ESQUIVOU' : 'DEFENDEU', false, linha.esquivou ? 'esquiva' : 'bloqueio'); }
        else if (dano) { arena?.reagir(marca === EU, 'apanhar', linha.critico); window.mostrarNumeroDano?.(marca, '-' + dano, !!linha.critico); som(linha.critico ? 'som_critico' : feitico ? 'som_magia' : 'som_espada'); }
        await espera(ataque || dano ? 650 : 400);
    }

    // estado do servidor: primeiro passa a cena dos golpes que ainda não foram vistos, depois vale o que ele disse
    function receber(pacote) {
        const nova = pacote?.batalha; if (!aberta || !nova || !nova.combatentes.some(c => c.user_id === meuId())) return;
        const novos = nova.log.filter(e => !vistos.has(e.acao_id)); novos.forEach(e => vistos.add(e.acao_id)); const chegou = performance.now(); naFila++; desenhar();
        fila = fila.then(async () => {
            if (!aberta) return; for (const ev of novos) for (const linha of ev.linhas) { if (!aberta) return; await encenar(linha); }
            if (batalha && nova.versao < batalha.versao) return; batalha = nova; prazo = chegou + (nova.segundos || 0) * 1000;
        }).catch(e => { console.error(e); batalha = nova; }).finally(() => { naFila--; if (!aberta) return; desenhar(); if (!naFila && acabou()) mostrarFim(); });
    }

    // ---------- ações ----------
    async function agir(rota, dados) {
        if (enviando) return; enviando = true; el('guerra-menu')?.remove(); desenhar();
        try {
            const r = await fetch('/api/clan/guerra/batalha/' + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: meuId(), ...dados }) }), d = await r.json();
            if (!d.success) { texto = '⚠️ ' + (d.error || d.erro || 'Não deu certo. Tente de novo.'); if (d.recarregar) consultar(); } else receber(d);
        } catch (e) { texto = '⚠️ Sem conexão. Tente de novo.'; } finally { enviando = false; desenhar(); }
    }
    async function consultar() {
        if (!aberta || naFila || document.hidden) return;
        try { const d = await (await fetch('/api/clan/guerra/batalha/turno/' + encodeURIComponent(meuId()), { cache: 'no-store' })).json(); if (d.success) receber(d); } catch (e) { /* sem rede agora: a próxima consulta tenta de novo */ }
    }
    function abrirMagias() {
        const p = window.perfilDadosGlobais || {}, base = p.database_skills || {}, minhas = p.skills_desbloqueadas || p.skills || {}, postas = p.skills_equipadas || p.equipped_skills || {};
        const itens = Object.values(postas).filter(id => base[id] && base[id].type !== 'passive').map(id => {
            const s = { ...base[id], ...(base[id].rarity_effects?.[minhas[id]?.rarity || 'comum'] || base[id].rarity_effects?.comum) }, custo = Number(s.mana_cost || 0), falta = Number(eu().cooldowns?.[id] || 0), motivo = falta ? `Pronta em ${falta} turno${falta > 1 ? 's' : ''}` : custo > eu().mp_atual ? 'Mana insuficiente' : '';
            return `<button type="button" class="guerra-magia" data-magia="${esc(id)}" ${motivo ? 'disabled' : ''}><img src="${IMG}sprites/skills/${esc(s.icon || 'default_skill')}.png" alt="" onerror="this.onerror=null;this.src='${IMG}sprites/skills/default_skill.png'"><span>${esc(s.display_name || id)}<small>${custo} de mana${motivo ? ' · ' + motivo : ''}</small></span></button>`; }).join('');
        el('guerra-menu')?.remove(); el('tela-guerra-clans').insertAdjacentHTML('beforeend', `<div id="guerra-menu"><div class="guerra-quadro"><h3>Magias</h3><p>Ataques vão no alvo marcado. Curas e proteções vão no seu time.</p>${itens || '<p>Nenhuma magia equipada.</p>'}<button type="button" data-fechar>Fechar</button></div></div>`);
        el('guerra-menu').onclick = e => { const m = e.target.closest('[data-magia]')?.dataset.magia; if (m) agir('skill', { alvo_id: alvoId, skill_id: m }); else if (e.target.id === 'guerra-menu' || e.target.closest('[data-fechar]')) el('guerra-menu').remove(); };
    }
    function mostrarFim() {
        if (el('guerra-fim')) return; const venci = batalha.vencedor_clan_id === eu()?.clan_id; arena?.fim(venci); if (venci) som('som_vitoria');
        el('tela-guerra-clans').insertAdjacentHTML('beforeend', `<div id="guerra-fim"><div class="guerra-quadro"><h3>${venci ? '🏆 Seu clã venceu esta frente!' : 'O rival venceu esta frente'}</h3><p>O prêmio cai na conta quando todas as frentes da guerra terminarem. Titular que não jogou nenhum turno recebe o prêmio de reserva.</p><button type="button">Voltar</button></div></div>`); el('guerra-fim').querySelector('button').onclick = window.fecharBatalhaGuerraCla;
    }

    window.abrirBatalhaGuerraCla = async function (dados) {
        const frente = dados?.minha_frente; if (!frente?.batalha?.combatentes || aberta) return;
        montar(); window.AudioManager?.desbloquearAudio?.(); aberta = true; fila = Promise.resolve(); naFila = 0; emCena = {}; texto = ''; alvoId = ''; batalha = frente.batalha; prazo = performance.now() + (batalha.segundos || 0) * 1000; vistos.clear(); batalha.log.forEach(e => vistos.add(e.acao_id));
        nomes = { frente: frente.numero, meu: dados.clan?.nome, rival: dados.adversario?.nome };
        el('tela-guerra-clans').classList.add('aberta'); document.body.classList.add('combate-aberto');
        if (window.eldoraSocket && ligado !== window.eldoraSocket) { ligado?.off('guerra_cla_turno', receber); ligado = window.eldoraSocket; ligado.on('guerra_cla_turno', receber); }
        relogios = [setInterval(avisar, 500), setInterval(consultar, CONSULTA)]; desenhar();
        fetch('/api/personagem/' + encodeURIComponent(meuId()), { cache: 'no-store' }).then(r => r.json()).then(p => { if (!p.erro) window.perfilDadosGlobais = p; }).catch(() => {}); // magias equipadas
        const a = eu(), b = por(alvoId) || batalha.combatentes.find(c => !meuLado(c)); await porEmCena(a, b);
        arena = arena || window.Coliseu3D?.criar({ tela: 'tela-guerra-clans', caixa: 'guerra-palco', topo: 'guerra-rivais', eu: EU, rival: RIVAL });
        if (aparencia(a)) { const abrindo = arena?.abrir(aparencia(a), aparencia(b)); naFila++; fila = fila.then(() => abrindo).finally(() => { naFila--; desenhar(); }); }
        if (acabou()) mostrarFim();
    };
    window.fecharBatalhaGuerraCla = function () {
        if (!aberta) return; aberta = false; relogios.forEach(clearInterval); arena?.fechar(); el('guerra-menu')?.remove(); el('guerra-fim')?.remove();
        el('tela-guerra-clans').classList.remove('aberta'); document.body.classList.remove('combate-aberto');
    };
})();
