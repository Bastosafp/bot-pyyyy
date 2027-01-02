// Monstro de quatro patas: ossos e movimentos dos modelos feitos por preparar_bicho.py (d.patas). Usa os mesmos nomes de movimento do Esqueleto, então a rua e a luta não precisam saber a diferença.
// O bicho olha para +z. f = pata da frente, t = de trás; E = esquerda dele (+x). Altura total 2.
(function () {
  'use strict';
  const T = window.THREE, S = Math.sin, PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const PAI = { peito: 'corpo', pescoco: 'peito', cabeca: 'pescoco', rabo: 'corpo', rabo2: 'rabo' }; for (const s of 'ED') for (const p of 'ft') Object.assign(PAI, { [p + 1 + s]: p === 'f' ? 'peito' : 'corpo', [p + 2 + s]: p + 1 + s, [p + 3 + s]: p + 2 + s });
  const DURA = window.Esqueleto.DURA, GOLPE = window.Esqueleto.GOLPE;

  // uma passada: vai = -1 (pata atrás) a 1 (à frente), sobe = quanto a pata sai do chão
  function pata(pose, p, s, vai, sobe, abre = 0) {
    const l = s === 'E' ? abre : -abre;
    if (p === 'f') { const a = -vai * .5 + sobe * .1, b = -sobe * .95; pose['f1' + s] = [a, 0, l]; pose['f2' + s] = [b, 0, 0]; pose['f3' + s] = [sobe * 1.15 - (a + b) * (1 - sobe), 0, 0]; }
    else { pose['t1' + s] = [-vai * .45 - sobe * .4, 0, l]; pose['t2' + s] = [vai * .08 + sobe * .85, 0, 0]; pose['t3' + s] = [vai * .25 - sobe * .35, 0, 0]; }
  }
  const passada = (u, apoio) => { u -= Math.floor(u); if (u < apoio) return [1 - 2 * u / apoio, 0]; const k = (u - apoio) / (1 - apoio); return [-Math.cos(k * PI), S(k * PI)]; };
  // agachado: as quatro patas dobram juntas; f e t de 0 a 1
  function agacha(pose, f, t = f) { for (const s of 'ED') { const l = s === 'E' ? 1 : -1; pose['f1' + s] = [.55 * f, 0, .1 * f * l]; pose['f2' + s] = [-1.05 * f, 0, 0]; pose['f3' + s] = [.5 * f, 0, 0]; pose['t1' + s] = [-.6 * t, 0, .12 * t * l]; pose['t2' + s] = [.85 * t, 0, 0]; pose['t3' + s] = [-.55 * t, 0, 0]; } return pose; }

  const GUARDA = agacha({ corpo: [0, 0, 0], peito: [.05, 0, 0], pescoco: [.3, 0, 0], cabeca: [-.28, 0, 0], rabo: [-.1, 0, 0], rabo2: [-.1, 0, 0] }, .32);
  function chaves(f, lista) { // poses-chave [momento, pose]; o que a pose não diz fica como na guarda
    let i = 1; while (i < lista.length - 1 && f > lista[i][0]) i++; const [a, de] = lista[i - 1], [b, para] = lista[i]; let k = clamp((f - a) / (b - a)); k = k * k * (3 - 2 * k);
    const r = {}; for (const n of new Set([...Object.keys(GUARDA), ...Object.keys(de), ...Object.keys(para)])) { const x = de[n] ?? GUARDA[n] ?? 0, y = para[n] ?? GUARDA[n] ?? 0; r[n] = Array.isArray(x) || Array.isArray(y) ? [0, 1, 2].map(j => (x[j] || 0) + ((y[j] || 0) - (x[j] || 0)) * k) : x + (y - x) * k; } return r;
  }
  const lance = (nome, ...lista) => t => chaves(clamp(t / DURA[nome]), [[0, {}], ...lista, [1, {}]]);
  const estica = frente => { const p = {}; for (const s of 'ED') { const l = s === 'E' ? 1 : -1; p['f1' + s] = [-1.15 * frente, 0, .1 * l]; p['f2' + s] = [-.15, 0, 0]; p['f3' + s] = [.35, 0, 0]; p['t1' + s] = [.6 * frente, 0, .05 * l]; p['t2' + s] = [-.15, 0, 0]; p['t3' + s] = [.45 * frente, 0, 0]; } return p; };
  // bote: recolhe o corpo, salta esticado, morde de cima para baixo e volta. livre = 1: as patas deixam de ser presas ao chão
  const BOTE = [[.26, { ...agacha({}, .8, .95), peito: [.1, 0, 0], pescoco: [.35, 0, 0], cabeca: [-.35, 0, 0], rabo: [.35, 0, 0], rabo2: [.2, 0, 0] }], [.4, { ...estica(1), corpo: [-.3, 0, 0], peito: [-.1, 0, 0], pescoco: [-.35, 0, 0], cabeca: [.05, 0, 0], rabo: [.3, 0, 0], rabo2: [.2, 0, 0], pula: .4, livre: 1 }], [.5, { ...agacha({}, .35, .1), corpo: [.05, 0, 0], peito: [.12, 0, 0], pescoco: [.75, .15, 0], cabeca: [.3, .25, .3], rabo: [.5, 0, 0], rabo2: [.1, 0, 0] }], [.62, { ...agacha({}, .4, .15), peito: [.1, 0, 0], pescoco: [.6, -.2, 0], cabeca: [.2, -.3, -.3], rabo: [.4, 0, 0] }]];

  const MOVIMENTOS = {
    parado: t => { const olha = S(t * .37) * S(t * .23 + 1), abana = .22 * S(t * 2.1) * (.6 + .4 * S(t * .4)), r = S(t * 1.9); return { peito: [.012 * r, 0, 0], pescoco: [.05 + .025 * r, .25 * olha, 0], cabeca: [-.03 - .02 * r, .3 * olha, .1 * S(t * .6) * olha], rabo: [0, abana, 0], rabo2: [0, abana * .8, 0] }; },
    andar: t => { const u = t * 1.25, p = {}; for (const [k, s, f] of [['t', 'E', 0], ['f', 'E', .25], ['t', 'D', .5], ['f', 'D', .75]]) pata(p, k, s, ...passada(u + f, .62)); const a = u * 2 * PI; return Object.assign(p, { corpo: [0, .05 * S(a), .03 * S(a)], peito: [0, -.07 * S(a), -.03 * S(a)], pescoco: [.16 + .05 * S(a * 2), .03 * S(a), 0], cabeca: [-.12 - .04 * S(a * 2), 0, 0], rabo: [.05, .16 * S(a), 0], rabo2: [0, .2 * S(a - .8), 0] }); },
    // galope: as de trás empurram juntas, o corpo estica no ar e encolhe
    correr: t => { const u = t * 2.1, p = {}; for (const [k, s, f] of [['t', 'E', 0], ['t', 'D', .1], ['f', 'E', .5], ['f', 'D', .6]]) { const [v, h] = passada(u + f, .36); pata(p, k, s, v * 1.45, h * .9); } const a = u * 2 * PI; return Object.assign(p, { corpo: [.13 * S(a + .4), 0, 0], peito: [-.17 * S(a + .4), 0, 0], pescoco: [.22 - .1 * S(a), 0, 0], cabeca: [-.18 + .07 * S(a), 0, 0], rabo: [.45 + .15 * S(a), 0, 0], rabo2: [.15 * S(a - .8), 0, 0], pula: .16 * Math.max(0, S(a + 2.2)), livre: 1 }); },
    guarda: t => { const s = S(t * 2.8), p = agacha({}, .32 + .04 * s); return { ...GUARDA, ...p, pescoco: [.3 + .03 * s, .08 * S(t * 1.1), 0], cabeca: [-.28 - .03 * s, .1 * S(t * 1.1), 0], rabo: [-.1, .12 * S(t * 3.2), 0], rabo2: [-.1, .14 * S(t * 3.2 - .7), 0] }; },
    atacar: t => chaves(t / GOLPE % 1, [[0, {}], ...BOTE, [.85, {}], [1, {}]]),
    // patada: ergue uma pata da frente e bate
    socar: lance('socar', [.28, { ...agacha({}, .15, .4), corpo: [-.12, .1, 0], pescoco: [-.1, .2, 0], cabeca: [0, 0, 0], f1D: [-1.1, 0, -.3], f2D: [-1, 0, 0], f3D: [.9, 0, 0] }], [.42, { ...agacha({}, .5, .2), corpo: [.06, -.1, 0], pescoco: [.5, -.2, 0], cabeca: [-.1, 0, 0], f1D: [-.75, 0, .15], f2D: [-.1, 0, 0], f3D: [.2, 0, 0] }], [.6, { ...agacha({}, .45, .2), pescoco: [.45, -.1, 0] }]),
    // uivo: senta nas patas de trás e joga a cabeça para o alto
    conjurar: lance('conjurar', [.3, { ...agacha({}, 0, .7), peito: [-.1, 0, 0], pescoco: [-.75, 0, 0], cabeca: [-.7, 0, 0], rabo: [-.3, 0, 0], rabo2: [-.2, 0, 0] }], [.72, { ...agacha({}, 0, .7), peito: [-.12, 0, 0], pescoco: [-.8, .1, 0], cabeca: [-.75, .05, 0], rabo: [-.3, 0, 0], rabo2: [-.2, 0, 0] }]),
    jogar: lance('jogar', [.3, { ...agacha({}, .1, .5), pescoco: [-.5, .3, 0], cabeca: [-.2, .2, 0] }], [.5, { ...agacha({}, .5, .1), pescoco: [.6, -.3, 0], cabeca: [-.1, -.2, 0], rabo: [.4, 0, 0] }]),
    apanhar: lance('apanhar', [.22, { ...agacha({}, .2, .6), corpo: [-.08, .12, .1], peito: [-.12, .2, 0], pescoco: [-.35, .55, .2], cabeca: [-.15, .4, .35], rabo: [-.5, .2, 0], rabo2: [-.4, 0, 0] }]),
    esquivar: lance('esquivar', [.35, { ...agacha({}, .9, .7), corpo: [0, .3, -.08], pescoco: [.2, -.3, 0], rabo: [.2, -.4, 0] }]),
    defender: lance('defender', [.2, { ...agacha({}, .95, .7), pescoco: [.55, 0, 0], cabeca: [.1, 0, 0], rabo: [-.5, 0, 0] }], [.6, { ...agacha({}, .9, .65), pescoco: [.5, 0, 0], cabeca: [.1, 0, 0], rabo: [-.5, 0, 0] }]),
    vencer: t => MOVIMENTOS.conjurar(Math.min(t, DURA.conjurar * .6)),
    caido: () => ({ ...estica(.35), pescoco: [.1, 0, 0], cabeca: [.1, 0, 0], rabo: [-.2, 0, 0], livre: 1 })
  };
  const LADINHO = { acenar: 'parado', conversar: 'parado', trabalhar: 'parado', atirar: 'jogar' };

  function criar(modelo) {
    const { ossos: nomes, juntas, caida = [-.55, -.75], firme: dobra = 1 } = modelo, grupo = new T.Group(), J = n => new T.Vector3(...juntas[n]), bones = nomes.map(n => { const b = new T.Bone(); b.name = n; return b; }), O = Object.fromEntries(nomes.map((n, i) => [n, bones[i]]));
    for (const n of nomes) { const pai = PAI[n]; O[n].position.copy(pai ? J(n).sub(J(pai)) : J(n)); (pai ? O[pai] : grupo).add(O[n]); }
    grupo.updateMatrixWorld(true); const esq = new T.Skeleton(bones), corpo = new T.SkinnedMesh(modelo.geo, modelo.material), contorno = new T.SkinnedMesh(modelo.geo, modelo.material); for (const m of [corpo, contorno]) { m.bind(esq, new T.Matrix4()); m.frustumCulled = false; } grupo.add(corpo); contorno.visible = false;
    // o rabo veio torto no modelo: cada pedaço nasce girado para trás e para baixo
    const reto = (a, b, y) => new T.Quaternion().setFromUnitVectors(J(b).sub(J(a)).normalize(), new T.Vector3(0, y, -1).normalize()), torto = { rabo: reto('rabo', 'rabo2', caida[0]), rabo2: reto('rabo2', 'ponta', caida[1]) }, desfaz = { rabo2: torto.rabo.clone().invert() };
    const firme = Object.fromEntries(nomes.map(n => [n, new T.Quaternion()])), e = new T.Euler(), q = new T.Quaternion(), p = new T.Vector3(), solas = {}; for (const k of 'ft') solas[k] = ['E', 'D'].map(s => [O[k + 3 + s], J(k + 4 + s).sub(J(k + 3 + s))]);
    const base = J('corpo'), altura = { f: 0, t: 0 }; let relogio = Math.random() * 3, atual = null, solto = 0;
    const baixa = k => Math.min(...solas[k].map(([b, v]) => grupo.worldToLocal(b.localToWorld(p.copy(v))).y)), vao = juntas.f1E[2] - juntas.t1E[2];
    // as patas mais baixas da frente e de trás ficam no chão: o corpo inclina e desce o que for preciso
    function chao(pula) {
      O.corpo.position.copy(base); O.corpo.quaternion.copy(firme.corpo); grupo.updateMatrixWorld(true); altura.f = baixa('f'); altura.t = baixa('t');
      if (solto < .99) { const a = Math.atan2(altura.f - altura.t, vao) * (1 - solto); O.corpo.quaternion.premultiply(q.setFromEuler(e.set(a, 0, 0))); grupo.updateMatrixWorld(true); altura.f = baixa('f'); altura.t = baixa('t'); }
      O.corpo.position.y += pula - Math.min(altura.f, altura.t);
    }
    return {
      grupo, ossos: O, corpo, contorno, recomecar() { atual = null; }, segurar() {}, vestir() {}, soltar() { esq.dispose(); },
      mover(nome, dt, direto) {
        nome = LADINHO[nome] || nome; if (nome !== atual) { atual = nome; if (DURA[nome]) relogio = 0; } relogio += dt;
        const pose = MOVIMENTOS[nome](direto === undefined ? relogio : direto), k = direto === undefined ? 1 - Math.exp(-dt * (DURA[nome] ? 28 : 13)) : 1; if (modelo.rasteja) rastejar(pose, nome, direto === undefined ? relogio : direto); solto += ((pose.livre || 0) - solto) * k;
        for (const n of nomes) { const [x, y, z] = pose[n] || [0, 0, 0], d = n === 'pescoco' || n === 'cabeca' ? dobra : 1; q.setFromEuler(e.set(x * d, y * d, z * d)); if (torto[n]) q.multiply(torto[n]); if (desfaz[n]) q.premultiply(desfaz[n]); firme[n].slerp(q, k); O[n].quaternion.copy(firme[n]); }
        chao(pose.pula || 0); return pose;
      }
    };
  }
  // lagarta: sem patas que andam; o meio do corpo sobe e desce para ir adiante
  function rastejar(pose, nome, t) {
    for (const s of 'ED') for (const p of 'ft') for (const n of '123') delete pose[p + n + s];
    const anda = nome === 'andar' || nome === 'correr', h = anda ? .17 * (1 - Math.cos(t * (nome === 'correr' ? 11 : 7))) : .02 * (1 + S(t * 2)), c = pose.corpo || [0, 0, 0], q = pose.peito || [0, 0, 0], r = pose.rabo || [0, 0, 0];
    if (anda) pose.livre = pose.pula = 0; pose.corpo = [c[0] - h, c[1], 0]; pose.peito = [q[0] + 2 * h, q[1], 0]; pose.rabo = [r[0] * .5 - h * .6, r[1], 0];
  }
  window.Bicho = { criar, MOVIMENTOS };
})();
