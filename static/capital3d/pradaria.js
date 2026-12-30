// A Pradaria Inicial: tumba do Rei Caído, moinho, vila de palha, árvores e portal, nos lugares de static/regions/pradaria_inicial.tmj.
// Usa as mesmas peças da Capital (construtor.js, cidade.js, marcos.js, rio.js) e o mesmo motor.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, por, malha, folhagem, suave, ruido, MAT } = O, { criarPinturas, criarPas, pinheiro, arvore, arredar, flor, cogumelo, noChao, placa } = window.Natureza;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, CLAROS = [0xb7d84a, 0x8fbe3a, 0xcbe45e, 0x6da032], ESCUROS = [0x6fa53a, 0x4f8a34, 0x8cbd45, 0x3b7a3a];

  // traçados tirados de static/regions/pradaria_inicial.tmj, em blocos
  const m = b => (b - 30) * 1.3, TUMBA = { x: m(15.65), z: m(7.9) }, G = window.criarTerreno({
    estradas: [
    [1.25, [[27, -32], [27, 4.6], [27.7, 6.7], [29.3, 7.8], [32.8, 8.1], [34.4, 9.2], [35, 11], [35, 19]]],                                    // norte: Floresta Sombria
    [1.3, [[-32, 19], [38.5, 19], [41.2, 19.4], [43.2, 21], [44, 23.4], [44.6, 25.6], [46.2, 26.8], [48, 27], [92, 27]]],                       // oeste: Campos de Linho; leste: Capital
    [1.2, [[15, 19], [15, 29.5], [15.6, 31.8], [17.4, 33], [36, 33], [38.4, 33.6], [40, 35.6], [40, 49.6], [39.6, 51.6], [38, 53], [34, 53.2], [31.8, 54.2], [31, 56], [31, 92]]], // sul: Pedreira de Granito
    [.75, [[4.7, 48.4], [12.7, 47.4], [20.7, 48.4]]], [.75, [[12.7, 44.4], [12.7, 48.4]]], [.75, [[4.7, 56.3], [10, 54], [12.7, 51.4], [15.5, 54], [20.7, 56.3]]], // terreiro da vila
    [.8, [[36.2, 52.2], [36.4, 53.2]]],
    [1, [[38.6, -32], [38.6, 2.5], [38.2, 5.6], [36.8, 8], [34.8, 9.8]]] // norte, à direita do lago: Picos Gelados
    ],
    rio: [[51.7, 7, 1.3], [51.5, 8.5, 1.05], [51.9, 9.5, 1], [53.1, 11.5, 1], [53.3, 13, 1], [52.2, 14.7, 1.05], [50, 16.4, 1.05], [48.9, 18.5, 1], [49.2, 19.8, 1.05], [51, 21.5, 1.1], [52.1, 23.3, 1.1], [51.7, 25, 1.05], [51.2, 27, 1.05], [51.9, 29.6, 1.05], [52, 31.3, 1.1], [50.6, 33, 1.1], [49, 34.8, 1], [48.9, 36.4, 1], [50.4, 38, 1.1], [52.5, 40, 1.05], [53.4, 41.8, 1], [52.8, 43.5, 1], [51.8, 45.5, .95], [52.3, 47.1, 1.05], [54.2, 48.8, 1.1], [55.1, 50.6, 1.05], [54.2, 52.6, 1], [54, 54.4, 1], [55.6, 56.4, 1.1], [57.1, 58.6, 1.1], [56.6, 61, 1], [55, 64, 1], [55, 70, 1], [57, 78, 1], [57, 93, 1]],
    lago: [[45, -.8], [42.4, .9], [41.5, 2.5], [42, 4.1], [43.4, 5.3], [46, 6.4], [49.6, 7.1], [51.7, 7.8], [54.4, 7.2], [56.8, 6], [59, 4.6], [59.8, 3], [59.3, 1], [57.6, -.7], [51, -1.5]],
    ponte: { x0: m(48.5), x1: m(54), z: m(27), l: 1.45 }, corre: [4, 10], beira: [41, 60.5, -1.5, 62], // o lago é parado; o rio desce para o sul
    peixes: { x: 50, z: 2.9, a: 9, b: 3.2, regias: [[43.6, 3.9], [44.3, 4.6], [43.2, 2.9], [47.6, 6], [48.6, 6.3], [56.4, 4.9], [57.3, 4.1], [44.7, .8]] },
    morros: [[24, 13, 6, 1.7], [4.5, 13, 5, 1.6], [22.5, 2.5, 4.5, 1.5], [42, 12.5, 5.5, 1.7], [8, 26.5, 6.5, 2], [23, 26.5, 6.5, 1.8], [34, 26, 5.5, 1.5], [30, 42.5, 7.5, 2.2], [45, 41, 5.5, 1.7], [46, 53, 6, 1.9], [57, 19, 4.5, 1.6], [57.5, 38, 4.5, 1.6], [29, 49, 4, 1.1], [57, 11, 4, 1.2], [4, 38.5, 5.5, 1.7], [23, 39.5, 4.5, 1.2]], // encosta mansa, em que dá para subir andando
    planos: [[12.7, 50, 15, 11], [36.2, 50.5, 5, 5], [46.5, 13.5, 3.4, 3], [15.65, 8.6, 5.5, 3.4], [17.5, 16.5, 3, 4]], // vila, moinho, portal, entrada da tumba e a caravana
    monte(x, z, h) { const t = Math.hypot((x - TUMBA.x) / 6.6, (z - TUMBA.z + 8.6) / 4.2); return t < 1.25 ? Math.max(h, 5.2 * suave(1.25, .25, t)) : h; }, // a pedra onde a tumba foi escavada
    terreiros: [[TUMBA.x, TUMBA.z + .2, 5.6, 3.2], [TUMBA.x - 1, TUMBA.z + 2.2, 3, 1.7], [m(4.7), m(47.8), 4.6, 1.3], [m(20.7), m(47.8), 4.6, 1.3], [m(4.7), m(55.8), 4.6, 1.3], [m(20.7), m(55.8), 4.6, 1.3], [m(12.7), m(43.9), 3.4, 1.1], [m(46.5), m(14.4), 2.6, 1.8]]
  }), { altura } = G;

  // ---------- árvores ----------
  const PEQUENOS = [[51.7, 18.8], [49.7, 28.9], [53.7, 29.8], [51.7, 33.8], [50.7, 40.8], [53.7, 44.8], [50.7, 46.8], [52.7, 53.8], [58.7, 12.8], [36.7, 5.8], [8.7, 6.8], [12.7, 8.8], [7.7, 10.8], [22.7, 11.8], [7.7, 15.8], [27.7, 15.8], [32.7, 21.8], [27.7, 23.8], [10.7, 24.8], [21.7, 24.8], [39.7, 26.8], [5.7, 29.8], [18.7, 29.8], [27.7, 29.8], [9.7, 30.8], [4.7, 33.8], [24.7, 33.8], [28.7, 34.8], [43.7, 34.8], [14.7, 35.8], [23.7, 37.8], [36.7, 40.8], [45.7, 43.8], [56.7, 45.8], [41.7, 49.8], ...[1.7, 4.7, 7.7, 10.7, 13.7, 16.7, 19.7, 22.7, 25.7, 35.7, 38.7, 41.7, 44.7, 47.7].map(x => [x, 59.6]), [19.7, 8.5], [20.7, 6.3]];
  const GRANDES = [[10.7, 11], [30.7, 25], [7.7, 34], [26.7, 39], [54.7, 59], [57.7, 54]];
  function bosque() {
    for (const [x, z] of PEQUENOS) pinheiro(...arredar(m(x), m(z)), rnd(4.6, 5.4)); for (const [x, z] of GRANDES) pinheiro(...arredar(m(x), m(z)), rnd(7.6, 8.4));
    for (const [x, z] of [[8.7, 48], [16.7, 48], [8.7, 56], [16.7, 56], [54.7, 8.9]]) arvore(...arredar(m(x), m(z)), 1.12, CLAROS);
    for (const [x, z] of [[37.7, 18], [17.7, 22]]) arvore(...arredar(m(x), m(z)), 1.32, ESCUROS);
    for (const [x, z] of [[33.6, 9.7], [33.6, 17.7], [36.6, 20.7], [45.6, 25.7], [29.6, 57.7]]) { const [a, b] = [m(x), m(z)]; noChao(a, b, () => C.arbusto(a, b, 1.15, [0x7fa83a, 0x5f8a35, 0x9cc04a])); }
    for (let i = 0; i < 9; i++) { const x = m(37.1) + rnd(-.8, .8), z = m(18.9) + rnd(-.4, .4); flor(x, z, 0xfafafa); } // margaridas do carvalho
    for (const [x, z] of [[8.4, 56.5], [16.4, 56.5]]) for (const [a, b, s] of [[0, 0, 1], [.35, .12, .75], [-.25, .2, .6]]) cogumelo(m(x) + a, m(z) + b, s);
    // mata em volta do mapa, subindo as encostas; fica rala no sul para não tapar a câmera
    for (let i = 0, k = 0; i < 1500 && k < 105; i++) { const x = rnd(-66, 66), z = rnd(-64, 58), f = Math.max(Math.abs(x), Math.abs(z)); if (f < 41.5 || (z > 41 && k % 3) || G.dEstrada(x, z) < 2.6 || G.molhada(x, z) > -2.4 || altura(x, z) > 11) continue; k++; pinheiro(x, z, rnd(4.4, 8), false); }
  }

  // ---------- tumba do Rei Caído: a caveira coroada, com a boca por entrada ----------
  function tumba() {
    const X = TUMBA.x, Z = TUMBA.z - 3.1, OSSO = 0xb39c78, OURO = 0xe0a83a, MUSGO = [0x86a83a, 0x6b9030, 0x9dbb48];
    dentro(TR(X, 0, Z), () => {
      // crânio: uma esfera esculpida. Cada marca é [x, y, z na esfera, força, tamanho]; força negativa cava.
      const MARCAS = [[.38, .03, .92, -.42, .2], [-.38, .03, .92, -.42, .2], [.22, -.02, .97, -.16, .1], [-.22, -.02, .97, -.16, .1], [.07, -.31, .95, -.34, .09], [-.07, -.31, .95, -.34, .09], [0, -.19, .98, -.3, .075], [.16, .2, .96, .13, .1], [-.16, .2, .96, .13, .1], [.34, .3, .89, .15, .12], [-.34, .3, .89, .15, .12], [.54, .4, .74, .18, .15], [-.54, .4, .74, .18, .15], [.64, -.2, .74, .2, .16], [-.64, -.2, .74, .2, .16], [.33, -.42, .85, -.1, .1], [-.33, -.42, .85, -.1, .1], [.2, .62, .76, -.05, .06], [-.4, .7, .6, -.05, .06], [0, -.55, .84, .16, .3], [.86, .1, .5, -.1, .24], [-.86, .1, .5, -.1, .24], [0, .05, 1, .07, .09]];
      const W = 72, H = 46, p = [], u = [], c = [], ix = [];
      for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
        const a = i / W * 6.2832 + Math.PI, b = j / H * Math.PI, x = Math.sin(b) * Math.sin(a), y = Math.cos(b), z = Math.sin(b) * Math.cos(a); let s = 0; for (const [q, w, e, f, t] of MARCAS) s += f * Math.exp(-((x - q) ** 2 + (y - w) ** 2 + (z - e) ** 2) / (t * t));
        s += .035 * (ruido(i / W, j / H, 14, 9, 3) - .5); const r = 1 + s, fenda = Math.abs(ruido(i / W, j / H, 11, 8, 6) - .5) < .02 ? .42 : 1, l = Math.max(.05, Math.min(1.18, 1 + s * (s < 0 ? 3.6 : 1.6))) * fenda * (.88 + .2 * ruido(i / W, j / H, 24, 16, 9));
        p.push(x * r * 3.5, Math.max(2.35, 4.35 + y * r * 3.25), z * r * 3.1); u.push(i / W * 5, j / H * 2.6); c.push(l, l * .985, l * .95); if (i < W && j < H) { const k = j * (W + 1) + i; ix.push(k, k + W + 1, k + 1, k + 1, k + W + 1, k + W + 2); }
      }
      const g = malha(p, p.map(() => 0), u, c, ix); g.computeVertexNormals(); por('reboco', g, null, OSSO);
      for (const s of [1, -1]) { bola('roxo', s * 1.25, 4.45, 1.95, .27, 0xb066ff); OLHOS.push(mundo(s * 1.25, 4.45, 2.5)); }
      // dentes de cima, maxilares e o vão escuro
      for (let i = 0; i < 8; i++) { const a = (i - 3.5) * .215, gr = i === 0 || i === 7; dentro(TR(Math.sin(a) * 2.35, 0, Math.cos(a) * 2.62 + .12, a), () => { const h = gr ? 1.25 : .82 + (i % 2) * .08; cilindro('reboco', 0, 2.72 - h / 2 + .1, 0, .29, gr ? .13 : .22, h, 0xd8c8a4, 7); cilindro('reboco', 0, 2.72, 0, .33, .31, .3, 0x9c8763, 7); }); }
      for (const s of [1, -1]) {
        for (const [y, w, h, d, z, r] of [[.42, 1.2, .9, 2, 1.7, .05], [1.22, 1.05, .8, 1.8, 1.65, -.04], [1.98, 1, .85, 1.8, 1.55, .05]]) caixa('reboco', s * 1.95, y, z, w, h, d, [OSSO, 0xa08a69][y > 1 && y < 1.5 ? 1 : 0], { ry: s * .08, rz: s * r, ao: .7 });
        caixa('reboco', s * 1.5, 1.2, -.4, .5, 2.6, 3, 0x4a4038); caixa('reboco', s * 1.75, 2.45, 2, .5, .5, 1, OSSO, { rz: s * .5 });
      }
      caixa('liso', 0, 1.3, .35, 2.8, 2.7, .1, 0x020103); caixa('liso', 0, 2.5, .6, 2.8, .1, 2.6, 0x1a1420); caixa('liso', 0, .04, 1, 2.6, .05, 1.4, 0x120d0a);
      // coroa: aro com cravos, medalhão e pontas; uma está quebrada
      dentro(TR(0, 6.55, -.05, 0, .05), () => {
        const aro = (y, h, k, cor) => por('metal', new T.CylinderGeometry(1, 1, h, 36, 1, true).scale(2.75 * k, 1, 2.42 * k), TR(0, y, 0), cor); aro(0, .72, 1, OURO); aro(.34, .14, 1.035, 0xf2c65c); aro(-.32, .14, 1.035, 0xf2c65c);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.2832, frente = i === 0, alta = i % 2 === 0, quebrada = i === 2, h = frente ? 1.7 : quebrada ? .45 : alta ? 1.25 : .62;
          dentro(TR(Math.sin(a) * 2.72, .36, Math.cos(a) * 2.4, a, .1), () => {
            por('metal', new T.CylinderGeometry(quebrada ? .2 : .06, .36, h, 4, 1).rotateY(.785).scale(1, 1, .4), TR(0, h / 2, 0, 0, 0, quebrada ? .2 : 0), OURO); if (quebrada) return;
            if (alta) { por('metal', new T.OctahedronGeometry(frente ? .32 : .21), TR(0, h + .12, 0).multiply(new T.Matrix4().makeScale(.85, 1.35, .6)), 0xf2c65c); for (const s of [1, -1]) por('metal', new T.OctahedronGeometry(frente ? .19 : .13), TR(s * (frente ? .3 : .2), h - .14, 0), OURO); }
            bola('metal', 0, -.36, .07, .09, 0xf2c65c);
          });
        }
        por('metal', new T.CylinderGeometry(.42, .42, .14, 20).rotateX(1.571), TR(0, 0, 2.48), 0xf2c65c); por('metal', new T.TorusGeometry(.29, .06, 6, 20), TR(0, 0, 2.56), 0xb8802a); por('roxo', new T.OctahedronGeometry(.17), TR(0, 0, 2.58), 0xb066ff);
      });
      // o monte de pedra que abraça a caveira
      for (const [x, z, r, y] of [[-3.5, .9, 1.35, .7], [3.6, .9, 1.4, .7], [-4.6, -.3, 1.7, .8], [4.8, -.3, 1.7, .8], [-3.7, -.8, 1.7, 2.4], [3.9, -.9, 1.7, 2.5], [-5.6, -1.6, 1.6, .9], [5.8, -1.7, 1.5, .9], [-3.3, -2.2, 1.9, 3.9], [3.4, -2.3, 1.8, 4], [0, -3.2, 2.6, 3.8], [-1.9, -3, 2, 5.1], [2, -3.1, 1.9, 5], [-4.9, -2.7, 1.9, 2.2], [5, -2.8, 1.9, 2.3], [-3, 1.7, .7, .35], [3.1, 1.8, .75, .4]])
        por('reboco', new T.DodecahedronGeometry(r), TR(x, y, z, rnd(0, 6), rnd(-.4, .4), rnd(-.3, .3)).multiply(new T.Matrix4().makeScale(1.05, .92, .95)), [0x94866d, 0x82765f, 0xa39476][Math.floor(rnd(0, 3))], .7);
      for (const [x, y, z, r] of [[-3.9, 3.9, -.3, .8], [4.1, 4, -.4, .8], [-2.3, 6.2, .6, .5], [1.9, 6.05, 1.2, .45], [-4.9, 2.4, .5, .7], [5, 2.4, .5, .7], [2, 7, -2.6, .8], [-2.2, 7.1, -2.5, .8]]) folhagem(16, .42, v => { const a = rnd(0, 6.28), q = Math.sqrt(rnd()) * r; v.set(x + Math.cos(a) * q, y + rnd(-.12, .12), z + Math.sin(a) * q * .7); }, [x, y - .7, z, .8], MUSGO);
      for (const [x, y, z, h] of [[2.55, 4.2, 2, 3.2], [2.95, 3.5, 1.9, 2.7], [-2.75, 4, 1.95, 2.1]]) folhagem(26, .3, v => { const t = rnd(); v.set(x + Math.sin(t * 7) * .16 + rnd(-.1, .1), y - t * h, z + .35 + rnd(-.06, .12)); }, [x, y - h / 2, z - 1, 1.6], MUSGO); // trepadeiras
      for (const [x, z, r] of [[-2.4, 4.4, .3], [2.7, 4, .34], [3.7, 3.6, .22], [-3.9, 3.9, .25], [5.7, 3, .42], [1.9, 5, .18], [-1.6, 5.3, .16]]) por('reboco', new T.DodecahedronGeometry(r), TR(x, r * .4, z, rnd(0, 6)), 0xa89a82);
    });
    C.SOLIDOS.push([X - 6.6, Z - 7, X - 1.3, Z + 2.2], [X + 1.3, Z - 7, X + 6.8, Z + 2.2], [X - 1.4, Z - 7, X + 1.4, Z + .1]); C.REDONDOS.push([X - 3, Z + 1.9, .6], [X + 3.1, Z + 2, .65]);
  }
  const OLHOS = [];

  // ---------- moinho ----------
  let pas = null; const EIXO = new T.Vector3(m(36.2), 6.1, m(50.2) + 2.75);
  function moinho() {
    const x = m(36.2), z = m(50.2), V = 0x7a4c2a;
    dentro(TR(x, 0, z), () => {
      const tubo = (mat, y, a, b, h, cor, s = 18, aberto) => { const g = new T.CylinderGeometry(a, b, h, s, 1, !!aberto), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * (mat === 'palha' ? 5 : b * 2.6), q.getY(i) * h * .42); por(mat, g, TR(0, y, 0), cor, .8); };
      tubo('pedra', .3, 2.55, 2.7, .6, 0xb5a88f); tubo('pedra', 2.1, 1.95, 2.4, 3.4, 0xe8dcc2); tubo('madeira', 3.75, 2.05, 2.05, .24, V); tubo('reboco', 5, 1.7, 1.95, 2.6, 0xeadcbc); tubo('madeira', 6.3, 1.8, 1.8, .22, V);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832 + .35; dentro(TR(0, 0, 0, a), () => { caixa('madeira', 0, 2.05, 2.2, .2, 3.3, .16, V, { rx: -.13 }); caixa('madeira', 0, 5, 1.86, .16, 2.5, .14, V, { rx: -.09 }); }); }
      const saia = (y, a, b, h) => { for (let k = 0; k < 3; k++) { const t0 = k / 3, t1 = (k + 1) / 3; tubo('palha', y + h * (1 - (t0 + t1) / 2), a + (b - a) * t0, a + (b - a) * t1 + .12, h / 3 + .1, 0xffffff, 18, true); } };
      saia(3.7, 1.8, 3, 1.35); saia(6.2, .22, 2.65, 2.3); tubo('madeira', 8.55, .16, .24, .5, V, 8); bola('madeira', 0, 8.9, 0, .22, 0x8a5a34);
      caixa('madeira', 0, EIXO.y, 2, .36, .36, 1.6, 0x5a3820);
      dentro(TR(0, .1, 2.34), () => { caixa('tabua', 0, 1.05, .1, 1.1, 2, .1, 0x8a5630); for (const s of [1, -1]) caixa('pedra', s * .72, 1, .1, .34, 2, .34, 0xc9bda6); for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * Math.PI; caixa('pedra', Math.cos(a) * .72, 2.05 + Math.sin(a) * .42, .12, .4, .32, .34, 0xc9bda6, { rz: a - 1.571 }); } caixa('metal', -.32, 1.05, .18, .07, .2, .06, 0x2b2724); caixa('pedra', 0, -.02, .5, 1.6, .18, .7, 0xc9bda6); });
      dentro(TR(0, 3.05, 2.18, 0, -.1), () => { caixa('vidro', 0, 0, .04, .55, .7, .06, 0x6f8f9c); for (const s of [1, -1]) { caixa('madeira', s * .33, 0, .08, .12, .9, .12, V); caixa('madeira', 0, s * .4, .08, .78, .12, .12, V); } caixa('madeira', 0, 0, .09, .05, .7, .05, V); caixa('madeira', 0, 0, .09, .55, .05, .05, V); });
    });
    C.REDONDOS.push([x, z, 2.75]); LAMPADA(x + 1.1, 2.4, z + 2.9);
  }
  function LAMPADA(x, y, z) { caixa('metal', x, y + .3, z - .16, .05, .05, .5, 0x2b2724); caixa('lanterna', x, y, z, .2, .28, .2, 0xffd9a0); caixa('metal', x, y + .18, z, .28, .07, .28, 0x2b2724); C.LAMPADAS.push(new T.Vector3(x, y, z + .2)); }

  // ---------- vila ----------
  function cerca(x0, x1, z) {
    const n = Math.max(1, Math.round((x1 - x0) / 1.25)), W = 0x9a6638;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; cilindro('madeira', x, .48, z, .13, .15, 1.05, W, 8, { ao: .6 }); cilindro('madeira', x, 1.02, z, .15, .15, .07, 0xb98350, 8); }
    for (const y of [.42, .78]) for (let i = 0; i < n; i++) cilindro('madeira', x0 + (x1 - x0) * (i + .5) / n, y, z, .075, .075, (x1 - x0) / n + .1, 0x8a5a32, 7, { rz: 1.571 + rnd(-.03, .03) });
    C.SOLIDOS.push([x0 - .1, z - .12, x1 + .1, z + .12]);
  }
  function vila() {
    for (const [bx, bz, chamine] of [[12.7, 43.6, 1], [4.7, 47.5, 0], [20.7, 47.5, 1], [4.7, 55.5, 0], [20.7, 55.5, 1]]) {
      const x = m(bx), z = m(bz);
      C.casa(x, z, { w: 7, d: 5.6, andares: 1, eixo: 'z', sobe: 3.7, beira: .75, telha: 'palha', cor: 0xf4ead2, corTelha: 0xffffff, viga: 0x7a4c2a, porta: 0, corPorta: 0x7d4f2c, chamines: chamine ? [[2.1, -.9]] : [] });
      cerca(x - 4, x - 1.1, z + 1.75); cerca(x + 1.1, x + 4, z + 1.75);
    }
    // poço
    const x = m(12.75), z = m(49.4); C.REDONDOS.push([x, z, 1.25]);
    dentro(TR(x, 0, z), () => {
      for (let f = 0; f < 2; f++) for (let i = 0; i < 12; i++) { const a = (i + f * .5) / 12 * 6.2832; caixa('pedra', Math.sin(a), .22 + f * .4, Math.cos(a), .54, .42, .4, [0xc9bda6, 0xb0a48c, 0xd6cbb5][(i + f) % 3], { ry: a }); }
      cilindro('liso', 0, .45, 0, .84, .84, .05, 0x123a58, 18); for (const s of [1, -1]) { cilindro('madeira', s * 1.12, .95, 0, .13, .16, 1.9, 0x8a5a32, 8); cilindro('madeira', s * 1.12, 1.93, 0, .17, .17, .1, 0xb98350, 8); }
      cilindro('madeira', 0, 1.62, 0, .09, .09, 2.5, 0x9a6638, 8, { rz: 1.571 }); cilindro('pano', 0, 1.62, 0, .14, .14, .34, 0xd9c08c, 8, { rz: 1.571 }); caixa('madeira', 1.42, 1.5, 0, .07, .34, .07, 0x6b4326); caixa('madeira', 1.56, 1.36, 0, .3, .07, .07, 0x6b4326);
      cilindro('liso', 0, 1.2, 0, .02, .02, .8, 0xd9c08c, 5); cilindro('tabua', 0, .72, 0, .2, .15, .34, 0x8a5a32, 10); cilindro('metal', 0, .82, 0, .205, .2, .05, 0x3a3633, 10);
    });
  }

  // ---------- passagem para os Picos Gelados: a neve que desce da serra e a placa de aviso ----------
  function passagem() {
    for (let i = 0; i < 34; i++) { const z = m(rnd(-8, .6)), r = rnd(.8, 1.7), x = m(38.6) + (1.5 + r + rnd(0, 2.4)) * (i % 2 ? 1 : -1); noChao(x, z, () => por('liso', new T.SphereGeometry(1, 12, 6, 0, 6.3, 0, 1.6).scale(r, r * .3, r * .85), TR(x, -.06, z, rnd(0, 6)), 0xe2ecfa)); }
    for (const [x, z, r] of [[36.7, 1.4, .62], [40.6, .7, .55], [36.3, -1.2, .9], [40.9, -1.6, .85]]) noChao(m(x), m(z), () => { por('ponte', new T.DodecahedronGeometry(r).scale(1.15, .9, 1), TR(m(x), r * .3, m(z), rnd(0, 6)), 0x7c88a4); por('liso', new T.SphereGeometry(1, 9, 5, 0, 6.3, 0, 1.6).scale(r * .85, r * .4, r * .8), TR(m(x), r * .8, m(z)), 0xeaf2ff); C.REDONDOS.push([m(x), m(z), r]); });
    for (const [x, z] of [[35.6, -2.5], [41.6, -3.4], [35.4, -6], [41.4, -7]]) pinheiro(m(x), m(z), rnd(4.4, 6), false, [0xbfd6cf, 0xd8e6e4]);
  }

  // ---------- montagem: as mesmas peças que o motor espera de uma região ----------
  C.construir = () => { criarPinturas(); G.calcular(); pas = criarPas(EIXO); G.ponte(); tumba(); moinho(); vila(); passagem(); bosque(); window.Marcos.portal(m(46.5), m(14.2)); };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = [[TUMBA.x, TUMBA.z + 2, 10, 'Catacumbas do Rei Caído', 0, 2.2]]; window.Salas = {};
  window.Marcos.mover = (dt, t) => { if (pas) pas.rotation.z = -t * (calmo ? .08 : .55); };
  window.Mundo = {
    limites: [m(.35), m(.1), m(59.65), m(59.4)], inicio: [m(25), m(19)], passo: 5.4, tufos: 7500, capim: [0xa6cf4a, 0x8fbf3e, 0xbcdc5a, 0x7dae36],
    campo: [-45, -44, 45, 43], aves: 0, borboletas: [0xfff1b8, 0xffa34d, 0xb9d4ff], chao: g => G.criarChao(g),
    montar(cidade, brilho) { placa(cidade, m(40.6), m(3), 'Picos Gelados · nível 85'); cidade.add(pas); for (const p of OLHOS) { const b = brilho(0x8a2cff, 1.5); b.position.copy(p); b.material.opacity = .38; cidade.add(b); } },
    flores: (x, z, i) => { for (let k = 0; k < 3; k++) flor(x + rnd(-.6, .6), z + rnd(-.6, .6), [0xfafafa, 0xf6c945, 0xfafafa, 0xd96bd0, 0xe85d75][i % 5]); },
    // posições de static/js/mapa.js; o passeio de Grom fica entre o portal e o rio
    gente: [['grom', 48.9, 9.4, { rota: [[48.9, 9.4], [49.2, 13.2]] }], ['elara', 20, 30.4, { rota: [[20, 30.4], [25, 30.4]] }]].map(([id, x, z, o]) => [id, m(x), m(z), { rota: o.rota.map(([a, b]) => [m(a), m(b)]) }]),
    nomes: { grom: 'Grom o Caçador', elara: 'Madame Elara' }
  };
})();
