// Catacumbas do Rei Caído: salas de muralha sobre o vazio, túmulos, altar, salão dos estandartes e a caverna do lago.
// Lugares de static/regions/dungeon_01.tmj, em blocos. As pedras rúnicas, os baús e o Rei Caído são do jogo (Phaser), e não daqui.
(function () {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, caixa, cilindro, por, malha, dentro, ruido, suave, MAT } = O, { galho } = window.Natureza, S = Math.sin, K = Math.cos, ALTURA = 1.95;
  const M = window.criarMina({
    cinzas: [0x74767c, 0x62646b, 0x84868b, 0x54565c], pedra: 0x7d7f84, inicio: [8, 7], corre: .22, tom: [.24, .66, .56], margem: 0, inclina: .74, muroPerto: true,
    luz: { sol: 0xd9dcec, fs: .95, ceu: 0x858a9c, chao: 0x4c463c, fc: .85, nevoa: 0x050507 }, materiais, montar, chao: piso
  });
  const { D, R, m, em, pau, tocha, clarao, poca, pedra } = M, OSSO = 0xa8987a, PEDRA = 0x7d7f84, CLARA = 0x9b9da3, ESCURA = 0x55565c, sorte = M.sorte;

  function materiais() {
    const lajota = O.textura(512, (u, v) => { // lajes quadradas, algumas partidas em duas ou três
      const N = 4, i = Math.floor(u * N), j = Math.floor(v * N), a = u * N - i, b = v * N - j, h = O.hash(i, j, 7), corte = h < .3 ? Math.abs(a - .5) : h < .6 ? Math.abs(b - .5) : h < .8 ? (b < .5 ? Math.abs(b - .5) : Math.min(Math.abs(b - .5), Math.abs(a - .5))) : 1;
      const lado = Math.min(a, 1 - a, b, 1 - b), junta = suave(.012, .05, Math.min(lado, corte * .9 + .012)), g = ruido(u, v, 90, 90, 71), n = ruido(u, v, 12, 12, 72), rach = suave(.0, .035, Math.abs(ruido(u, v, 9, 9, 73) - .5)), w = (.5 + .12 * O.hash(i, j, 8) + .16 * n + .14 * g) * (.42 + .58 * junta) * (.82 + .18 * rach); return [w, w * .985, w * .87, junta * .8 + rach * .15 + g * .16];
    }, 3), opc = { vertexColors: true, roughness: .95 };
    MAT.lajota = O.ajustar(new T.MeshStandardMaterial({ ...opc, ...lajota }), { recorte: false });
    MAT.rocha = O.ajustar(new T.MeshStandardMaterial({ ...opc, map: MAT.basalto.map, normalMap: MAT.basalto.normalMap }), { recorte: false });
    for (const k in D.arte) { const t = new T.TextureLoader().load(D.arte[k]); t.encoding = T.sRGBEncoding; t.anisotropy = 4; MAT['arte_' + k] = O.ajustar(new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .9 }), { recorte: false }); }
    const q = document.createElement('canvas'); q.width = q.height = 1024; rosa(q.getContext('2d')); const t = new T.CanvasTexture(q); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    MAT.rosa = new T.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  // a rosa dos ventos do chão, em pedra clara sobre pedra cinza
  function rosa(c) {
    const cl = '#b7aa8c', es = '#5a564e', me = '#8f866f', ci = '#5c5b56', P = (r, a) => [512 + S(a) * r, 512 - K(a) * r], poli = (l, cor) => { c.beginPath(); l.forEach(p => c.lineTo(...p)); c.closePath(); c.fillStyle = cor; c.fill(); c.lineWidth = 5; c.strokeStyle = es; c.stroke(); }, roda = (r, cor, l = 0) => { c.beginPath(); c.arc(512, 512, r, 0, 7); if (cor) { c.fillStyle = cor; c.fill(); } if (l) { c.lineWidth = l; c.strokeStyle = es; c.stroke(); } };
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 500 : 505; poli([P(400, a - .15), P(r, a), P(400, a + .15)], cl); }
    roda(440, cl, 7); for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20; c.beginPath(); c.moveTo(...P(392, a)); c.lineTo(...P(438, a)); c.lineWidth = 4; c.strokeStyle = es; c.stroke(); } roda(388, ci, 8); roda(368, null, 4);
    for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; poli([P(330, a), P(296, a + .07), P(262, a), P(296, a - .07)], cl); }
    for (const [ini, ra, rb, larg] of [[1, 330, 150, .39], [0, 384, 150, .39]]) for (let i = ini; i < 8; i += 2) { const a = i * Math.PI / 4; poli([P(ra, a), P(rb, a + larg), [512, 512]], me); poli([P(ra, a), P(rb, a - larg), [512, 512]], cl); }
    roda(120, cl, 7); roda(92, ci, 5); for (let i = 0; i < 8; i++) { const [x, y] = P(70, i * Math.PI / 4); c.beginPath(); c.arc(x, y, 17, 0, 7); c.fillStyle = cl; c.fill(); c.stroke(); } roda(38, cl, 6); roda(16, es);
    c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${i % 2 ? '20,18,14' : '230,222,200'},${rnd(.03, .12)})`; c.fillRect(rnd(0, 1024), rnd(0, 1024), rnd(2, 14), rnd(2, 9)); }
  }

  // ---------- piso: só onde o desenho tem chão. Fora das salas não há nada, só escuro ----------
  function piso(grupo) {
    const bit = (i, j) => i < 0 || j < 0 || i > 119 || j > 119 ? 0 : R.marca(-39 + (i + .5) * .65, -39 + (j + .5) * .65), verde = (i, j) => { let s = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) s += R.mato(-39 + (i + a + .5) * .65, -39 + (j + b + .5) * .65); return Math.min(1, s / 2.2); };
    const L = { lajota: null, rocha: null }; for (const k in L) L[k] = { p: [], n: [], u: [], c: [], i: [] };
    for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) {
      if (!(bit(i, j) & 10)) continue; const caverna = i < 28 && j > 76 && !(i > 25 && j > 104), q = L[caverna ? 'rocha' : 'lajota'], b = q.p.length / 3, tom = O.hash(i >> 1, j >> 1, 9) * .16 + .84;
      for (const [a, e] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = -39 + (i + a) * .65, z = -39 + (j + e) * .65, v = verde(i + a, j + e) * .7; q.p.push(x, 0, z); q.n.push(0, 1, 0); q.u.push(...(caverna ? [x * .16, z * .16] : [(i + a) / 8, (j + e) / 8])); const l = caverna ? .2 : .4 * tom; q.c.push(l * (1 - .5 * v), l * (.98 + .12 * v), l * ((caverna ? 1 : .8) - .62 * v)); } q.i.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    for (const k in L) { const q = L[k], o = new T.Mesh(malha(q.p, q.n, q.u, q.c, q.i), MAT[k]); o.name = k; o.receiveShadow = true; grupo.add(o); }
    return () => true;
  }

  // ---------- muralhas: um bloco claro em cima, tijolo escuro embaixo, sumindo no vazio ----------
  function muralhas() {
    const curtos = D.muros.filter(([a, b, c, d]) => c - a < 1.35 && d - b < 1.35).map(([a, b, c, d]) => [(a + c) / 2, (b + d) / 2]);
    const trecho = (x, z, w, p, g, y) => dentro(TR(x, 0, z, g), () => { caixa('pedra', 0, ALTURA / 2 - .2, 0, w, ALTURA - .4, p, ESCURA); caixa('pedra', 0, -1.1, 0, w, 2.2, p, 0x232428); caixa('liso', 0, -5.2, 0, w, 6, p, 0x040405); });
    const topo = (x, z, w, p, g) => dentro(TR(x, ALTURA - .21 + rnd(-.03, .03), z, g + rnd(-.012, .012)), () => { caixa('pedra', 0, 0, 0, w - .05, .46, p + .1, sorte([0xb2b5bc, 0xa3a6ae, 0xbfc2c8])); caixa('pedra', 0, .24, 0, w - .2, .07, p - .08, 0xc9ccd2); });
    for (const [a, b, c, d] of D.muros) {
      const x = m((a + c) / 2), z = m((b + d) / 2), w = (c - a) * 1.3, p = (d - b) * 1.3;
      if (c - a < 1.35 && d - b < 1.35) { // pedaço de curva: acompanha os vizinhos
        const X = (a + c) / 2, Z = (b + d) / 2, V = curtos.filter(([e, f]) => Math.hypot(e - X, f - Z) < 1.5); let sx = 0, sz = 0, xz = 0; for (const [e, f] of V) { sx += (e - X) ** 2; sz += (f - Z) ** 2; xz += (e - X) * (f - Z); }
        const g = V.length > 1 ? -.5 * Math.atan2(2 * xz, sx - sz) : 0, l = Math.max(w, p, 1), e = Math.max(.85, Math.min(w, p)); trecho(x, z, l, e, g); topo(x, z, l, e, g); continue;
      }
      const deitado = w >= p, l = deitado ? w : p, e = Math.max(.9, (deitado ? p : w) + .1), g = deitado ? 0 : Math.PI / 2, n = Math.max(1, Math.round(l / 1.15)); trecho(x, z, l, e, g);
      for (let i = 0; i < n; i++) { const t = -l / 2 + (i + .5) * l / n; topo(x + (deitado ? t : 0), z + (deitado ? 0 : t), l / n, e, g); }
    }
  }

  // ---------- peças ----------
  const chapa = (mat, x, y, z, w, p, giro = 0) => por(mat, new T.PlaneGeometry(w, p).rotateX(-Math.PI / 2), TR(x, y, z, giro), 0xffffff);
  const caveira = (x, y, z, s = 1, g = 0) => dentro(TR(x, y, z, g), () => { por('liso', new T.SphereGeometry(.15 * s, 9, 7), TR(0, .13 * s, 0), OSSO); caixa('liso', 0, .03 * s, .07 * s, .15 * s, .1 * s, .13 * s, OSSO); for (const k of [1, -1]) por('liso', new T.SphereGeometry(.04 * s, 6, 5), TR(k * .055 * s, .13 * s, .128 * s), 0x17110f); });
  function osso(x, y, z, l, g, r = 0) { dentro(TR(x, y, z, g, 0, r), () => { cilindro('liso', 0, 0, 0, .035, .035, l, OSSO, 6, { rz: Math.PI / 2 }); for (const k of [1, -1]) for (const e of [1, -1]) por('liso', new T.OctahedronGeometry(.055), TR(k * l / 2, 0, e * .035), OSSO); }); }
  const ossada = (x, z, r, n) => em(x, z, rnd(0, 6), () => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = Math.sqrt(rnd()) * r, y = (1 - d / r) * r * .5; osso(S(a) * d, y + .05, K(a) * d, rnd(.4, .75), rnd(0, 6), rnd(-.35, .35)); if (i % 5 === 0) caveira(S(a) * d * .8, y + .06, K(a) * d * .8, 1.1, rnd(-1, 1)); } });
  const entulho = (x, z, r) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 9); em(x + S(a) * d, z + K(a) * d, rnd(0, 6), () => i % 3 ? por('basalto', new T.DodecahedronGeometry(rnd(.16, .34)), TR(0, .14, 0), sorte([0x74767c, 0x8a8c92])) : caixa('pedra', 0, .2, 0, rnd(.4, .7), .34, .4, PEDRA, { rx: rnd(-.4, .4), rz: rnd(-.4, .4) })); } };
  const velas = (x, z, y = 0, luz = true) => em(x, z, 0, () => { for (const [a, b, h] of [[0, 0, .5], [-.2, .08, .32], [.18, .1, .26]]) { cilindro('liso', a, h / 2, b, .07, .085, h, 0xe6d3a4, 8); por('luzQuente', new T.ConeGeometry(.05, .17, 6), TR(a, h + .09, b), 0xffc060); } if (luz) clarao(0, .55, .1, 'quente', 2.6); }, y);
  function tochaNoMuro(x, z) { em(x, z, 0, () => { pau([0, 1.02, .02], [0, 1.5, .2], .09, 0x5a3f28); cilindro('metal', 0, 1.46, .19, .13, .08, .16, 0x3a3633, 8); tocha(0, 1.5, .2, 'quente'); }); }
  function tumulo(x, z, w, p, arte) { em(x, z, 0, () => { caixa('pedra', 0, .16, 0, w + .3, .32, p + .3, ESCURA, { ao: .6 }); caixa('pedra', 0, .52, 0, w, .5, p, PEDRA); caixa('pedra', 0, .84, 0, w + .2, .18, p + .2, CLARA); chapa(arte, 0, .945, 0, w + .12, p + .12); for (const k of [1, -1]) for (const e of [1, -1]) caixa('pedra', k * w / 2, .5, e * p / 2, .24, .62, .24, CLARA); }); }
  function altar(x, z) { em(x, z, 0, () => { caixa('pedra', 0, .12, 0, 3.8, .24, 1.7, ESCURA, { ao: .6 }); caixa('pedra', 0, .6, 0, 3, .75, 1.1, PEDRA); for (const k of [1, -1]) caixa('pedra', k * 1.55, .6, 0, .34, .85, 1.25, CLARA); caixa('pedra', 0, 1.08, 0, 3.6, .2, 1.5, CLARA); chapa('arte_altar', 0, 1.19, 0, 1.2, 1.5); caixa('pano', 0, .75, .77, 1.2, .72, .03, 0x7c1518); for (const k of [1, -1]) caveira(k * 1.35, 1.18, .25, 1.3, k * .2); }); for (const k of [1, -1]) velas(x + k * .78, z - .3, 1.18); }
  function estandarte(x, z, arte) { em(x, z, 0, () => { caixa('pedra', 0, .2, 0, 1.75, .4, 1.4, ESCURA, { ao: .6 }); caixa('pedra', 0, .52, 0, 1.5, .26, 1.15, PEDRA); caixa('pedra', 0, 2.1, -.12, 1.2, 3, .8, PEDRA); caixa('pedra', 0, 3.75, -.1, 1.55, .34, 1.15, CLARA); caixa('pedra', 0, 4.02, -.1, 1.3, .2, .95, PEDRA); pau([-.8, 3.4, .4], [.8, 3.4, .4], .1, 0x4a3422); por(arte, new T.PlaneGeometry(1.3, 2.75), TR(0, 2.02, .41), 0xffffff); }); }
  function coluna(x, z, h) { em(x, z, 0, () => { caixa('pedra', 0, .18, 0, 1.7, .36, 1.7, ESCURA, { ao: .6 }); cilindro('pedra', 0, .5, 0, .72, .82, .3, CLARA, 16); for (let i = 0; i < 12; i++) { const a = i * .5236; cilindro('pedra', S(a) * .56, h / 2 + .6, K(a) * .56, .13, .14, h, PEDRA, 6); } cilindro('pedra', 0, h / 2 + .6, 0, .56, .58, h, 0x6d6f75, 14); por('basalto', new T.DodecahedronGeometry(.56), TR(.08, h + .62, 0, .4, .3), CLARA); }); entulho(x, z + .55, .85); }
  function encapuzado(x, z, livro) { // guardião da entrada: com espada, ou com a tábua de inscrições
    em(x, z, 0, () => {
      caixa('pedra', 0, .2, 0, 2, .4, 1.5, ESCURA, { ao: .6 }); caixa('pedra', 0, .65, 0, 1.7, .5, 1.25, PEDRA); caixa('pedra', 0, .98, 0, 1.85, .18, 1.4, CLARA);
      dentro(TR(0, 1.05, livro ? -.35 : 0), () => { const P = 0x92939a, e = (x, y, z, a, b, c, cor = P) => por('pedra', new T.SphereGeometry(1, 14, 10), new T.Matrix4().makeScale(a, b, c).setPosition(x, y, z), cor); cilindro('pedra', 0, 1.05, 0, .4, .72, 2.1, P, 12); for (let i = 0; i < 9; i++) { const a = i * .698; galho([[S(a) * .4, 2, K(a) * .36], [S(a) * .55, 1, K(a) * .52], [S(a) * .72, 0, K(a) * .68]], .06, .1, P, 'pedra', 5); } e(0, 2.1, 0, .6, .34, .4); for (const k of [1, -1]) galho([[k * .5, 2.1, 0], [k * .56, 1.7, .25], [k * .08, 1.55, .55]], .19, .13, P, 'pedra', 7); e(0, 2.58, -.04, .32, .42, .36); por('pedra', new T.ConeGeometry(.27, .4, 12), TR(0, 2.86, -.16, 0, -.7), P); e(0, 2.52, .2, .19, .25, .16, 0x15151a);
        if (!livro) { caixa('metal', 0, .85, .62, .16, 1.5, .05, 0x7e828c); caixa('metal', 0, 1.6, .62, .62, .1, .1, 0x5d5648); cilindro('metal', 0, 1.78, .62, .045, .045, .3, 0x463c30, 8); por('metal', new T.OctahedronGeometry(.08), TR(0, 1.98, .62), 0x5d5648); } });
      if (livro) { caixa('pedra', 0, 1.95, .3, 1.35, 1.8, .3, 0x8b8271); por('pedra', new T.CylinderGeometry(.675, .675, .3, 18, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), TR(0, 2.85, .3), 0x8b8271); for (let i = 0; i < 7; i++) caixa('liso', rnd(-.04, .04), 1.35 + i * .23, .46, rnd(.7, .98), .055, .02, 0x3f382e); }
    });
  }
  function portao(x, z) { em(x, z, 0, () => { for (let i = 0; i < 8; i++) { const a = -1.26 + i * .36; cilindro('metal', a, 1.25, 0, .055, .055, 2.5, 0x43444b, 8); por('metal', new T.ConeGeometry(.1, .3, 6), TR(a, 2.62, 0), 0x5b5d66); } for (const y of [.35, 1.3, 2.2]) caixa('metal', 0, y, 0, 2.75, .13, .12, 0x35363c); for (const k of [1, -1]) { caixa('pedra', k * 1.62, 1.4, 0, .6, 2.8, .8, PEDRA); caixa('pedra', k * 1.62, 2.9, 0, .8, .28, 1, CLARA); } caixa('metal', .5, 1.25, .1, .26, .34, .1, 0x6b5a35); }); }
  function ponte() { const x0 = m(6.9), x1 = m(11), z = m(50.8), n = 15; for (let i = 0; i < n; i++) caixa('madeira', x0 + (i + .5) * (x1 - x0) / n, .07, z + rnd(-.03, .03), (x1 - x0) / n - .03, .11, 2, sorte([0x8a6440, 0x7a5636, 0x966f49])); for (const k of [1, -1]) { caixa('madeira', (x0 + x1) / 2, .02, z + k * .92, x1 - x0, .2, .16, 0x55391f); for (const x of [x0 + .1, x1 - .1]) caixa('madeira', x, .2, z + k * .98, .2, .7, .2, 0x55391f); } }

  function montar() {
    muralhas(); for (const [x, z] of [[7.5, 6.3], [28.5, 25.4], [28.5, 43.3], [43.5, 47.4]]) chapa('rosa', m(x), .012, m(z), 8.3, 8.3);
    encapuzado(3, 2.9); encapuzado(12, 2.9, true); altar(14.5, 17.4); velas(31.5, 4.8);
    tumulo(4.45, 27.6, 1.75, 3.9, 'arte_cruz'); tumulo(8.95, 27.6, 1.75, 3.9, 'arte_espada'); tumulo(55.45, 34.6, 1.75, 3.9, 'arte_cruz'); tumulo(16, 34.2, 1.9, 3.7, 'arte_esqueleto');
    for (const [x, z] of [[3.1, 25.7], [7.4, 26], [3.1, 28.5], [7.4, 29], [5.8, 29.3], [54, 32.7], [54, 35.4], [56.7, 36.3]]) velas(x, z);
    estandarte(20.9, 21, 'arte_azul'); estandarte(37, 21, 'arte_vermelho'); estandarte(22.95, 32.8, 'arte_vermelho'); estandarte(35, 32.8, 'arte_azul'); coluna(26, 16.7, 2.3); coluna(31.95, 26, 2.5);
    ossada(23, 18.8, .95, 26); ossada(24, 47, .95, 26); ossada(41.9, 39, .95, 26); ossada(57, 22.9, .9, 24); ossada(2.6, 21.8, .7, 10); ossada(2.8, 32.4, .7, 10); ossada(11, 32.4, .6, 9); for (const [x, z] of [[25.4, 3.4], [20.4, 4.4], [2.6, 11.4], [12.4, 11.4], [29, 34.4], [18.5, 36.4], [9.6, 37.4], [3.4, 42.4], [12.2, 52.4], [24.6, 55.4]]) ossada(x, z, .4, 3);
    entulho(34, 20.1, .7); entulho(49, 32, .7); entulho(53.1, 45.8, .55); portao(29, 58.2); ponte();
    // tochas: onde o desenho tem fogo na parede
    for (const [x, z] of [[4.3, 1.3], [7.4, 1.3], [10.3, 1.3], [39, 1.1], [44.4, 1.1], [55.1, 1.1], [25.9, 1.9], [31.2, 1.9], [50.4, 3.1], [24.4, 6.6], [46.9, 7.1], [24.9, 8.9], [12.2, 14.8], [16.3, 14.8], [24.8, 17.6], [33.4, 17.6], [4.1, 20.7], [42.6, 30.3], [46.1, 30.3], [53.8, 30.3], [57, 30.3], [14.3, 31.1], [16.6, 31.1], [25.5, 39.4], [33, 39.4], [17.7, 40.9], [42.6, 42.4], [40.7, 43.5], [55.6, 44.7], [27.2, 51.3], [30.7, 51.3], [42.3, 52.3]]) tochaNoMuro(x, z + .36);
    for (const [x, z, k] of [[2.25, 23.4, 1], [2.25, 30.9, 1], [11.25, 25, -1], [11.25, 28.3, -1], [21.7, 19.9, 1], [36.4, 19.9, -1]]) tochaNoMuro(x + k * .1, z);
    // caverna: pedras em volta do lago
    for (const [x, z, r] of [[4, 40.2, .8], [6.9, 39.3, .9], [8, 39.4, .8], [3, 41.4, .7], [2.6, 46.4, .8], [3.2, 47.4, .7], [11.4, 48.4, .8], [11.3, 49.6, .9], [11.6, 52.3, .9], [12.6, 52.9, 1], [10.9, 53, .6]]) pedra(x, z, r);
    for (let j = 76; j < 118; j++) for (let i = 0; i < 28; i++) { const a = -39 + (i + .5) * .65, b = -39 + (j + .5) * .65; if ((R.marca(a, b) & 4) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => R.marca(a + p * .65, b + q * .65) & 10) && !(j > 99 && j < 104)) { const r = rnd(.2, .36); dentro(TR(a, -.12, b, rnd(0, 6)), () => por('basalto', new T.DodecahedronGeometry(r), TR(0, 0, 0), sorte([0x5f646a, 0x4f545a, 0x70757b]))); } }
    poca(m(7), m(46), 5, 0x0f5f58, .5); poca(m(8.6), m(53), 3.6, 0x0f5f58, .5);
  }
})();
