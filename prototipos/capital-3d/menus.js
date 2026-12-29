// Balcão de cada prédio. Mostra os dados reais do jogo (dados.js); quem decide custo, sorteio e entrega continua sendo o servidor.
(function () {
  'use strict';
  const el = id => document.getElementById(id), D = () => window.DADOS;
  const CLASSES = { aventureiro: 'Aventureiro', guerreiro: 'Guerreiro', berserker: 'Berserker', cacador: 'Caçador', mago: 'Mago', bardo: 'Bardo', assassino: 'Assassino', samurai: 'Samurai', monge: 'Monge', curandeiro: 'Curandeiro', necromante: 'Necromante' };
  const OFICIOS = { ferreiro: 'Ferreiro', armeiro: 'Armeiro', alfaiate: 'Alfaiate', curtidor: 'Curtidor', joalheiro: 'Joalheiro', fundidor: 'Fundidor' };
  const RARIDADES = { comum: 'Comum', bom: 'Bom', raro: 'Raro', epico: 'Épico', lendario: 'Lendário' };
  const FREQ = { unica: 'Uma vez', diaria: 'Todo dia', semanal: 'Toda semana' }, MODO = { solo: 'Sozinho', grupo: 'Em grupo', qualquer: 'Sozinho ou em grupo' };
  const num = n => Number(n).toLocaleString('pt-BR'), tempo = s => s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h' + (s % 3600 ? ' ' + Math.round(s % 3600 / 60) + ' min' : '');
  const oficios = l => l.map(p => OFICIOS[p] || p).join(', '), ORDEM = Object.keys(CLASSES);

  function h(tag, attrs, ...filhos) {
    const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) if (v === false || v == null) continue; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v);
    e.append(...filhos.flat(9).filter(f => f != null && f !== false)); return e;
  }
  const icone = (id, classe = 'icone') => { const i = D().itens[id]; return i && i.img ? h('img', { class: classe, src: i.img, alt: '' }) : h('span', { class: classe + ' vazio', 'aria-hidden': 'true' }, (i ? i.nome : '?')[0]); };
  const material = ([id, q]) => h('li', null, icone(id), h('span', null, D().itens[id].nome), h('b', null, num(q)));
  const materiais = l => h('ul', { class: 'mats' }, l.map(material));
  const ficha = pares => h('dl', { class: 'ficha' }, pares.filter(p => p[1] != null && p[1] !== '').map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))));
  const titulo = (img, nome, sub) => h('header', { class: 'cab' }, img, h('div', null, h('h3', null, nome), sub && h('p', null, sub)));
  const aviso = (t, p) => h('div', { class: 'recado' }, h('h3', null, t), h('p', null, p));

  // cada aba: { nome, filtros?: [[chave, rótulo]], itens(filtro) → [{ img, nome, sub, abrir() → nós, acao? }], recado? }
  const ABAS = {
    forja: () => [
      { nome: 'Forjar', busca: true, filtros: ORDEM.map(c => [c, CLASSES[c]]), rotulo: 'Classe', itens: c => D().receitas.filter(r => c === 'aventureiro' ? !r.classes.length : r.classes.includes(c)).sort((a, b) => a.nivel - b.nivel).map(r => ({
        img: icone(r.item), nome: r.nome, sub: `${oficios(r.prof)} nível ${r.nivel}`, abrir: () => [
          titulo(icone(r.item, 'grande'), r.nome, r.classes.length ? 'Só para ' + r.classes.map(k => CLASSES[k]).join(', ') : 'Qualquer classe usa'), r.bloqueada && h('p', { class: 'nota' }, 'Esta receita é comprada na Loja da Guilda.'),
          h('h4', null, 'Materiais'), materiais(r.mat), h('h4', null, 'Chance de cada raridade'), h('ul', { class: 'sorte' }, D().raridades.map((k, i) => h('li', { class: k }, h('span', null, RARIDADES[k]), h('i', { style: `--v:${r.sorte[i]}%` }), h('b', null, num(r.sorte[i]) + '%')))),
          ficha([['Ofício', `${oficios(r.prof)} nível ${r.nivel}`], ['Tempo de forja', tempo(r.seg)], ['XP de ofício', num(r.xp)]])],
        acao: ['Forjar', `${r.nome} na bigorna! Aqui é só a demonstração, nada foi gasto. No jogo, a forja leva ${tempo(r.seg)} e o servidor sorteia a raridade.`] })) },
      { nome: 'Melhorar', recado: ['Melhorar equipamento', 'Escolha uma peça da sua mochila para subir o nível de refino. Precisa do seu personagem, então esta parte abre quando a cidade 3D for ligada ao jogo.'] },
      { nome: 'Desmontar', recado: ['Desmontar equipamento', 'Transforme uma peça da mochila de volta em materiais. Também precisa do seu personagem e abre na ligação com o jogo.'] }],
    refino: () => [{ nome: 'Refinar', busca: true, rotulo: 'Ofício', filtros: Object.entries(OFICIOS), itens: o => D().refinos.filter(r => r.prof.includes(o)).sort((a, b) => a.nivel - b.nivel).map(r => ({
      img: icone(r.sai[0][0]), nome: D().itens[r.sai[0][0]].nome, sub: `Nível ${r.nivel}, ${tempo(r.seg)}`, abrir: () => [titulo(icone(r.sai[0][0], 'grande'), D().itens[r.sai[0][0]].nome, r.nome), h('h4', null, 'Você entrega'), materiais(r.mat), h('h4', null, 'Você recebe'), materiais(r.sai), ficha([['Ofício', oficios(r.prof)], ['Nível', r.nivel], ['Tempo', tempo(r.seg)], ['XP de ofício', num(r.xp)]])],
      acao: ['Refinar', `Material no forno! Aqui é só a demonstração, nada foi gasto. No jogo, este refino leva ${tempo(r.seg)}.`] })) }],
    guilda: () => {
      const m = cla => () => D().missoes.filter(q => q.coletiva === cla).map(q => ({ img: h('span', { class: 'icone selo', 'aria-hidden': 'true' }, q.nivel), nome: q.nome, sub: `${FREQ[q.frequencia]}, ${MODO[q.modo].toLowerCase()}`, abrir: () => [titulo(null, q.nome, q.texto), h('h4', null, 'Objetivo'), h('p', null, q.alvo), h('h4', null, 'Recompensa'), h('ul', { class: 'premios' }, q.ganhos.map(g => h('li', null, g))), q.itens.length > 0 && materiais(q.itens), ficha([[cla ? 'Nível do clã' : 'Nível mínimo', q.nivel], ['Repete', FREQ[q.frequencia]], ['Como fazer', MODO[q.modo]]])], acao: ['Aceitar missão', `Missão “${q.nome}” anotada! Aqui é só a demonstração: ela passa a valer quando a cidade 3D for ligada ao jogo.`] }));
      return [{ nome: 'Pessoais', itens: m(false) }, { nome: 'Do clã', itens: m(true) },
        { nome: 'Loja', itens: () => D().lojaGuilda.map(i => ({ img: h('span', { class: 'icone selo', 'aria-hidden': 'true' }, i.custo), nome: i.nome, sub: `${num(i.custo)} pontos da Guilda`, abrir: () => [titulo(null, i.nome, i.texto), ficha([['Preço', num(i.custo) + ' pontos da Guilda'], ['Patente mínima', D().patentes.find(p => p[1] === i.rep)[0]], ['Reputação', num(i.rep)]])] })) },
        { nome: 'Patentes', itens: () => D().patentes.map(([n, r], i) => ({ img: h('span', { class: 'icone selo', 'aria-hidden': 'true' }, i + 1), nome: n, sub: `${num(r)} de reputação`, abrir: () => { const libera = D().lojaGuilda.filter(l => l.rep === r); return [titulo(null, n, r ? `Você chega aqui com ${num(r)} de reputação.` : 'Todo aventureiro começa aqui.'), h('h4', null, 'Libera na loja'), libera.length ? h('ul', { class: 'premios' }, libera.map(l => h('li', null, l.nome))) : h('p', null, 'Nenhum item novo nesta patente.')]; } })) }];
    },
    cla: () => [
      { nome: 'Níveis', itens: () => D().cla.niveis.map(n => ({ img: h('span', { class: 'icone selo', 'aria-hidden': 'true' }, n.nivel), nome: 'Clã nível ' + n.nivel, sub: `${n.vagas} vagas`, abrir: () => [titulo(null, 'Clã nível ' + n.nivel, `Até ${n.vagas} membros.`), h('h4', null, 'Limite na loja do clã'), materiais(n.loja), h('h4', null, 'Para o próximo nível'), n.xp ? ficha([['XP do clã', num(n.xp)], ['Ouro', num(n.ouro)]]) : h('p', null, 'Este é o nível máximo.')] })) },
      { nome: 'Cargos', itens: () => D().cla.cargos.map(([n, p]) => ({ img: h('span', { class: 'icone selo', 'aria-hidden': 'true' }, n[0]), nome: n, sub: p.length === 1 ? '1 permissão' : p.length + ' permissões', abrir: () => [titulo(null, n, p.length ? 'O que este cargo pode fazer:' : 'Participa do clã, sem permissões de comando.'), h('ul', { class: 'premios' }, p.map(x => h('li', null, x)))] })) },
      { nome: 'Fundar um clã', recado: ['Fundar um clã', () => `Custa ${num(D().cla.fundar)} de ouro. Você escolhe o nome e o brasão e vira o líder. Abre quando a cidade 3D for ligada ao seu personagem.`] },
      { nome: 'Meu clã', recado: ['Meu clã', 'Membros, convites, tesouro, loja e melhorias do seu clã aparecem aqui quando a cidade 3D for ligada ao jogo.'] }],
    mercado: () => {
      const l = gemas => () => D().vendas.filter(v => v.gemas === gemas).map(v => { const i = D().itens[v.item]; return { img: icone(v.item), nome: i.nome, sub: gemas ? `A partir de ${num(v.minimo)} gemas` : 'Preço livre', abrir: () => [titulo(icone(v.item, 'grande'), i.nome, i.texto), ficha([['Moeda', gemas ? 'Só gemas' : 'Ouro ou gemas'], ['Preço mínimo', gemas ? num(v.minimo) + ' gemas' : 'Você decide'], ['Taxa do mercado', '10% da venda']])] }; }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
      return [{ nome: 'Anúncios', recado: ['Anúncios dos jogadores', 'Aqui entram as ofertas de verdade, em ouro e em gemas, assim que a cidade 3D for ligada ao jogo.'] }, { nome: 'O que vende por ouro', busca: true, itens: l(false) }, { nome: 'O que só vende por gemas', busca: true, itens: l(true) }];
    },
    skins: () => [{ nome: 'Skins', itens: () => D().skins.slice().sort((a, b) => a.custo - b.custo).map(s => ({ img: s.img ? h('img', { class: 'icone', src: s.img, alt: '' }) : h('span', { class: 'icone vazio', 'aria-hidden': 'true' }, s.nome[0]), nome: s.nome, sub: `${num(s.custo)} fragmentos`, abrir: () => [titulo(s.img && h('img', { class: 'retrato', src: s.img, alt: '' }), s.nome, s.texto), !s.img && h('p', { class: 'nota' }, 'A imagem desta skin ainda não existe nos arquivos do jogo.'), ficha([['Preço', num(s.custo) + ' fragmentos de skin']])] })) }]
  };
  const TITULOS = { forja: 'Forja do Thorek', refino: 'Casa de Refino', guilda: 'Guilda dos Aventureiros', cla: 'Sede do Clã', mercado: 'Mercado do Aventureiro', skins: 'Loja de Skins' };

  let aberto = null; const lembrar = {}; // o filtro escolhido continua na próxima visita
  function abrir(servico, { fechou, agir }) {
    const m = el('menu'); aberto = { fechou }; m.dataset.servico = servico; m.hidden = false; el('mtitulo').textContent = TITULOS[servico]; el('mfechar').onclick = fechar;
    if (!D()) { el('mabas').textContent = ''; el('mfiltros').hidden = el('mbusca').hidden = true; el('mlista').replaceChildren(h('p', { class: 'nota' }, 'Buscando o catálogo…')); el('mdetalhe').textContent = ''; el('mfechar').focus(); carregar().then(() => aberto && m.dataset.servico === servico && montar(servico, agir), () => { el('mlista').replaceChildren(h('p', { class: 'nota' }, 'O catálogo não carregou. Feche e tente de novo.')); }); return; }
    montar(servico, agir);
  }
  function montar(servico, agir) {
    const abas = ABAS[servico]();
    const aba = a => {
      [...el('mabas').children].forEach((b, i) => b.setAttribute('aria-selected', abas[i] === a)); m.classList.remove('vendo'); m.classList.toggle('sem-lista', !!a.recado); el('mbusca').hidden = !a.busca; el('mbusca').value = ''; el('mfiltros').hidden = !a.filtros;
      if (a.recado) { el('mlista').textContent = ''; const [t, p] = a.recado; el('mdetalhe').replaceChildren(aviso(t, typeof p === 'function' ? p() : p)); return; }
      const chave = servico + a.nome; let filtro = a.filtros && (lembrar[chave] || a.filtros[servico === 'forja' ? 1 : 0][0]);
      const listar = () => {
        const termo = el('mbusca').value.trim().toLowerCase(), l = a.itens(filtro).filter(i => i.nome.toLowerCase().includes(termo)); let botoes = [];
        const ver = (i, foco) => { botoes.forEach((b, k) => b.setAttribute('aria-pressed', l[k] === i)); el('mdetalhe').replaceChildren(h('button', { class: 'voltar', onclick: () => { m.classList.remove('vendo'); botoes[l.indexOf(i)].focus(); } }, 'Voltar para a lista'), ...i.abrir().filter(Boolean), ...(i.acao ? [h('button', { class: 'acao', onclick: () => { const [, texto] = i.acao; fechar(true); agir(texto); } }, i.acao[0])] : [])); el('mdetalhe').scrollTop = 0; if (foco) { m.classList.add('vendo'); if (getComputedStyle(el('mlista')).display === 'none') el('mdetalhe').querySelector('.voltar').focus(); } };
        botoes = l.map(i => h('button', { class: 'linha', 'aria-pressed': 'false', onclick: () => ver(i, true) }, i.img, h('span', null, h('b', null, i.nome), h('small', null, i.sub))));
        el('mlista').replaceChildren(...(botoes.length ? botoes : [h('p', { class: 'nota' }, 'Nada encontrado com esse nome.')])); el('mlista').scrollTop = 0; if (l[0]) ver(l[0]); else el('mdetalhe').textContent = '';
      };
      if (a.filtros) el('mfiltros').replaceChildren(...a.filtros.map(([k, n]) => h('button', { 'aria-pressed': k === filtro, onclick: e => { filtro = lembrar[chave] = k; [...el('mfiltros').children].forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); m.classList.remove('vendo'); listar(); } }, n))), el('mfiltros').setAttribute('aria-label', a.rotulo);
      el('mbusca').oninput = listar; listar();
    };
    const m = el('menu'); el('mabas').hidden = abas.length < 2; el('mabas').replaceChildren(...abas.map(a => h('button', { role: 'tab', onclick: () => aba(a) }, a.nome))); aba(abas[0]); el('mfechar').focus({ preventScroll: true });
  }
  function fechar(calado) { if (!aberto) return; const a = aberto; aberto = null; el('menu').hidden = true; if (calado !== true) a.fechou(); }
  let pedido; // 1,3 MB: só vem depois que a cidade já abriu
  const carregar = () => pedido = pedido || new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'dados.js'; s.onload = ok; s.onerror = () => { pedido = null; erro(new Error('dados.js não carregou')); }; document.body.append(s); });
  window.Menus = { abrir, fechar, carregar, aberto: () => !!aberto };
})();
