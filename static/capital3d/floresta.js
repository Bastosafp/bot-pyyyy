// A Floresta Sombria: árvore anciã com rosto, espíritos da estrada, ruína, ninho do cristal, salgueiros e árvores de luz,
// nos lugares de static/regions/floresta_sombria.tmj. A chuva e os trovões continuam sendo os do jogo (static/js/mapa.js).
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, por, malha, folhagem, suave, ruido, MAT } = O, { pinheiro, arvore, arredar, flor, cogumelo, noChao, galho, placa } = window.Natureza;
  const CASCA = 0x7a5638, RAIZ = 0x6a3d2c, MUSGO = [0x5f8a35, 0x4a7430, 0x7ba043], COPA = [0x4f8a34, 0x3b7030, 0x67a03c, 0x2f5e2c], LUME = [0x1f7a5c, 0x176650, 0x2c9068, 0x0f4f45], ESCURO = [0x3d8a52, 0x337a4a, 0x4a9a58];
  const S = Math.sin, K = Math.cos, m = b => (b - 30) * 1.3;

  // ---------- traçados, em blocos ----------
  const G = window.criarTerreno({
    estradas: [[1.25, [[30, 15.6], [29.9, 22], [30.1, 30], [29.9, 38], [30.1, 46], [30, 54], [30, 92]]], [.85, [[29, 33.6], [22, 34.4], [14, 32.8], [7, 33.4], [-24, 33.2]]]], // sul: Pradaria Inicial; oeste: Pântano Maldito
    terreiros: [[m(30.5), m(9.7), 4.6, 2.3], [m(24.5), m(55.9), 2.4, 1.6], [m(28.3), m(55.9), 3.6, .7], [m(42.5), m(35.4), 3, .9]],
    morros: [[9, 15, 6.5, 2], [22, 17, 5, 1.6], [37.5, 9, 4, 1.2], [47, 23.5, 7, 2.2], [9, 34, 6, 1.7], [22, 31, 5, 1.6], [36.5, 34.5, 4.5, 1.3], [44, 48.5, 5.5, 1.5], [21, 49.5, 5.5, 1.9], [54, 27, 4, 1.2], [36, 20.5, 4, 1.1], [51, 49, 4.5, 1.4], [20, 3.5, 5, 1.6], [48, 2.5, 5, 1.5], [3.5, 20, 3.8, 1.4], [35.5, 49.5, 3.8, 1.2]],
    planos: [[30.5, 9.5, 8, 5.5], [24.5, 55.5, 3.4, 3], [42.5, 34.8, 5, 3], [52.8, 37.6, 4, 2.6], [30, 15.7, 4, 2]],
    serra: [13, 4], grama: [.38, .86, .4], terra: [.6, .6, .56], folhas: .42
  });

  function criarPinturas() {
    window.Natureza.criarPinturas();
    const brilhante = (cor, f) => O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: f }));
    MAT.lume = brilhante(0xffd98a, .95); MAT.azul = brilhante(0x1668ff, .6);
    const rama = O.tela(128, (g, n) => { // ramo de salgueiro: folhas finas caindo de um fio
      for (let i = 0; i < 210; i++) { const y = rnd(.02, .97), l = Math.floor(rnd(95, 225) + 30 * y), x = n * (.5 + rnd(-.34, .34) * (1 - .45 * y)), d = rnd(-5, 5), c = rnd(.09, .19) * n; g.strokeStyle = `rgb(${l},${l},${Math.floor(l * .85)})`; g.lineWidth = rnd(2.5, 5); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, (1 - y) * n); g.lineTo(x + d, (1 - y) * n + c); g.stroke(); }
    });
    MAT.rama = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, map: rama, alphaTest: .4, side: T.DoubleSide, roughness: .85 }), { vento: .08, semVirar: true }); MAT.rama.sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: rama, alphaTest: .4 });
    const teia = O.tela(128, (g, n) => { g.strokeStyle = '#fff'; g.lineWidth = 2.2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(n / 2, n / 2); g.lineTo(n / 2 + K(i * .785) * n * .5, n / 2 + S(i * .785) * n * .5); g.stroke(); } for (let r = 1; r < 6; r++) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(n / 2 + K(i * .785) * n * .088 * r, n / 2 + S(i * .785) * n * .088 * r); g.stroke(); } });
    MAT.teia = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, map: teia, alphaTest: .35, side: T.DoubleSide, emissive: 0x555555 }));
  }

  // ---------- peças da mata ----------
  const raizes = (n, r, alt, cor, g = .16) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + rnd(-.25, .25), l = r * rnd(.8, 1.25); galho([[S(a) * r * .2, alt, K(a) * r * .2], [S(a) * r * .5, alt * .35, K(a) * r * .5], [S(a + .2) * l * .85, .1, K(a + .2) * l * .85], [S(a + .1) * l * 1.2, -.12, K(a + .1) * l * 1.2]], g, g * .3, cor); } };
  const copa = (nos, n, tam, cores, f = .85) => { const h = nos.reduce((s, q) => s + q[1], 0) / nos.length, R = Math.max(...nos.map(q => Math.hypot(q[0], q[1] - h, q[2]) + q[3])), peso = nos.map(q => q[3] ** 2), soma = peso.reduce((a, b) => a + b); folhagem(n, tam, v => { let k = 0, s = rnd() * soma; while (k < nos.length - 1 && (s -= peso[k]) > 0) k++; const [x, y, z, r] = nos[k], a = rnd(0, 6.283), b = Math.acos(rnd(-1, 1)), q = r * Math.pow(rnd(), .25); v.set(x + S(b) * K(a) * q, y + K(b) * q * f, z + S(b) * S(a) * q); }, [0, h - 1, 0, R], cores); };
  const pendente = (x, y, z, l) => { cilindro('liso', x, y - l / 2, z, .012, .012, l, 0xd9c9a0, 4); por('lume', new T.OctahedronGeometry(.075), TR(x, y - l, z), 0xfff3c4); };
  const capinzal = (x, z, r, n = 12) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), q = r * rnd(.7, 1.15), s = rnd(.25, .45), g = new T.PlaneGeometry(s * 2, s * 1.5).translate(0, s * .7, 0); por('capim', g, TR(x + S(a) * q, 0, z + K(a) * q, rnd(0, 3)), 0x3f8a50); } };
  function samambaia(x, z, s = 1, cor = 0x4c9a3c) { noChao(x, z, () => { for (let i = 0; i < 7; i++) { const a = i * .9 + rnd(-.2, .2), g = new T.PlaneGeometry(.34 * s, .95 * s, 1, 3).translate(0, .47 * s, 0), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const h = p.getY(k); p.setZ(k, h * h * .62 / s); p.setY(k, h * .72); } for (let k = 0; k < p.count; k++) g.attributes.normal.setXYZ(k, 0, 1, .2); por('rama', g, TR(x, 0, z, a, .35), cor); } }); }
  const toco = (x, z, r = .3) => noChao(x, z, () => { cilindro('madeira', x, .2, z, r, r * 1.35, .42, 0x7c3a28, 9, { ao: .6 }); cilindro('madeira', x, .42, z, r * .86, r * .86, .03, 0xc98a5a, 9); for (let i = 0; i < 4; i++) caixa('madeira', x + S(i * 1.57 + .4) * r * 1.2, .06, z + K(i * 1.57 + .4) * r * 1.2, .13, .14, .4, 0x6a3020, { ry: i * 1.57 + .4, rx: .25 }); C.REDONDOS.push([x, z, r + .05]); });

  function luminosa(x, z, s) { // árvore de copa azulada com fios de luz
    noChao(x, z, () => dentro(TR(x, 0, z, rnd(0, 6)), () => {
      galho([[0, -.1, 0], [.12 * s, 1.2 * s, .05], [-.1 * s, 2.3 * s, 0], [.05, 3.4 * s, 0]], .48 * s, .24 * s, CASCA, 'madeira', 9); galho([[.05, 0, .1], [-.2 * s, 1 * s, .2 * s], [.2 * s, 2.2 * s, .1 * s]], .3 * s, .14 * s, 0x8f6a44); raizes(6, 1.1 * s, .7 * s, CASCA, .17 * s);
      const nos = [[0, 4.5 * s, 0, 1.6 * s]]; for (let i = 0; i < 6; i++) { const a = i * 1.047, r = rnd(1.35, 1.7) * s, y = rnd(3.2, 4.2) * s; nos.push([S(a) * r, y, K(a) * r, rnd(.85, 1.15) * s]); galho([[0, 2.1 * s, 0], [S(a) * r * .5, y * .8, K(a) * r * .5], [S(a) * r, y, K(a) * r]], .13 * s, .05 * s, CASCA); }
      copa(nos, Math.round(190 * s), 1.05 * s, LUME); for (let i = 0; i < 13 * s; i++) { const a = rnd(0, 6.283), r = rnd(1, 2.4) * s; pendente(S(a) * r, rnd(2.7, 3.3) * s, K(a) * r, rnd(.5, 1.5) * s); } capinzal(0, 0, .9 * s);
    }));
    const y = G.altura(x, z); C.REDONDOS.push([x, z, .5 * s]); C.LAMPADAS.push(new T.Vector3(x, y + 2.3 * s, z + 1.2 * s));
  }
  function casaToco(x, z) { // toco enorme com domo de musgo, cipós, luzes e cogumelos vermelhos
    noChao(x, z, () => dentro(TR(x, 0, z), () => {
      cilindro('madeira', .1, .75, 0, .78, 1.12, 1.6, RAIZ, 12, { ao: .55 }); cilindro('madeira', .1, 1.57, 0, .72, .72, .06, 0xb98a64, 12); raizes(8, 1.6, .9, RAIZ, .22); galho([[.35, 1.3, -.2], [.55, 2.3, -.25], [.45, 3.1, -.2]], .34, .24, CASCA);
      copa([[.45, 3.7, -.2, 1.35], [-.4, 3.4, -.1, .8], [1.3, 3.4, -.1, .8]], 190, .8, [0x3f8a45, 0x2f7440, 0x57a04c]); copa([[-1.2, 2.2, .25, .62]], 50, .6, LUME); galho([[-.4, 1.2, .1], [-.95, 1.5, .2], [-1.2, 1.9, .25]], .14, .08, RAIZ);
      for (let i = 0; i < 16; i++) { const a = rnd(0, 6.283), r = rnd(1, 1.6), h = rnd(.6, 1.7); por('rama', new T.PlaneGeometry(.22, h).translate(0, -h / 2, 0), TR(.45 + S(a) * r, 3.2, -.2 + K(a) * r, a), 0x3f8a45); }
      for (const [a, r, l] of [[.3, 1.2, .9], [1.4, 1.5, .8], [-.8, 1.3, 1], [2.6, 1.3, .7], [-1.6, 1.4, .6]]) pendente(.45 + S(a) * r, 3.1, -.2 + K(a) * r, l);
      for (const [a, b, s] of [[.35, .85, 1.9], [-.15, 1.05, 1.4], [.75, .75, 1.25]]) dentro(TR(0, s > 1.5 ? .75 : .3, 0), () => { cilindro('liso', a, .13 * s, b, .05 * s, .07 * s, .26 * s, 0xf3ead6, 7); por('liso', new T.SphereGeometry(.17 * s, 10, 5, 0, 6.3, 0, 1.6), TR(a, .24 * s, b, 0, .2), 0xc8281f); for (let k = 0; k < 6; k++) bola('liso', a + S(k * 1.05) * .11 * s, .34 * s, b + K(k * 1.05) * .11 * s, .032, 0xffffff); });
      capinzal(0, 0, 1.6, 16);
    }));
    C.REDONDOS.push([x + .05, z, 1.25]); C.LAMPADAS.push(new T.Vector3(x + .4, G.altura(x, z) + 2.2, z + 1.5));
  }
  function salgueiro(x, z, s = 1) {
    noChao(x, z, () => dentro(TR(x, 0, z, rnd(0, 6)), () => {
      galho([[0, -.1, 0], [.1, 1.1 * s, 0], [-.1, 2.3 * s, .1], [0, 3.6 * s, 0]], .5 * s, .26 * s, RAIZ, 'madeira', 9); raizes(6, 1.2 * s, .7 * s, RAIZ, .19 * s);
      const p = [], n = [], u = [], c = [], ix = [], cs = [0x8aa83a, 0x6f9433, 0x5a7f2e].map(O.corLin);
      const cachos = [[0, 5.1, 0]]; for (let i = 0; i < 9; i++) { const a = i * .698 + rnd(-.15, .15), r = i % 2 ? 1.9 : 1.15; cachos.push([S(a) * r, i % 2 ? 3.9 : 4.7, K(a) * r]); galho([[0, 2.4 * s, 0], [S(a) * r * .5 * s, 3.9 * s, K(a) * r * .5 * s], [S(a) * r * s, (i % 2 ? 3.9 : 4.7) * s, K(a) * r * s]], .13 * s, .05 * s, RAIZ); }
      for (const [cx, cy, cz] of cachos) for (let i = 0; i < 15; i++) { // cada cacho cai em volta da ponta do galho
        const a = i / 15 * 6.283 + rnd(-.2, .2), sx = S(a), sz = K(a), r = rnd(.45, .72), h = Math.min(cy - .5, rnd(1.5, 2.7)), l = rnd(.2, .3), cor = cs[i % 3], b = p.length / 3;
        for (const [d, y, v] of [[.05, .55, 1], [.7, .3, .75], [1, -h * .45, .4], [1.05, -h, 0]]) for (const e of [-1, 1]) { p.push((cx + sx * r * d + sz * e * l) * s, (cy + y) * s, (cz + sz * r * d - sx * e * l) * s); n.push(sx * .8, .55, sz * .8); u.push((e + 1) / 2, 1 - v); const L = .5 + .62 * v; c.push(cor.r * L, cor.g * L, cor.b * L); }
        for (let k = 0; k < 6; k += 2) ix.push(b + k, b + k + 2, b + k + 1, b + k + 1, b + k + 2, b + k + 3);
      }
      por('rama', malha(p, n, u.map((v, i) => i % 2 ? 1 - v : v), c, ix)); capinzal(0, 0, 1 * s);
    }));
    C.REDONDOS.push([x, z, .55 * s]);
  }
  function cogumelos(x, z, s, hastes) { // pé de cogumelos brancos riscados de vermelho
    noChao(x, z, () => dentro(TR(x, 0, z), () => {
      for (const [a, h, r] of hastes) { const X = a * s, Y = h * s, Z = rnd(-.25, .25) * s; galho([[0, 0, 0], [X * .35, Y * .45, Z * .3], [X, Y, Z]], .13 * s, .06 * s, 0xe0c8a4, 'liso'); dentro(TR(X, Y, Z, rnd(0, 6), rnd(-.2, .2), -a * .18), () => { const chapeu = new T.SphereGeometry(r * s, 28, 7, 0, 6.2832, 0, 1.75).scale(1, 1.05, 1).toNonIndexed(), np = chapeu.attributes.position, tinta = []; for (let k = 0; k < np.count; k += 3) { const yy = (np.getY(k) + np.getY(k + 1) + np.getY(k + 2)) / 3 / (r * s), aa = Math.atan2(np.getX(k) + np.getX(k + 1) + np.getX(k + 2), np.getZ(k) + np.getZ(k + 1) + np.getZ(k + 2)), v = yy < .72 && Math.floor((aa / 6.2832 + .5) * 14) % 2 ? [.42, .035, .05] : yy < .12 ? [.5, .08, .09] : [.82, .74, .66]; for (let e = 0; e < 3; e++) tinta.push(...v); } chapeu.setAttribute('color', new T.Float32BufferAttribute(tinta, 3)); por('liso', chapeu, TR(0, -.05 * s, 0), 0xffffff); por('liso', new T.ConeGeometry(r * .92 * s, .12 * s, 14, 1, true).rotateX(Math.PI), TR(0, -.04 * s, 0), 0xb87f78); }); }
      capinzal(0, 0, .45 * s, 8);
    })); C.REDONDOS.push([x, z, .28 * s]);
  }
  const laranjas = (x, z) => noChao(x, z, () => { for (const [a, h, b, r] of [[0, .42, 0, .34], [-.35, .28, .12, .27], [.36, .3, .1, .29], [.08, .2, .38, .25], [-.18, .55, -.18, .24]]) { cilindro('liso', x + a, h / 2, z + b, .07, .1, h, 0xd98a4a, 7); por('liso', new T.CylinderGeometry(r, r * .45, .13, 9), TR(x + a, h, z + b, 0, .1), 0xd2691e); por('liso', new T.CylinderGeometry(r * .7, r * .9, .05, 9), TR(x + a, h + .08, z + b, 0, .1), 0xf0913a); } C.REDONDOS.push([x, z, .4]); });
  function tronco(x, z, giro, l = 2.4, r = .36, teia = false) { // tronco caído, oco, com musgo e teia
    noChao(x, z, () => dentro(TR(x, r * .8, z, giro), () => {
      const g = new T.CylinderGeometry(r * .92, r, l, 11, 1, true).rotateX(Math.PI / 2); por('madeira', g, null, 0x8a6a44, .8); por('madeira', new T.CylinderGeometry(r * .74, r * .74, l, 9, 1, true).scale(-1, 1, 1).rotateX(Math.PI / 2), null, 0x3a2a1c);
      for (const s of [1, -1]) por('madeira', new T.RingGeometry(r * .72, r, 11), TR(0, 0, s * l / 2, s > 0 ? 0 : Math.PI), 0xc29a68); cilindro('liso', 0, 0, 0, r * .7, r * .7, .05, 0x0e0a08, 9, { rx: Math.PI / 2 }); galho([[r * .5, r * .4, -l * .2], [r * 1.3, r * 1.2, -l * .25], [r * 1.5, r * 2, -l * .32]], .08, .04, 0x7a5a3a);
      folhagem(26, .34, v => v.set(rnd(-.8, .8) * r, r * rnd(.82, 1.05), rnd(-.45, .45) * l), [0, -.4, 0, 1], MUSGO); if (teia) por('teia', new T.PlaneGeometry(r * 2.6, r * 2.6), TR(-r * .8, r * .7, l * .46, -.4, -.25), 0xffffff);
    })); samambaia(x + K(giro) * .7 + .1, z - S(giro) * .5, 1, 0x57b044);
    const c = Math.abs(S(giro)), k = Math.abs(K(giro)); if (c < .2 || k < .2) C.SOLIDOS.push([x - Math.max(r, c * l / 2), z - Math.max(r, k * l / 2), x + Math.max(r, c * l / 2), z + Math.max(r, k * l / 2)]); else for (const t of [-.36, 0, .36]) C.REDONDOS.push([x + S(giro) * l * t, z + K(giro) * l * t, r + .05]);
  }

  // ---------- a árvore anciã ----------
  const ANCIA = { x: m(30.5), z: m(8.7) };
  function ancia() {
    dentro(TR(ANCIA.x, 0, ANCIA.z), () => {
      // tronco esculpido: cada marca é [ângulo, altura, força, largura, altura da marca]; o rosto olha para o sul
      const W = 110, H = 54, ALT = 5.6, MARCAS = [[.3, 3.3, -.34, .13, .17], [-.3, 3.3, -.34, .13, .17], [.13, 3.55, .2, .1, .11], [-.13, 3.55, .2, .1, .11], [.3, 3.67, .27, .13, .12], [-.3, 3.67, .27, .13, .12], [.5, 3.77, .2, .13, .13], [-.5, 3.77, .2, .13, .13], [0, 3.1, .22, .075, .42], [0, 2.72, .3, .12, .16], [.15, 2.66, .13, .07, .1], [-.15, 2.66, .13, .07, .1], [.44, 2.75, .17, .17, .3], [-.44, 2.75, .17, .17, .3], [0, 2.44, .1, .3, .09], [0, 2.2, -.26, .17, .075], [.2, 2.17, -.22, .1, .075], [-.2, 2.17, -.22, .1, .075], [0, 1.96, .17, .2, .11], [0, 1.6, .16, .22, .24]];
      const p = [], u = [], c = [], ix = [];
      for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
        const q = (i / W - .5) * 6.2832, a = q - .62 * S(q), y = j / H * ALT, base = 1.12 + 1.15 * Math.exp(-y * 1.25) * (.7 + .3 * K(a * 7 + .6)) + .5 * suave(3.9, ALT, y); let s = 0; for (const [b, h, f, l, t] of MARCAS) s += f * Math.exp(-(((a - b) / l) ** 2) - ((y - h) / t) ** 2);
        const veio = ruido(i / W, y / 9, 26, 3, 4), perto = Math.exp(-((a / .75) ** 2) - ((y - 2.8) / 1.2) ** 2), r = base * (1 + .13 * (veio - .5) * (1 - .6 * perto)) + s, l = Math.max(.1, Math.min(1.3, (.62 + .6 * veio) * (1 + s * (s < 0 ? 2.6 : 1.2))));
        p.push(S(a) * r, y - .15, K(a) * r); u.push(a * .55, y * .3); c.push(l, l * .97, l * .93); if (i < W && j < H) { const k = j * (W + 1) + i; ix.push(k, k + 1, k + W + 1, k + 1, k + W + 2, k + W + 1); }
      }
      const g = malha(p, p.map(() => 0), u, c, ix); g.computeVertexNormals(); por('madeira', g, null, 0x9a7048);
      for (const s of [1, -1]) por('lume', new T.SphereGeometry(.13, 10, 6).scale(1.35, .6, .6), TR(S(.3) * s * 1.02, 3.12, K(.3) * 1.02), 0xffdf8a);
      raizes(9, 2.7, .9, 0x7d5a3a, .3);
      const nos = [[0, 9.6, 0, 2.5]]; for (let i = 0; i < 9; i++) { const a = i * .698, r = i % 2 ? 4 : 2.9, y = i % 2 ? 7 : 8.6; nos.push([S(a) * r, y + rnd(-.3, .3), K(a) * r * .85, i % 2 ? 1.75 : 2.1]); galho([[S(a) * .7, 4.6, K(a) * .7], [S(a) * r * .5, 6, K(a) * r * .42], [S(a) * r, y, K(a) * r * .85]], .42, .12, 0x7d5a3a); }
      copa(nos, 1000, 1.5, COPA); for (let i = 0; i < 22; i++) { const a = rnd(0, 6.283), r = rnd(2.4, 5), h = rnd(1, 2.4); por('rama', new T.PlaneGeometry(.34, h).translate(0, -h / 2, 0), TR(S(a) * r, 6, K(a) * r * .85, a), 0x5f8a35); }
    });
    C.REDONDOS.push([ANCIA.x, ANCIA.z, 1.75]); C.LAMPADAS.push(new T.Vector3(ANCIA.x - 3.2, 1.6, ANCIA.z + 3.6));
    for (let i = 0; i < 15; i++) { const a = rnd(-2, 2), r = rnd(2.8, 5); samambaia(ANCIA.x + S(a) * r, ANCIA.z + K(a) * r * .55, rnd(.45, .75), 0x8a8a3a); }
    for (const [x, z, g] of [[31.2, 11.1, 1.2], [32, 11.3, 1.9], [31.6, 11.5, 1.5]]) noChao(m(x), m(z), () => dentro(TR(m(x), .08, m(z), g), () => galho([[-.8, 0, 0], [-.2, .06, .1], [.3, .02, -.05], [.85, .1, .12]], .07, .03, 0x7a5a3a)));
    cogumelo(m(28.4), m(11.3), 1.9, 0xe0503a);
  }

  // ---------- espíritos da estrada: madeira viva com um olho e a barriga clara ----------
  function espirito(x, z, lado) {
    noChao(x, z, () => dentro(TR(x, 0, z), () => {
      raizes(6, .75, .55, RAIZ, .13); cilindro('madeira', 0, .35, 0, .3, .5, .7, RAIZ, 10);
      const e = (mat, X, Y, Z, a, b, c, cor) => por(mat, new T.SphereGeometry(1, 16, 12).scale(a, b, c), TR(X, Y, Z), cor), anel = (Y, Z, r, k, cor) => por('liso', new T.TorusGeometry(r, .07, 6, 22).scale(1, k, 1), TR(0, Y, Z), cor);
      e('liso', 0, 1.15, 0, .52, .66, .45, 0x1f6b52); e('liso', 0, 1.12, .24, .33, .45, .25, 0xeadbb0); anel(1.12, .32, .37, 1.3, 0x2f9068); for (let i = 0; i < 3; i++) por('madeira', new T.TorusGeometry(.1 + i * .07, .018, 4, 14, 4.4), TR(0, 1.12, .5 - i * .035, 0, 0, i * 1.3), 0xa8814a);
      e('liso', 0, 2.05, 0, .4, .38, .36, 0x1f6b52); e('liso', 0, 2.05, .19, .27, .27, .2, 0xeadfc0); anel(2.05, .24, .29, 1, 0x2f9068); e('liso', 0, 2.05, .36, .1, .13, .05, 0x1a1410); bola('lume', .035, 2.1, .41, .035, 0xffffff);
      for (const s of [1, -1]) { galho([[s * .2, 2.3, 0], [s * .38, 2.65, 0], [s * .2, 2.85, .02], [s * .1, 2.66, .03]], .09, .04, 0x2f9068, 'liso'); const p = s === lado ? 1 : .8; galho([[s * .4, 1.4, .05], [s * .85 * p, 1.25, .12], [s * 1.12 * p, 1.6, .15], [s * .88 * p, 1.85, .15], [s * .74 * p, 1.62, .15]], .11, .045, 0x2f9068, 'liso'); }
      capinzal(0, 0, .75, 12);
    })); C.REDONDOS.push([x, z, .62]); C.LAMPADAS.push(new T.Vector3(x, G.altura(x, z) + 1.3, z + .8));
  }

  // ---------- ruína: portão de pedra tomado pelo mato ----------
  function ruina() {
    const x = m(42.5), z = m(34.3), P = 0xa9a998, E = 0x4c4f4e;
    dentro(TR(x, 0, z), () => {
      for (const s of [1, -1]) {
        caixa('pedra', s * 2.75, .2, 0, 1.15, .4, 1.1, P, { ao: .6 }); caixa('pedra', s * 2.75, 1.35, 0, .78, 2, .75, 0x9aa088); caixa('pedra', s * 2.75, 2.5, 0, 1.2, .36, 1.1, 0xd6d2c2, { rz: s * .04 }); // pilares soltos
        caixa('pedra', s * 1.7, 1.3, 0, .95, 2.6, 1.2, 0x7d8a6c, { ao: .6 }); caixa('pedra', s * 1.7, 2.95, 0, 1.25, .75, 1.4, 0xc9cabc); caixa('pedra', s * 1.7, 3.4, 0, 1.1, .2, 1.25, 0xe2e0d6);
        cilindro('pedra', s * 1.13, 1.2, .5, .17, .2, 2.4, 0x6f6f66, 10); bola('liso', s * 1.13, 2.52, .52, .24, 0xb5603a);
        galho([[s * 1.3, .1, .75], [s * 1.05, 1, .72], [s * 1.4, 1.8, .74], [s * 1.15, 2.9, .76]], .07, .04, 0x8a4a34); galho([[s * 1.6, .1, .7], [s * 1.75, 1.1, .68], [s * 1.35, 2, .72]], .055, .03, 0x7a4a30);
        folhagem(46, .32, v => v.set(s * rnd(1.05, 1.95), rnd(.2, 3), rnd(.62, .8)), [s * 1.5, 1.4, -1, 2], MUSGO); folhagem(34, .4, v => v.set(s * rnd(1.2, 2.2), rnd(2.9, 3.5), rnd(-.5, .7)), [s * 1.7, 2, 0, 1.5], MUSGO); folhagem(20, .3, v => v.set(s * rnd(2.4, 3.1), rnd(.5, 2.5), rnd(.3, .45)), [s * 2.75, 1.4, -1, 2], MUSGO);
      }
      // porta em arco, com a caveira entalhada e o olho verde
      caixa('pedra', 0, 1.15, .1, 2.1, 2.3, .5, E); por('pedra', new T.CylinderGeometry(1.05, 1.05, .5, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), TR(0, 2.3, .1), E); por('pedra', new T.TorusGeometry(1.02, .13, 6, 20, Math.PI), TR(0, 2.3, .4), 0x8c8f8a); caixa('pedra', 0, 3.5, .2, .8, .3, .6, 0x9a9d96); caixa('liso', 0, 1.1, .36, .05, 2.2, .04, 0x17191a);
      for (const r of [.62, .4]) por('pedra', new T.TorusGeometry(r, .06, 6, 24), TR(0, 1.35, .38), 0x7c8080); for (let i = 0; i < 8; i++) caixa('pedra', S(i * .785) * .5, 1.35 + K(i * .785) * .5, .38, .09, .2, .07, 0x6c7070, { rz: -i * .785 }); por('alquimia', new T.SphereGeometry(.17, 12, 8), TR(0, 1.35, .38), 0x4dff9a);
      por('alquimia', new T.SphereGeometry(.24, 12, 8).scale(1.2, 1, .5), TR(0, 2.48, .4), 0x7ad83a); for (const s of [1, -1]) { bola('liso', s * .11, 2.5, .53, .07, 0x0c1408); galho([[s * .2, 2.5, .42], [s * .48, 2.62, .42], [s * .52, 2.85, .42]], .07, .03, 0x6fc038, 'liso'); }
      for (let i = 0; i < 3; i++) caixa('pedra', 0, .08 + i * .12, 1.15 - i * .28, 2.3 - i * .1, .16, .34, [0xb9bab0, 0x9a9c94, 0x85887f][i]);
      copa([[-.7, 3.9, -.3, .65], [.1, 4.05, -.3, .75], [.8, 3.9, -.3, .65]], 110, .55, [0x3c5e2c, 0x4a7430, 0x2f4c26]);
      for (const s of [1, -1]) for (let i = 0; i < 2; i++) folhagem(22, .5, v => { const a = rnd(0, 6.283), r = rnd(0, .45); v.set(s * (1.5 + i * .55) + K(a) * r, rnd(.1, .6), .95 + S(a) * r * .6); }, [s * 1.7, -.2, .6, 1], MUSGO);
    });
    C.SOLIDOS.push([x - 3.35, z - .65, x + 3.35, z + .8]); C.LAMPADAS.push(new T.Vector3(x, 1.8, z + 1.3)); for (let i = 0; i < 12; i++) flor(x - rnd(1.6, 3.4), z + rnd(1, 1.7), [0xfafafa, 0x8fc8ff, 0xf6d86a][i % 3]);
    for (const [a, b, r] of [[-3.9, 1.1, .3], [3.8, 1.4, .36], [2.6, 1.9, .2], [-4.4, .2, .24]]) por('pedra', new T.DodecahedronGeometry(r), TR(x + a, r * .5, z + b, a), P);
  }

  // ---------- ninho de raízes com o cristal azul ----------
  const NINHO = { x: m(52.8), z: m(37.6) };
  function ninho() {
    dentro(TR(NINHO.x, 0, NINHO.z), () => {
      const V = 0x2f7a4c, D = 0xb08a4c;
      for (let k = 0; k < 7; k++) { const q = [], f = k * .898; for (let i = 0; i <= 14; i++) { const a = -2.75 + i * .393, t = a * 2.2 + f, r = 1.32 + .3 * K(t); q.push([S(a) * r * 1.12, 1.4 + K(a) * r, .3 * S(t) - .2]); } galho(q, .17, .13, [RAIZ, 0x7a4632, V, 0x5c3426, 0x86503a, V, RAIZ][k], 'madeira', 7); } // raízes trançadas em arco
      for (const s of [1, -1]) { galho([[s * .7, .15, .5], [s * 1.3, .4, .55], [s * 1.9, .3, .25], [s * 2.3, .1, .6]], .3, .1, RAIZ, 'madeira', 8); galho([[s * .5, .1, .75], [s * 1.1, .28, .9], [s * 1.7, .1, 1]], .17, .07, V); } galho([[-1.6, .5, .25], [-.8, .32, .75], [.2, .26, .85], [1.1, .45, .6], [1.5, 1, .15]], .13, .08, 0x86503a);
      for (let i = 0; i < 11; i++) { // galhos finos com folhas soltas
        const a = (i / 10 - .5) * 4.4, l = rnd(1.5, 2.3), X = S(a), Y = Math.max(-.2, K(a)); const q = [[X * 1.2, .8 + Y * .5, 0], [X * (1.2 + l * .4), 1 + Y * l * .55, .25], [X * (1.2 + l * .8), .9 + Y * l * .8 + .25, .1], [X * (1.2 + l), 1.05 + Y * l, .3]]; galho(q, .085, .025, D);
        for (let k = 1; k < 4; k++) for (const s of [1, -1]) por('liso', new T.SphereGeometry(.13, 6, 4).scale(.5, 1, .22), TR(q[k][0] + s * .13, q[k][1] + .08, q[k][2], 0, 0, s * -.8 - a * .4), 0x2f8a55);
      }
      for (const [X, Y, h, r, g] of [[0, 1.3, 1.05, .3, .05], [-.4, .95, .68, .2, .3], [.42, .9, .72, .2, -.28], [.2, .7, .5, .16, -.65], [-.22, .72, .45, .15, .7]]) por('azul', new T.OctahedronGeometry(1).scale(r, h, r), TR(X, Y, -.1, .4, 0, g), 0x6cc4ff);
      capinzal(0, 0, 1.9, 22);
    });
    C.REDONDOS.push([NINHO.x - .85, NINHO.z + .1, 1], [NINHO.x + .85, NINHO.z + .1, 1], [NINHO.x, NINHO.z + .1, 1.05]);
  }

  function branca(x, z) { // árvore morta de galhos enrolados
    const cor = 0xdcd6cc, ramo = (o, a, l, r, n) => { const X = S(a), Y = K(a), d = rnd(-.2, .2), p = [o, [o[0] + X * l * .5, o[1] + Y * l * .5, o[2] + d * l], [o[0] + X * l, o[1] + Y * l + .12, o[2] + d * l * 1.4]]; if (n) { galho(p, r, r * .6, cor); const f = p[2]; ramo(f, a - rnd(.35, .6), l * .72, r * .58, n - 1); ramo(f, a + rnd(.35, .6), l * .72, r * .58, n - 1); } else { const f = p[2], s = a > 0 ? 1 : -1, c = .17; p.push([f[0] + s * c, f[1] + c, f[2]], [f[0] + s * c * 1.9, f[1], f[2]], [f[0] + s * c * 1.1, f[1] - c * .7, f[2]]); galho(p, r, r * .35, cor, 'madeira', 5); } };
    noChao(x, z, () => dentro(TR(x, 0, z), () => { galho([[0, -.1, 0], [.08, .6, 0], [0, 1.2, 0]], .42, .28, cor, 'madeira', 9); raizes(7, .85, .5, cor, .13); for (const [a, l] of [[-1.05, 1.15], [-.45, 1.4], [.1, 1.5], [.6, 1.35], [1.15, 1.1]]) ramo([S(a) * .1, 1.05, 0], a, l, .17, 2); capinzal(0, 0, .9, 18); })); C.REDONDOS.push([x, z, .5]);
  }
  function retorcida(x, z) { noChao(x, z, () => dentro(TR(x, 0, z), () => { for (let k = 0; k < 4; k++) { const q = []; for (let i = 0; i < 6; i++) { const a = k * 1.57 + i * .9, r = .42 - i * .06; q.push([S(a) * r, i * .36, K(a) * r]); } galho(q, .16, .07, k % 2 ? RAIZ : 0x5c3426); } copa([[.1, 2.25, 0, .6]], 60, .55, LUME); for (let i = 0; i < 9; i++) { const a = rnd(0, 6.3); por('liso', new T.SphereGeometry(.12, 6, 4).scale(.5, 1, .25), TR(S(a) * .5, rnd(.3, 1.6), K(a) * .5, a, .5), 0x2f8a55); } capinzal(0, 0, .6); })); C.REDONDOS.push([x, z, .45]); }
  function velas(x, z) { noChao(x, z, () => { cilindro('metal', x, .05, z, .3, .34, .08, 0x7d8088, 12); for (const [a, h] of [[0, .62], [-.2, .4], [.2, .42]]) { cilindro('liso', x + a, h / 2 + .08, z + Math.abs(a) * .4, .06, .07, h, 0xf0e2c0, 8); por('lume', new T.ConeGeometry(.045, .17, 6), TR(x + a, h + .18, z + Math.abs(a) * .4), 0xffc050); } }); C.REDONDOS.push([x, z, .3]); C.LAMPADAS.push(new T.Vector3(x, G.altura(x, z) + .9, z + .2)); }

  // ---------- mata ----------
  function bosque() {
    const baixas = [[32.6, 35.6, 11.7], [28.6, 31.6, 12.8]], fila = (x0, x1, z, passo, a, b) => { for (let x = x0; x <= x1 + .01; x += passo) pinheiro(m(x + rnd(-.12, .12)), m(z + rnd(-.12, .12)), rnd(a, b), true, ESCURO); C.SOLIDOS.push([m(x0 - .3), m(z - .2), m(x1 + .3), m(z + .2)]); }; // fechadas, como no mapa: ninguém atravessa a folhagem
    // fileiras e blocos do mapa: [de, até, linha]
    for (const [a, b, z] of [[23.5, 26.5, 5.9], [34.5, 37.5, 6], [40.5, 51.3, 6.6], [39.7, 50.8, 7.8], [24.5, 27.5, 11.7], [40.6, 43.8, 19.4], [38.6, 45.6, 20.7], [2.6, 17.4, 46.7], [4.4, 16, 47.9], [3.5, 14.4, 54.8]]) fila(a, b, z, 1.15, 3.7, 4.9);
    for (const [a, b, z] of baixas) fila(a, b, z, 1.15, 1.2, 1.5); // mudas: a Bruxa das Poções aparece por cima delas
    for (const [x, z0, z1] of [[15.5, 1.5, 6.4], [15.5, 15.4, 21.2], [17.5, 23.4, 29.2], [54.5, 12.4, 21.2], [43.5, 42.4, 46.4], [5.5, 51, 53.4]]) { C.SOLIDOS.push([m(x - .8), m(z0 - .2), m(x + .8), m(z1 + .4)]); for (let z = z0; z <= z1; z += 1.55) for (const s of [-.62, .62]) pinheiro(m(x + s + rnd(-.1, .1)), m(z + (s > 0 ? .6 : 0)), rnd(5.6, 7.4), true, ESCURO); }
    for (let k = 1.2; k < 59; k += 1.75) { for (const x of [.35, 59.65]) if (x > 1 || k < 31 || k > 35.6) pinheiro(m(x + rnd(-.15, .15)), m(k), rnd(4.6, 7), true, ESCURO); pinheiro(m(k), m(rnd(.2, .6)), rnd(4.6, 7), true, ESCURO); if (k < 27.4 || k > 32.4) pinheiro(m(k), m(rnd(59.2, 59.6)), rnd(3.2, 4), true, ESCURO); }
    for (const [x, z, s] of [[27.5, 13.8, 1.05], [32.5, 13.8, .62], [31.6, 26.6, 1], [28.5, 51.7, 1], [28.5, 55.7, 1]]) arvore(...arredar(m(x), m(z)), s, COPA);
    for (const [x, z] of [[5.7, 6.3], [9.7, 40.3], [49.7, 42.2], [54.8, 42.2]]) salgueiro(m(x), m(z)); salgueiro(m(52.4), m(44.3), .92);
    for (const [x, z, s] of [[2.4, 27, 1.05], [51.4, 30.9, 1.05], [23.6, 38.3, 1.1], [37.6, 42.2, 1.1], [25.1, 37.4, .62], [38.1, 40, .62], [53.6, 54.6, .5]]) luminosa(m(x), m(z), s);
    for (const [x, z] of [[44.6, 13.9], [39.6, 28.8], [48.6, 37.9]]) casaToco(m(x), m(z));
    cogumelos(m(9.5), m(6.5), 1.5, [[-.05, 1.6, .3], [-.5, 1, .22], [.42, 1.45, .2], [.55, .85, .24], [-.62, .62, .18], [.2, .95, .15]]); for (const [x, z] of [[16.6, 22], [8.5, 41.6], [10.9, 41.3]]) cogumelos(m(x), m(z), 1.1, [[-.2, .75, .32], [.28, 1.05, .2], [.32, .5, .14]]);
    noChao(m(5), m(8.4), () => { cilindro('madeira', m(5), .45, m(8.4), .1, .15, .9, 0x6b4a30, 8); por('liso', new T.SphereGeometry(.5, 14, 6, 0, 6.3, 0, 1.6).scale(1, .75, 1), TR(m(5), .82, m(8.4)), 0xa58a70); for (let i = 0; i < 6; i++) por('liso', new T.SphereGeometry(.12, 7, 4).scale(1, .5, 1), TR(m(5) + S(i * 1.05) * .32, 1.08, m(8.4) + K(i * 1.05) * .32), 0x6b8f5a); }); C.REDONDOS.push([m(5), m(8.4), .25]);
    laranjas(m(7.5), m(7.6)); laranjas(m(15.4), m(24.5)); retorcida(m(9.8), m(42.4)); branca(m(42), m(53.4)); velas(m(31.7), m(17.4)); velas(m(32.7), m(17.4));
    tronco(m(24.9), m(9), .85, 2.3, .34, true); tronco(m(14.4), m(23.1), .85, 2.3, .34, true); tronco(m(9.8), m(51), .85, 2.3, .34, true); tronco(m(52.5), m(53.9), 0, 2.5, .38, true); tronco(m(51), m(55.5), Math.PI / 2, 2.5, .38);
    for (const [x, z] of [[54.5, 10.5], [55.6, 36.5], [55.6, 37.6], [25.6, 38.5], [32.7, 26.5], [31.9, 27.6]]) toco(...arredar(m(x), m(z)));
    for (const [x, z] of [[23.5, 39.6], [24.6, 39.6], [24.7, 38.7]]) { noChao(m(x), m(z), () => C.arbusto(m(x), m(z), 1.05, MUSGO)); C.REDONDOS.push([m(x), m(z), .45]); }
    // mata fechada em volta do mapa, subindo as encostas; fica rala no sul para não tapar a câmera
    for (let i = 0, k = 0; i < 2500 && k < 170; i++) { const x = rnd(-62, 62), z = rnd(-60, 58), f = Math.max(Math.abs(x), Math.abs(z)); if (f < 41 || (z > 41 && k % 3) || G.dEstrada(x, z) < 2.6 || G.altura(x, z) > 12) continue; k++; pinheiro(x, z, rnd(5, 8.5), false, ESCURO); }
  }

  // ---------- montagem ----------
  C.construir = () => { criarPinturas(); G.calcular(); ancia(); espirito(m(27.9), m(15.7), -1); espirito(m(32.1), m(15.7), 1); ruina(); ninho(); bosque(); window.Marcos.portal(m(24.5), m(55.6)); };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = [[ANCIA.x, ANCIA.z + 3, 6.5, 'Árvore anciã', 0, 2.2]]; window.Marcos.mover = null; window.Salas = {};
  const BRUXA = [m(32.19), m(9.88)]; C.REDONDOS.push([BRUXA[0], BRUXA[1], .35], [BRUXA[0] - .12, BRUXA[1] + .8, .48]); C.LAMPADAS.push(new T.Vector3(BRUXA[0] - .1, 1.2, BRUXA[1] + 1)); // a conversa e as receitas: static/js/bruxa_pocoes.js
  window.Mundo = {
    limites: [m(.8), m(.9), m(59.2), m(59.4)], inicio: [m(30), m(56)], passo: 5.4, tufos: 6500, capim: [0x86b852, 0x72a648, 0x98c65e, 0x629440],
    campo: [-42, -41, 42, 42], aves: null, chao: g => G.criarChao(g),
    // céu fechado de chuva; as luzinhas ficam acesas o dia todo
    horas: {
      dia: { sol: 0xc4dadb, fs: 1.35, ceu: 0x9dbcc6, chao: 0x3c4a35, fc: .95, nevoa: 0x5d7a7a, noite: .62, ator: 0xd0dcd6 },
      tarde: { sol: 0xd8a583, fs: 1.3, ceu: 0x8296b4, chao: 0x3a3f30, fc: .92, nevoa: 0x56636e, noite: .78, ator: 0xcabfb4 },
      noite: { fs: .85, ceu: 0x41598f, chao: 0x222a33, fc: 1.15, nevoa: 0x0b1424 }
    },
    longe: 52, // névoa de mata fechada
    montar(cidade, brilho) { placa(cidade, m(3.4), m(31.2), 'Pântano Maldito'); const b = brilho(0x2f9bff, 4.5); b.position.set(NINHO.x, 1.2, NINHO.z + .3); b.material.opacity = .32; cidade.add(b); const v = brilho(0x4dff7a, 2.2); v.position.set(m(42.5), 1.6, m(34.3) + .6); v.material.opacity = .4; cidade.add(v); },
    flores: (x, z, i) => { const k = Math.floor(i) % 7; if (k < 3) samambaia(x, z, rnd(.6, 1)); else if (k < 5) for (let j = 0; j < 3; j++) cogumelo(x + rnd(-.4, .4), z + rnd(-.4, .4), rnd(.45, .8), [0xc8a06a, 0x9a6a4a, 0xb03038][j]); else for (let j = 0; j < 3; j++) flor(x + rnd(-.5, .5), z + rnd(-.5, .5), k === 5 ? 0x9fd0ff : 0xe6e0ff); },
    acoes: [{ x: BRUXA[0], z: BRUXA[1], r: 2.6, ac: { tipo: 'npc', id: 'bruxa', texto: 'Falar com a Bruxa das Poções' } }],
    gente: [['sylas', m(37), m(14.6), { rota: [[m(37), m(14.6)], [m(33.8), m(14.8)]] }], ['bruxa', ...BRUXA]], // passeio de static/js/mapa.js, sem atravessar as árvores
    nomes: { sylas: 'Guarda-Bosque Sylas', bruxa: 'Bruxa das Poções' }
  };
})();
