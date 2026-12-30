// Picos Gelados: vales de neve entre montanhas, o lago rachado com o círculo de runas, a caverna azul e, no alto, o santuário da ordem de Selene.
// Aqui o 3D vem primeiro: static/regions/picos_gelados.tmj e a imagem dele saem desta página (docs/capital-3d.md). Medidas em blocos.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, por, malha, suave, ruido, MAT } = O, { galho, pinheiro, placa, noChao } = window.Natureza;
  const S = Math.sin, K = Math.cos, PI = Math.PI, m = b => (b - 30) * 1.3, bl = v => v / 1.3 + 30, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, sorte = l => l[Math.floor(rnd(0, l.length))];
  const ROCHA = [0x5a6684, 0x4c5876, 0x6a7794, 0x434e6a], PEDRA = 0x98a4bf, CLARA = 0xb8c3d8, ESCURA = 0x66718f, TONS = [PEDRA, 0x8793b0, 0xa7b2ca], NEVE = 0xeaf2ff, OURO = 0xcaa75a, NEVADO = [0xbfd6cf, 0x9dbfb2, 0xd8e6e4], PAU = [0x7a5c42, 0x6a4e38, 0x866649];

  // ---------- planta: vales [x, z, a, b] e trilhas; fora deles é montanha ----------
  const VALES = [[30, 53, 8, 5.8], [11.5, 49, 8, 6.6], [48.5, 48.5, 8, 7], [30, 35, 10.5, 8], [10, 29.5, 7, 7.6], [50, 28.5, 7, 7.4], [30, 19.5, 8.6, 4.8], [30, 7.6, 9.6, 5]], LAGO = [30, 35, 8.2, 5.9];
  const TRILHAS = [[[30, 50], [30, 72]], [[30, 53], [30, 36]], [[28, 53], [23, 52], [12, 49]], [[32, 53], [37, 52], [48, 49]], [[12, 47], [12, 43], [10.5, 36], [10, 30]], [[48, 47], [48, 42], [50, 35], [50, 29]], [[10, 29], [16, 31], [21, 33], [26, 34]], [[34, 34], [39, 33], [44, 30], [50, 29]], [[30, 34], [30, 20]], [[30, 20], [30, 8]], [[9, 27], [8.4, 22], [6, 16], [3.6, 9.6]]];
  const dLinha = (X, Z, l) => { let d = 99; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], u = l[i][0] - a, v = l[i][1] - b, t = Math.max(0, Math.min(1, ((X - a) * u + (Z - b) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(X - a - u * t, Z - b - v * t)); } return d; };
  const dTrilha = (X, Z) => Math.min(...TRILHAS.map(l => dLinha(X, Z, l))), elipse = ([x, z, a, b], X, Z) => (1 - Math.hypot((X - x) / a, (Z - z) / b)) * Math.min(a, b);
  function vale(X, Z) { let d = 1.9 - dTrilha(X, Z); for (const v of VALES) d = Math.max(d, elipse(v, X, Z)); return d; } // blocos até a encosta; negativo na montanha
  const vales = (X, Z) => vale(X, Z) + .9 * (ruido((X + 40) / 140, (Z + 40) / 140, 34, 34, 21) - .5), anda = (X, Z) => vales(X, Z) > 0;
  const RAMPA = [[0, 5.2], [13, 5.2], [17, 2.9], [23, 2.9], [27.6, 1.1], [43, 1.1], [47, 0], [99, 0]]; // a subida para o norte, em metros
  function base(z) { let i = 1; while (z > RAMPA[i][0]) i++; const [a, p] = RAMPA[i - 1], [b, q] = RAMPA[i], t = Math.max(0, (z - a) / (b - a)); return p + (q - p) * t * t * (3 - 2 * t); }
  // altura que uma encosta pode ter sem tapar quem anda logo ao norte dela
  function folga(X, Z) { for (let k = 1; k < 13; k++) for (const e of [-1.2, 0, 1.2]) if (vale(X + e, Z - k) > 0) return base(Z - k) - base(Z) + .1 + (k - 1) * .82; return 99; }

  const G = window.criarTerreno({
    estradas: TRILHAS.map(l => [.62, l]), terreiros: [], morros: [], planos: [], malha: 224, nevasca: true, terra: [.92, 1.85, 4.9], orla: [.5, .56, .68],
    semMato: (x, z) => { const d = vales(bl(x), bl(z)); return d < -2 || d > .7 || dTrilha(bl(x), bl(z)) < 1.4; },
    nivel(x, z) {
      const X = bl(x), Z = bl(z), d = -vales(X, Z), u = (x + 80) / 160, v = (z + 80) / 160, y = base(Z), lago = Math.max(suave(-.12, .1, elipse(LAGO, X, Z) / 6), suave(-1.5, 0, elipse([30, 6.6, 8.4, 5], X, Z))); if (d < 0) return y + .5 * (ruido(u, v, 40, 40, 4) - .45) * suave(0, 1.6, -d) * (1 - lago) * suave(.6, 2, dTrilha(X, Z));
      const crista = 1 - Math.abs(2 * ruido(u, v, 17, 17, 8) - 1), fina = 1 - Math.abs(2 * ruido(u, v, 44, 44, 11) - 1), norte = suave(2, -14, Z), h = suave(0, 2.2, d) * 1.5 + suave(.4, 9, d) * (3 + 9 * crista * crista + 3 * fina) + norte * (6 + 16 * crista);
      return y + Math.min(h, Math.max(.35 * suave(0, .8, d), folga(X, Z)) + 1.1 * fina * suave(1, 3, d));
    }
  });
  const { altura } = G, em = (x, z, giro, fn, y = 0) => dentro(TR(m(x), altura(m(x), m(z)) + y, m(z), giro), fn), fecha = (x, z, a, b) => C.SOLIDOS.push([m(x) - a, m(z) - b, m(x) + a, m(z) + b]);
  const clarao = (x, y, z, cor) => { const l = mundo(x, y, z); l.cor = cor; C.LAMPADAS.push(l); LUMES.push([l, cor]); }, LUMES = [];
  function pau(a, b, e = .2, cor = sorte(PAU), mat = 'madeira') { const A = new T.Vector3(...a), v = new T.Vector3(...b).sub(A), L = v.length(), M = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())).setPosition(A.addScaledVector(v, L / 2)); dentro(M, () => caixa(mat, 0, 0, 0, e, L, e, cor)); }

  function pinturas() {
    window.Natureza.criarPinturas(); const luz = (cor, f, o) => O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .25, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: f }, o)));
    Object.assign(MAT, { ciano: luz(0x0878c8, .5), gelo: luz(0x1c5c94, .3), azulado: luz(0x20d8ff, 1), fogo: luz(0xff5408, .9) });
  }

  // ---------- peças ----------
  const neve = (x, y, z, r, a = .35) => por('liso', new T.SphereGeometry(1, 9, 5, 0, 6.3, 0, 1.6).scale(r, r * a, r), TR(x, y, z, rnd(0, 6)), NEVE);
  const rocha = (x, y, z, r, capa = true) => { por('ponte', new T.DodecahedronGeometry(r).scale(1.15, .9, 1), TR(x, y, z, rnd(0, 6), rnd(-.4, .4)), sorte(ROCHA)); if (capa) neve(x, y + r * .52, z, r * .86, .5); };
  function pedra(x, z, r) { if (C.REDONDOS.some(([a, b, c]) => Math.hypot(a - m(x), b - m(z)) < c + r + .3)) return; em(x, z, 0, () => rocha(0, r * .3, 0, r, r > .3)); if (r > .4) C.REDONDOS.push([m(x), m(z), r]); }
  const facetas = g => { const q = g.toNonIndexed(); q.computeVertexNormals(); return q; };
  function agulha(x, z, h, r, mat, cor, ponta, g = 0, t = 0) { dentro(TR(x, -.15, z, g, t), () => { por(mat, facetas(new T.CylinderGeometry(r, r * .8, h * .72, 6)), TR(0, h * .36, 0), cor); por(mat, facetas(new T.ConeGeometry(r, h * .34, 6)), TR(0, h * .89, 0), ponta); }); }
  function cristais(x, z, s = 1, luz = true) { em(x, z, rnd(0, 6), () => { for (const [a, h, i] of [[0, 2, 0], [.4, 1.3, .34], [2.4, 1.45, .36], [4.2, 1, .44], [5.4, .75, .5]]) agulha(S(a) * i * s, K(a) * i * s, h * s, h * .15 * s, 'ciano', 0x2c86c4, 0x62c4ee, a, i * .8); for (let i = 0; i < 3; i++) neve(S(i * 2) * .5 * s, 0, K(i * 2) * .5 * s, .42 * s); if (luz) clarao(0, 1.1 * s, .4, 0x40c8ff); }); C.REDONDOS.push([m(x), m(z), .55 * s]); }
  const pingentes = (x, y, z, l, n, h = .8) => { for (let i = 0; i < n; i++) { const q = h * rnd(.4, 1.1); por('gelo', new T.ConeGeometry(.07 + q * .06, q, 5).rotateX(PI), TR(x + (i / (n - 1 || 1) - .5) * l, y - q / 2, z + rnd(-.06, .06)), 0xbfe6fa); } };
  function braseiro(x, z) { em(x, z, 0, () => { caixa('pedra', 0, .25, 0, 1.1, .5, 1.1, ESCURA, { ao: .6 }); caixa('pedra', 0, .95, 0, .6, 1, .6, PEDRA); cilindro('pedra', 0, 1.6, 0, .6, .32, .36, CLARA, 8); for (let i = 0; i < 5; i++) por('azulado', new T.ConeGeometry(.2 - i * .02, .8 - i * .1, 7), TR(S(i * 2.2) * .17, 2, K(i * 2.2) * .17), 0x2a9ad0); clarao(0, 2.1, .2, 0x40d0ff); }); fecha(x, z, .55, .55); }

  // ---------- 1. acampamento ----------
  function tenda(x, z, g, cor) {
    em(x, z, g, () => {
      const L = 1.7, W = 1.6, A = 2.1; for (const s of [1, -1]) { por('pano', malha([s * W, .05, -L, s * W, .05, L, 0, A, L, 0, A, -L], [s, .7, 0, s, .7, 0, s, .7, 0, s, .7, 0], [0, 0, 2, 0, 2, 1.4, 0, 1.4], null, s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]), null, cor); pau([s * W * 1.04, 0, L], [-s * .22, A + .4, L], .1); pau([s * W * 1.04, 0, -L], [-s * .22, A + .4, -L], .1); neve(s * W * 1.05, 0, 0, .6, .4); }
      pau([0, A, -L - .2], [0, A, L + .2], .1); por('liso', malha([-W * .9, .06, L - .5, W * .9, .06, L - .5, 0, A * .92, L - .5], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, .5, 1], null, [0, 1, 2]), null, 0x1c1a26);
      por('pano', malha([-W * .95, .05, L, -.35, .05, L + .1, 0, A, L], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, .5, 1], null, [0, 1, 2]), null, 0xb59a78); caixa('pano', .3, .12, L + .3, 1.1, .1, 1.4, 0x7c4a42);
    }); C.REDONDOS.push([m(x), m(z), 1.7]);
  }
  function acampamento() {
    tenda(24.6, 53.2, .7, 0xa8845e); tenda(26.6, 49.6, .25, 0x8a6e62);
    em(27.6, 53.6, 0, () => { for (let i = 0; i < 9; i++) { const a = i * .698; por('ponte', new T.DodecahedronGeometry(.2), TR(S(a) * .72, .06, K(a) * .72, i), sorte(TONS)); } for (let i = 0; i < 4; i++) { const a = i * .785; pau([S(a) * .55, .1, K(a) * .55], [-S(a) * .55, .24, -K(a) * .55], .14, 0x4a3324); } for (const [a, h, c] of [[0, 1, 0xd84a08], [.15, .72, 0xe8780c], [-.16, .66, 0xe8780c], [.02, .55, 0xf6b43c]]) por('fogo', new T.ConeGeometry(.24 - h * .05, h, 7), TR(a, .15 + h / 2, h < .6 ? .14 : 0), c); clarao(0, .9, .3, 0xff8a3a); C.FUMACA.push(mundo(0, 1.4, 0)); }); C.REDONDOS.push([m(27.6), m(53.6), .8]);
    for (const [x, z, g] of [[27.7, 55.1, 1.6], [29.1, 53.2, .3]]) em(x, z, g, () => { cilindro('madeira', 0, .22, 0, .24, .24, 1.7, 0x6a4e38, 9, { rx: PI / 2 }); neve(0, .38, -.4, .26, .3); });
    em(23.6, 55.6, .3, () => { for (const s of [1, -1]) { pau([s * .5, .12, -1.1], [s * .5, .12, 1], .1); pau([s * .5, .12, 1], [s * .5, .55, 1.4], .1); } for (let i = 0; i < 5; i++) caixa('madeira', 0, .32, -.9 + i * .42, 1.2, .07, .34, sorte(PAU)); caixa('madeira', -.1, .66, -.4, .8, .6, .7, 0x7a5638); caixa('pano', .1, .55, .45, .8, .4, .6, 0x8c7a5c); neve(-.1, .95, -.4, .44, .25); }); C.REDONDOS.push([m(23.6), m(55.6), .9]); // trenó
    for (const [x, z] of [[27.2, 58.6], [32.8, 58.6]]) { em(x, z, 0, () => { pau([0, 0, 0], [0, 2.3, 0], .2); caixa('metal', 0, 2.35, .3, .06, .06, .7, 0x3a3f4c); caixa('lanterna', 0, 2, .55, .24, .34, .24, 0xffc070); caixa('metal', 0, 2.2, .55, .32, .07, .32, 0x3a3f4c); neve(0, 2.3, 0, .2, .5); neve(0, 0, 0, .5); clarao(0, 2, .8, 0xffa050); }); C.REDONDOS.push([m(x), m(z), .2]); }
  }

  // ---------- 3 e 6. toca dos ursos e caverna azul: um arco de rochas encostado na montanha ----------
  function gruta(x, z, w, h, azul) {
    em(x, z, 0, () => {
      const n = 11; for (let i = 0; i < n; i++) { const a = i / (n - 1) * PI, r = w * .2; for (const [f, d] of [[1.12, 0], [1.42, -.9]]) rocha(K(a) * w * f * .62, S(a) * h * f - .1, d + rnd(-.2, .2), r * rnd(.95, 1.3) * f, S(a) > .5); }
      for (const [a, b, r] of [[-.95, -1.2, .32], [.95, -1.2, .32], [0, -2.2, .48], [-.5, -2, .36], [.5, -2, .36]]) rocha(a * w, h * (r > .4 ? .9 : .4), b, w * r);
      por('liso', new T.CircleGeometry(1, 20, 0, PI).scale(w * .56, h * .95, 1), TR(0, 0, -.35), azul ? 0x0c3454 : 0x0a0c16);
      if (azul) { por('ciano', new T.CircleGeometry(1, 18, 0, PI).scale(w * .4, h * .7, 1), TR(0, 0, -.3), 0x1a6ea8); por('azulado', new T.CircleGeometry(1, 16, 0, PI).scale(w * .2, h * .36, 1), TR(0, 0, -.26), 0x2ab4e0); for (const [a, q, r] of [[-.42, 1.9, .26], [-.3, 1.1, .18], [.44, 1.7, .24], [.3, .9, .16]]) agulha(a * w, .1, q, r, 'ciano', 0x2c86c4, 0x74d0f2, 0, 0); clarao(0, 1.2, 1.2, 0x30d0ff); } pingentes(0, h * .98, .3, w * .8, 9, azul ? 1.1 : .6);
    }); fecha(x, z - .9, w * .95, 1.5);
  }
  function ossos(x, z) { em(x, z, rnd(0, 6), () => { for (let i = 0; i < 5; i++) galho([[rnd(-.6, .6), .08, rnd(-.5, .5)], [rnd(-.6, .6), .16, rnd(-.5, .5)]], .06, .05, 0xd8d2c0, 'liso', 5); por('liso', new T.SphereGeometry(.2, 9, 7).scale(1, .85, 1.3), TR(.2, .16, .1), 0xe4decc); }); }

  // ---------- 7. passo do gigante: agulhas de gelo e marcos de pedra ----------
  function passo() {
    for (const [x, s] of [[22.6, 1], [37.4, -1]]) { em(x, 19, 0, () => { agulha(0, 0, 6.4, .95, 'gelo', 0x9ccbe6, 0xe2f4ff, .3, s * .04); agulha(s * 1, .7, 3.6, .6, 'gelo', 0x8abede, 0xd4eeff, 1, s * .14); agulha(-s * .7, .9, 2.6, .5, 'gelo', 0x9ccbe6, 0xe2f4ff, 2, -s * .1); for (let i = 0; i < 5; i++) neve(S(i * 1.3) * 1.1, 0, K(i * 1.3) * 1.1, .7); }); C.REDONDOS.push([m(x), m(19), 1.5]); }
    for (const [x, z] of [[27.4, 23.4], [32.6, 23.4], [27.4, 14.9], [32.6, 14.9]]) { em(x, z, 0, () => { for (let i = 0; i < 4; i++) por('ponte', new T.CylinderGeometry(.5 - i * .1, .56 - i * .1, .34, 7), TR(rnd(-.05, .05), .15 + i * .32, 0, i), sorte(TONS)); neve(0, 1.3, 0, .24, .5); }); C.REDONDOS.push([m(x), m(z), .5]); }
  }

  // ---------- 8. santuário da ordem de Selene ----------
  function santuario() {
    em(30, 7, 0, () => { // terreiro de lajes, com neve por cima
      for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) { if (O.hash(i, j, 3) < .1) continue; caixa('pedra', (i - 5.5) * 1.12 + (j % 2) * .3, .02 + rnd(-.015, .02), (j - 3) * 1.12, 1.07, .14, 1.07, sorte([0x8b98b6, 0x7c89a8, 0x99a5c0])); }
      for (let i = 0; i < 5; i++) neve(sorte([-1, 1]) * rnd(5, 6.6), .02, rnd(-3.6, 3.8), rnd(.4, .8), .3);
    });
    em(30, 4.1, 0, () => {
      for (let i = 0; i < 3; i++) caixa('pedra', 0, .14 + i * .24, 1.3 - i * .4 - 1, 13.4 - i * .5, .26, 4 - i * .4, [ESCURA, PEDRA, CLARA][i], i ? {} : { ao: .6 }); const Y = .75;
      caixa('pedra', 0, Y + 2.2, -1.9, 12.2, 4.4, .6, 0x74809e); for (const x of [-5.4, -3.3, 3.3, 5.4]) caixa('pedra', x, Y + 2, -1.52, .7, 3.6, .2, ESCURA); por('liso', new T.CircleGeometry(1, 18, 0, PI).scale(1.15, .9, 1), TR(0, Y + 2.5, -1.55), 0x14284a); caixa('liso', 0, Y + 1.25, -1.58, 2.3, 2.5, .06, 0x14284a); // porta selada
      for (const s of [1, -1]) caixa('pedra', s * 1.35, Y + 1.5, -1.5, .4, 3, .3, CLARA); lua(0, Y + 1.9, -1.5, .62);
      for (const x of [-5.6, -3.4, 3.4, 5.6]) { caixa('pedra', x, Y + .15, .6, 1.15, .3, 1.15, ESCURA); for (let i = 0; i < 5; i++) cilindro('reboco', x, Y + .62 + i * .72, .6, .4, .42, .7, sorte([CLARA, 0xc4cee0, 0xaab6ce]), 12); caixa('pedra', x, Y + 4, .6, 1.1, .3, 1.1, CLARA); neve(x, Y, 1.2, .6, .3); }
      caixa('reboco', 0, Y + 4.4, -.5, 13.2, .55, 3.4, PEDRA); caixa('metal', 0, Y + 4.4, 1.22, 13.2, .12, .06, OURO); pingentes(0, Y + 4.13, 1.2, 12.6, 26, .7);
      const q = new T.Shape(); q.moveTo(-6.6, 0); q.lineTo(0, 2.3); q.lineTo(6.6, 0); por('reboco', new T.ExtrudeGeometry(q, { depth: .7, bevelEnabled: false }), TR(0, Y + 4.68, .5), 0x7f8cae); for (const s of [1, -1]) { dentro(TR(s * 3.4, Y + 5.95, -.5, 0, 0, -s * .335), () => { caixa('pedra', 0, 0, 0, 7.3, .3, 3.7, 0x4b5a80); caixa('liso', 0, .2, -.1, 7.1, .16, 3.4, NEVE); }); } lua(0, Y + 5.6, 1.24, .6); neve(0, Y + 7.1, -.5, .8, .4);
    }); fecha(30, 3.3, 8.8, 3.4);
    em(30, 7.6, 0, () => { // altar com o cristal
      for (const [r, h, c] of [[1.75, .3, ESCURA], [1.4, .6, PEDRA], [1.05, .95, CLARA]]) cilindro('pedra', 0, h / 2, 0, r, r + .06, h, c, 8); por('metal', new T.TorusGeometry(1.08, .06, 6, 24).rotateX(PI / 2), TR(0, .93, 0), OURO); agulha(0, 0, 3, .3, 'azulado', 0x2aa0d8, 0xa0f0ff); for (let i = 0; i < 4; i++) agulha(S(i * 1.57 + .5) * .42, K(i * 1.57 + .5) * .42, 1.75, .14, 'ciano', 0x2c86c4, 0x74d0f2, i * 1.57 + .5, .22); clarao(0, 2, .5, 0x40e0ff);
    }); C.REDONDOS.push([m(30), m(7.6), 1.75]); braseiro(24.4, 9); braseiro(35.6, 9);
    for (const s of [1, -1]) { em(30 + s * 7.4, 6.6, 0, () => { caixa('pedra', 0, .3, 0, 1.3, .6, 1.3, ESCURA, { ao: .6 }); caixa('pedra', 0, 1.9, 0, .7, 2.7, .5, PEDRA); por('pedra', new T.ConeGeometry(.5, .7, 4).rotateY(PI / 4), TR(0, 3.55, 0), CLARA); lua(0, 2.3, .28, .26); neve(0, .6, .3, .6, .3); }); fecha(30 + s * 7.4, 6.6, .65, .65); }
  }
  const lua = (x, y, z, r) => { por('azulado', new T.TorusGeometry(r, r * .13, 6, 26, 4.5), TR(x, y, z, 0, 0, -.68 - PI / 2 + PI), 0x5cd8ff); por('azulado', new T.OctahedronGeometry(r * .3).scale(.7, 1.4, .5), TR(x, y, z), 0xb0f2ff); }; // o emblema: lua com um cristal

  // ---------- 4. lago rachado ----------
  function gelo(grupo) {
    const n = 1024, q = document.createElement('canvas'); q.width = q.height = n; const g = q.getContext('2d'), a = g.createRadialGradient(512, 512, 60, 512, 512, 512); a.addColorStop(0, '#2f6f9c'); a.addColorStop(.6, '#5b9fc6'); a.addColorStop(.92, '#a5d2e8'); a.addColorStop(1, '#dcecf8'); g.fillStyle = a; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) { const x = rnd(0, n), y = rnd(0, n), r = rnd(30, 120), d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, i % 3 ? 'rgba(230,246,255,.16)' : 'rgba(14,54,96,.2)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, n, n); }
    const racha = (x, y, a, l, e) => { g.lineCap = 'round'; const p = [[x, y]]; for (let i = 0; i < l; i++) { a += rnd(-.5, .5); x += S(a) * 34; y += K(a) * 34; p.push([x, y]); if (e > 3 && rnd() < .34) racha(x, y, a + sorte([-1, 1]) * rnd(.5, 1), Math.ceil(l * .4), e * .5); } for (const [cor, w, dx] of [['rgba(226,246,255,.75)', e * 1.9, 2], ['#0c2c4c', e, 0]]) { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); p.forEach(([X, Y]) => g.lineTo(X + dx, Y + dx)); g.stroke(); } };
    for (let i = 0; i < 10; i++) racha(512, 512, i * .628 + rnd(-.2, .2), 13, rnd(5, 9)); for (let i = 0; i < 12; i++) racha(rnd(120, 900), rnd(120, 900), rnd(0, 6), 6, 2.4);
    const t = new T.CanvasTexture(q); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const p = [0, 0, 0], no = [0, 1, 0], u = [.5, .5], ix = [], N = 72; for (let i = 0; i < N; i++) { const f = i / N * 2 * PI, r = 1 + .05 * S(3 * f + 1) + .035 * S(7 * f); p.push(S(f) * LAGO[2] * 1.3 * r, 0, K(f) * LAGO[3] * 1.3 * r); no.push(0, 1, 0); u.push(.5 + S(f) * .5, .5 - K(f) * .5); ix.push(0, i + 1, (i + 1) % N + 1); }
    const y = base(LAGO[1]) + .05, o = new T.Mesh(malha(p, no, u, null, ix), O.ajustar(new T.MeshStandardMaterial({ map: t, roughness: .22, metalness: .1 }), { recorte: false })); o.position.set(m(LAGO[0]), y, m(LAGO[1])); o.receiveShadow = true; o.renderOrder = 1; o.name = 'gelo'; grupo.add(o);
    const chapa = (r, desenha) => { const c = document.createElement('canvas'); c.width = c.height = n; const h = c.getContext('2d'); h.translate(512, 512); h.strokeStyle = '#38d8ff'; h.lineCap = 'round'; h.shadowColor = '#18b8ff'; h.shadowBlur = 24; desenha(h); const x = new T.CanvasTexture(c); x.encoding = T.sRGBEncoding; x.anisotropy = 4; const k = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: x, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); k.position.set(m(LAGO[0]), y + .03, m(LAGO[1])); k.renderOrder = 2; grupo.add(k); return k; }, roda = (h, r, l) => { h.lineWidth = l; h.beginPath(); h.arc(0, 0, r, 0, 7); h.stroke(); };
    runas = [chapa(5.4, h => { roda(h, 486, 13); roda(h, 372, 8); for (let i = 0; i < 28; i++) { h.save(); h.rotate(i * PI / 14); h.translate(0, -429); h.lineWidth = 8; h.beginPath(); const v = [[-15, -26], [15, -26], [-15, 0], [15, 0], [-15, 26], [15, 26], [0, -26], [0, 26]]; for (let k = 0; k < 4; k++) { h.moveTo(...v[Math.floor(O.hash(i, k, 81) * 8)]); h.lineTo(...v[Math.floor(O.hash(i, k, 82) * 8)]); } h.stroke(); h.restore(); } }), chapa(3.7, h => { roda(h, 470, 9); roda(h, 190, 12); h.lineWidth = 9; for (const v of [0, PI / 4]) { h.beginPath(); for (let i = 0; i < 5; i++) h.lineTo(S(v + i * PI / 2) * 462, K(v + i * PI / 2) * 462); h.stroke(); } })];
  }
  let runas = [];

  // ---------- mata, pedras e a passagem fechada do Deserto ----------
  function arredores() {
    const PINHOS = [[5.6, 45.6], [8.2, 43.9], [16.2, 44.6], [4.9, 52.4], [7.6, 54.4], [17.8, 53.6], [54.8, 44.6], [55.6, 52], [42.2, 53], [42.4, 44.8], [23.2, 49.4], [36.6, 49.4], [36.9, 56.6]]; for (const [x, z] of PINHOS) pinheiro(m(x), m(z), rnd(3.6, 5), true, NEVADO);
    for (let i = 0, k = 0; i < 4000 && k < 125; i++) { const X = rnd(-8, 68), Z = rnd(-6, 66), d = -vales(X, Z); if (d < 1 || d > 7.5 || Math.hypot(X - 8, Z - 12.6) < 3) continue; const x = m(X), z = m(Z), cabe = folga(X, Z) - (altura(x, z) - base(Z)) + .6, h = Math.min(rnd(3, 6.4), cabe); if (h < 1.5 || Math.abs(altura(x + .8, z) - altura(x - .8, z)) + Math.abs(altura(x, z + .8) - altura(x, z - .8)) > 2.6) continue; k++; pinheiro(x, z, h, false, NEVADO); }
    for (let i = 0, k = 0; i < 6000 && k < 150; i++) { const X = rnd(1, 59), Z = rnd(1, 59), d = vales(X, Z); if (d > .55 || d < -.9 || dTrilha(X, Z) < 1.3) continue; k++; pedra(X, Z, d > .1 ? rnd(.12, .3) : rnd(.35, .8)); }
    for (let i = 0, k = 0; i < 5000 && k < 90; i++) { const X = rnd(-6, 66), Z = rnd(-6, 60), d = -vales(X, Z), x = m(X), z = m(Z), y = altura(x, z), r = rnd(.8, 2.1); if (d < 1.6 || d > 9 || Math.abs(altura(x + .8, z) - altura(x - .8, z)) + Math.abs(altura(x, z + .8) - altura(x, z - .8)) < 2.2 || y - base(Z) + r > folga(X, Z) + 1) continue; k++; em(X, Z, 0, () => { rocha(0, 0, 0, r); rocha(r * .9, -.4, .5, r * .65); }); } // afloramentos nas encostas
    em(3.6, 9.6, .3, () => { for (const s of [1, -1]) { cilindro('madeira', s * 1.9, .8, 0, .15, .18, 2.2, 0x5b4530, 8); caixa('madeira', 0, .9, s * .06, 4.2, .22, .1, 0x6a4e38, { rz: s * .32 }); neve(s * 1.9, 1.9, 0, .22, .5); } for (const [x, r] of [[-1.4, .7], [0, .9], [1.3, .75]]) rocha(x, r * .3, -1.2, r); }); C.SOLIDOS.push([m(.4), m(8), m(7.6), m(10)]);
  }

  C.construir = () => {
    pinturas(); G.calcular(); window.Natureza.fecharFora(anda); acampamento(); gruta(48.5, 43.9, 3.4, 2.6); ossos(51.4, 45.6); ossos(45.6, 45.4); gruta(50, 23.2, 4.4, 3.6, true); passo(); santuario();
    for (const [x, z, s] of [[6, 27, 1.5], [13.6, 25.6, 1.2], [5.4, 33.4, 1.1], [14.4, 34, 1.3], [10, 23.8, 1], [20.8, 30.4, 1.1], [39.4, 38.8, 1.2], [21.6, 40, .9], [38.6, 29.8, 1], [45, 32.4, .9], [55, 31.6, 1]]) cristais(x, z, s); arredores();
    noChao(m(35.2), m(52.6), () => window.Marcos.portal(m(35.2), m(52.6))); C.PORTAL.y = altura(m(35.2), m(52.6));
  };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = []; window.Salas = {};
  window.Marcos.mover = (dt, t) => { if (runas.length) { const w = calmo ? .1 : 1; runas[0].rotation.y = t * .05 * w; runas[1].rotation.y = -t * .04 * w; runas[1].material.opacity = .8 + .2 * S(t * 1.1 * w); } };
  function montar(cidade, brilho) {
    placa(cidade, m(27), m(57.2), 'Pradaria Inicial'); placa(cidade, m(6.9), m(12), 'Deserto · em breve'); gelo(cidade);
    for (const [l, cor] of LUMES) { const b = brilho(cor, 3); b.position.copy(l); b.material.opacity = .17; cidade.add(b); }
  }
  window.Mundo = {
    limites: [m(.35), m(.35), m(59.65), m(59.85)], inicio: [m(30), m(55)], passo: 5.4, casa: .65, tufos: 700, capim: [0xb8c4a8, 0xa4b49c, 0xccd4bc], campo: [-39, -39, 39, 39], aves: null, avesAlto: 4, longe: 66, inclina: .68, montar, chao: g => G.criarChao(g),
    horas: {
      dia: { sol: 0xc4d8ff, fs: 1.3, ceu: 0x86a4ea, chao: 0x4a5c88, fc: .72, nevoa: 0x6c8cc0, noite: .55, ator: 0xe4ecfc },
      tarde: { sol: 0xf0b8c8, fs: 1.3, ceu: 0x8a8cd4, chao: 0x4a4c80, fc: .72, nevoa: 0x8486b8, noite: .75, ator: 0xe0d4ec },
      noite: { sol: 0x8cb4ff, fs: 1, ceu: 0x4a68b0, chao: 0x2c3c68, fc: 1, nevoa: 0x182a50, ator: 0xa8bce8 }
    }, flores: null, gente: [], nomes: {}
  };
})();
