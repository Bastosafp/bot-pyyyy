// Esqueleto universal: prende um modelo pintado (modelos/<nome>.json + .webp, feitos por preparar_modelo.py) e dá movimento a ele.
// O personagem olha para +z. E = esquerda dele (+x), D = direita dele (-x). Altura total 2.
(function () {
  'use strict';
  const T = window.THREE, PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const PAI = { tronco: 'quadril', cabeca: 'tronco', capa: 'tronco', rabo: 'cabeca', cauda: 'quadril', cauda2: 'cauda', asaE: 'tronco', asaD: 'tronco' }; for (const s of 'ED') Object.assign(PAI, { ['braco' + s]: 'tronco', ['antebraco' + s]: 'braco' + s, ['mao' + s]: 'antebraco' + s, ['perna' + s]: 'quadril', ['canela' + s]: 'perna' + s, ['pe' + s]: 'canela' + s });
  const MEMBRO = {}; for (const s of 'ED') Object.assign(MEMBRO, { ['braco' + s]: 'antebraco' + s, ['antebraco' + s]: 'mao' + s, ['mao' + s]: 'ponta' + s, ['perna' + s]: 'canela' + s, ['canela' + s]: 'pe' + s });
  const DEDOS = ['dedo1', 'dedo2', 'dedo3', 'dedo4', 'polegar']; for (const s of 'ED') for (const d of DEDOS) { PAI[d + s] = 'mao' + s; PAI[d + 'b' + s] = d + s; MEMBRO[d + s] = d + 'b' + s; MEMBRO[d + 'b' + s] = d + 'c' + s; }

  // mão fechada de 0 (aberta) a 1 (punho no cabo da arma); fechaE e fechaD de cada movimento. Sem nada, a mão fica relaxada
  function dobrarDedos(pose, preso) {
    for (const s of 'ED') { const k = preso[s] ? 1 : pose['fecha' + s] ?? .22, l = s === 'E' ? -1 : 1; for (const d of DEDOS) { const p = d === 'polegar'; pose[d + s] = p ? [.3 * k, 0, l * .95 * k] : [0, 0, l * 1.35 * k]; pose[d + 'b' + s] = p ? [.55 * k, 0, l * .7 * k] : [0, 0, l * 1.55 * k]; } } return pose;
  }

  // fora do golpe, a arma vai baixa e ao lado do corpo. O pulso fica firme: a mão e a arma acompanham o braço, que balança menos para a lâmina não chegar ao rosto
  function carregarArma(pose) { const b = clamp(pose.bracoD[0] * .5, -.4, .3); return Object.assign(pose, { bracoD: [b + .1, 0, -.26], antebracoD: [-.3 + Math.min(0, b) * .3, 0, 0], maoD: [.05, 0, 0] }); }

  // duas adagas: o braço esquerdo carrega a dele do mesmo jeito
  function carregarPar(pose) { const b = clamp(pose.bracoE[0] * .5, -.4, .3); return Object.assign(carregarArma(pose), { bracoE: [b + .1, 0, .26], antebracoE: [-.3 + Math.min(0, b) * .3, 0, 0], maoE: [.05, 0, 0] }); }

  // cajado: o antebraço vai à frente e desfaz o balanço do braço, então o cajado fica sempre em pé ao lado do corpo
  function carregarCajado(pose) { const b = .2 + clamp(pose.bracoD[0] * .3, -.25, .25); return Object.assign(pose, { bracoD: [b, 0, -.62], antebracoD: [-Math.PI / 2 - b, 0, -.42, -.36], maoD: [0, 0, 0, -.36] }); }

  // instrumento: pendurado na frente do corpo, mão esquerda no braço dele e direita nas cordas. Na luta o golpe é um acorde: ergue a mão e bate na hora em que a magia sai
  const CORDAS = [[[-.84, .14, -.18], [-.57, 0, .65]], [[-.86, .05, .1], [-.1, 0, .18]]], ACORDE = ['atacar', 'socar', 'conjurar', 'vencer'];
  function tocar(pose, nome, t) {
    const f = t / (DURA[nome] || 1), k = ACORDE.includes(nome) ? (f < .36 ? -.5 * Math.sin(f / .36 * PI / 2) : f < .5 ? -.5 + 1.5 * (f - .36) / .14 : .5 + .5 * Math.cos((f - .5) * 20)) : ['parado', 'conversar', 'guarda'].includes(nome) ? .5 + .4 * S(t * 6) * Math.max(0, S(t * .9)) : .5, entre = (a, b) => a.map((x, i) => x + (b[i] - x) * k);
    Object.assign(pose, { bracoD: entre(CORDAS[0][0], CORDAS[1][0]), antebracoD: entre(CORDAS[0][1], CORDAS[1][1]), maoD: [0, 0, 0], fechaD: .5 }); return nome === 'acenar' ? pose : Object.assign(pose, { bracoE: [-.04, -.18, .71], antebracoE: [-1.64, 0, -.18], maoE: [0, 0, 0], fechaE: .6 });
  }

  // arco: fica na mão esquerda, em pé ao lado do corpo, com a corda para dentro; na luta vai mais à frente, para aparecer
  function carregarArco(pose, luta) { const b = luta ? -.75 : .2 + clamp((pose.bracoE || [0])[0] * .3, -.25, .25); return Object.assign(pose, { bracoE: [b, 0, .62], antebracoE: [-Math.PI / 2 - b, 0, .42, .36], maoE: [0, 0, 0, .36] }); }

  // ---------- movimentos: valem para qualquer personagem. t em segundos → { osso: [rx, ry, rz, torção em volta do próprio osso] } com braços e pernas retos para baixo em zero ----------
  const S = Math.sin, base = { bracoE: [0, 0, .2], bracoD: [0, 0, -.2], antebracoE: [-.18, 0, 0], antebracoD: [-.18, 0, 0] };
  const GOLPE = 1.15; // segundos de um golpe inteiro
  // movimentos da luta: poses-chave [momento de 0 a 1, pose]; entre uma e outra, cada osso vai suave. A posição de guarda abre e fecha todos
  const GUARDA = { quadril: [0, -.3, 0], tronco: [.12, .12, 0], cabeca: [-.08, .18, 0], bracoE: [-.8, 0, .3], antebracoE: [-1.35, 0, 0], bracoD: [-.55, 0, -.32], antebracoD: [-1.5, 0, 0], pernaE: [-.45, 0, .12], canelaE: [.55, 0, 0], peE: [-.1, 0, 0], pernaD: [.22, 0, -.16], canelaD: [.42, 0, 0], peD: [-.5, 0, 0], capa: [.12, 0, 0], fechaE: 1, fechaD: 1 };
  const DURA = { atacar: GOLPE, socar: .9, conjurar: 1.05, jogar: .7, apanhar: .5, esquivar: .55, defender: .6, vencer: .7, atirar: 1.2 };
  function chaves(f, lista) {
    let i = 1; while (i < lista.length - 1 && f > lista[i][0]) i++; const [a, de] = lista[i - 1], [b, para] = lista[i]; let k = clamp((f - a) / (b - a)); k = k * k * (3 - 2 * k);
    const r = { ...GUARDA }; for (const n of new Set([...Object.keys(de), ...Object.keys(para)])) { const x = de[n] ?? GUARDA[n] ?? [0, 0, 0], y = para[n] ?? GUARDA[n] ?? [0, 0, 0]; r[n] = typeof x === 'number' ? x + (y - x) * k : [0, 1, 2, 3].map(j => (x[j] || 0) + ((y[j] || 0) - (x[j] || 0)) * k); } return r;
  }
  const SOLTA = .55; // momento em que a flecha sai
  const MIRA = k => ({ quadril: [0, -.49, 0], tronco: [0, -.45, 0], cabeca: [0, .89, 0], bracoE: [0, -.8, 1.57], antebracoE: [0, 0, 0, 1.57], bracoD: [-1.73, .19, .3, 1.2], antebracoD: [-1.17 - .57 * k, 0, 0], puxa: k, flecha: 1, fechaD: .8 });
  const lance = (nome, ...lista) => t => chaves(clamp(t / DURA[nome]), [[0, {}], ...lista]);
  const LIVRES = ['atacar', 'trabalhar', 'mexer', 'socar', 'conjurar', 'vencer', 'caido']; // nestes a mão da arma segue o movimento; nos outros a arma fica no lugar de descanso
  const MOVIMENTOS = {
    parado: t => ({ ...base, tronco: [.012 * S(t * 2), 0, 0], cabeca: [.02 * S(t * 2 - .6), .1 * S(t * .5), .015 * S(t * .9)], bracoE: [.03 * S(t * 2), 0, .2 + .025 * S(t * 2)], bracoD: [.03 * S(t * 2), 0, -.2 - .025 * S(t * 2)], capa: [.05 + .03 * S(t * 1.3), 0, 0], rabo: [.03 * S(t * 1.5), 0, .04 * S(t * 1.1)] }),
    andar: t => { const p = t * 7.2, s = S(p), c = Math.cos(p); return { pernaE: [-s * .62, 0, 0], canelaE: [.12 + Math.max(0, c) * .85, 0, 0], peE: [-s * .1, 0, 0], pernaD: [s * .62, 0, 0], canelaD: [.12 + Math.max(0, -c) * .85, 0, 0], peD: [s * .1, 0, 0], bracoE: [s * .6, 0, .16], bracoD: [-s * .6, 0, -.16], antebracoE: [-.45 - .15 * s, 0, 0], antebracoD: [-.45 + .15 * s, 0, 0], quadril: [0, -s * .1, c * .03], tronco: [.07, s * .2, 0], cabeca: [-.04, -s * .1, -c * .02], capa: [.32 + .08 * S(p * 2), 0, .04 * s], rabo: [.18 + .1 * S(p * 2 - .8), 0, .1 * s] }; },
    correr: t => { const p = t * 11.5, s = S(p), c = Math.cos(p); return { pernaE: [-s * .9 - .12, 0, 0], canelaE: [.3 + Math.max(0, c) * 1.25, 0, 0], peE: [-s * .15, 0, 0], pernaD: [s * .9 - .12, 0, 0], canelaD: [.3 + Math.max(0, -c) * 1.25, 0, 0], peD: [s * .15, 0, 0], bracoE: [s * .95, 0, .22], bracoD: [-s * .95, 0, -.22], antebracoE: [-1.35, 0, 0], antebracoD: [-1.35, 0, 0], quadril: [0, -s * .14, 0], tronco: [.2, s * .28, 0], cabeca: [-.16, -s * .14, 0], capa: [.5 + .1 * S(p * 2), 0, .04 * s], rabo: [.25 + .1 * S(p * 2 - .8), 0, .1 * s], pula: .07 * Math.abs(s) }; },
    acenar: t => ({ ...MOVIMENTOS.parado(t), bracoE: [.25, -.65, 1.65], antebracoE: [0, 0, 1.35 + .34 * S(t * 8), .5], maoE: [0, 0, .1, .5], cabeca: [.03, 0, -.08 + .025 * S(t * 4)], tronco: [0, 0, -.03] }),
    conversar: t => ({ ...MOVIMENTOS.parado(t), bracoE: [-.35 + .1 * S(t * 2.3), 0, .28], antebracoE: [-1.15 + .28 * S(t * 3.1), 0, .15], bracoD: [-.2 + .1 * S(t * 1.9 + 1), 0, -.24], antebracoD: [-.9 + .3 * S(t * 2.7 + 2), 0, -.1], cabeca: [.05 * S(t * 3.4), .1 * S(t * 1.2), .04 * S(t * 1.7)], fala: true }),
    // com o martelo de verdade na mão: sobe devagar, desce de uma vez até a altura da bigorna e quica
    mexer: t => { const a = t * 2.1, b = .25 + .16 * S(a), l = .13 * Math.cos(a); return { ...MOVIMENTOS.parado(t), bracoD: [b, 0, -.5 + l], antebracoD: [-PI / 2 - b, 0, -.42, -.36], maoD: [.12 * Math.cos(a), 0, 0, -.36], bracoE: [-.3, 0, .2], antebracoE: [-.95 + .08 * S(a), 0, -.25], tronco: [.1 + .03 * S(a), .06 * Math.cos(a), 0], cabeca: [.12, .04 * Math.cos(a), .03 * S(a)] }; }, // a mão da colher dá voltas na panela
    martelar: t => { const p = MOVIMENTOS.trabalhar(t), f = t / 1.05 % 1, k = f < .55 ? (1 - Math.cos(f / .55 * PI)) / 2 : f < .66 ? 1 - ((f - .55) / .11) ** 2 : .1 * Math.max(0, S((f - .66) * 9.2)), d = (a, b) => a + (b - a) * k; return { ...p, bracoD: [d(-1.3, -2.15), 0, d(.4, -.2)], antebracoD: [d(-1.1, -1.25), 0, 0], maoD: [d(1.95, .1), 0, 0] }; },
    trabalhar: t => { const f = t / 1.05 % 1, k = f < .55 ? (1 - Math.cos(f / .55 * PI)) / 2 : f < .68 ? 1 - ((f - .55) / .13) ** 2 : .08 * S((f - .68) * 9.8), imp = f > .68 ? 1 - (f - .68) / .32 : 0; return { bracoD: [-.75 - 1.5 * k, 0, -.12], antebracoD: [-.55 - .95 * k, 0, 0], maoD: [-.1, 0, 0], bracoE: [-.6, 0, .1], antebracoE: [-.7, 0, -.25], tronco: [.2 - .24 * k + .05 * imp, -.18 + .3 * k, 0], cabeca: [.12 - .08 * k, .1 - .15 * k, 0], pernaE: [-.22, 0, .05], canelaE: [.25, 0, 0], pernaD: [.12, 0, -.05], canelaD: [.1, 0, 0], capa: [.1 + .1 * k, 0, 0], rabo: [.1 * k, 0, 0], bate: imp }; },
    // golpe de cima para baixo: ergue a espada acima da cabeça, desce reto num corte rápido com a passada à frente, segura embaixo e volta à guarda
    atacar: t => { const f = t / GOLPE % 1, m = (a, b) => { const k = clamp((f - a) / (b - a)); return k * k * (3 - 2 * k); }, arma = m(0, .27), corta = m(.32, .44), volta = m(.7, .99), v = (g, a, c) => (g + (a - g) * arma) + (c - a) * corta + (g - c) * volta, tres = (g, a, c) => g.map((x, i) => v(x, a[i], c[i]));
      return { quadril: [0, v(-.1, -.15, .1), 0], tronco: [v(.05, -.14, .34), v(-.05, -.12, .12), 0], cabeca: [v(0, .06, -.2), v(.15, .25, -.2), 0], bracoD: tres([-.4, 0, -.3], [-2.7, 0, -.72], [-.6, 0, .02]), antebracoD: tres([-.6, 0, 0], [-.05, 0, 0], [-.08, 0, 0]), maoD: tres([.3, 0, 0], [.7, 0, 0], [.85, 0, 0]), bracoE: [v(-.5, -1, .6), 0, .35], antebracoE: [v(-.7, -.8, -.4), 0, 0], pernaE: [v(-.3, -.35, -1.1), 0, .08], canelaE: [v(.3, .5, .95), 0, 0], pernaD: [v(.25, .2, .9), 0, -.08], canelaD: [v(.25, .3, .2), 0, 0], peE: [v(0, -.15, .15), 0, 0], peD: [v(-.45, -.45, -.6), 0, 0], capa: [v(.1, .05, .6), 0, 0], rabo: [v(0, .1, .3), 0, 0], corte: f > .32 && f < .48 }; },
    // ---- luta ----
    guarda: t => { const s = S(t * 3); return { ...GUARDA, tronco: [.12 + .025 * s, .12, 0], bracoE: [-.8 + .05 * s, 0, .3], bracoD: [-.55 + .05 * S(t * 3 - .5), 0, -.32], cabeca: [-.08 - .02 * s, .18, 0], pernaE: [-.45 - .03 * s, 0, .12], canelaE: [.55 + .05 * s, 0, 0], pernaD: [.22 - .03 * s, 0, -.16], canelaD: [.42 + .05 * s, 0, 0], capa: [.12 + .03 * s, 0, 0] }; },
    // direto de direita: gira o corpo para trás, estica o braço com a passada e volta
    socar: lance('socar', [.24, { quadril: [0, -.5, 0], tronco: [.02, -.5, 0], cabeca: [0, .55, 0], bracoD: [.55, 0, -.4], antebracoD: [-2, 0, 0], bracoE: [-1, 0, .2], pernaE: [-.25, 0, .1], canelaE: [.45, 0, 0] }], [.38, { quadril: [0, .25, 0], tronco: [.26, .5, 0], cabeca: [-.2, -.5, 0], bracoD: [-1.62, 0, .12], antebracoD: [-.06, 0, 0], bracoE: [.3, 0, .45], antebracoE: [-1.6, 0, 0], pernaE: [-.95, 0, .08], canelaE: [.85, 0, 0], pernaD: [.75, 0, -.1], canelaD: [.25, 0, 0], peD: [-.7, 0, 0], capa: [.5, 0, 0] }], [.55, { quadril: [0, .25, 0], tronco: [.26, .5, 0], cabeca: [-.2, -.5, 0], bracoD: [-1.55, 0, .1], antebracoD: [-.15, 0, 0], bracoE: [.3, 0, .45], antebracoE: [-1.6, 0, 0], pernaE: [-.95, 0, .08], canelaE: [.85, 0, 0], pernaD: [.75, 0, -.1], canelaD: [.25, 0, 0], peD: [-.7, 0, 0], capa: [.4, 0, 0] }], [1, {}]),
    // magia: ergue o braço (com o cajado, se tiver), junta a força e lança para a frente
    conjurar: lance('conjurar', [.34, { quadril: [0, -.2, 0], tronco: [-.16, -.2, 0], cabeca: [-.15, .1, 0], bracoD: [-2.35, 0, -.85], antebracoD: [-.2, 0, 0], bracoE: [-1.7, 0, .75], antebracoE: [-.6, 0, 0], pernaE: [-.2, 0, .1], canelaE: [.3, 0, 0], capa: [.3, 0, 0], fechaE: .1 }], [.5, { quadril: [0, .15, 0], tronco: [.24, .3, 0], cabeca: [-.2, -.25, 0], bracoD: [-1.45, 0, -.02], antebracoD: [-.12, 0, 0], bracoE: [-1.2, 0, .3], antebracoE: [-.25, 0, 0], pernaE: [-.75, 0, .1], canelaE: [.7, 0, 0], pernaD: [.5, 0, -.12], canelaD: [.25, 0, 0], capa: [.55, 0, 0], fechaE: .1 }], [.72, { quadril: [0, .15, 0], tronco: [.24, .3, 0], cabeca: [-.2, -.25, 0], bracoD: [-1.4, 0, -.02], antebracoD: [-.15, 0, 0], bracoE: [-1.15, 0, .3], antebracoE: [-.3, 0, 0], pernaE: [-.75, 0, .1], canelaE: [.7, 0, 0], pernaD: [.5, 0, -.12], canelaD: [.25, 0, 0], capa: [.4, 0, 0], fechaE: .1 }], [1, {}]),
    // arco: aponta de lado, puxa a corda até o rosto, segura a mira e solta. puxa = quanto a corda acompanha a mão direita; flecha = está no arco
    atirar: lance('atirar', [.2, MIRA(0)], [.42, MIRA(1)], [SOLTA, MIRA(1)], [SOLTA + .06, { ...MIRA(1), bracoD: [-1.45, .5, .1, 1.2], antebracoD: [-1.9, 0, 0], puxa: 0, flecha: 0, fechaD: .2 }], [.8, { ...MIRA(1), bracoD: [-1.3, .5, .05, 1.1], antebracoD: [-1.9, 0, 0], puxa: 0, flecha: 0, fechaD: .2 }], [1, {}]),
    // atira algo com a mão esquerda, por baixo
    jogar: lance('jogar', [.35, { quadril: [0, .25, 0], tronco: [.35, .45, 0], bracoE: [.7, 0, .3], antebracoE: [-.3, 0, 0], pernaE: [-.7, 0, .1], canelaE: [1, 0, 0] }], [.6, { quadril: [0, -.35, 0], tronco: [.05, -.5, 0], cabeca: [-.05, .4, 0], bracoE: [-1.7, 0, .2], antebracoE: [-.1, 0, 0], pernaE: [-.7, 0, .1], canelaE: [.6, 0, 0], fechaE: 0 }], [1, {}]),
    apanhar: lance('apanhar', [.22, { quadril: [0, .1, 0], tronco: [-.42, -.35, .1], cabeca: [-.3, -.35, .15], bracoE: [-.35, 0, 1], antebracoE: [-.7, 0, 0], bracoD: [.35, 0, -.9], antebracoD: [-.7, 0, 0], pernaE: [-.6, 0, .1], canelaE: [.35, 0, 0], pernaD: [.35, 0, -.2], canelaD: [.75, 0, 0], capa: [-.05, 0, 0] }], [1, {}]),
    esquivar: lance('esquivar', [.35, { quadril: [0, .2, .1], tronco: [.3, .35, -.5], cabeca: [-.1, -.1, .25], bracoE: [-1, 0, .7], pernaE: [-.9, 0, .35], canelaE: [1.25, 0, 0], pernaD: [-.35, 0, -.4], canelaD: [1, 0, 0], peD: [-.5, 0, 0], capa: [.4, 0, .15] }], [1, {}]),
    defender: lance('defender', [.2, { quadril: [0, -.1, 0], tronco: [.3, 0, 0], cabeca: [.12, 0, 0], bracoE: [-1.35, 0, -.05], antebracoE: [-1.55, 0, -.75], bracoD: [-1.35, 0, .05], antebracoD: [-1.55, 0, .75], pernaE: [-.7, 0, .15], canelaE: [.95, 0, 0], pernaD: [.05, 0, -.2], canelaD: [.8, 0, 0] }], [.6, { quadril: [0, -.1, 0], tronco: [.22, 0, 0], cabeca: [.12, 0, 0], bracoE: [-1.3, 0, -.05], antebracoE: [-1.55, 0, -.75], bracoD: [-1.3, 0, .05], antebracoD: [-1.55, 0, .75], pernaE: [-.7, 0, .15], canelaE: [.95, 0, 0], pernaD: [.05, 0, -.2], canelaD: [.8, 0, 0] }], [1, {}]),
    vencer: (t, vazia) => { const p = chaves(clamp(t / DURA.vencer), [[0, {}], [1, { quadril: [0, 0, 0], tronco: [-.08, .05, 0], cabeca: [-.2, 0, 0], bracoD: [-2.75, 0, -.8], antebracoD: [-.12, 0, 0], maoD: [1.2, 0, 0], bracoE: [.1, 0, .5], antebracoE: [-1.3, 0, 0], pernaE: [0, 0, .12], canelaE: [.03, 0, 0], peE: [0, 0, 0], pernaD: [0, 0, -.12], canelaD: [.03, 0, 0], peD: [0, 0, 0], ...vazia && { bracoD: [-2.75, 0, -.55], antebracoD: [-.5, 0, 0], maoD: [0, 0, 0] } }]]); if (t > DURA.vencer) p.bracoD[0] += .1 * S((t - DURA.vencer) * 7); return p; },
    caido: () => ({ tronco: [-.1, 0, .05], cabeca: [-.15, .35, 0], bracoE: [-.1, 0, .95], antebracoE: [-.25, 0, 0], bracoD: [.05, 0, -.8], antebracoD: [-.3, 0, 0], pernaE: [-.12, 0, .16], canelaE: [.2, 0, 0], pernaD: [.02, 0, -.22], canelaD: [.08, 0, 0] })
  };

  // ---------- luz suave de desenho e contorno escuro (no meio do rosto o contorno recua para dentro da cabeça: ali ele riscava os olhos) ----------
  const tons = new T.DataTexture(new Uint8Array([176, 172, 190, 222, 220, 228, 255, 255, 255, 255, 255, 255]), 4, 1, T.RGBFormat); tons.minFilter = tons.magFilter = T.LinearFilter; tons.needsUpdate = true;
  const espessura = { value: .0065 }, [CONTORNO, CONTORNO_PECA, CONTORNO_ARMA] = [[true, 1], [true, 0], [false, 0]].map(([skinning, rosto]) => { const m = new T.MeshBasicMaterial({ color: 0x050201, side: T.BackSide, skinning }); m.onBeforeCompile = s => { s.uniforms.espessura = espessura; s.uniforms.rosto = { value: rosto }; s.vertexShader = 'uniform float espessura, rosto;\n' + s.vertexShader.replace('#include <begin_vertex>', 'float olhos = rosto * smoothstep( .1, .2, position.z ) * smoothstep( 1.2, 1.36, position.y ) * step( position.y, 1.6 ) * step( abs( position.x ), .37 );\n vec3 transformed = position + normal * espessura * ( 1. - olhos ) - vec3( 0., 0., .09 * olhos );'); }; return m; });

  const ler = (b64, Tipo) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Tipo(u.buffer); };
  // onde os dois lados de uma folha ou pano fino se anulam, o ponto ficou sem direção e a luz pintava de preto: fica com a direção de um triângulo dele
  function acertarLuz(nor, pos, idx) {
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) {
      const i = idx[t + k] * 3; if (nor[i] ** 2 + nor[i + 1] ** 2 + nor[i + 2] ** 2 > 1e-4) continue;
      a.fromArray(pos, idx[t] * 3); b.fromArray(pos, idx[t + 1] * 3).sub(a); c.fromArray(pos, idx[t + 2] * 3).sub(a); b.cross(c).normalize(); if (b.lengthSq()) b.toArray(nor, i);
    }
    return nor;
  }
  async function carregar(nome) {
    const r = await fetch('modelos/' + nome + '.json'); if (!r.ok) throw new Error('Não consegui abrir o modelo ' + nome); const d = await r.json();
    const mapa = await new Promise((ok, no) => new T.TextureLoader().load('modelos/' + nome + '.webp' + (d.pintura ? '?v=' + d.pintura : ''), ok, undefined, () => no(new Error('Não consegui abrir a pintura de ' + nome)))); // ?v= muda junto com a pintura: sem ele, molde novo pegava pintura antiga guardada
    const geo = new T.BufferGeometry(), por = (n, v, t) => geo.setAttribute(n, new T.BufferAttribute(v, t));
    por('position', ler(d.pos, Float32Array), 3); por('normal', acertarLuz(ler(d.nor, Float32Array), geo.attributes.position.array, ler(d.idx, Uint16Array)), 3); por('uv', ler(d.uv, Float32Array), 2); if (d.osso) { por('skinIndex', ler(d.osso, Uint8Array), 4); por('skinWeight', ler(d.peso, Float32Array), 4); } geo.setIndex(new T.BufferAttribute(ler(d.idx, Uint16Array), 1));
    let geoLonge = null; if (d.idx_longe) { geoLonge = new T.BufferGeometry(); for (const a in geo.attributes) geoLonge.setAttribute(a, geo.attributes[a]); geoLonge.setIndex(new T.BufferAttribute(ler(d.idx_longe, Uint16Array), 1)); } // mesmos pontos, menos triângulos
    let geoPeito = null; if (d.pos_peito) { geoPeito = geo.clone(); geoPeito.setAttribute('position', new T.BufferAttribute(ler(d.pos_peito, Float32Array), 3)); geoPeito.setAttribute('normal', new T.BufferAttribute(acertarLuz(ler(d.nor_peito, Float32Array), geoPeito.attributes.position.array, geo.index.array), 3)); } // caimento por cima do peitoral
    mapa.flipY = false; mapa.encoding = T.sRGBEncoding; mapa.anisotropy = 4; return { olhos: d.olhos, patas: d.patas, caida: d.caida, firme: d.firme, rasteja: d.rasteja, flutua: d.flutua, ossos: d.ossos, juntas: d.juntas, soma: d.soma, cobre: d.cobre, aperta: d.aperta, tira: d.tira, sob: d.sob, emPe: d.emPe, oficio: d.oficio, toca: d.toca, par: d.par, liso: d.liso, arco: d.arco, aljava: d.aljava, roupa: Object.fromEntries(Object.entries(d.roupa || {}).map(([k, v]) => [k, ler(v, Uint16Array)])), geo, geoPeito, geoLonge, material: new T.MeshToonMaterial({ map: mapa, skinning: !!d.osso, gradientMap: tons, side: T.DoubleSide }) };
  }

  // o corpo por baixo de uma peça: a mesma malha, sem os triângulos que a peça cobre, para a roupa não atravessar o metal
  // osso 4 = rabo: cabelo comprido caído nas costas fica por fora do peitoral; só o elmo o esconde
  function semCoberto(geo, { cobre, aperta, some }) {
    const p = geo.attributes.position, i = geo.index.array, fica = [], MEIO_Z = .07, o = geo.attributes.skinIndex, solto = k => o.getX(k) === 4, acha = (areas, k) => areas.find(([a, b, c, d]) => { if (c < 1.2 && solto(k)) return false; const x = Math.abs(p.getX(k)), y = p.getY(k); return x >= a && x <= b && y >= c && y <= d; }), dentro = Uint8Array.from({ length: p.count }, (_, k) => acha(cobre, k) ? 1 : 0), novo = p.clone();
    for (let k = 0; k < p.count; k++) { const a = acha(aperta, k); if (!a) continue; const x = p.getX(k), z = p.getZ(k) - MEIO_Z, f = Math.max(0, 1 - a[4] / (Math.hypot(x, z) || 1)); novo.setXYZ(k, x * f, p.getY(k) - a[5], z * f + MEIO_Z); }
    const fora = new Set(some); for (let k = 0; k < i.length; k += 3) if (!fora.has(k / 3) && !(dentro[i[k]] && dentro[i[k + 1]] && dentro[i[k + 2]])) fica.push(i[k], i[k + 1], i[k + 2]);
    const g = new T.BufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setAttribute('position', novo); g.setIndex(new T.BufferAttribute(new Uint16Array(fica), 1)); return g;
  }

  // flecha e corda: peças simples, divididas entre todos os arcos. A flecha aponta para +z e o encaixe da corda fica na origem
  const FRENTE = new T.Vector3(0, 0, 1), cor = c => new T.MeshToonMaterial({ color: new T.Color(c).convertSRGBToLinear(), gradientMap: tons, side: T.DoubleSide }), FIO = new T.CylinderGeometry(.007, .007, 1, 5).rotateX(PI / 2).translate(0, 0, .5), COR_FIO = cor(0xe9e2d0);
  const FLECHA = [[new T.CylinderGeometry(.013, .013, .72, 6).rotateX(PI / 2).translate(0, 0, .36), cor(0x9a6236)], [new T.ConeGeometry(.036, .11, 6).rotateX(PI / 2).translate(0, 0, .76), cor(0xd5dbe2)], [new T.PlaneGeometry(.1, .15).rotateX(PI / 2).translate(0, 0, .1), cor(0x4d9a3c)], [new T.PlaneGeometry(.1, .15).rotateX(PI / 2).rotateZ(PI / 2).translate(0, 0, .1), cor(0xf3efe2)]];
  const LUGAR_BOLSA = [-.06, .86, -.22];
  // frasco de poção: um perfil girado, pintado por altura. nome = 'frasco_' + cor do líquido
  function frasco(tinta) {
    const perfil = [[0, -.07], [.06, -.06], [.092, -.01], [.095, .03], [.075, .085], [.034, .12], [.03, .17], [.044, .172], [.044, .19], [.03, .192], [.03, .235], [0, .237]], g = new T.LatheGeometry(perfil.map(p => new T.Vector2(...p)), 14).rotateX(PI / 2), p = g.attributes.position, cores = [];
    const liquido = new T.Color(tinta).convertSRGBToLinear(), vidro = new T.Color(0xcfe6dc).convertSRGBToLinear(), rolha = new T.Color(0xa8713c).convertSRGBToLinear(); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), c = z < .1 ? liquido.clone().multiplyScalar(.75 + 3 * Math.max(0, z + .02)) : z < .191 ? vidro : rolha; cores.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(cores, 3)); g.computeVertexNormals(); return { geo: g, emPe: true, material: new T.MeshToonMaterial({ vertexColors: true, gradientMap: tons, side: T.DoubleSide }) };
  }
  // objetos simples na mão dos moradores: pedaços de cor lisa juntados numa malha só; z = para cima da mão
  function peca(partes) {
    const pos = [], nor = [], cores = [], g = new T.BufferGeometry(); for (const [geo, tinta] of partes) { const q = geo.index ? geo.toNonIndexed() : geo, c = new T.Color(tinta).convertSRGBToLinear(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) cores.push(c.r, c.g, c.b); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cores, 3)); return { geo: g, emPe: true, material: new T.MeshToonMaterial({ vertexColors: true, gradientMap: tons, side: T.DoubleSide }) };
  }
  const moeda = () => peca([[new T.CylinderGeometry(.075, .075, .018, 18).rotateZ(PI / 2).translate(0, 0, .1), 0xe9a91c], [new T.CylinderGeometry(.05, .05, .026, 18).rotateZ(PI / 2).translate(0, 0, .1), 0xffd964]]);
  const haste = (s, a, b, z0, z1) => { const l = Math.hypot(b - a, z1 - z0); return new T.BoxGeometry(.026, .026, l).rotateY(Math.atan2(b - a, z1 - z0)).translate(s * (a + b) / 2, 0, (z0 + z1) / 2); };
  const tenaz = () => peca([...[1, -1].flatMap(s => [[haste(1, s * .03, s * -.012, -.2, .2), 0x3b3f46], [haste(1, s * .012, s * .05, .2, .3), 0x3b3f46], [haste(1, s * .05, s * .046, .3, .44), 0x3b3f46]]), [new T.CylinderGeometry(.028, .028, .05, 10).translate(0, 0, .2), 0x6a6f78], [new T.BoxGeometry(.085, .075, .2).translate(0, 0, .46), 0xff7a1a], [new T.BoxGeometry(.06, .09, .14).translate(0, 0, .47), 0xffc23d]]);
  const rolo = (r, l, z, tinta) => [new T.CylinderGeometry(r, r, l, 12).rotateX(PI / 2).translate(0, 0, z), tinta], pergaminho = () => peca([rolo(.05, .36, .04, 0xe8d3a0), rolo(.032, .372, .04, 0xa9854e), rolo(.054, .03, .15, 0xb03a2e), [new T.CylinderGeometry(.03, .03, .03, 12).translate(0, .05, .15), 0xd8261c]]);
  const tesoura = () => peca([1, -1].flatMap(s => [[haste(1, s * .045, s * -.01, .02, .16), 0xd9a02a], [new T.TorusGeometry(.042, .013, 6, 14).rotateX(PI / 2).translate(s * .05, 0, -.02), 0xe3b23c], [new T.ConeGeometry(.026, .24, 4).rotateX(PI / 2).translate(s * -.022, 0, .28), 0xf2cf6a]]).concat([[new T.SphereGeometry(.02, 8, 6).translate(0, 0, .16), 0x7a3bb0]]));
  const machado = (cabo = 0x8a5a30, ferro = 0xa9b2bd) => { const f = new T.Shape([[-.05, -.045], [.04, -.045], [.17, -.15], [.215, -.06], [.215, .06], [.17, .15], [.04, .045], [-.05, .045]].map(p => new T.Vector2(...p))); return peca([rolo(.022, .92, .04, cabo), rolo(.03, .05, -.4, 0x5b3a20), [new T.ExtrudeGeometry(f, { depth: .034, bevelEnabled: false }).translate(0, 0, -.017).rotateX(PI / 2).rotateZ(PI).translate(0, 0, .42), ferro]]); };
  const picareta = () => peca([rolo(.026, .95, .02, 0x7a5230), rolo(.05, .1, .44, 0x4b4f57), ...[1, -1].flatMap(s => [[new T.CylinderGeometry(.03, .042, .2, 6).rotateZ(-s * 1.45).translate(s * .1, 0, .45), 0x868d97], [new T.ConeGeometry(.031, .24, 6).rotateZ(-s * 1.57).rotateY(s * .42).translate(s * .29, 0, .405), 0xa3abb5]])]);
  // cesta de ervas: a alça passa pela mão e a cesta pende embaixo dela
  const cesta = () => peca([[new T.TorusGeometry(.17, .014, 6, 16, PI).rotateX(PI / 2).translate(0, 0, -.17), 0x8a5f2e], [new T.CylinderGeometry(.19, .14, .17, 14).rotateX(PI / 2).translate(0, 0, -.25), 0xb9813f], [new T.TorusGeometry(.19, .02, 6, 18).translate(0, 0, -.165), 0x93622c], [new T.TorusGeometry(.168, .012, 6, 18).translate(0, 0, -.25), 0x8f6030],
    ...[[.08, .05, 0x4f8a35], [-.07, .07, 0x6aa53f], [.01, -.08, 0x3f7a33], [-.1, -.04, 0x5b9440], [.1, -.06, 0x74ad4a]].map(([x, y, c]) => [new T.IcosahedronGeometry(.07, 0).translate(x, y, -.135), c]), ...[[.05, .1, .1], [-.02, .12, -.1], [-.11, .03, -.2], [.12, .01, .22]].flatMap(([x, y, a]) => [[new T.CylinderGeometry(.007, .007, .16, 4).rotateX(PI / 2).rotateY(a).translate(x, y, -.05), 0x4f8a35], [new T.ConeGeometry(.024, .11, 5).rotateX(PI / 2).rotateY(a).translate(x + a * .08, y, .03), 0x8a5fd0]]), [new T.SphereGeometry(.03, 7, 5).translate(.03, -.12, -.08), 0xe58ab0], [new T.SphereGeometry(.026, 7, 5).translate(-.05, -.11, -.08), 0xf2d36a]]);
  const colher = () => peca([rolo(.02, .86, -.06, 0x8a5a30), [new T.SphereGeometry(.062, 10, 8).scale(1, 1, .8).translate(0, 0, .4), 0x6e4322]]);
  // caldeirão da Bruxa das Poções: panela de ferro em três pés, sobre a brasa. Fica de pé no chão (y para cima)
  const caldeirao = () => peca([[new T.LatheGeometry([[0, .12], [.22, .14], [.38, .27], [.43, .42], [.38, .56], [.37, .6], [.44, .63], [.44, .68], [.36, .68], [.35, .6]].map(p => new T.Vector2(...p)), 20), 0x4a4550], [new T.CylinderGeometry(.36, .36, .02, 20).translate(0, .62, 0), 0xa63cf0], [new T.TorusGeometry(.425, .02, 6, 24).rotateX(PI / 2).translate(0, .46, 0), 0xc08a35],
    ...[0, 2.1, 4.2].map(a => [new T.ConeGeometry(.07, .3, 6).rotateX(PI).translate(Math.sin(a) * .28, .13, Math.cos(a) * .28), 0x35313b]), ...[1, -1].map(s => [new T.TorusGeometry(.075, .018, 6, 14).translate(s * .46, .48, 0), 0xc08a35]), [new T.TorusGeometry(.085, .028, 6, 14, 4.2).rotateZ(1).translate(0, .36, .415), 0xe8b64a],
    ...[.5, 1.7, 2.9, 4.1, 5.3].map((a, i) => [new T.CylinderGeometry(.045, .05, .42, 7).rotateZ(PI / 2).rotateY(a).translate(Math.cos(a) * .24, .05, -Math.sin(a) * .24), i % 2 ? 0x6b4526 : 0x7d5230]), [new T.SphereGeometry(.17, 8, 6).scale(1, .5, 1).translate(0, .06, 0), 0xff8a2a]]);
  const novaFlecha = () => { const g = new T.Group(); for (const [geo, m] of FLECHA) g.add(new T.Mesh(geo, m)); return g; };

  // cada uso do mesmo modelo ganha seu próprio esqueleto; malha e pintura são divididas entre todos
  function criar(modelo) {
    const { ossos: nomes, juntas, soma = {} } = modelo, grupo = new T.Group(), J = n => new T.Vector3(...juntas[n]), bones = nomes.map(n => { const b = new T.Bone(); b.name = n; return b; }), O = Object.fromEntries(nomes.map((n, i) => [n, bones[i]]));
    const repouso = {}, preso = {}, giroMundo = {}, baixo = new T.Vector3(0, -1, 0), solta = [];
    // o modelo vem em pose A: cada osso de braço e perna nasce girado para a direção em que foi desenhado, e zero passa a ser "reto para baixo"
    for (const n of nomes) {
      const pai = PAI[n], gp = pai ? giroMundo[pai] : new T.Quaternion(), g = MEMBRO[n] ? new T.Quaternion().setFromUnitVectors(baixo, J(MEMBRO[n]).sub(J(n)).normalize()) : /^pe/.test(n) ? new T.Quaternion() : gp.clone(); giroMundo[n] = g;
      O[n].position.copy(pai ? J(n).sub(J(pai)).applyQuaternion(gp.clone().invert()) : J(n)); O[n].quaternion.copy(gp.clone().invert()).multiply(g); if (/^(dedo|polegar)/.test(n)) repouso[n] = O[n].quaternion.clone(); (pai ? O[pai] : grupo).add(O[n]); if (/^pe/.test(n)) solta.push(O[n]);
    }
    grupo.updateMatrixWorld(true); const esq = new T.Skeleton(bones), corpo = new T.SkinnedMesh(modelo.geo, modelo.material), contorno = new T.SkinnedMesh(modelo.geo, modelo.liso ? CONTORNO_PECA : CONTORNO); // liso = cabeça careca: o recuo do contorno no rosto virava risco na testa
     for (const m of [corpo, contorno]) { m.bind(esq, new T.Matrix4()); m.frustumCulled = false; grupo.add(m); }
    const e = new T.Euler(), q = new T.Quaternion(), qt = new T.Quaternion(), eixo = new T.Vector3(0, 1, 0), p = new T.Vector3(), alturaPe = juntas.peE[1]; let relogio = Math.random() * 3, voo = relogio, atual = null;
    function chao() { // o pé mais baixo fica sempre no chão, qualquer que seja o tamanho das pernas
      if (modelo.flutua) { O.quadril.position.y = juntas.quadril[1] + .2 + .07 * Math.sin(voo * 2.2); return; }
      grupo.updateMatrixWorld(true); let y = Infinity; for (const b of solta) y = Math.min(y, grupo.worldToLocal(b.getWorldPosition(p)).y); O.quadril.position.y += alturaPe - y;
    }
    function mover(nome, dt, direto) { // cada osso persegue a pose do movimento, então a troca entre movimentos é suave
      if (nome !== atual) { atual = nome; if (DURA[nome]) relogio = 0; } // o golpe sempre começa do começo
      relogio += dt; voo += dt; if (preso.D) preso.D.visible = (nome !== 'trabalhar' || !!preso.D.oficio) && nome !== 'caido'; if (preso.E) preso.E.visible = nome !== 'trabalhar' && nome !== 'caido' && nome !== 'acenar'; // ali o braço bate martelo: a arma fica guardada; quem cai larga a arma
      const cru = MOVIMENTOS[nome === 'trabalhar' && preso.D && preso.D.oficio ? 'martelar' : nome](direto === undefined ? relogio : direto, !preso.D), instrumento = preso.D && preso.D.toca && preso.D.visible, pose = dobrarDedos(instrumento ? tocar(cru, nome, direto === undefined ? relogio : direto) : preso.D && !LIVRES.includes(nome) ? (preso.D.emPe ? carregarCajado : preso.E ? carregarPar : carregarArma)(cru) : preso.E && preso.E.corda && preso.E.visible && nome !== 'atirar' ? carregarArco(cru, DURA[nome] || nome === 'guarda') : cru, instrumento ? {} : preso), k = direto === undefined ? 1 - Math.exp(-dt * (DURA[nome] || nome === 'trabalhar' ? 30 : 14)) : 1;
      if (preso.D && preso.E && !preso.E.escudo && nome === 'atacar') pose.maoE = [.9, 0, 0]; // a segunda adaga não sobe na frente do rosto
      if (pecas.cabeca && nome === 'acenar') pose.antebracoE[2] -= .3; if (pecas.cabeca && nome === 'trabalhar') { pose.bracoD[2] -= .55; pose.antebracoD[2] -= .8; } // o elmo é mais largo que a cabeça: a mão passa mais aberta
      if (O.cauda) { const b = nome === 'andar' ? .3 : .17; pose.cauda = [0, b * Math.sin(voo * 2.2), 0]; pose.cauda2 = [0, b * 1.4 * Math.sin(voo * 2.2 - .9), 0]; }
      if (O.asaE) { const forte = DURA[nome] ? .5 : nome === 'guarda' ? .22 : .1, a = .08 + forte * Math.sin(voo * (DURA[nome] ? 12 : nome === 'guarda' ? 4 : 2)); pose.asaE = [0, forte * .5, a]; pose.asaD = [0, -forte * .5, -a]; }
      for (const n of nomes) { const [rx, ry, rz, tor = 0] = pose[n] || [0, 0, 0], [sx, sy, sz] = soma[n] || [0, 0, 0]; q.setFromEuler(e.set(rx + sx, ry + sy, rz + sz)); if (tor) q.multiply(qt.setFromAxisAngle(eixo, tor)); if (repouso[n]) q.premultiply(repouso[n]); O[n].quaternion.slerp(q, k); } chao(); O.quadril.position.y += pose.pula || 0; if (preso.E && preso.E.corda) preso.E.corda(pose); return pose;
    }
    // equipamento: a peça usa os mesmos ossos do corpo, uma em cada lugar ('peito', 'cabeca'...). vestir(lugar, null) tira
    const pecas = {}; let coberto = null;
    function vestir(lugar, m) {
      if (pecas[lugar]) { grupo.remove(...pecas[lugar].malhas); delete pecas[lugar]; }
      if (m) pecas[lugar] = { modelo: m, malhas: (m.semContorno ? [m.material] : [m.material, CONTORNO_PECA]).map(mat => { const o = new T.SkinnedMesh(m.geo, mat); o.bind(esq, new T.Matrix4()); o.frustumCulled = false; grupo.add(o); return o; }) };
      for (const p of Object.values(pecas)) if (p.modelo.geoPeito) for (const o of p.malhas) o.geometry = pecas.peito ? p.modelo.geoPeito : p.modelo.geo;
      for (const p of Object.values(pecas)) for (const o of p.malhas) o.visible = !pecas[p.modelo.sob]; // o anel some debaixo da luva e o brinco debaixo do elmo
      if (coberto) coberto.dispose(); const l = Object.values(pecas).map(p => p.modelo); coberto = l.length ? semCoberto(modelo.geo, { cobre: l.flatMap(p => p.cobre), aperta: l.flatMap(p => p.aperta), some: l.flatMap(p => p.tira ? [...modelo.roupa[p.tira]] : []) }) : null; corpo.geometry = contorno.geometry = coberto || modelo.geo;
    }
    // arma na mão: a mão fecha e a arma (modelo de carregar) fica presa na palma, com o cabo ao longo do eixo z dela. segurar(null) solta
    function segurar(arma, s = arma && arma.arco ? 'E' : 'D') {
      for (const l of 'ED') { if (preso[l]) preso[l].parent.remove(preso[l]); preso[l] = null; } costas(null); if (!arma) return;
      for (const l of arma.par ? 'DE' : s) prender(arma, l); if (arma.escudo) { prender(arma.escudo, 'E'); preso.E.escudo = true; } costas(arma.aljava);
    }
    function prender(arma, s) {
      const m = 'mao' + s, objeto = preso[s] = new T.Group(); objeto.emPe = arma.emPe; objeto.oficio = arma.oficio; if (arma.emPe) objeto.rotation.z = Math.PI / 2; objeto.add(new T.Mesh(arma.geo, arma.material), new T.Mesh(arma.geo, CONTORNO_ARMA)); objeto.position.copy(J('palma' + s).sub(J(m)).applyQuaternion(giroMundo[m].clone().invert())); if (arma.toca) { objeto.toca = true; objeto.position.set(-.08, .78, .28).sub(J('tronco')); objeto.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(.42, -.91, 0).normalize(), new T.Vector3(.91, .42, 0).normalize())); O.tronco.add(objeto); } else O[m].add(objeto); if (arma.arco) objeto.corda = encordoar(objeto, arma.arco);
    }
    // aljava: inclinada nas costas, com as flechas saindo por cima do ombro direito
    let bolsa = null;
    function costas(m) {
      if (bolsa) O.tronco.remove(bolsa); bolsa = null; if (!m) return;
      bolsa = new T.Group(); bolsa.add(new T.Mesh(m.geo, m.material), new T.Mesh(m.geo, CONTORNO_ARMA)); bolsa.position.set(...LUGAR_BOLSA).sub(J('tronco')); bolsa.rotation.set(-.12, 0, .5); O.tronco.add(bolsa);
    }
    // a corda são duas linhas das pontas do arco até o meio; no tiro, o meio vai para a mão direita. A flecha encosta nela e aponta para o punho
    function encordoar(arco, [y, pe, topo]) {
      const meio = new T.Vector3(), palma = J('palmaD').sub(J('maoD')).applyQuaternion(giroMundo.maoD.clone().invert()), pontas = [pe, topo].map(z => new T.Vector3(0, y, z)), fios = pontas.map(() => new T.Mesh(FIO, COR_FIO)), flecha = novaFlecha(); arco.add(...fios, flecha);
      return pose => {
        meio.set(0, y, (pe + topo) / 2); if (pose.puxa > 0) { grupo.updateMatrixWorld(true); meio.lerp(arco.worldToLocal(O.maoD.localToWorld(p.copy(palma))), pose.puxa); }
        fios.forEach((f, i) => { f.position.copy(meio); f.quaternion.setFromUnitVectors(FRENTE, p.copy(pontas[i]).sub(meio).normalize()); f.scale.set(1, 1, pontas[i].distanceTo(meio)); });
        flecha.visible = pose.flecha > .5; flecha.position.copy(meio); flecha.quaternion.setFromUnitVectors(FRENTE, p.set(0, 0, .03).sub(meio).normalize());
      };
    }
    return { grupo, preso, ossos: O, corpo, contorno, mover, recomecar() { atual = null; }, vestir, segurar, soltar() { esq.dispose(); } };
  }

  window.Esqueleto = { carregar, criar, frasco, moeda, tenaz, pergaminho, tesoura, machado, picareta, cesta, colher, caldeirao, novaFlecha, SOLTA, MOVIMENTOS, GOLPE, DURA, espessura };
})();
