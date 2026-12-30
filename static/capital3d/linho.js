// Os Campos de Linho: celeiro, chalés, torre-moinho, canteiros com espantalhos, rio, lago e a clareira lilás, nos lugares de static/regions/campos_linho.tmj.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, caixa, cilindro, bola, viga, por, folhagem, MAT } = O, { criarPinturas, criarPas, pinheiro, arvore, arredar, flor, noChao, galho } = window.Natureza;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, m = b => (b - 30) * 1.3;

  const G = window.criarTerreno({
    estradas: [
      [1.55, [[30, -32], [30, 20], [30.1, 29], [30, 42], [30, 92]]],                                                                     // norte: Pico do Grifo
      [1.2, [[-32, 20], [-8, 26.5], [0, 29.2], [8, 28.7], [15, 29.2], [24, 29.4], [30, 29.7], [40, 30], [50, 30], [58, 29.7], [92, 29.6]]], // leste: Pradaria Inicial
      [.8, [[19, 3.7], [21, 3.4], [23.6, 4.4], [26.4, 6], [30, 6.3]]], [.75, [[42.5, 11.6], [43.1, 14], [41.6, 16.4], [38, 18.8], [36.3, 19.9], [35.8, 21.4]]],
      [.8, [[30, 21.4], [36, 21.5], [41, 22], [44.4, 23.3], [47.4, 25.3], [48.9, 27.5], [49.5, 30]]], [.75, [[38, 30.2], [41, 32], [43.4, 33.6], [44.4, 35.2], [44.6, 36.6]]],
      [.8, [[10.2, 29], [11.4, 31.8], [12.8, 33.1], [15, 33.8], [17.8, 35.5], [19.4, 38], [20.3, 41], [21, 43.2], [23, 45.2], [26, 45.9], [30, 45.7]]],
      [1, [[51.6, 59], [53.2, 58], [55, 57.2], [56.6, 57.3]]] // clareira lilás
    ],
    rio: [[-34, 29.6, 1], [-8, 30.8, 1], [-1, 31.4, 1], [.8, 32.8, 1], [1.7, 34.6, .95], [3.4, 36.8, 1], [4.6, 38.6, 1.05], [5, 40.4, 1.05], [4.1, 42.5, 1.05], [2.7, 44.4, 1.1], [2, 46.4, 1.1], [3.1, 48.5, 1.1], [5.2, 50.3, 1.05], [6.7, 52.4, 1.1], [7.7, 54.8, 1.15], [8.1, 57, 1.2], [7.4, 59.6, 1.2], [6.6, 64, 1.2], [7, 76, 1.2], [7, 93, 1.2]],
    lago: [[54.9, 1.1], [56.5, 1.4], [58, 3], [59.2, 4.4], [59, 6], [58.7, 7], [59.1, 8.3], [57.7, 8.5], [56.5, 7.6], [55, 6.2], [54, 5.3], [54.4, 3.6], [54.6, 2.2]],
    corre: [12, 27], beira: [-1, 61, -1, 61], aguaDe: -80,
    peixes: { x: 56.7, z: 4.6, a: 1.7, b: 3, regias: [[55.3, 3], [55, 5], [57.7, 6.7], [58.3, 5.2], [55.6, 2.4], [57.6, 7.7]] },
    morros: [[23, 11.5, 6, 1.9], [5.5, 12, 6.5, 2.1], [13, 16, 6, 1.8], [50, 13.5, 6.5, 2], [56, 21, 6, 2], [37, 5.5, 4.6, 1.4], [54, 36.5, 6, 2], [51, 46, 5, 1.5], [39, 50.5, 7, 2.2], [47, 55.5, 4.4, 1.3], [21, 52, 6.5, 2], [25.4, 38, 4.6, 1.5], [13.6, 38.6, 4, 1.2], [5, 21.5, 6, 1.9], [35.5, 14, 4, 1.2]],
    planos: [[21.6, 25.6, 6.6, 4.6], [15.4, 26.6, 3, 2.4], [42.5, 10.2, 3.6, 3.2], [39.5, 27, 3.6, 3], [33.7, 40, 3.4, 3], [34, 33, 3.6, 3.4], [33.8, 19, 3, 2.4], [38, 20, 2, 2], [13.2, 5.2, 5.6, 4], [48.2, 4.2, 5.6, 4], [44.3, 40.2, 5.6, 4], [10.2, 45.2, 5.4, 4], [16.2, 56.6, 2.6, 2.4], [55.4, 56, 5.5, 5]],
    serra: [13, 6],
    terreiros: [[m(21.7), m(28.1), 3.4, .8], [m(34), m(35.2), 1.6, .9], [m(39.5), m(29.1), 1.2, .7], [m(32.7), m(42.2), 1.9, .7], [m(38), m(20), 1.7, 1.4], [m(33.8), m(20), 2.4, 1.2]]
  }), { altura } = G;

  // ---------- celeiro: nave alta no meio e as duas asas mais baixas, sob telhas vermelhas ----------
  const V = 0x6f4526, TABUA = 0xc48a4e, TELHA = 0xd9552a, FERRO = 0x34343a;
  function celeiro(x, frente) {
    const W = 9.8, w = 6.4, d = 7;
    dentro(TR(x, 0, frente), () => {
      caixa('pedra', 0, .4, -d / 2 - .35, W + .1, .8, d - .6, 0xb0a48f, { ao: .6 }); caixa('tabua', 0, 1.55, -d / 2 - .35, W - .2, 1.5, d - .9, TABUA, { ao: .75 });
      O.telhado(0, 2.3, -d / 2 - .35, W - .2, d - .9, 'z', 4.2, TELHA, { viga: V, beira: .45, parede: 'tabua', corParede: TABUA });
      for (const s of [1, -1]) { caixa('pedra', s * 2.25, .4, -d / 2, w / 2 - 1.35, .8, d, 0xb8ab95, { ao: .6 }); caixa('tabua', s * 2.35, 2.4, -d / 2, w / 2 - 1.55, 3.2, d - .1, TABUA, { ao: .75 }); }
      caixa('tabua', 0, 3.45, -d / 2, w - .3, 1.1, d - .1, TABUA); caixa('tabua', 0, 1.5, -d / 2 - .3, 3.4, 3, d - .7, 0x8a5a34);
      O.telhado(0, 4, -d / 2, w, d, 'z', 2.8, TELHA, { viga: V, beira: .6, parede: 'tabua', corParede: TABUA });
      // madeiramento da frente
      for (const s of [1, -1]) {
        caixa('madeira', s * 3.1, 2, .05, .34, 4, .34, V); caixa('pedra', s * 3.1, .35, .12, .62, .7, .56, 0xb8ab95); caixa('madeira', s * 1.62, 1.6, .08, .26, 3.2, .3, V); caixa('madeira', s * 4.75, 1.6, -.55, .26, 1.6, .26, V);
        viga(s * 1.75, 3.05, s * 3, 1, .1, .16, V); viga(s * 3.2, 1.7, s * 4.7, 1.7, -.42, .16, V); viga(s * .1, 5.9, s * 1.7, 4.2, .12, .18, V); caixa('madeira', s * 3.25, 3.95, .32, .34, .34, .8, V);
      }
      caixa('madeira', 0, 3.2, .1, w, .3, .34, V); caixa('madeira', 0, 4.1, .08, w - .2, .24, .3, V); caixa('madeira', 0, 5.2, .1, .24, 2.4, .26, V);
      // portão de duas folhas
      for (const s of [1, -1]) { caixa('tabua', s * .74, 1.52, .1, 1.42, 2.95, .12, 0x9a6234); for (const y of [.2, 2.85]) caixa('madeira', s * .74, y, .19, 1.42, .2, .08, V); for (const q of [.12, 1.36]) caixa('madeira', s * q, 1.52, .19, .17, 2.9, .08, V); viga(s * 1.3, .3, s * .2, 2.75, .2, .17, V); for (const y of [.42, 2.62]) caixa('metal', s * 1.08, y, .26, .72, .1, .05, FERRO); }
      caixa('metal', 0, 1.55, .28, .75, .12, .08, FERRO);
      for (const s of [1, -1]) { caixa('metal', s * 1.62, 2.85, .3, .06, .06, .3, FERRO); caixa('lanterna', s * 1.62, 2.55, .42, .2, .3, .2, 0xffd9a0); caixa('metal', s * 1.62, 2.75, .42, .28, .07, .28, FERRO); C.LAMPADAS.push(new T.Vector3(x + s * 1.62, 2.55, frente + .7)); }
    });
    C.SOLIDOS.push([x - W / 2 - .2, frente - d - .1, x + W / 2 + .2, frente - .3], [x - 3.4, frente - .4, x + 3.4, frente + .35]);
  }
  function feixe(x, z, h, giro = 0, deita = 0, y = 0) { // feixe de espigas amarrado no meio
    dentro(TR(x, y, z, giro, deita), () => {
      for (let i = 0; i < 46; i++) { const a = rnd(0, 6.283), r = Math.sqrt(rnd()) * .24 * h, k = .26; cilindro('palha', Math.cos(a) * r * .75, h * .5, Math.sin(a) * r * .75, .035 * h, .03 * h, h * .95, 0xf2d27a, 4, { rx: Math.sin(a) * r * k / h * 3, rz: -Math.cos(a) * r * k / h * 3 }); }
      folhagem(46, .24 * h, v => { const a = rnd(0, 6.283), r = Math.sqrt(rnd()) * .42 * h; v.set(Math.cos(a) * r, h * rnd(.88, 1.12), Math.sin(a) * r); }, [0, h * .7, 0, .5 * h], [0xf0b93a, 0xd99a24, 0xffd566]);
      cilindro('pano', 0, h * .46, 0, .24 * h, .24 * h, .1 * h, 0x9a6a3a, 10);
    });
  }
  function carroca(x, z) {
    dentro(TR(x, 0, z, -.35, 0, 0), () => dentro(TR(0, .75, 0, 0, 0, .12), () => {
      caixa('tabua', 0, 0, 0, 2.5, .12, 1.4, 0x9a6638); for (const s of [1, -1]) { caixa('tabua', 0, .35, s * .7, 2.5, .5, .08, 0xa87242); caixa('madeira', 0, .62, s * .7, 2.6, .1, .14, V); for (const q of [1.2, -1.2]) caixa('madeira', q, .38, s * .7, .14, .95, .14, V); caixa('madeira', -2, -.02, s * .5, 1.7, .13, .13, 0x8a5a32); caixa('metal', -2.75, -.02, s * .5, .1, .17, .17, FERRO); }
      caixa('tabua', 1.22, .35, 0, .08, .5, 1.4, 0xa87242);
      for (const s of [1, -1]) dentro(TR(.45, -.18, s * .9), () => { por('metal', new T.TorusGeometry(.56, .05, 6, 22), null, FERRO); por('madeira', new T.TorusGeometry(.49, .06, 6, 22), null, 0x7a4c2a); for (let i = 0; i < 4; i++) caixa('madeira', 0, 0, 0, .98, .08, .07, 0x8a5a32, { rz: i * .785 }); cilindro('metal', 0, 0, 0, .13, .13, .2, FERRO, 10, { rx: 1.571 }); });
      feixe(-.95, 0, 1.9, 1.571, 1.32, .5); feixe(-.7, .3, 1.7, 1.45, 1.25, .75);
    }));
    C.SOLIDOS.push([x - 1.7, z - 1.1, x + 1.5, z + 1.1]);
  }

  // ---------- chalés de telha verde ----------
  function chales() {
    for (const [bx, bz, d] of [[42.5, 12.2, 4], [39.5, 28.7, 5], [33.7, 41.6, 5]]) // o do norte é mais raso: um espantalho nasce atrás dele
      C.casa(m(bx), m(bz), { w: 6, d, andares: 1, eixo: 'z', sobe: 3.6, beira: .6, cor: 0xf6e6bd, corTelha: 0x7c9a5e, viga: 0x6a4427, porta: 0, corPorta: 0x7d4f2c, folhas: 0x3d74b8, flores: true, chamines: [[1.9, -.7]] });
  }

  // ---------- torre-moinho ----------
  let pas = null; const EIXO = new T.Vector3(m(34), 6.1, m(33.2) + 2.75);
  function moinho() {
    const x = m(34), z = m(33.2), P = 0x7d4c2b;
    dentro(TR(x, 0, z), () => {
      const tubo = (mat, y, a, b, h, cor, s = 20) => { const g = new T.CylinderGeometry(a, b, h, s, 1, true), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * b * 2.6, q.getY(i) * h * .42); por(mat, g, TR(0, y, 0), cor, .8); };
      tubo('pedra', .35, 2.5, 2.62, .7, 0xc2a99c); cilindro('pedra', 0, .7, 0, 2.5, 2.5, .06, 0xc9b0a4, 20); tubo('pedra', 1.2, 2.08, 2.16, 1, 0xa89d8c); tubo('reboco', 2.35, 2.05, 2.08, 1.4, 0xf2e6c8);
      tubo('tabua', 3.7, 2.3, 2.2, 1.35, 0x9a6238); tubo('madeira', 3.05, 2.36, 2.36, .28, P); tubo('madeira', 4.35, 2.42, 2.42, .28, P); cilindro('madeira', 0, 4.44, 0, 2.4, 2.4, .1, P, 20); tubo('tabua', 5.2, 1.85, 1.95, 1.6, 0x8a5631);
      for (let i = 0; i < 10; i++) dentro(TR(0, 0, 0, i / 10 * 6.2832 + .314), () => { caixa('madeira', 0, 1.9, 2.1, .2, 2.3, .16, P); caixa('madeira', 0, 3.7, 2.3, .18, 1.3, .16, P); viga(-.6, 3.2, .6, 4.25, 2.2, .14, 0x8f5a34); caixa('madeira', 0, 5.2, 1.93, .16, 1.6, .14, P); });
      const N = 9; for (let i = 0; i < N; i++) { // telhado cônico em fiadas, abrindo na beira
        const r = t => .12 + 2.75 * Math.pow(t, 1.25), t0 = i / N, t1 = (i + 1) / N, g = new T.CylinderGeometry(r(t0), r(t1) + .08, 2.6 / N + .06, 20, 1, true), q = g.attributes.uv; for (let k = 0; k < q.count; k++) q.setXY(k, q.getX(k) * 5, (1 - q.getY(k)) / 6 + i / 6); por('telha', g, TR(0, 8.45 - (i + .5) * 2.6 / N, 0), 0x5f8f3c);
      }
      cilindro('metal', 0, 8.95, 0, .04, .06, 1.2, 0xd9ab4a, 8); bola('metal', 0, 8.55, 0, .18, 0xb9b4a8); caixa('metal', 0, 9.2, 0, 1.1, .07, .07, 0xd9ab4a); por('metal', new T.ConeGeometry(.16, .34, 4).rotateZ(-1.571), TR(.65, 9.2, 0), 0xd9ab4a); caixa('metal', -.55, 9.2, 0, .3, .28, .04, 0xd9ab4a);
      caixa('madeira', 0, EIXO.y, 2.1, .34, .34, 1.5, 0x5a3820);
      dentro(TR(0, .7, 2.12), () => { caixa('tabua', 0, 1.02, .1, 1.05, 2.05, .1, 0x8a5630); for (const s of [1, -1]) { caixa('madeira', s * .62, 1.05, .12, .2, 2.2, .26, P); viga(s * 1.5, 1.85, 0, 3.1, .42, .24, 0x9a6238); caixa('madeira', s * .78, -.12, .75, .24, 1, .3, P); } for (const y of [.45, 1.55]) caixa('metal', -.12, y, .18, .75, .09, .05, FERRO); por('metal', new T.TorusGeometry(.12, .025, 5, 12), TR(.32, 1.05, .2), FERRO); for (let i = 0; i < 3; i++) caixa('pedra', 0, -.13 - i * .22, .55 + i * .3, 1.4, .22, .6, 0xc9b0a4); });
      dentro(TR(0, 5.05, 1.9), () => { caixa('vidro', 0, .1, .04, .6, .7, .06, 0x6f8f9c); for (const s of [1, -1]) { caixa('madeira', s * .35, .1, .08, .12, .9, .12, P); caixa('madeira', 0, .1 + s * .4, .08, .8, .12, .12, P); } caixa('madeira', 0, .1, .09, .05, .7, .05, P); caixa('madeira', 0, .1, .09, .6, .05, .05, P); });
    });
    C.REDONDOS.push([x, z, 2.65]); C.SOLIDOS.push([x - .95, z + 2, x + .95, z + 3.3]);
    caixa('metal', x + 1.05, 2.75, z + 2.3, .05, .05, .5, 0x2b2724); caixa('lanterna', x + 1.05, 2.45, z + 2.45, .2, .28, .2, 0xffd9a0); C.LAMPADAS.push(new T.Vector3(x + 1.05, 2.45, z + 2.8));
  }

  function poco(x, z) {
    for (let f = 0; f < 2; f++) for (let i = 0; i < 12; i++) { const a = (i + f * .5) / 12 * 6.2832; caixa('pedra', x + Math.sin(a) * .85, .22 + f * .4, z + Math.cos(a) * .85, .47, .42, .36, [0xa9adb0, 0x8f9498, 0xc4c7c8][(i + f) % 3], { ry: a }); }
    cilindro('liso', x, .4, z, .7, .7, .05, 0x123a58, 18); C.REDONDOS.push([x, z, 1.1]);
  }

  // ---------- canteiros de linho ----------
  const CANTEIROS = [[9.5, 2.6], [13.6, 2.7], [9.6, 5.6], [13.6, 5.7], [44.6, 1.7], [48.6, 1.7], [44.6, 4.7], [48.6, 4.7], [40.6, 37.6], [44.6, 37.6], [40.6, 40.7], [44.6, 40.7], [6.6, 42.6], [10.6, 42.6], [8.6, 45.6], [14.9, 55.5, 2.6]].map(([x, z, w = 3.25]) => [m(x), m(z), m(x + w), m(z + 2.2)]);
  function canteiro([x0, z0, x1, z1]) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, col = Math.round(w / .85); caixa('reboco', x, .06, z, w, .24, d, 0x6b3f22);
    for (let i = 0; i < col; i++) { // cada leira tem terra fofa, folhas e as flores douradas do mapa
      const a = x0 + (i + .5) * w / col; por('reboco', new T.CylinderGeometry(.3, .34, d - .16, 7).rotateX(1.571).scale(1, .55, 1), TR(a, .16, z), 0x7a4a28);
      folhagem(34, .36, v => v.set(a + rnd(-.24, .24), rnd(.28, .62), z + rnd(-.46, .46) * d), [a, 0, z, .9], [0x6fae3a, 0x558f30, 0x8cc24a]);
      folhagem(26, .27, v => v.set(a + rnd(-.26, .26), rnd(.66, .88), z + rnd(-.46, .46) * d), [a, .2, z, .8], [0xffc72e, 0xf5a81c, 0xffdf6a]);
    }
    C.SOLIDOS.push([x0 + .3, z0 + .3, x1 - .3, z1 - .3]); // a borda de terra é livre: sem ela não se passa entre os canteiros para colher
  }
  function espantalho(x, z) {
    cilindro('madeira', x, .8, z, .05, .06, 1.6, 0x7a5232, 6); caixa('madeira', x, 1.28, z, 1.25, .07, .07, 0x7a5232, { rz: .06 });
    por('pano', new T.CylinderGeometry(.17, .42, .8, 9, 1, true), TR(x, .98, z), 0x8cc4ee); por('pano', new T.SphereGeometry(.2, 9, 6), TR(x, 1.3, z), 0x9fd0f2); for (const s of [1, -1]) { cilindro('pano', x + s * .32, 1.29 + s * .02, z, .1, .13, .34, 0x9fd0f2, 8, { rz: 1.571 }); folhagem(6, .2, v => v.set(x + s * .6 + rnd(-.06, .06), 1.27 + rnd(-.12, .06), z + rnd(-.06, .06)), [x + s * .4, 1.3, z, .3], [0xf3e2a0, 0xe5cb78]); }
    por('pano', new T.SphereGeometry(.2, 10, 8), TR(x, 1.62, z), 0xe8d0a0); for (const s of [1, -1]) bola('liso', x + s * .07, 1.65, z + .185, .025, 0x2a1c12); caixa('liso', x, 1.55, z + .19, .12, .02, .02, 0x2a1c12);
    por('palha', new T.CylinderGeometry(.44, .5, .05, 14), TR(x, 1.76, z, 0, .1), 0xffe9a8); por('palha', new T.SphereGeometry(.23, 10, 6, 0, 6.3, 0, 1.6), TR(x, 1.76, z, 0, .1), 0xffe9a8); cilindro('pano', x, 1.8, z, .235, .24, .07, 0xb5483a, 12);
    C.REDONDOS.push([x, z, .3]);
  }

  // ---------- planta azul do mapa ----------
  function azulzinha(x, z, s = 1) {
    noChao(x, z, () => { for (let i = 0; i < 20; i++) { const a = i * 2.4, r = (i / 20) * .38 * s, h = (1 - i / 34) * .85 * s, t = .25 + i / 20 * .7; dentro(TR(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, -a, 0, -t), () => { por('liso', new T.ConeGeometry(.055 * s, h, 4), TR(0, h / 2, 0), [0x3548d8, 0x2a34b0, 0x5a78f0][i % 3]); if (i % 3 === 0) bola('azul', 0, h, 0, .045 * s, 0xdfe6ff); }); } });
  }

  // ---------- clareira lilás ----------
  const ARCO = [m(55.2), m(52.2)], URSO = [m(57.9), m(52.8)], FOLHAS = [0x2f7a4a, 0x3f9a58, 0x246a44];
  const cristal = (x, y, z, r) => por('azul', new T.OctahedronGeometry(r), TR(x, y, z).multiply(new T.Matrix4().makeScale(.7, 1.5, .7)), 0x58c8ff);
  function arcoDeGalhos() {
    dentro(TR(...[ARCO[0], 0, ARCO[1]]), () => {
      for (const [x, z, c] of [[-.95, .3, 0xa8804a], [.95, .3, 0x9a6a3a], [-1.05, -.4, 0x6a4028], [1.05, -.4, 0x6a4028]]) {
        galho([[x, -.1, z], [x * 1.08, .9, z], [x * .85, 1.8, z * .8], [x * .3, 2.55, z * .5], [-x * .4, 2.75, 0]], .15, .06, c); galho([[x * 1.1, 0, z], [x * .8, .8, z + .15], [x * 1.05, 1.7, z], [x * .5, 2.35, z * .4]], .08, .04, c);
        for (const [y, l] of [[1.5, .7], [2.1, .8], [2.6, .8]]) { const X = x * (y > 2.4 ? .5 : 1.2), q = Math.sign(x) * l; galho([[X, y, z], [X + q * .5, y + .3, z], [X + q * .8, y + .75, z + .1]], .05, .02, c); folhagem(9, .34, v => v.set(X + q * rnd(.3, 1), y + rnd(.2, .9), z + rnd(-.2, .2)), [X, y, z, 1], FOLHAS); }
      }
      cilindro('metal', 0, 2.3, 0, .015, .015, .7, 0x5a4a30, 4); cristal(0, 1.8, 0, .24);
      folhagem(26, .3, v => { const s = rnd() < .5 ? -1 : 1; v.set(s * rnd(.7, 1.3), rnd(.05, .22), rnd(-.6, .6)); }, [0, -.4, 0, 1.2], FOLHAS);
    });
    for (const s of [1, -1]) C.SOLIDOS.push([ARCO[0] + s * 1 - .28, ARCO[1] - .65, ARCO[0] + s * 1 + .28, ARCO[1] + .55]);
  }
  function urso() { // estátua de madeira entalhada, abraçada por galhos
    const B = 0x7a4326, E = 0x5a2f1a, ovo = (x, y, z, a, b, c, cor, rx = 0, rz = 0) => por('madeira', new T.SphereGeometry(1, 14, 10), TR(x, y, z, 0, rx, rz).multiply(new T.Matrix4().makeScale(a, b, c)), cor, .7);
    dentro(TR(URSO[0], 0, URSO[1]), () => {
      cilindro('madeira', 0, .12, 0, .85, .95, .3, E, 12); ovo(0, .95, -.05, .62, .8, .55, B); ovo(0, 1.35, 0, .52, .5, .46, B); ovo(0, 1.95, .05, .42, .4, .4, B); ovo(0, 1.83, .4, .2, .16, .2, 0x935a36); bola('liso', 0, 1.9, .6, .07, 0x24130c);
      for (const s of [1, -1]) { ovo(s * .3, 2.3, 0, .14, .15, .08, E); bola('azul', s * .16, 2.02, .4, .055, 0x8fe0ff); ovo(s * .5, 1.1, .28, .17, .46, .2, E, -.5, s * .3); ovo(s * .42, .38, .4, .26, .24, .42, E); ovo(s * .2, .86, .58, .14, .12, .14, B); }
      galho([[-.8, 0, .3], [-.65, .7, .55], [.1, .95, .72], [.68, 1.25, .35], [.5, 1.6, -.3]], .08, .05, 0xc09a55); galho([[.8, 0, .2], [.6, .45, .62], [-.2, .62, .75], [-.72, 1.1, .3], [-.65, 1.7, -.1], [-.9, 2.4, .1]], .08, .03, 0xb48c4a); galho([[.6, 1.4, -.2], [.8, 2, -.1], [.75, 2.7, 0]], .06, .02, 0xb48c4a);
      cristal(0, .62, .86, .26); for (const [x, y] of [[-.9, 2.3], [.78, 2.6], [.75, 1.4], [-.8, 1.3]]) folhagem(9, .3, v => v.set(x + rnd(-.25, .25), y + rnd(-.3, .3), rnd(-.1, .3)), [0, y, 0, 1], FOLHAS);
    });
    C.REDONDOS.push([URSO[0], URSO[1] + .1, .95]);
  }
  function gruta(x, z) { // escora de madeira num monte de pedras
    const P = [0xb9b4aa, 0xa39d92, 0xcfcac0], MUSGO = [0xb9b02a, 0x94952a, 0xd2c840];
    dentro(TR(x, 0, z).multiply(new T.Matrix4().makeScale(.82, .82, .82)), () => {
      for (const [a, b, c, r] of [[-1.5, .5, .1, .8], [1.6, .5, .1, .85], [-2.3, .35, -.3, .7], [2.5, .4, -.3, .75], [-1.4, 1.5, -.4, .75], [1.5, 1.5, -.4, .8], [0, 2.3, -.4, .75], [-.8, 2.2, -.7, .7], [.9, 2.25, -.7, .75], [0, 1.5, -1.7, 1.5], [-1.5, .8, -1.5, 1.1], [1.6, .8, -1.5, 1.2], [-1.2, .2, .8, .3], [1.3, .2, .9, .34], [.1, 2.9, -.9, .5], [2.9, .25, .5, .35], [-2.7, .2, .4, .3]])
        por('reboco', new T.DodecahedronGeometry(r), TR(a, b, c, rnd(0, 6), rnd(-.4, .4), rnd(-.4, .4)).multiply(new T.Matrix4().makeScale(1.05, .85, .95)), P[Math.floor(rnd(0, 3))], .75);
      caixa('liso', 0, .85, .02, 1.7, 1.7, .1, 0x040303); for (const s of [1, -1]) caixa('madeira', s * .88, .9, .3, .22, 1.8, .24, 0x9a5a2a); caixa('madeira', 0, 1.82, .32, 2.25, .24, .3, 0xa8642f);
      for (const [a, b, c] of [[-1.5, 1.2, .5], [1.6, 1.2, .5], [.6, 2.85, .1], [-.8, 2.7, .1], [2.4, .9, .3], [-2.2, .8, .3]]) folhagem(12, .36, v => v.set(a + rnd(-.45, .45), b + rnd(-.12, .12), c + rnd(-.2, .3)), [a, b - .5, c - .3, .8], MUSGO);
    });
    C.SOLIDOS.push([x - 2.4, z - 1.9, x + 2.5, z + .45]);
  }
  function arvoreSeca(x, z) {
    const R = 0x5a3b3a, S = 0x4a2f30;
    dentro(TR(x, 0, z), () => {
      galho([[.25, -.2, 0], [0, .8, 0], [-.25, 1.7, .05], [.1, 2.6, 0], [.35, 3.3, 0]], .5, .26, R, 'madeira', 9);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; galho([[Math.cos(a) * .2, .5, Math.sin(a) * .2], [Math.cos(a) * .65, .18, Math.sin(a) * .65], [Math.cos(a) * 1.3, -.08, Math.sin(a) * 1.3]], .2, .05, S); }
      for (const p of [[[-.2, 1.7, 0], [-1, 2.3, .2], [-1.8, 2.4, .3], [-2.5, 2.9, .3]], [[.1, 2.5, 0], [-.6, 3.2, -.2], [-1.2, 3.9, -.2], [-1.3, 4.7, 0]], [[.35, 3.2, 0], [.3, 4, .1], [.7, 4.7, 0], [.5, 5.4, 0]], [[.3, 2.9, 0], [1.1, 3.5, .2], [1.9, 3.7, .1], [2.4, 4.4, .1]], [[0, 1.9, 0], [.9, 2.3, .3], [1.6, 2.2, .5], [2.2, 2.6, .5]], [[.1, 2.4, 0], [.2, 3, .7], [-.2, 3.5, 1.2]]]) {
        galho(p, .17, .04, R); const [a, b] = p.slice(-2); for (const s of [1, -1]) galho([a, [a[0] + (b[0] - a[0]) * .5 + s * .3, a[1] + .45, a[2] + s * .2], [a[0] + (b[0] - a[0]) * .6 + s * .75, a[1] + .7 + rnd(0, .4), a[2] + s * .4]], .06, .015, S);
      }
      folhagem(22, .26, v => { const t = rnd(); v.set(rnd(-.45, .5), .2 + t * 2.2, .32 + rnd(0, .1)); }, [0, 1, -.8, 1.6], [0x8f9a2f, 0x6f8230]);
    });
    C.REDONDOS.push([x + .1, z, .75]);
  }
  function tora(x, z, g) { dentro(TR(x, 0, z, g), () => { por('madeira', new T.CylinderGeometry(.26, .32, 1.3, 9, 1, true).rotateZ(1.571), TR(0, .24, 0), 0x8a3a24); por('liso', new T.CylinderGeometry(.24, .24, 1.2, 9).rotateZ(1.571), TR(0, .22, 0), 0x3a160e); galho([[.2, .4, 0], [.35, .75, .1], [.6, .9, .1]], .08, .03, 0x7a3220); }); C.REDONDOS.push([x, z, .5]); }
  const LILAS = [0x9a6ae0, 0x7f55cc, 0xc79af0, 0xf0b4e0];
  function clareira() {
    gruta(m(57.4), m(56.1)); arvoreSeca(m(58.7), m(58.5)); arcoDeGalhos(); urso(); tora(m(59.1), m(54.4), .4); azulzinha(m(56.6), m(47.7), 2.1);
    for (const [x, z, s, c] of [[52, 55.7, .82, [0x2f8a3a, 0x3fa045, 0x8cc63f]], [50.9, 57.6, .8, [0x2f8a3a, 0x3fa045, 0x8cc63f]], [53.4, 54.3, .85, [0x8aa84a, 0x6f9040, 0xa3bd58]], [54.6, 55.1, .5, [0x2f8a3a, 0x3fa045, 0x8cc63f]]]) arvore(m(x), m(z), s, c);
    for (const [x, z, s, c] of [[53.3, 55.7, .95, 0xd9c22a], [52.6, 56.4, .75, 0xf0a02a], [51.4, 58.5, .9, 0xe6d02c]]) noChao(m(x), m(z), () => C.arbusto(m(x), m(z), s, [c, 0x8fae34, c]));
    for (const [x, z] of [[55.1, 55.5], [52.3, 58.6]]) { cilindro('madeira', m(x), .3, m(z), .16, .2, .7, 0x5a3c28, 8); C.REDONDOS.push([m(x), m(z), .28]); }
    for (let i = 0; i < 120; i++) { const a = rnd(0, 6.283), r = rnd(.6, 1.05), x = m(54.6) + Math.cos(a) * r * 5.6, z = m(56.9) + Math.sin(a) * r * 3.6; if (G.dEstrada(x, z) < .2 || z > m(59.8)) continue; const h = rnd(.3, .62), y = altura(x, z), c = LILAS[i % 4]; folhagem(10, .3, v => { const t = rnd(); v.set(x + rnd(-.26, .26), y + .12 + t * h, z + rnd(-.26, .26)); }, [x, y - .3, z, .8], i % 5 ? [c, c, 0x5f8a35] : [0xffffff, 0xf4f0ff, 0x5f8a35]); }
  }

  // ---------- árvores ----------
  const VERDE = [0x5fbf45, 0x4aa53c, 0x86d455], LIMA = [0xa3cf3a, 0x86b832, 0xc2e052], OURO = [0xe0a42a, 0xc98a1e, 0xf2c044], ESCURO = [0x4d5f45, 0x3b4c38, 0x647656];
  function arvores() {
    for (const [x, z, s, c] of [[1.5, 4, .9, LIMA], [2.8, 3, .9, LIMA], [1.4, 1.8, .9, LIMA], [27.2, 4.7, 1.3, ESCURO], [26.9, 27.6, 1.25, ESCURO], [32.7, 27.4, 1.25, ESCURO], [40.6, 19.6, .95, LIMA], [2.5, 27.4, .95, VERDE], [2.7, 30.8, .95, VERDE], [12.8, 31, .95, VERDE], [41.6, 31.4, .95, LIMA], [38.5, 33.8, .95, VERDE], [47.4, 28.5, .95, OURO], [26.3, 44.6, .95, OURO], [27.3, 56.8, .95, OURO], [32.7, 56.8, .95, OURO]]) arvore(...arredar(m(x), m(z)), s, c);
    for (const [x, z] of [[34.6, 21], [32.9, 29], [17.6, 28.1], [25.9, 28.1], [25.5, 30.8], [27.4, 31.6]]) azulzinha(m(x), m(z));
    // mata em volta do mapa; fica rala no sul para não tapar a câmera
    for (let i = 0, k = 0; i < 1500 && k < 95; i++) { const x = rnd(-66, 66), z = rnd(-64, 58), f = Math.max(Math.abs(x), Math.abs(z)); if (f < 41.5 || (z > 41 && (k % 3 || x > m(44))) || G.dEstrada(x, z) < 2.6 || G.molhada(x, z) > -2.4 || altura(x, z) > 11) continue; k++; if (k % 3 && f < 52) arvore(x, z, rnd(.9, 1.4), [VERDE, LIMA, OURO, VERDE][k % 4]); else pinheiro(x, z, rnd(4.4, 8), false); }
  }

  // linho silvestre: manchas azuis nos morros, por onde se anda
  function silvestre() {
    for (const [bx, bz, r] of [[23, 11, 3.4], [5.5, 12, 3.6], [13, 16, 3], [50, 13.5, 3.6], [56, 21, 3.2], [37, 6, 2.6], [54, 36.5, 3.4], [39, 50.5, 4], [20.5, 52, 3.6], [25.4, 38, 2.8], [5, 21.5, 3.2], [47, 55, 2.4], [51, 46, 2.8]])
      for (let i = 0; i < r * r * 3.4; i++) { const a = rnd(0, 6.283), q = Math.sqrt(rnd()) * r * 1.3, x = m(bx) + Math.cos(a) * q * 1.3, z = m(bz) + Math.sin(a) * q; if (G.dEstrada(x, z) < .5) continue; const y = altura(x, z), h = rnd(.35, .6); folhagem(4, .3, v => v.set(x + rnd(-.2, .2), y + rnd(.08, .8) * h, z + rnd(-.2, .2)), [x, y - .4, z, .9], [0x7fae48, 0x94c05a]); folhagem(5, .2, v => v.set(x + rnd(-.24, .24), y + h + rnd(-.08, .1), z + rnd(-.24, .24)), [x, y - .2, z, .7], [0x6f8ff5, 0x8fa8ff, 0x5a78e8]); }
  }

  C.construir = () => {
    criarPinturas(); MAT.azul = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, emissive: new T.Color(0x1668ff).convertSRGBToLinear(), emissiveIntensity: .6 }));
    G.calcular(); pas = criarPas(EIXO, .66); celeiro(m(21.8), m(27.4)); carroca(m(15.6), m(26.6)); C.barril(m(17.4), m(26.9)); C.caixote(m(17), m(27.7), .8); feixe(m(20.2), m(27.9), 1.5); C.REDONDOS.push([m(20.2), m(27.9), .4]);
    chales(); moinho(); poco(m(38), m(20)); CANTEIROS.forEach(canteiro); for (const [x, z] of [[13.2, 4.1], [48.25, 3.2], [44.25, 39.1], [10.2, 44]]) espantalho(m(x), m(z)); clareira(); arvores(); silvestre(); window.Marcos.portal(m(33.8), m(19));
  };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = [[m(33.8), m(20.4), 3.2, 'Portal das Regiões', .35]]; window.Salas = {};
  window.Marcos.mover = (dt, t) => { if (pas) pas.rotation.z = -t * (calmo ? .08 : .55); };
  window.Mundo = {
    limites: [m(.35), m(.1), m(59.65), m(59.4)], inicio: [m(57), m(29.7)], passo: 5.4, casa: .65, tufos: 7500, capim: [0x8fd04a, 0x79bd3e, 0xa9dc5a, 0x69ab36],
    campo: [-45, -44, 45, 43], aves: null, borboletas: [0xb9c8ff, 0xffffff, 0xffd257], chao: g => G.criarChao(g),
    montar(cidade, brilho) { cidade.add(pas); for (const [x, y, z, r] of [[ARCO[0], 1.8, ARCO[1] + .2, 2], [URSO[0], .7, URSO[1] + 1, 2.2]]) { const b = brilho(0x2f9bff, r); b.position.set(x, y, z); b.material.opacity = .35; cidade.add(b); } },
    flores: (x, z, i) => { for (let k = 0; k < 3; k++) flor(x + rnd(-.6, .6), z + rnd(-.6, .6), [0xfafafa, 0xf6c945, 0x7f9cf0, 0xfafafa, 0xf6c945][i % 5]); },
    gente: [], nomes: {}
  };
})();
