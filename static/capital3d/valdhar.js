// Ruínas de Valdhar: a capital portuária do Rei Eskel, parada na noite da traição. Portão, pátio dos guardas, bairro, praça da fonte, jardins, palácio e cais.
// Aqui o 3D vem primeiro: static/regions/ruinas_valdhar.tmj e a imagem dele saem desta página (docs/capital-3d.md). Medidas em blocos.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, por, malha, folhagem, suave, ruido, MAT } = O, { galho, pinheiro, placa } = window.Natureza, { texAgua } = window.Rio;
  const S = Math.sin, K = Math.cos, PI = Math.PI, m = b => (b - 30) * 1.3, bl = v => v / 1.3 + 30, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, sorte = l => l[Math.floor(rnd(0, l.length))];
  const PEDRA = 0x8b90a0, CLARA = 0xa9adba, ESCURA = 0x5f6474, TONS = [PEDRA, 0x7d8293, 0x999dab, 0x747a8c], OURO = 0xc9a24e, FERRO = 0x545a6a, VINHO = 0x7c2434, MADEIRA = 0x5b412e, PAU = [0x7a5c42, 0x6a4e38, 0x866649, 0x5d4532], ARDOSIA = 0x4b5876, GELO = 0x9fd8f4;

  // ---------- planta: [x0, z0, x1, z1] ----------
  const PORTAO = [24, 48, 38, 59.6], PATIO = [42, 42, 57, 56], BAIRRO = [20, 34, 38, 45], PRACA = [24, 21, 38, 32], JARDIM = [42, 22, 57, 38], PALACIO = [23, 3, 46, 18], SALAS = [PORTAO, PATIO, BAIRRO, PRACA, JARDIM, PALACIO];
  const RUAS = [[29, 44, 33, 49], [37, 50, 43, 54], [29, 31, 33, 35], [37, 25, 43, 29], [48, 37, 52, 43], [29, 17, 33, 22], [17, 24, 25, 28], [17, 37, 21, 41], [17, 7, 24, 11]], CAIS = [[13, 6, 17.6, 43], [4, 24, 13, 27.5], [3.5, 39, 13, 42], [13.5, .5, 17, 6]];
  const em1 = (l, x, z, f = 0) => l.some(([a, b, c, d]) => x > a - f && z > b - f && x < c + f && z < d + f), deque = (x, z, f = 0) => em1(CAIS, x, z, f), rua = (x, z, f = 0) => em1(SALAS, x, z, f) || em1(RUAS, x, z, f), anda = (x, z) => rua(x, z) || deque(x, z);
  const trilha = (X, Z) => Math.abs(X - 49.5) < 1.6 || Math.abs(Z - 27.2) < 1.6 || Math.hypot(X - 49.5, Z - 27.2) < 3.6; // caminho calçado dos jardins
  const ALTO = 1.3; // o palácio fica num patamar, com escada para a praça e outra para o cais
  function patamar(x, z) {
    if (x > 22.4 && x < 46.6 && z > 1.4 && z < 18.2) return ALTO;
    if (x > 28.6 && x < 33.4 && z >= 18.2 && z < 21) return ALTO * (21 - z) / 2.8; if (z > 6.6 && z < 11.4 && x > 18.4 && x <= 22.4) return ALTO * (x - 18.4) / 4; return 0;
  }
  const costa = z => z < 43 ? 17.2 : 17.2 - (z - 43) * .3 - .9 * S((z - 43) * .35), seco = (X, Z) => X - costa(Z); // blocos até a água; negativo no mar

  const G = window.criarTerreno({
    estradas: [[2, [[31, 59], [31, 92]]]], terreiros: [], morros: [], planos: [], malha: 224, neve: 99, grama: [.42, .55, .5], terra: [.42, .45, .55], folhas: .3,
    semMato: (x, z) => { const X = bl(x), Z = bl(z); return seco(X, Z) < 1 || anda(X, Z) && !(em1([JARDIM], X, Z, -.6) && !trilha(X, Z)); },
    nivel(x, z) {
      const X = bl(x), Z = bl(z), d = seco(X, Z), n = ruido((x + 80) / 160, (z + 80) / 160, 26, 26, 5) - .5, fora = Math.max(x - 41, -z - 42, 0), base = rua(X, Z, .4) ? patamar(X, Z) - (em1([JARDIM], X, Z) && !trilha(X, Z) ? -.04 : .22) : em1([PALACIO], X, Z, 1.4) ? .6 : .1 + n * .35;
      const terra = base + suave(0, 26, fora) * (9 + n * 12) * suave(-24, 6, x + 12); return Z < 44 ? (d > .2 ? terra : -3) : -3.2 + (terra + 3.2) * suave(-7, 1.5, d);
    }
  });
  const chaoEm = window.Rio.chaoEm, altura = (x, z) => { const X = bl(x), Z = bl(z); return anda(X, Z) ? patamar(X, Z) : Math.max(-1.1, chaoEm(x, z)); }, MAR = -.95;
  G.altura = altura; Object.assign(window.Rio, { altura, molhado: (x, z, f = 0) => seco(bl(x), bl(z)) < f * .5 && !deque(bl(x), bl(z), f * .4), criar(g) { g.add(mar()); } });
  const em = (x, z, giro, fn, y = 0) => dentro(TR(m(x), altura(m(x), m(z)) + y, m(z), giro), fn), fecha = (x, z, a, b) => C.SOLIDOS.push([m(x) - a, m(z) - b, m(x) + a, m(z) + b]);
  function pau(a, b, e = .2, cor = sorte(PAU), mat = 'madeira') { const A = new T.Vector3(...a), v = new T.Vector3(...b).sub(A), L = v.length(), M = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())).setPosition(A.addScaledVector(v, L / 2)); dentro(M, () => caixa(mat, 0, 0, 0, e, L, e, cor)); }
  const POCAS = [], clarao = (x, y, z, cor, r = 4) => { const l = mundo(x, y, z); l.cor = cor; C.LAMPADAS.push(l); POCAS.push([l.x, l.z, r, cor]); };

  function pinturas() {
    window.Natureza.criarPinturas(); const luz = (cor, f) => O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: f }));
    Object.assign(MAT, { chama: luz(0x12d8c0, .85), roxa: luz(0x7a18f0, .8), gelo: luz(0x3a90c8, .35), vitral: luz(0x3c6cd8, .55), calcada: O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...O.TEX.calcada() }), { recorte: false }) });
  }

  // ---------- chão: calçada nas ruas, placas polidas no palácio, tábuas no cais ----------
  function chao(grupo) {
    const ocupado = G.criarChao(grupo), L = { calcada: { p: [], n: [], u: [], c: [], i: [] }, ponte: { p: [], n: [], u: [], c: [], i: [] } };
    for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) {
      const X = (i + .5) / 2, Z = (j + .5) / 2; if (!rua(X, Z)) continue; const jardim = em1([JARDIM], X, Z), P = em1([PALACIO], X, Z); if (jardim && !trilha(X, Z)) continue;
      const Q = L[P ? 'ponte' : 'calcada'], b = Q.p.length / 3;
      for (const [a, e] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const x = (i + a) / 2, z = (j + e) / 2, f = .78 + .34 * ruido(x / 60, z / 60, 17, 17, 8) + O.hash(i + a, j + e, 4) * .08, beira = [[.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(([p, q]) => !rua(x + p, z + q)) ? .72 : 1, l = f * beira, claro = P ? ((i >> 2) + (j >> 2)) % 2 ? .36 : .25 : em1([PRACA], X, Z) ? .72 : .58;
        Q.p.push(m(x), patamar(X, Math.min(Math.max(z, j / 2 + .001), (j + 1) / 2 - .001)) === ALTO ? ALTO : patamar(Math.min(Math.max(x, i / 2 + .001), (i + 1) / 2 - .001), z), m(z)); Q.n.push(0, 1, 0); Q.u.push(m(x) / 4, m(z) / 4); Q.c.push(claro * l * .92, claro * l * .97, claro * l * 1.1);
      } Q.i.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    for (const k in L) { const Q = L[k], o = new T.Mesh(malha(Q.p, Q.n, Q.u, Q.c, Q.i), MAT[k]); o.name = k; o.receiveShadow = true; grupo.add(o); } return ocupado;
  }
  const escada = (x, z, w, n, giro, lado) => em(x, z, giro, () => { for (let i = 0; i < n; i++) caixa('pedra', 0, (i + .5) * ALTO / n / 2 - .05, lado * (n / 2 - i - .5) * (3.64 / n), w, (i + 1) * ALTO / n + .05, 3.64 / n + .02, i % 2 ? CLARA : PEDRA); }, -patamar(x, z));

  // ---------- paredes: gastas pelo tempo, altas no fundo, baixas dos lados e só uma mureta na frente ----------
  function muro(x0, z0, x1, z1, h, grosso = .8, gasto = .35) {
    const X0 = m(x0), Z0 = m(z0), dx = m(x1) - X0, dz = m(z1) - Z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 1.1)), g = -Math.atan2(dz, dx);
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = X0 + dx * t, z = Z0 + dz * t, y = Math.min(patamar(bl(x), bl(z)), ALTO), H = h * (1 - gasto * ruido((x + 40) / 80, (z + 40) / 80, 26, 26, 21)), k = Math.max(1, Math.round((H + y) / .7));
      dentro(TR(x, 0, z, g), () => { for (let j = 0; j < k; j++) caixa('pedra', rnd(-.02, .02), (j + .5) * (H + y) / k, 0, L / n - .02, (H + y) / k - .02, grosso + rnd(-.05, .05), sorte(TONS), j ? {} : { ao: .55 }); if (gasto < .2 || rnd() < .6) caixa('pedra', 0, H + y + .08, 0, L / n + .02, .18, grosso + .2, CLARA); });
    }
  }
  function murosDe([a, b, c, d], alto, lado, frente, vaos) { // vaos: aberturas, para não fechar as ruas
    const livre = (x, z) => !vaos.some(([p, q, r, s]) => x > p - .3 && x < r + .3 && z > q - .3 && z < s + .3), corre = (x0, z0, x1, z1, h) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) * 2); let ini = null; for (let i = 0; i <= n; i++) { const t = (i + .5) / n, ok = i < n && livre(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (ok && ini === null) ini = i; if (!ok && ini !== null) { muro(x0 + (x1 - x0) * ini / n, z0 + (z1 - z0) * ini / n, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, h); ini = null; } } };
    corre(a - .3, b - .3, c + .3, b - .3, alto); corre(a - .3, b, a - .3, d, lado); corre(c + .3, b, c + .3, d, lado); corre(a - .3, d + .3, c + .3, d + .3, frente);
  }

  // ---------- peças ----------
  const braseiro = (x, z, h = 1.1) => em(x, z, 0, () => { cilindro('pedra', 0, .1, 0, .42, .5, .2, ESCURA, 8); cilindro('metal', 0, h / 2, 0, .09, .2, h, 0x3b3f4c, 8); cilindro('metal', 0, h + .1, 0, .46, .24, .32, 0x4a4f5e, 10); for (const [a, e] of [[0, .85], [.15, .55], [-.15, .6]]) por('chama', new T.ConeGeometry(.2 - e * .05, e, 7), TR(a, h + .22 + e / 2, 0), 0x2fc8b4); clarao(0, h + .6, .3, 0x34f0d8, 4.6); C.REDONDOS.push([m(x), m(z), .45]); });
  const lampiao = (x, z, lado = 1) => em(x, z, 0, () => { cilindro('pedra', 0, .2, 0, .24, .34, .4, PEDRA, 8); cilindro('metal', 0, 1.7, 0, .06, .09, 2.8, 0x2b2f3a, 8); pau([0, 3, 0], [.62 * lado, 3.1, 0], .07, 0x2b2f3a, 'metal'); caixa('lanterna', .6 * lado, 2.72, 0, .26, .4, .26, 0xffd9a0); por('metal', new T.ConeGeometry(.3, .26, 4), TR(.6 * lado, 3.02, 0, PI / 4), 0x2b2f3a); clarao(.6 * lado, 2.7, .2, 0xffa850, 4.4); C.REDONDOS.push([m(x), m(z), .32]); });
  function bandeira(x, y, z, w = 1.2, h = 2.6) { caixa('madeira', x, y, z, w + .4, .1, .1, 0x3c2a20); for (const s of [1, -1]) bola('metal', x + s * (w / 2 + .22), y, z, .09, OURO); for (let i = 0; i < 3; i++) caixa('pano', x + (i - 1) * w / 3, y - h / 2 - (i === 1 ? .22 : 0), z + .05, w / 3, h + (i === 1 ? .44 : 0), .03, VINHO); caixa('pano', x, y - .2, z + .08, w, .12, .02, OURO); coroa(x, y - h * .52, z + .09, w * .32); }
  const coroa = (x, y, z, r) => { caixa('metal', x, y - r * .4, z, r * 2, r * .35, .04, OURO); for (const i of [-1, 0, 1]) por('metal', new T.ConeGeometry(r * .3, r * (i ? .8 : 1.1), 4), TR(x + i * r * .72, y + r * .15, z), OURO); };
  const entulho = (x, z, r, n = 7) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = Math.sqrt(rnd()) * r, X = m(x) + S(a) * d, Z = m(z) + K(a) * d, s = rnd(.2, .7) * (1.2 - d / r * .6); dentro(TR(X, altura(X, Z) + s * .25, Z, rnd(0, 6), rnd(-.3, .3), rnd(-.3, .3)), () => caixa('pedra', 0, 0, 0, s * 1.3, s * .7, s, sorte(TONS))); } };
  function casa(x, frente, o) { C.casa(m(x), m(frente), { andares: 1, eixo: 'x', sobe: 2.5, cor: 0xb9bac6, corAlta: 0xc4c4ce, corTelha: ARDOSIA, viga: 0x3e3230, folhas: 0x39465c, porta: 0, d: 5.6, ...o }); }
  function mesa(x, z, giro = 0) { em(x, z, giro, () => { // posta para a ceia que ninguém terminou
    caixa('madeira', 0, .8, 0, 2.6, .12, 1.1, 0x7a5638); for (const s of [1, -1]) for (const k of [1, -1]) caixa('madeira', s * 1.1, .4, k * .4, .12, .8, .12, MADEIRA); for (const s of [1, -1]) { caixa('madeira', 0, .42, s * 1, 2.2, .1, .36, 0x6a4a32); for (const k of [1, -1]) caixa('madeira', k * .9, .2, s * 1, .1, .4, .3, MADEIRA); } caixa('pano', 0, .875, 0, 1, .02, 1.14, VINHO);
    for (const a of [-.9, 0, .9]) { cilindro('liso', a, .9, .3, .17, .13, .05, 0xd8d4c8, 12); cilindro('metal', a + .28, .97, -.22, .06, .05, .2, OURO, 8); } por('liso', new T.SphereGeometry(.18, 10, 7).scale(1.4, .75, 1), TR(-.45, .96, -.1), 0xb98548); cilindro('tabua', .5, 1, -.05, .1, .13, .3, 0x8a5f3a, 9);
    cilindro('metal', 0, 1, 0, .04, .12, .24, OURO, 8); por('liso', new T.CylinderGeometry(.04, .04, .2, 7), TR(0, 1.2, 0), 0xf0e6cc); caixa('lanterna', 0, 1.36, 0, .06, .14, .06, 0xffe0a0); clarao(0, 1.3, .2, 0xffa850, 2.8);
  }); C.REDONDOS.push([m(x) - K(giro) * .8, m(z) + S(giro) * .8, .85], [m(x) + K(giro) * .8, m(z) - S(giro) * .8, .85]); }

  // ---------- estátua de Eskel: o rei com as mãos na espada ----------
  function rei(x, z, y0, s = 1) {
    const P = 0x7f8595, Q = 0x6d7384; dentro(TR(m(x), y0, m(z)).multiply(new T.Matrix4().makeScale(s, s, s)), () => {
      const e = (a, b, c, p, q, r, cor = P) => por('ponte', new T.SphereGeometry(1, 14, 10), new T.Matrix4().makeScale(p, q, r).setPosition(a, b, c), cor);
      por('ponte', new T.LatheGeometry([[.98, 0], [.92, .3], [.72, 1.3], [.6, 2], [.62, 2.4]].map(p => new T.Vector2(...p)), 20), TR(0, 0, 0).multiply(new T.Matrix4().makeScale(1, 1, .8)), Q); for (let i = 0; i < 9; i++) { const a = -1.9 + i * .47; galho([[S(a) * .9, .02, K(a) * .74], [S(a) * .74, 1, K(a) * .6], [S(a) * .6, 1.9, K(a) * .48]], .1, .05, P, 'ponte', 6); }
      e(0, 2.5, 0, .58, .62, .4); for (const k of [1, -1]) { e(k * .56, 2.82, 0, .25, .2, .28); e(k * .6, 2.68, 0, .27, .09, .29, Q); e(k * .24, 2.62, .22, .3, .26, .2); galho([[k * .62, 2.7, .02], [k * .7, 2.2, .26], [k * .14, 2.1, .7]], .16, .12, P, 'ponte', 8); } caixa('ponte', 0, 2.02, .4, 1, .16, .24, P); e(0, 2.12, .74, .2, .16, .16);
      caixa('ponte', 0, 1.1, .76, .2, 1.95, .07, 0x9ba2b4); caixa('ponte', 0, 2, .76, .78, .13, .14, P); cilindro('ponte', 0, 2.3, .76, .06, .06, .36, P, 8); e(0, 2.52, .76, .1, .1, .1);
      cilindro('ponte', 0, 3.1, 0, .17, .22, .3, P, 10); e(0, 3.42, .02, .27, .33, .29); e(0, 3.4, .29, .055, .09, .07); por('ponte', new T.ConeGeometry(.24, .62, 10).scale(1, 1, .7), TR(0, 3.05, .17, 0, PI - .08), Q); e(0, 3.45, -.08, .31, .36, .27, Q); for (const k of [1, -1]) e(k * .1, 3.48, .265, .04, .025, .03, 0x4a4e5c); caixa('ponte', 0, 3.55, .25, .34, .05, .08, P);
      cilindro('metal', 0, 3.7, .01, .33, .3, .16, OURO, 14); for (let i = 0; i < 8; i++) { const a = i * PI / 4; por('metal', new T.ConeGeometry(.07, .26, 4), TR(S(a) * .3, 3.88, .01 + K(a) * .3), OURO); }
      por('ponte', new T.CylinderGeometry(.7, 1.12, 2.7, 14, 1, true, PI * .55, PI * .9), TR(0, 1.38, -.06), 0x5f6577);
    });
  }
  function fonte() {
    const [x, z] = [31, 26.5]; em(x, z, 0, () => {
      const anel = (r, y, h, p, cor) => { const n = Math.round(r * 5); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI; dentro(TR(S(a) * r, y, K(a) * r, a), () => caixa('pedra', 0, h / 2, 0, r * 2 * PI / n + .02, h, p, cor || sorte([PEDRA, CLARA]))); } };
      anel(5.4, -.02, .1, 1, ESCURA); anel(4.4, 0, .75, .55); anel(4.4, .75, .14, .8, CLARA); por('gelo', new T.CircleGeometry(4.2, 36).rotateX(-PI / 2), TR(0, .55, 0), 0x3f7ea0); cilindro('pedra', 0, .7, 0, 1.7, 2, 1.4, PEDRA, 16); cilindro('pedra', 0, 1.45, 0, 1.95, 1.7, .25, CLARA, 16); cilindro('pedra', 0, 1.85, 0, 1.2, 1.35, .6, PEDRA, 8); cilindro('metal', 0, 2.16, 0, 1.28, 1.28, .08, OURO, 16);
      // a água parou no ar: jatos curvos com gotas suspensas
      for (let i = 0; i < 8; i++) { const a = i * PI / 4 + .2, q = t => [S(a) * (1.85 + t * 1.8), 1.5 + 1.5 * t * (1 - t) * 4 * .55 - t * .95, K(a) * (1.85 + t * 1.8)]; galho([q(0), q(.3), q(.6), q(.85), q(1)], .09, .045, GELO, 'gelo', 6); for (let k = 0; k < 4; k++) { const p = q(rnd(.2, 1)); bola('gelo', p[0] + rnd(-.25, .25), p[1] + rnd(0, .4), p[2] + rnd(-.25, .25), rnd(.03, .07), 0xc8ecff); } por('gelo', new T.TorusGeometry(.26, .035, 5, 14).rotateX(PI / 2), TR(S(a) * 3.65, .59, K(a) * 3.65), 0xb0e0f8); }
      clarao(0, 1, 3.2, 0x58b8f0, 7);
    }); rei(x, z, 2.2, 1.05); C.REDONDOS.push([m(x), m(z), 4.95]);
  }

  // ---------- palácio ----------
  function palacio() {
    const [a, b, c, d] = PALACIO; muro(a - .3, b - .4, c + .3, b - .4, 5.6, 1.2, .08); murosDe(PALACIO, .01, 1.9, ALTO + .5, [[17, 7, 24, 11], [29, 17, 33, 22], [a - 1, b - 1, c + 1, b + .3]]);
    for (const x of [25.5, 29.2, 39.8, 43.5]) em(x, 3.3, 0, () => { caixa('vitral', 0, 2.9, -.05, 1.6, 2.8, .1, 0x6a94e8); por('vitral', new T.CylinderGeometry(.8, .8, .1, 18).rotateX(PI / 2), TR(0, 4.3, -.05), 0x6a94e8); for (const s of [1, -1]) caixa('pedra', s * .95, 2.9, .05, .3, 3, .3, CLARA); caixa('pedra', 0, 1.42, .1, 2.3, .2, .5, CLARA); for (const y of [2.3, 3.3, 4.2]) caixa('metal', 0, y, .02, 1.6, .06, .05, 0x2b2f3a); caixa('metal', 0, 3.4, .02, .07, 3.4, .05, 0x2b2f3a); POCAS.push([m(x), m(5.4), 3.6, 0x6a94ff]); });
    for (const x of [27.4, 41.6]) em(x, 3.2, 0, () => bandeira(0, 5, .12, 1.3, 3.2));
    // tapete, estrado e trono
    for (let z = 7.2; z < 18; z += .9) { em(34.5, z, 0, () => { caixa('piso', 0, .02, 0, 3.4, .04, 1.19, 0x74202e); for (const s of [1, -1]) caixa('piso', s * 1.5, .03, 0, .16, .05, 1.19, OURO); }); }
    em(34.5, 5, 0, () => { for (let i = 0; i < 3; i++) caixa('pedra', 0, .12 + i * .24, -.2 * i, 7 - i, .24, 4.4 - i * .8, [ESCURA, PEDRA, CLARA][i]); dentro(TR(0, .72, -.7), () => {
      caixa('pedra', 0, .45, .1, 1.7, .9, 1.5, ESCURA); caixa('pano', 0, .95, .15, 1.3, .14, 1.2, VINHO); caixa('pedra', 0, 1.9, -.6, 1.8, 3.4, .35, ESCURA); caixa('pano', 0, 1.9, -.4, 1.2, 1.7, .08, VINHO); for (const s of [1, -1]) { caixa('pedra', s * .82, 1.05, .1, .28, .9, 1.5, PEDRA); caixa('metal', s * .82, 1.54, .1, .34, .1, 1.6, OURO); pau([s * .9, .2, -.6], [s * .9, 4.1, -.6], .2, OURO, 'metal'); por('metal', new T.ConeGeometry(.16, .5, 6), TR(s * .9, 4.3, -.6), OURO); } coroa(0, 3.7, -.38, .5); }); clarao(0, 2, 2, 0x34f0d8, 6); });
    fecha(34.5, 4.6, 3.5, 2.2);
    for (const x of [26.5, 30, 39, 42.5]) for (const z of [8.6, 14.4]) em(x, z, 0, () => { const quebrada = x === 42.5 && z > 10; caixa('pedra', 0, .25, 0, 1.7, .5, 1.7, ESCURA, { ao: .6 }); const h = quebrada ? 1.7 : 4.4; cilindro('pedra', 0, .5 + h / 2, 0, .56, .64, h, CLARA, 14); cilindro('pedra', 0, .62, 0, .76, .8, .22, PEDRA, 14); if (!quebrada) { cilindro('pedra', 0, 5, 0, .85, .58, .4, PEDRA, 14); caixa('pedra', 0, 5.32, 0, 1.8, .3, 1.8, CLARA); if (z > 10) bandeira(0, 4.4, .66, .9, 2); } C.REDONDOS.push([m(x), m(z), 1]); });
    dentro(TR(m(44.4), ALTO + .55, m(15.4), .5, 0, PI / 2), () => cilindro('pedra', 0, 0, 0, .56, .58, 2.6, CLARA, 14)); fecha(44.4, 15.4, 1.35, .9);
    // a fenda por onde o Arauto entrou
    em(38.3, 5, 0, () => { const f = [[-.9, .03, -1.2], [.3, .03, -.3], [-.4, .03, .5], [.9, .03, 1.5], [.4, .03, 2.4]], g = [[-.9, 0, -1.6], [-.2, 1.2, -1.75], [-.8, 2.1, -1.75], [.1, 3.2, -1.75], [-.3, 4.4, -1.75]]; for (const l of [f, g]) for (let i = 1; i < l.length; i++) pau(l[i - 1], l[i], .3 - i * .04, 0x6a28c8, 'roxa'); clarao(0, 1.4, .4, 0xa040ff, 5.4); });
    for (const x of [28.2, 40.9]) braseiro(x, 6.4, 1.5); for (const x of [28, 34.2]) braseiro(x, 18.7, 1.6);
    escada(31, 19.6, 6.1, 6, 0, 1); escada(20.4, 9, 6.1, 6, -PI / 2, 1); for (const s of [28.45, 33.55]) muro(s, 18.4, s, 21, .8, .5, .1); for (const z of [6.45, 11.55]) muro(18.4, z, 22.6, z, .8, .5, .1);
    // torres e telhados atrás do salão
    const c1 = 0x9297a8; for (const x of [21.4, 47.6]) C.torre(m(x), m(1.6), 2.2, 9.5, c1, ARDOSIA, { cone: 5 }); C.torre(m(29.6), m(-3.4), 1.9, 13, c1, ARDOSIA, { cone: 5.5 }); C.torre(m(39.6), m(-3.6), 2.1, 15, c1, ARDOSIA, { cone: 6 });
    dentro(TR(m(34.5), 0, m(-3)), () => C.volume({ w: 22, d: 7, andares: 3, eixo: 'x', sobe: 4, cor: c1, corAlta: c1, baixa: 'pedra', alta: 'pedra', empena: 'pedra', corTelha: ARDOSIA, viga: 0, balanco: 0, porta: null }));
  }

  // ---------- jardins, bairro, pátio e portão ----------
  const MATO = [0x4a7358, 0x3c6450, 0x5c8566, 0x6a8f78], sebe = (x0, z0, x1, z1, h = 1.1) => { const a = m(x0), b = m(z0), c = m(x1), d = m(z1), y = altura((a + c) / 2, (b + d) / 2); caixa('liso', (a + c) / 2, y + h / 2 - .1, (b + d) / 2, c - a - .3, h - .1, d - b - .3, 0x24403a); const n = Math.round((c - a + d - b) * 9); folhagem(n, .62, v => { const f = rnd(); v.set(rnd(a, c), y + h * rnd(.55, 1), rnd(b, d)); if (f < .3) { v.z = d; v.y = y + rnd(.1, h); } else if (f < .45) { v.x = rnd() < .5 ? a : c; v.y = y + rnd(.1, h); } }, [(a + c) / 2, y - 1, (b + d) / 2, 3], MATO); C.SOLIDOS.push([a, b, c, d]); };
  function jardins() {
    murosDe(JARDIM, 2.3, 1, .4, [[37, 25, 43, 29], [48, 37, 52, 43]]); for (const [a, b, c, d] of [[44.2, 30.6, 47, 31.6], [52, 30.6, 54.8, 31.6], [44.2, 34.6, 47, 35.6], [52, 34.6, 54.8, 35.6], [44.2, 23.6, 47, 24.6], [52, 23.6, 54.8, 24.6]]) sebe(a, b, c, d);
    em(49.5, 27.2, 0, () => { for (let i = 0; i < 14; i++) dentro(TR(S(i * .4488) * 1.9, 0, K(i * .4488) * 1.9, i * .4488), () => caixa('pedra', 0, .3, 0, .88, .6, .4, sorte([PEDRA, CLARA]))); por('gelo', new T.CircleGeometry(1.8, 24).rotateX(-PI / 2), TR(0, .42, 0), 0x3f7ea0); cilindro('pedra', 0, .7, 0, .2, .34, 1.2, CLARA, 10); cilindro('pedra', 0, 1.35, 0, .9, .3, .25, CLARA, 14); por('gelo', new T.ConeGeometry(.3, .9, 8), TR(0, 1.9, 0), GELO); clarao(0, 1, 1.4, 0x58b8f0, 5); }); C.REDONDOS.push([m(49.5), m(27.2), 2.25]);
    for (const [x, z] of [[43.4, 33.2], [55.8, 33.2], [55.8, 24], [43.4, 36.8], [55.9, 37]]) { const y = altura(m(x), m(z)); C.arvore(m(x), m(z), rnd(.75, .9), [0x8fb4c8, 0x7aa0bc, 0xa9c8d8, 0x6c90b0]); }
    for (const [x, z, g] of [[46.4, 28.9, 0], [52.8, 28.9, 0], [47.2, 33, PI / 2], [51.8, 33, -PI / 2]]) C.banco(m(x), m(z), g); for (const [x, z] of [[47.6, 31.1], [51.4, 31.1], [47.6, 35.1], [51.4, 35.1]]) lampiao(x, z, x < 49 ? 1 : -1);
    for (let i = 0; i < 90; i++) { const x = rnd(42.6, 56.6), z = rnd(22.6, 37.6); if (Math.abs(x - 49.5) < 2 || Math.abs(z - 27.2) < 2) continue; window.Natureza.flor(m(x), m(z), sorte([0xbcd8ff, 0xe8f0ff, 0xc8a8f0])); }
  }
  function bairro() {
    murosDe(BAIRRO, .01, .8, .4, [[17, 37, 21, 41], [29, 31, 33, 35], [29, 44, 33, 49]]); muro(24.8, 33.7, 28.7, 33.7, 1.3); muro(33.3, 33.7, 38.3, 33.7, 1.3);
    casa(21.6, 36, { w: 6.4, porta: 1.2, chamines: [[-2, -.8]] }); casa(40.3, 42.2, { w: 4.8, porta: -1, chamines: [[1.4, -.8]], cor: 0xc4b8b4 }); casa(20.6, 50.6, { w: 6.6, porta: 1, cor: 0xaeb4c4, chamines: [[2, -.8]] });
    mesa(26.8, 40, .25); mesa(34.8, 38.4, -.2); C.barraca(m(35), m(43), [0x7c2434, 0xd8d2c4], [0xc9302c, 0xe8a22c, 0x7fa83a]); for (const [x, z] of [[24.6, 36], [29, 43.4], [33.4, 36.2], [37.2, 40.6]]) lampiao(x, z, x > 33 ? -1 : 1); C.barril(m(24.8), m(43.8)); C.barril(m(25.5), m(44.1)); C.caixote(m(37.2), m(43.6)); C.caixote(m(33.2), m(42), .55);
    em(23.2, 43, .4, () => { caixa('tabua', 0, .75, 0, 2.2, .12, 1.3, 0x7a5638); for (const s of [1, -1]) { caixa('tabua', 0, 1, s * .65, 2.2, .45, .08, 0x6a4a32); por('madeira', new T.TorusGeometry(.5, .08, 6, 18), TR(-.3, .5, s * .82), MADEIRA); for (let i = 0; i < 4; i++) dentro(TR(-.3, .5, s * .82, 0, 0, i * PI / 4), () => caixa('madeira', 0, 0, 0, .06, 1, .05, MADEIRA)); pau([1, .7, s * .4], [2.3, .15, s * .4], .1); } for (let i = 0; i < 7; i++) por('palha', new T.SphereGeometry(.34, 8, 6), TR(rnd(-.7, .7), 1.1, rnd(-.35, .35)), 0xc8b078); }); fecha(23.2, 43, 1.5, 1.1);
  }
  function patio() {
    murosDe(PATIO, 1.5, 1, .4, [[37, 50, 43, 54], [48, 37, 52, 43], [42.6, 41, 47.4, 43], [52.6, 41, 57.4, 43]]); const q = { w: 6, d: 4.6, sobe: 1.9, corTelha: 0x6a3040, baixa: 'pedra', cor: 0x9a9fae, porta: 0 }; casa(45, 43.4, q); casa(55, 43.4, q);
    for (const [x, z] of [[45.2, 48.6], [48.2, 52.6], [54.4, 51]]) em(x, z, rnd(-.2, .2), () => { caixa('madeira', 0, .1, 0, 1.1, .16, .18, MADEIRA); caixa('madeira', 0, .1, 0, .18, .16, 1.1, MADEIRA); cilindro('madeira', 0, .9, 0, .09, .1, 1.7, MADEIRA, 7); por('palha', new T.CylinderGeometry(.36, .28, .9, 10), TR(0, 1.25, 0), 0xb89c60); por('palha', new T.SphereGeometry(.24, 9, 7), TR(0, 1.98, 0), 0xc4a868); pau([-.8, 1.5, 0], [.8, 1.5, 0], .1, MADEIRA); for (const y of [1, 1.45]) cilindro('madeira', 0, y, 0, .37, .35, .07, 0x4a3626, 10); por('metal', new T.CylinderGeometry(.34, .34, .07, 14).rotateX(PI / 2), TR(-.75, 1.35, .12), VINHO); por('metal', new T.TorusGeometry(.34, .04, 5, 16), TR(-.75, 1.35, .15), OURO); C.REDONDOS.push([m(x), m(z), .6]); });
    for (const [x, z] of [[50.4, 55.2], [56, 47.2]]) { em(x, z, x > 55 ? -PI / 2 : PI, () => { for (const s of [1, -1]) { pau([s * 1.1, 0, .3], [s * 1.1, 1.5, 0], .12); pau([s * 1.1, 0, -.3], [s * 1.1, 1.5, 0], .12); } for (const y of [.6, 1.3]) pau([-1.2, y, .06], [1.2, y, .06], .1); for (let i = 0; i < 5; i++) { pau([-.9 + i * .45, .05, .3], [-.9 + i * .45, 2.1, -.05], .05, 0x7a5c42); por('metal', new T.ConeGeometry(.08, .4, 4), TR(-.9 + i * .45, 2.25, -.08), 0xb8c0d0); } }); fecha(x, z, x > 55 ? .5 : 1.3, x > 55 ? 1.3 : .5); }
    for (const [x, z] of [[43, 55], [56, 55], [47.6, 42.9], [52.4, 42.9]]) braseiro(x, z); C.caixote(m(56), m(45)); C.caixote(m(55.8), m(45.8), .55); C.barril(m(43), m(46)); C.barril(m(43.1), m(46.9)); em(49.6, 49, 0, () => { for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI; dentro(TR(S(a) * 4.2, 0, K(a) * 4.2, a), () => caixa('piso', 0, .015, 0, .9, .04, .16, 0xb0b4c0)); } });
  }
  function portao() {
    murosDe(PORTAO, 1.4, 1, .01, [[29, 44, 33, 49], [37, 50, 43, 54], [24, 59.5, 39, 61]]);
    for (const [x, s] of [[25.6, 1], [36.4, -1]]) { C.torre(m(x) - s * 1.2, m(60.2), 1.5, 3.4, 0x8b90a0, ARDOSIA, { cone: 2.4 }); em(x, 59.7, 0, () => dentro(TR(s * 1.1, 0, .1, -s * 1.1), () => { for (let i = 0; i < 5; i++) caixa('tabua', s * (.3 + i * .52), 1.35, 0, .5, 2.7 + .2 * S(i * .7), .16, sorte([0x5b412e, 0x664a34, 0x503828])); for (const y of [.5, 1.4, 2.3]) caixa('metal', s * 1.35, y, .1, 2.7, .16, .06, FERRO); por('metal', new T.TorusGeometry(.2, .04, 6, 14), TR(s * 2.4, 1.3, .16), OURO); })); C.SOLIDOS.push([m(x) - 1.9, m(59.2), m(x) + 1.9, m(61.4)]); }
    for (const s of [1, -1]) { const x = s > 0 ? 38.6 : 23.4; muro(x, 60.2, x + s * 24, 60.2, 1.5, 1.3, .5); } for (const x of [26.6, 35.4]) braseiro(x, 57); lampiao(25, 49.4); lampiao(37, 49.2, -1); C.caixote(m(25), m(52)); C.caixote(m(25.1), m(52.8), .5); C.barril(m(24.9), m(51.1)); for (const x of [27.2, 34.8]) em(x, 47.9, 0, () => bandeira(0, 1.9, .3, 1, 1.4)); entulho(37.2, 57.6, .7, 6);
  }

  // ---------- cais, farol e o navio real afundado ----------
  function cais() {
    for (const [a, b, c, d] of CAIS) {
      const deitado = c - a > d - b && b > 20, w = (c - a) * 1.3, p = (d - b) * 1.3, L = deitado ? w : p, n = Math.round(L / .46);
      dentro(TR((m(a) + m(c)) / 2, 0, (m(b) + m(d)) / 2), () => { for (let i = 0; i < n; i++) { const t = -L / 2 + (i + .5) * L / n; if (deitado) caixa('piso', t, -.05 + rnd(-.015, .015), rnd(-.06, .06), L / n - .04, .1, p + rnd(-.1, .1), sorte(PAU)); else caixa('piso', rnd(-.06, .06), -.05 + rnd(-.015, .015), t, w + rnd(-.1, .1), .1, L / n - .04, sorte(PAU)); } });
    }
    for (let z = 7; z < 43; z += 3.4) { if (z > 23.6 && z < 28 || z > 38.6) continue; const x = m(12.9); cilindro('piso', x, -.6, m(z), .17, .2, 3, 0x4c3a2c, 8); cilindro('metal', x, .7, m(z), .2, .2, .1, FERRO, 8); C.REDONDOS.push([x, m(z), .22]); if (z < 38 && !(z > 20 && z < 24)) for (let i = 0; i < 6; i++) { const t = i / 6, u = (i + 1) / 6, h = v => .72 - .9 * v * (1 - v); pau([x, h(t), m(z + 3.4 * t)], [x, h(u), m(z + 3.4 * u)], .06, 0xa08a62, 'liso'); } }
    for (const [x0, x1, z0, z1] of [[4, 13, 24, 27.5], [3.5, 13, 39, 42]]) for (let x = x0 + .2; x < x1; x += 2.8) for (const z of [z0, z1]) { cilindro('piso', m(x), -.7, m(z), .16, .19, 2.6 + rnd(-.2, .3), 0x4c3a2c, 8); C.REDONDOS.push([m(x), m(z), .2]); }
    muro(17.25, 8, 17.25, 43, -.02, .7, 0); for (let z = .8; z < 43; z += .85) if (!em1(RUAS, 17.3, z)) dentro(TR(m(17.3), -.65, m(z)), () => caixa('pedra', 0, 0, 0, .7, 1.5, 1.08, sorte(TONS)));
    for (let z = 11.6; z < 36.6; z += 1) if (!em1(RUAS, 17.8, z, .5)) muro(17.95, z, 17.95, z + 1, .9, .5, .3);
    for (const z of [10, 20, 31, 41]) lampiao(17.1, z, -1); for (const [x, z, s] of [[16.6, 13, .8], [16.7, 13.9, .6], [16.4, 34, .85], [16.8, 34.9, .6], [5, 26.6, .7]]) C.caixote(m(x), m(z), s); for (const [x, z] of [[16.7, 15], [16.7, 22], [16, 33.4], [4.6, 41]]) C.barril(m(x), m(z)); por('liso', new T.TorusGeometry(.42, .1, 6, 18).rotateX(PI / 2), TR(m(14.2), .1, m(30)), 0xa08a62); por('liso', new T.TorusGeometry(.36, .1, 6, 18).rotateX(PI / 2), TR(m(14.2), .26, m(30)), 0x947e58);
    // a saída do Cais da Bruma fica fechada por enquanto
    em(15.25, 5.4, 0, () => { for (const s of [1, -1]) { cilindro('piso', s * 1.9, .6, 0, .15, .18, 1.6, 0x4a3726, 8); caixa('madeira', 0, .75, s * .06, 4.2, .22, .1, 0x6a4e34, { rz: s * .28 }); } }); fecha(15.25, 5.4, 2.6, .35);
    farol(9.6, 13); navio();
  }
  function farol(x, z) {
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = rnd(.6, 3.8); por('ponte', new T.DodecahedronGeometry(rnd(.7, 1.3)), TR(m(x) + S(a) * r, -1.05 + (4 - r) * .22, m(z) + K(a) * r, a), sorte([0x545a68, 0x464c5a, 0x646a78])); }
    dentro(TR(m(x), 0, m(z)), () => { const cor = [0xb4b8c4, 0x7c3a48]; for (let i = 0; i < 6; i++) { const r = 1.75 - i * .13; cilindro('pedra', 0, 1 + i * 1.35, 0, r - .13, r, 1.35, cor[i % 2], 18); } cilindro('pedra', 0, 8.5, 0, 1.5, 1.1, .35, CLARA, 18); cilindro('metal', 0, 8.95, 0, .9, .9, .1, FERRO, 14); cilindro('vidroEscuro', 0, 9.6, 0, .72, .72, 1.3, 0x5a6c80, 12); for (let i = 0; i < 8; i++) { const a = i * PI / 4; pau([S(a) * 1.35, 8.7, K(a) * 1.35], [S(a) * 1.35, 9.4, K(a) * 1.35], .06, FERRO, 'metal'); pau([S(a) * .76, 8.95, K(a) * .76], [S(a) * .76, 10.2, K(a) * .76], .07, FERRO, 'metal'); pau([S(a) * 1.35, 9.4, K(a) * 1.35], [S(a + PI / 4) * 1.35, 9.4, K(a + PI / 4) * 1.35], .05, FERRO, 'metal'); } por('telha', new T.ConeGeometry(1.15, 1.2, 14), TR(0, 10.8, 0), ARDOSIA); caixa('madeira', .2, 1.25, 1.68, .9, 1.7, .16, MADEIRA); for (const y of [4, 6.4]) caixa('vidroEscuro', 0, y, 1.5 - (y - 4) * .1, .4, .8, .1, 0x39465c); });
  }
  function navio() {
    dentro(TR(m(7.2), -.95, m(33.4), .32, -.1, .2), () => {
      const L = 13.5, N = 18, sec = t => { const w = 2.5 * Math.pow(Math.sin(PI * Math.min(1, .16 + t * .84)), .55) * (t > .72 ? 1 - (t - .72) * 2.6 : 1), sobe = 1.5 + 1.5 * Math.pow(Math.abs(t - .45) * 1.75, 2.2); return { x: -L / 2 + t * L, w: Math.max(.1, w), h: sobe }; }, q = { p: [], n: [], u: [], i: [] }, V = 6;
      for (const lado of [1, -1]) { const base = q.p.length / 3; for (let i = 0; i <= N; i++) { const s = sec(i / N); for (let k = 0; k <= V; k++) { const f = k / V, a = f * PI / 2; q.p.push(s.x, -1.9 + (s.h + 1.9) * f, lado * s.w * Math.pow(S(a), .6)); q.n.push(0, .25, lado); q.u.push(f * 3, i / N * 7); if (i && k) { const b = base + i * (V + 1) + k, r = [b - V - 2, b - 1, b, b - V - 2, b, b - V - 1]; q.i.push(...(lado > 0 ? r : r.reverse())); } } } }
      const g = malha(q.p, q.n, q.u, null, q.i); g.computeVertexNormals(); por('tabua', g, null, 0x6f4c34); const g2 = malha(q.p.map((v, i) => i % 3 === 2 ? v * .93 : v), q.n, q.u, null, [...q.i].reverse()); g2.computeVertexNormals(); por('tabua', g2, null, 0x4b3526);
      for (const lado of [1, -1]) for (let i = 1; i <= N; i++) { const a = sec((i - 1) / N), b = sec(i / N); for (const [dy, e, c, mat] of [[.02, .2, OURO, 'metal'], [-.55, .13, OURO, 'metal'], [-1, .16, 0x4a3324, 'madeira']]) { const k = 1 + dy * .06; pau([a.x, a.h + dy, lado * a.w * k], [b.x, b.h + dy, lado * b.w * k], e, c, mat); } if (i % 3 === 0 && i < 15) caixa('vidroEscuro', a.x, a.h - .78, lado * (a.w * .97 + .03), .4, .32, .12, 0x1c2430); }
      for (let i = 0; i < 22; i++) { const t = .06 + i * .036, s = sec(t); if (i === 8 || i === 9 || i === 14) continue; caixa('tabua', s.x, .55, 0, .46, .1, s.w * 1.8, sorte(PAU)); } caixa('tabua', -L / 2 + 1.2, 2, 0, 2.6, 1.8, 3, 0x5b3d2a); caixa('metal', -L / 2 + 1.2, 2.95, 0, 2.9, .14, 3.3, OURO); for (const z of [-.8, .8]) caixa('lanterna', -L / 2 + 2.52, 2, z, .06, .7, .55, 0xffd9a0);
      pau([-1, .4, 0], [-1.3, 7.2, .2], .42, 0x6a4e38); pau([-3.1, 5.4, .1], [1.3, 5.9, .2], .2, 0x5b412e); pau([2.6, .4, 0], [2.7, 2.6, .1], .4, 0x6a4e38); pau([2.7, 2.5, .2], [6.6, 1.2, 3.2], .34, 0x6a4e38); pau([L / 2 - .5, 3, 0], [L / 2 + 2.6, 4.3, 0], .24, 0x6a4e38);
      const p = [], u = [], c = [], ix = [], n = 9, k = O.corLin(0xb8b2a4); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = i / n, b = j / n, r = O.hash(i, j, 6); p.push(-3 + a * 4.2, 5.4 + a * .5 - b * (2.6 + r * .8 - (i % 4 === 2 ? 1 : 0) * b), .25 + S(b * 2.6) * .7 + S(a * 5) * .12); u.push(a, b); const l = .55 + .45 * r; c.push(k.r * l, k.g * l, k.b * l); if (i && j && !(r > .9 && j > 4)) { const w = j * (n + 1) + i; ix.push(w - n - 2, w - 1, w - n - 1, w - n - 1, w - 1, w); } } const v = malha(p, p.map(() => 0), u, c, ix); v.computeVertexNormals(); por('pano', v);
      dentro(TR(-1, 4.3, 1.05), () => coroa(0, 0, 0, .55)); for (let i = 0; i < 5; i++) pau([-1.2, 6.8, .2], [-4 + i * 1.6, 1.7, i % 2 ? 2.2 : -2.2], .035, 0x8a7654, 'liso');
      por('metal', new T.SphereGeometry(.4, 12, 9), TR(L / 2 + .15, 3.05, 0), OURO); por('metal', new T.ConeGeometry(.3, 1, 8), TR(L / 2 + .7, 3.35, 0, 0, 0, -1.1), OURO);
    });
    for (const [x, z, g] of [[10.6, 37, .6], [3, 30, 1.8], [11, 30, 2.6], [2.6, 36.4, .2]]) dentro(TR(m(x), MAR + .06, m(z), g, .06), () => caixa('tabua', 0, 0, 0, 1.9, .1, .4, sorte(PAU)));
  }
  function mar() {
    const n = 256, L = 160, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = bl((i + .5) / n * L - 80), Z = bl((j + .5) / n * L - 80), k = (j * n + i) * 4; let v = -seco(X, Z); v = Math.min(v, Math.hypot(X - 9.6, Z - 13) - 2.7, Math.hypot((X - 7.2) * .55, Z - 33.4) - 1.6); d[k] = 255 * Math.min(1, Math.max(0, v / 9)); d[k + 3] = 255; }
    const tM = new T.DataTexture(d, n, n, T.RGBAFormat); tM.magFilter = tM.minFilter = T.LinearFilter; tM.needsUpdate = true; const mat = new T.MeshLambertMaterial({ transparent: true, depthWrite: false }); mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tAgua: { value: texAgua() }, tM: { value: tM } }); s.vertexShader = 'varying vec2 vL; varying vec3 vO;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vL=position.xz; vO=-mvPosition.xyz;');
      s.fragmentShader = 'uniform float uTempo; uniform sampler2D tAgua,tM; varying vec2 vL; varying vec3 vO;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        float t=uTempo*${calmo ? '.1' : '.55'}, f=texture2D(tM,vL/160.+.5).r*9.; vec2 k=vL+(texture2D(tAgua,vL*.02+t*.004).g-.5)*2.4;
        float a=texture2D(tAgua,k*.09+vec2(t*.014,t*.009)).r, b=texture2D(tAgua,k.yx*.13+vec2(-t*.012,.4+t*.013)).r, rede=min(a,b);
        vec3 cor=mix(vec3(.03,.13,.17),vec3(.008,.045,.095),smoothstep(0.,5.,f))+vec3(.018,.06,.08)*rede;
        float onda=f-.35-.3*sin(t*1.5+vL.y*.35)-(a-.4)*.9; cor=mix(cor,vec3(.42,.56,.62),(1.-smoothstep(.02,.35,abs(onda)))*.55+(1.-smoothstep(0.,.3,f))*.4);
        float espelho=pow(1.-max(0.,dot(normalize(vO),(viewMatrix*vec4(0.,1.,0.,0.)).xyz)),2.); cor+=vec3(.45,.62,.95)*pow(clamp(a*b*1.9,0.,1.),3.)*(.1+espelho*.5);
        #ifdef USE_FOG
          cor=mix(cor,fogColor,espelho*.25);
        #endif
        diffuseColor.rgb=cor*1.15; diffuseColor.a=mix(.8,.97,smoothstep(0.,3.,f));`);
    };
    const o = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-PI / 2), mat); o.position.y = MAR; o.renderOrder = 1; o.receiveShadow = true; o.name = 'agua'; return o;
  }

  // ---------- em volta: casas do fundo, muralha, entulho e árvores ----------
  function arredores() {
    casa(20.6, 21.4, { w: 5.4, porta: 0, chamines: [[1.4, -.8]] }); casa(51, 20.4, { w: 8.4, d: 6, andares: 2, sobe: 3, trapeiras: [-2.4, 2.4], chamines: [[3.2, -.8]] }); casa(58.6, 19.8, { w: 6, andares: 2, corTelha: 0x5a4462, cor: 0xb4acb8 }); casa(52.6, 12.4, { w: 7.6, andares: 2, cor: 0xa9afc0, corTelha: 0x5a4462, chamines: [[-2.4, -.8]] }); casa(61.4, 11, { w: 7, andares: 2 }); casa(63.6, 27, { w: 7, andares: 2, corTelha: 0x5a4462 }); casa(63.8, 36.4, { w: 7, andares: 2 }); casa(63.4, 46, { w: 7, corTelha: 0x5a4462 }); casa(63.6, 55, { w: 6.6 }); casa(19.6, 57, { w: 5.6, cor: 0xc4b8b4, corTelha: 0x5a4462 });
    muro(59.2, 4, 59.2, 60, 1.9, 1.1, .5); for (const z of [22, 40, 58]) C.torre(m(59.4), m(z), 1.5, 4.4, 0x8b90a0, ARDOSIA, { cone: 3 });
    for (const [x, z, r] of [[40, 32, 1.6], [40, 21.4, 1.5], [22, 30, 1], [40.2, 46.6, 1.3], [40, 57, 1.6], [58.2, 30, .8], [22.4, 14.2, .9], [22.4, 46.5, .8]]) entulho(x, z, r, 9);
    for (const [x, z, s] of [[39.8, 34.6, .85], [40.2, 23.4, .8], [22, 29.2, .8], [40.4, 48.4, .8], [47.8, 20.2, .9], [22, 54.4, .85], [16.6, 50, .9], [46, 59.2, .8], [53, 59, .9]]) C.arvore(m(x), m(z), s, sorte([MATO, [0x8fb4c8, 0x7aa0bc, 0xa9c8d8]]));
    for (let i = 0, k = 0; i < 1500 && k < 70; i++) { const x = rnd(-30, 72), z = rnd(-72, 62), f = Math.max(x - 48, -z - 46); if (f < 3 || seco(bl(x), bl(z)) < 3) continue; k++; pinheiro(x, z, rnd(4, 7), false, [0x4a7a78, 0x3c6668, 0x5a8c88]); }
    for (let i = 0, k = 0; i < 3000 && k < 150; i++) { const X = rnd(13, 58), Z = rnd(2, 59); if (!rua(X, Z) || rua(X + .8, Z) && rua(X - .8, Z) && rua(X, Z - .8) || em1([PALACIO], X, Z)) continue; k++; const r = rnd(.07, .2); por('ponte', new T.DodecahedronGeometry(r), TR(m(X), altura(m(X), m(Z)) + r * .4, m(Z), rnd(0, 6)), sorte(TONS)); if (k % 5 === 0) C.arbusto(m(X), m(Z), rnd(.3, .5), MATO); }
    // folhas e lascas paradas no ar: o tempo não anda aqui
    for (let i = 0; i < 130; i++) { const X = rnd(20, 57), Z = rnd(4, 58); if (!rua(X, Z)) continue; dentro(TR(m(X), altura(m(X), m(Z)) + rnd(.8, 3.4), m(Z), rnd(0, 6), rnd(0, 3), rnd(0, 3)), () => i % 4 ? caixa('pano', 0, 0, 0, .16, .015, .1, sorte([0xb06a3c, 0x9fc4dc, 0xc89a50])) : caixa('pedra', 0, 0, 0, rnd(.08, .2), .1, .1, PEDRA)); }
  }
  function paredes() { // tudo o que não é chão fica fechado: junta as casas de 16 px em retângulos
    const fechada = (i, j) => !anda((i + .5) / 2, (j + .5) / 2), usada = new Uint8Array(120 * 120); for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) { if (usada[j * 120 + i] || !fechada(i, j)) continue; let w = 1, h = 1; while (i + w < 120 && fechada(i + w, j) && !usada[j * 120 + i + w]) w++; for (; j + h < 120; h++) { let ok = true; for (let k = i; k < i + w; k++) if (!fechada(k, j + h) || usada[(j + h) * 120 + k]) { ok = false; break; } if (!ok) break; } for (let a = 0; a < h; a++) usada.fill(1, (j + a) * 120 + i, (j + a) * 120 + i + w); C.SOLIDOS.push([m(i / 2), m(j / 2), m((i + w) / 2), m((j + h) / 2)]); }
  }

  C.construir = () => { pinturas(); G.calcular(); paredes(); murosDe(PRACA, .5, .8, .4, [[29, 17, 33, 22], [29, 31, 33, 35], [37, 25, 43, 29], [17, 24, 25, 28]]); fonte(); for (const [x, z] of [[25, 22], [37, 22], [25, 31], [37, 31]]) lampiao(x, z, x < 30 ? 1 : -1); for (const [x, z, g] of [[25.2, 29.4, PI / 2], [36.8, 23.8, -PI / 2]]) C.banco(m(x), m(z), g); palacio(); jardins(); bairro(); patio(); portao(); cais(); arredores(); window.Natureza.noChao(m(35.6), m(52.6), () => window.Marcos.portal(m(35.6), m(52.6))); C.PORTAL.y = 0; };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = []; window.Marcos.mover = null; window.Salas = {};
  function montar(cidade) {
    placa(cidade, m(27.2), m(58.2), 'Pico do Grifo'); placa(cidade, m(14.9), m(7), 'Cais da Bruma · em breve');
    const p = [], n = [], u = [], c = [], ix = []; for (const [x, z, r, cor] of POCAS) { const k = O.corLin(cor), b = p.length / 3; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const X = x + (i / 2 - 1) * r, Z = z + (j / 2 - 1) * r; p.push(X, altura(X, Z) + .07, Z); n.push(0, 1, 0); u.push(i / 4, j / 4); c.push(k.r, k.g, k.b); if (i && j) { const q = b + j * 5 + i; ix.push(q - 6, q - 1, q - 5, q - 5, q - 1, q); } } }
    const o = new T.Mesh(malha(p, n, u, c, ix), new T.MeshBasicMaterial({ map: O.texBrilho(), vertexColors: true, transparent: true, opacity: .32, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.renderOrder = 2; o.name = 'poca'; cidade.add(o);
  }
  window.Mundo = {
    limites: [m(3.2), m(.6), m(59.4), m(59.85)], inicio: [m(31), m(55)], passo: 5.4, casa: .65, tufos: 1500, capim: [0x5c8a78, 0x4a7468, 0x6f9c88], campo: [-16, -36, 39, 39], aves: null, longe: 62, inclina: .7, muroPerto: true, montar, chao,
    horas: {
      dia: { sol: 0xc8d4ff, fs: 1.55, ceu: 0x9fb0e0, chao: 0x55566a, fc: 1, nevoa: 0x4a5a7c, noite: .75, ator: 0xdce2f4 },
      tarde: { sol: 0xd8b8d8, fs: 1.4, ceu: 0x9a98d0, chao: 0x54506a, fc: 1, nevoa: 0x4c4c74, noite: .85, ator: 0xd4d0e4 },
      noite: { fs: 1.1, ceu: 0x6478b8, chao: 0x3a3c52, fc: 1.1, nevoa: 0x1c2740, ator: 0xb8c4e0 }
    }, flores: null, gente: [], nomes: {}
  };
})();
