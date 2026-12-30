// Deserto Ancestral: vales de areia entre dunas e mesas de rocha, o oásis, a tenda das runas, a avenida das esfinges e a pirâmide do Faraó.
// Aqui o 3D vem primeiro: static/regions/deserto_ancestral.tmj e a imagem dele saem desta página (docs/capital-3d.md). Medidas em blocos.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, por, malha, suave, ruido, MAT } = O, { galho, placa, noChao } = window.Natureza;
  const S = Math.sin, K = Math.cos, PI = Math.PI, m = b => (b - 30) * 1.3, bl = v => v / 1.3 + 30, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, sorte = l => l[Math.floor(rnd(0, l.length))];
  const PEDRA = 0xd9b684, CLARA = 0xecd0a0, ESCURA = 0xa8815a, TONS = [PEDRA, 0xcba673, 0xe2c292], ROCHA = [0xb88860, 0xa67650, 0xc69a70], OURO = 0xe0b040, AZUL = 0x2f6f98, BARRO = [0xa85c38, 0xc08050, 0x4f7f80], PAU = [0x7a5638, 0x6a4a30, 0x86623e], OSSO = 0xe8dcc0;

  // ---------- planta: vales [x, z, a, b] e trilhas; fora deles são dunas ----------
  const VALES = [[46.5, 53, 8, 5.2], [12.5, 51.5, 8.4, 6], [30, 41.5, 9, 6.8], [50.5, 37.5, 7.2, 7], [9.8, 35, 7.2, 6.8], [50, 20, 7.6, 7.6], [10, 18, 7.6, 7.4], [30, 24.5, 6.6, 8], [30, 8.4, 11, 6.4]];
  const TRILHAS = [[[46.5, 53], [46.5, 74]], [[12.5, 52], [12.5, 74]], [[46, 53], [40, 51], [34, 46.4]], [[13, 51.5], [19, 49.5], [25.4, 45.4]], [[47, 52], [48, 47.5], [50, 40]], [[12, 51], [11.5, 45], [10, 38]], [[30, 36.6], [30, 12]], [[50.5, 36], [50.8, 29], [50, 22]], [[9.8, 34], [9.6, 27], [10, 20]], [[11, 19], [17, 20.2], [25, 23.6], [30, 24.4]], [[49, 20], [43, 21.4], [35, 24], [30, 24.4]]];
  const dLinha = (X, Z, l) => { let d = 99; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], u = l[i][0] - a, v = l[i][1] - b, t = Math.max(0, Math.min(1, ((X - a) * u + (Z - b) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(X - a - u * t, Z - b - v * t)); } return d; };
  const dTrilha = (X, Z) => Math.min(...TRILHAS.map(l => dLinha(X, Z, l))), elipse = ([x, z, a, b], X, Z) => (1 - Math.hypot((X - x) / a, (Z - z) / b)) * Math.min(a, b);
  function vale(X, Z) { let d = 1.9 - dTrilha(X, Z); for (const v of VALES) d = Math.max(d, elipse(v, X, Z)); return d; } // blocos até a duna; negativo fora do vale
  const vales = (X, Z) => vale(X, Z) + .9 * (ruido((X + 40) / 140, (Z + 40) / 140, 34, 34, 23) - .5), anda = (X, Z) => vales(X, Z) > 0;
  const RAMPA = [[0, 3.2], [12.8, 3.2], [16.4, 1.7], [30, 1.7], [34.4, 0], [99, 0]]; // a subida para a pirâmide, em metros
  function base(z) { let i = 1; while (z > RAMPA[i][0] && i < RAMPA.length - 1) i++; const [a, p] = RAMPA[i - 1], [b, q] = RAMPA[i], t = Math.min(1, Math.max(0, (z - a) / (b - a))); return p + (q - p) * t * t * (3 - 2 * t); }
  // altura que uma duna pode ter sem tapar quem anda logo ao norte dela
  function folga(X, Z) { for (let k = 1; k < 13; k++) for (const e of [-1.2, 0, 1.2]) if (vale(X + e, Z - k) > 0) return base(Z - k) - base(Z) + .1 + (k - 1) * .82; return 99; }

  const LAGO = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 2 * PI, r = 1 + .08 * S(3 * a + 1) + .06 * S(5 * a); return [30 + S(a) * 4.6 * r, 41.6 + K(a) * 2.5 * r]; }), PALMAS = [[24.2, 42.4, 5.4], [25.6, 45.8, 4.6], [35.8, 41.2, 5.6], [34.8, 45.6, 4.4], [26.4, 38.6, 5], [33.6, 38.2, 4.6], [23.2, 40.6, 4], [37, 43.6, 4.2], [22.8, 44.4, 3.6]];
  const GIROS = [[50, 20.4, 3], [45.8, 16.4, 1.6], [54.6, 24, 1.7]]; // redemoinhos de areia
  const G = window.criarTerreno({ pedrinhas: [0xa9764a, 0xc08c58, 0x8f6440],
    estradas: TRILHAS.map(l => [.55, l]), terreiros: [], morros: [], planos: [], malha: 224, areia: true, neve: 99, terra: [.98, .98, .92], lago: LAGO, aguaDe: -80, corre: [200, 210], beira: [23, 37, 37, 46.5], peixes: { x: 30, z: 41.6, a: 3.6, b: 1.8, regias: [[27, 41], [27.6, 42.2], [32.6, 42.8], [33, 41], [28.8, 40.2]] },
    semMato: (x, z) => { const q = G.molhada(x, z); return q < -4.4 || q > -.9; }, // capim só na beira do oásis
    nivel(x, z) {
      const X = bl(x), Z = bl(z), d = -vales(X, Z), u = (x + 80) / 160, v = (z + 80) / 160, y = base(Z); let plano = suave(1.6, 5, -G.molhada(x, z)); for (const [a, b, r] of GIROS) plano *= suave(r * 1.2, r * 1.2 + 2, Math.hypot(X - a, Z - b) * 1.3);
      if (d < 0) return y + .55 * (ruido(u, v, 30, 38, 4) - .45) * suave(0, 1.6, -d) * plano * suave(.6, 2, dTrilha(X, Z));
      const onda = ruido(u + .035 * ruido(u, v, 12, 12, 9), v, 13, 21, 8), crista = 1 - Math.abs(2 * onda - 1), mesa = suave(.6, .64, ruido(u, v, 15, 15, 31)), h = suave(0, 2.4, d) * 1.2 + suave(.4, 8, d) * (1.4 + 6.5 * crista * crista) + mesa * suave(1.8, 2.8, d) * (3.2 + 2.6 * suave(.68, .71, ruido(u, v, 15, 15, 31)));
      return y + Math.min(h, Math.max(.3 * suave(0, .8, d), folga(X, Z)) + .8 * crista * suave(1, 3, d));
    }
  });
  const { altura } = G, em = (x, z, giro, fn, y = 0) => dentro(TR(m(x), altura(m(x), m(z)) + y, m(z), giro), fn), fecha = (x, z, a, b) => C.SOLIDOS.push([m(x) - a, m(z) - b, m(x) + a, m(z) + b]), poste = (x, z, r) => C.REDONDOS.push([m(x), m(z), r]);
  const clarao = (x, y, z, cor) => { const l = mundo(x, y, z); l.cor = cor; C.LAMPADAS.push(l); LUMES.push([l, cor]); }, LUMES = [];
  function pau(a, b, e = .2, cor = sorte(PAU)) { const A = new T.Vector3(...a), v = new T.Vector3(...b).sub(A), L = v.length(), M = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())).setPosition(A.addScaledVector(v, L / 2)); dentro(M, () => cilindro('madeira', 0, 0, 0, e / 2, e / 2, L, cor, 6)); }

  // ---------- pinturas: pano da tenda, hieróglifos e folha de palmeira ----------
  function pinturas() {
    window.Natureza.criarPinturas(); const luz = (cor, f) => O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: f })), repete = t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }, std = o => O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .9 }, o)));
    const pano = repete(O.tela(512, (g, n) => {
      g.fillStyle = '#dcb06c'; g.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,230,170' : '120,70,30'},.07)`; g.fillRect(rnd(0, n), rnd(0, n), rnd(2, 40), 2); }
      const zig = (y, h, cor, p) => { g.fillStyle = cor; g.beginPath(); for (let i = 0; i <= p; i++) g.lineTo(i * n / p, y + (i % 2 ? h : 0)); for (let i = p; i >= 0; i--) g.lineTo(i * n / p, y + 16 + (i % 2 ? h : 0)); g.fill(); };
      for (const [y, h, c] of [[28, 16, '#b0482c'], [430, 34, '#2f6f86']]) { g.fillStyle = c; g.fillRect(0, y, n, h); g.fillStyle = '#f0d49a'; for (let i = 0; i < 16; i++) g.fillRect(i * 32 + 10, y + h / 2 - 4, 12, 8); } zig(60, 34, '#2f6f86', 16); zig(378, 28, '#b0482c', 16);
      for (let i = 0; i < 4; i++) for (const [r, c] of [[56, '#b0482c'], [38, '#f0d49a'], [24, '#2f6f86']]) { const x = 64 + i * 128, y = 240; g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r * 1.4); g.lineTo(x + r * .8, y); g.lineTo(x, y + r * 1.4); g.lineTo(x - r * .8, y); g.fill(); }
    }));
    const glifos = repete(O.tela(512, (g, n) => {
      g.fillStyle = '#e8cfa4'; g.fillRect(0, 0, n, n); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${i % 2 ? '255,240,210' : '110,70,40'},.09)`; g.fillRect(rnd(0, n), rnd(0, n), rnd(4, 30), rnd(2, 8)); } g.strokeStyle = '#8a5c38'; g.lineWidth = 6; for (const y of [6, 172, 340, 506]) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); }
      const D = [g => { g.beginPath(); g.ellipse(0, 0, 40, 20, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.beginPath(); g.moveTo(-8, 20); g.lineTo(-14, 50); g.moveTo(8, 20); g.quadraticCurveTo(26, 48, 42, 36); g.stroke(); }, g => { g.beginPath(); g.ellipse(0, -28, 16, 24, 0, 0, 7); g.moveTo(0, -4); g.lineTo(0, 54); g.moveTo(-28, 8); g.lineTo(28, 8); g.stroke(); }, g => { for (const y of [-26, 0, 26]) { g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(-44 + i * 11, y + (i % 2 ? 9 : -9)); g.stroke(); } }, g => { g.beginPath(); g.arc(0, -22, 22, 0, 7); g.fill(); g.beginPath(); g.moveTo(-50, 14); g.quadraticCurveTo(0, 50, 50, 14); g.lineTo(38, 38); g.quadraticCurveTo(0, 60, -38, 38); g.fill(); }, g => { g.beginPath(); g.moveTo(-30, 52); g.quadraticCurveTo(30, 40, 0, 10); g.quadraticCurveTo(-34, -22, 6, -48); g.quadraticCurveTo(32, -46, 24, -24); g.stroke(); }, g => { g.beginPath(); g.moveTo(-36, 50); g.lineTo(0, -46); g.lineTo(36, 50); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-18, 20); g.lineTo(18, 20); g.stroke(); }];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { g.save(); g.translate(64 + i * 128, 89 + j * 167); g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = ['#7c4a2c', '#2f6276', '#93402a'][(i * 2 + j) % 3]; D[(i + j * 5) % 6](g); g.restore(); }
    }));
    const folha = O.tela(256, (g, n) => { g.lineCap = 'round'; for (let i = 0; i < 44; i++) for (const s of [1, -1]) { const y = n * (.02 + i / 46), l = n * .47 * Math.pow(S(PI * Math.min(1, .16 + i / 52)), .6), c = Math.floor(rnd(130, 235)); g.strokeStyle = `rgb(${c},${c},${Math.floor(c * .8)})`; g.lineWidth = rnd(4, 6.5); g.beginPath(); g.moveTo(n / 2, y); g.quadraticCurveTo(n / 2 + s * l * .6, y + 6, n / 2 + s * l, Math.min(n - 3, y + 26)); g.stroke(); } g.strokeStyle = '#d8d0a0'; g.lineWidth = 7; g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n / 2, n); g.stroke(); });
    Object.assign(MAT, { azulado: luz(0x20c8ff, 1), ciano: luz(0x0878c8, .5), fogo: luz(0xff5408, .9), tenda: std({ map: pano, side: T.DoubleSide }), glifos: std({ map: glifos }) });
    MAT.palma = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, map: folha, alphaTest: .4, side: T.DoubleSide, roughness: .8 }), { vento: .05, semVirar: true }); MAT.palma.sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: folha, alphaTest: .4 });
  }

  // ---------- peças ----------
  const monte = (x, z, r, a = .3) => por('liso', new T.SphereGeometry(1, 20, 6, 0, 6.3, 0, 1.6).scale(r, r * a, r * .85), TR(x, -.05, z, rnd(0, 6)), 0xcfa267); // areia juntada no pé das coisas
  const rocha = (x, y, z, r) => por('ponte', new T.DodecahedronGeometry(r).scale(1.2, .85, 1), TR(x, y, z, rnd(0, 6), rnd(-.4, .4)), sorte(ROCHA));
  function pedra(x, z, r) { if (C.REDONDOS.some(([a, b, c]) => Math.hypot(a - m(x), b - m(z)) < c + r + .3)) return; em(x, z, 0, () => rocha(0, r * .3, 0, r)); if (r > .4) poste(x, z, r); }
  function palmeira(x, z, h, colide = true) {
    em(x, z, rnd(0, 6), () => {
      const t = h * .16; galho([[0, -.2, 0], [t * .3, h * .35, 0], [t * .8, h * .7, 0], [t * 1.5, h, 0]], h * .055 + .05, h * .032 + .03, 0x9a7650, 'madeira', 8); for (let i = 1; i < 9; i++) { const q = i / 9; por('madeira', new T.TorusGeometry(h * (.056 - .02 * q) + .05, .03, 4, 9).rotateX(PI / 2), TR(t * 1.5 * Math.pow(q, 1.35), h * q, 0), 0x6e5034); }
      dentro(TR(t * 1.5, h, 0), () => {
        const p = [], n = [], u = [], c = [], ix = []; for (let i = 0; i < 13; i++) { const a = i * 2.4 + rnd(-.2, .2), s = S(a), o = K(a), l = h * rnd(.42, .54), sobe = i < 5 ? 1.15 : rnd(.35, .8), cor = O.corLin(sorte([0x7fae46, 0x5f9440, 0x93bd52, 0x4f8238])); for (let k = 0; k < 6; k++) { const v = k / 5, r = l * v, y = l * (sobe * v - (sobe * .55 + .72) * v * v), w = h * .115 * (.55 + .45 * S(PI * Math.min(1, v + .25))); for (const e of [-1, 1]) { p.push(s * r + o * e * w, y - .1 * w * v, o * r - s * e * w); n.push(s * .4, .85, o * .4); u.push((e + 1) / 2, 1 - v); const L = .65 + .5 * v; c.push(cor.r * L, cor.g * L, cor.b * L); } if (k) { const b = p.length / 3 - 4; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } }
        por('palma', malha(p, n, u, c, ix)); for (let i = 0; i < 5; i++) por('liso', new T.SphereGeometry(.13, 7, 5), TR(S(i * 1.3) * .2, -.16, K(i * 1.3) * .2), 0x7a4e2a);
      });
    }); if (colide) poste(x, z, .3);
  }
  function cacto(x, z, h) { em(x, z, rnd(0, 6), () => { const V = sorte([0x5f8f4e, 0x6f9c56, 0x527f48]), tubo = (l, r) => { galho(l, r, r * .85, V, 'liso', 9); const f = l[l.length - 1]; por('liso', new T.SphereGeometry(r * .87, 9, 6), TR(...f), V); }; tubo([[0, -.1, 0], [0, h * .5, 0], [0, h, 0]], h * .1); tubo([[0, h * .4, 0], [h * .24, h * .42, 0], [h * .27, h * .56, 0], [h * .27, h * .78, 0]], h * .065); if (h > 1.6) tubo([[0, h * .55, 0], [-h * .2, h * .57, 0], [-h * .23, h * .68, 0], [-h * .23, h * .85, 0]], h * .06); for (let i = 0; i < 3; i++) por('liso', new T.OctahedronGeometry(.08), TR(S(i * 2) * .07, h * 1.09, K(i * 2) * .07), 0xe05a80); }); if (h > 1) poste(x, z, .3); }
  const seco = (x, z, s) => em(x, z, rnd(0, 6), () => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(-.2, .2), r = rnd(.4, .7) * s; galho([[0, 0, 0], [S(a) * r * .5, r * .7, K(a) * r * .5], [S(a + .3) * r, r * rnd(.8, 1.3), K(a + .3) * r]], .035 * s, .012, 0x8a6a48, 'liso', 4); } });
  const vaso = (x, z, h, cor = sorte(BARRO)) => { por('liso', new T.LatheGeometry([[.12, 0], [.3, .28], [.33, .5], [.2, .78], [.13, .86], [.2, 1]].map(([a, b]) => new T.Vector2(a * h, b * h)), 11), TR(x, 0, z), cor); por('liso', new T.TorusGeometry(.325 * h, .02 * h, 4, 12).rotateX(PI / 2), TR(x, .52 * h, z), 0xf0d49a); por('liso', new T.CircleGeometry(.17 * h, 9).rotateX(-PI / 2), TR(x, .96 * h, z), 0x2a1a14); };
  const vasos = (x, z) => { em(x, z, rnd(0, 6), () => { vaso(0, 0, .95); vaso(.62, .3, .65); vaso(-.1, .72, .55); monte(.2, .3, .9, .12); }); poste(x + .15, z + .25, .7); };
  function coluna(x, z, h, inteira) { em(x, z, rnd(0, 6), () => { caixa('reboco', 0, .16, 0, 1.45, .4, 1.45, ESCURA, { ao: .6 }); const n = Math.ceil((h - .3) / .62); for (let i = 0; i < n; i++) cilindro('reboco', rnd(-.03, .03), .66 + i * .62, rnd(-.03, .03), .47, .5, .6, sorte(TONS), 12, i === n - 1 && !inteira ? { rx: .1, rz: .12 } : {}); if (inteira) { cilindro('reboco', 0, .4 + n * .62 + .25, 0, .82, .46, .5, CLARA, 12); cilindro('liso', 0, .4 + n * .62 - .02, 0, .52, .52, .1, AZUL, 12); caixa('reboco', 0, n * .62 + 1.02, 0, 1.35, .28, 1.35, PEDRA); } monte(.5, .5, 1, .3); monte(-.6, .1, .8, .25); }); poste(x, z, .75); }
  const caida = (x, z, g) => { em(x, z, g, () => { for (let i = 0; i < 4; i++) cilindro('reboco', (i - 1.5) * .72, .3, rnd(-.12, .12), .46, .48, .66, sorte(TONS), 12, { rz: PI / 2 + rnd(-.08, .08) }); monte(0, -.4, 1.5, .2); }); for (const e of [-1, 0, 1]) C.REDONDOS.push([m(x) + K(g) * e, m(z) - S(g) * e, .5]); };
  function fogareu(x, z, azul) { em(x, z, 0, () => { caixa('reboco', 0, .25, 0, 1.1, .5, 1.1, ESCURA, { ao: .6 }); caixa('reboco', 0, .95, 0, .62, 1, .62, PEDRA); cilindro('metal', 0, 1.62, 0, .62, .3, .38, OURO, 10); for (const [a, b, h, c] of [[0, 0, .95, azul ? 0x1a80c0 : 0xd84a08], [.17, .05, .66, azul ? 0x2a9ad0 : 0xe8780c], [-.16, .08, .6, azul ? 0x2a9ad0 : 0xe8780c], [.02, .16, .48, azul ? 0x90e0ff : 0xf6b43c]]) por(azul ? 'azulado' : 'fogo', new T.ConeGeometry(.19, h, 7), TR(a, 1.75 + h / 2, b), c); clarao(0, 2.2, .3, azul ? 0x40c8ff : 0xff8a3a); }); fecha(x, z, .55, .55); }
  function cristais(x, z, s) { em(x, z, rnd(0, 6), () => { for (const [a, h, i] of [[0, 1.6, 0], [.4, 1.1, .3], [2.4, 1.2, .3], [4.2, .8, .36]]) dentro(TR(S(a) * i * s, 0, K(a) * i * s, a, i * .9), () => { por('ciano', new T.CylinderGeometry(h * .15 * s, h * .12 * s, h * .7 * s, 6), TR(0, h * .35 * s, 0), 0x2c86c4); por('ciano', new T.ConeGeometry(h * .15 * s, h * .35 * s, 6), TR(0, h * .87 * s, 0), 0x74d0f2); }); clarao(0, .9 * s, .3, 0x40c8ff); }); poste(x, z, .45 * s); }
  function ossada(x, z, g) { em(x, z, g, () => { galho([[0, .5, -2.6], [0, 1.25, -1], [0, 1.2, .8], [0, .3, 2.6]], .16, .07, OSSO, 'liso', 7); for (let i = 0; i < 6; i++) { const t = -1.9 + i * .7, h = [1, 1.3, 1.45, 1.4, 1.15, .8][i]; for (const s of [1, -1]) if (i !== 3 || s < 0) galho([[0, h * .86, t], [s * h * .62, h * .84, t], [s * h * .74, h * .4, t + .1], [s * h * .55, -.1, t + .1]], .1, .04, sorte([OSSO, 0xd8c8a4]), 'liso', 5); } dentro(TR(0, .3, -3.3, .2, .1), () => { por('liso', new T.SphereGeometry(.5, 11, 8).scale(1, .8, 1.1), TR(0, .1, 0), OSSO); por('liso', new T.SphereGeometry(.34, 9, 7).scale(.9, .7, 1.7), TR(0, -.02, -.6), 0xd8c8a4); for (const s of [1, -1]) por('liso', new T.SphereGeometry(.13, 7, 5), TR(s * .3, .2, -.3), 0x1c1410); }); monte(.3, -.6, 1.6, .22); monte(-.5, 1.6, 1.2, .25); }); fecha(x, z, 1.5, 1.7); }
  function muro(x, z, l, g = 0) { em(x, z, g, () => { caixa('reboco', 0, .2, 0, l + .4, .5, .95, ESCURA, { ao: .6 }); caixa('reboco', 0, 1.35, 0, l, 2.1, .62, PEDRA); por('glifos', new T.PlaneGeometry(l - .2, 1.75).translate(0, 0, 0), TR(0, 1.32, .325), 0xffffff); for (let i = 0, a = -l / 2; a < l / 2 - .3; i++, a += .86) if (i % 5 !== 3) caixa('reboco', a + .43, 2.55 + rnd(-.03, .03), 0, .82, .34, .8, sorte([CLARA, PEDRA])); for (const s of [1, -1]) monte(s * l * .4, .5, 1.1, .3); }); fecha(x, z, l / 2 + .15, .5); }
  function obelisco(x, z, h) { em(x, z, 0, () => { caixa('reboco', 0, .3, 0, 1.7, .6, 1.7, ESCURA, { ao: .6 }); por('reboco', new T.CylinderGeometry(.42, .66, h, 4).rotateY(PI / 4), TR(0, .6 + h / 2, 0), PEDRA); por('metal', new T.ConeGeometry(.43, .8, 4).rotateY(PI / 4), TR(0, 1 + h, 0), OURO); por('glifos', new T.PlaneGeometry(.5, h * .72), TR(0, .55 + h * .46, .43, 0, -.022), 0xf4dcb0); monte(.5, .9, .8, .2); }); fecha(x, z, .85, .85); }

  // ---------- 1. Portão das Areias ----------
  function chegada() {
    for (const [x, n] of [[43, 5], [50, 2]]) { em(x, 57, 0, () => { for (let i = 0; i < n; i++) for (const s of [1, -1]) caixa('reboco', s * (.56 - i * .04) + (i % 2 ? .1 : -.1), .45 + i * .86, 0, 1.14 - i * .08, .83, 1.7 - i * .1, sorte(TONS)); if (n > 2) { caixa('reboco', 0, 4.55, 0, 2, .3, 1.6, CLARA); por('glifos', new T.PlaneGeometry(1.2, 2), TR(0, 2.2, .86, 0, -.06), 0xffffff); } else caixa('reboco', .5, 2, 0, .9, .5, 1.3, CLARA, { rz: .14 }); monte(.8, 1, 1.4, .3); monte(-1, .6, 1.1, .3); }); fecha(x, 57, 1.15, .85); }
    em(41.2, 55.4, .3, () => { caixa('reboco', 0, .3, 0, 2.9, .7, .8, PEDRA, { rz: .1 }); monte(.4, .4, 1.5, .25); }); fecha(41.2, 55.4, 1.4, .5); coluna(41, 51.6, 3.4, true); coluna(43.4, 50, 1.7); caida(52, 50.4, .4);
    em(50.6, 56, -.5, () => { const L = 1.5, W = 1.5, A = 1.9; for (const s of [1, -1]) { por('tenda', malha([s * W, .05, -L, s * W, .05, L, 0, A, L, 0, A, -L], [s, .7, 0, s, .7, 0, s, .7, 0, s, .7, 0], [0, 0, .8, 0, .8, .9, 0, .9], null, s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]), null, 0xf0dcc0); pau([s * W * 1.04, 0, L], [-s * .2, A + .35, L], .1); pau([s * W * 1.04, 0, -L], [-s * .2, A + .35, -L], .1); } pau([0, A, -L - .2], [0, A, L + .2], .1); por('liso', malha([-W * .9, .06, L - .5, W * .9, .06, L - .5, 0, A * .92, L - .5], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, .5, 1], null, [0, 1, 2]), null, 0x241812); caixa('tenda', 0, .06, L + .5, 1.5, .06, 1.4, 0xd08a70); }); poste(50.6, 56, 1.5); vasos(48.7, 55.7);
    for (const [x, z] of [[44.5, 57.8], [48.5, 57.8]]) { em(x, z, 0, () => { pau([0, 0, 0], [0, 2.1, 0], .16); cilindro('metal', 0, 2.1, 0, .22, .1, .24, OURO, 8); for (const [a, h, c] of [[0, .55, 0xd84a08], [.07, .4, 0xf6b43c]]) por('fogo', new T.ConeGeometry(.12, h, 6), TR(a, 2.2 + h / 2, a), c); clarao(0, 2.5, .2, 0xff8a3a); }); poste(x, z, .15); }
  }

  // ---------- 3. Tenda das Runas ----------
  const chapas = []; // discos no chão com o desenho girando: o próprio desenho gira, para a malha acompanhar o terreno
  function chapa(grupo, x, z, r, tx, opcoes, gira) {
    const p = [], n = [], u = [], ix = [], A = 40, B = 4; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, q = r * j / B, X = m(x) + S(a) * q, Z = m(z) + K(a) * q; p.push(X, altura(X, Z) + .05, Z); n.push(0, 1, 0); u.push(.5 + S(a) * .5 * j / B, .5 - K(a) * .5 * j / B); if (j && i < A) { const k = j * (A + 1) + i; ix.push(k - A - 1, k, k + 1, k - A - 1, k + 1, k - A); } }
    const t = tx.clone(); t.needsUpdate = true; t.center.set(.5, .5); const o = new T.Mesh(malha(p, n, u, null, ix), new T[opcoes ? 'MeshBasicMaterial' : 'MeshLambertMaterial'](Object.assign({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, opcoes))); o.renderOrder = 2; grupo.add(o); chapas.push([t, gira, o]);
  }
  const desenho = fn => { const q = document.createElement('canvas'); q.width = q.height = 1024; const g = q.getContext('2d'); g.translate(512, 512); g.lineCap = 'round'; fn(g); const t = new T.CanvasTexture(q); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  function runas(grupo) {
    const roda = (g, r, l) => { g.lineWidth = l; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }, cor = g => { g.strokeStyle = '#1c9cf4'; g.shadowColor = '#40d0ff'; g.shadowBlur = 30; }, add = {};
    chapa(grupo, 12.5, 54.6, 2.6, desenho(g => { cor(g); roda(g, 480, 16); roda(g, 350, 10); for (let i = 0; i < 16; i++) { g.save(); g.rotate(i * PI / 8); g.translate(0, -415); g.lineWidth = 11; g.beginPath(); const v = [[-18, -32], [18, -32], [-18, 0], [18, 0], [-18, 32], [18, 32], [0, -32], [0, 32]]; for (let k = 0; k < 4; k++) { g.moveTo(...v[Math.floor(O.hash(i, k, 91) * 8)]); g.lineTo(...v[Math.floor(O.hash(i, k, 92) * 8)]); } g.stroke(); g.restore(); } }), add, .06);
    chapa(grupo, 12.5, 54.6, 1.75, desenho(g => { cor(g); roda(g, 180, 12); g.lineWidth = 14; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i * PI / 8, r = i % 2 ? 170 : i % 4 ? 330 : 470; g.lineTo(S(a) * r, K(a) * r); } g.stroke(); }), add, -.09);
    const areia = desenho(g => { const f = g.createRadialGradient(0, 0, 0, 0, 0, 512); f.addColorStop(0, 'rgba(70,38,16,.95)'); f.addColorStop(.18, 'rgba(120,72,34,.7)'); f.addColorStop(.7, 'rgba(170,112,58,.32)'); f.addColorStop(1, 'rgba(190,130,70,0)'); g.fillStyle = f; g.fillRect(-512, -512, 1024, 1024); for (let b = 0; b < 9; b++) for (let i = 0; i < 90; i++) { const t = i / 90, a = b * .698 + t * 4.4, r = 24 + 470 * t, e = (1 - t) * S(PI * Math.min(1, t * 4)); g.strokeStyle = `rgba(${b % 2 ? '96,56,26' : '250,214,150'},${.55 * e + .06})`; g.lineWidth = 5 + 22 * t; g.beginPath(); g.moveTo(S(a) * r, K(a) * r); const a2 = a + .056, r2 = r + 5.4; g.lineTo(S(a2) * r2, K(a2) * r2); g.stroke(); } });
    for (const [x, z, r] of GIROS) chapa(grupo, x, z, r * 1.3, areia, null, .32);
  }
  let pedras = [];
  function pedrasDeRuna() { // as pedras que flutuam em volta da tenda: dois grupos, para subir e descer desencontrados
    const L = [[7.4, 50.4, 1.5], [17.6, 50.2, 1.6], [8.1, 54.4, 1.3], [16.9, 54.8, 1.35], [9.4, 47.3, 2.5], [15.7, 47.4, 2.6]], RUNA = [[[-.1, -.2, -.1, .2], [-.1, .2, .12, .08], [-.1, 0, .12, -.1]], [[0, -.22, 0, .22], [0, .2, .14, .08], [0, .2, -.14, .08]], [[-.1, -.2, .1, .2], [.1, -.2, -.1, .2]]];
    pedras = [0, 1].map(q => { L.forEach(([x, z, y], i) => { if (i % 2 !== q) return; dentro(TR(m(x), altura(m(x), m(z)) + y, m(z), (12.5 - x) * .07, -.12), () => { por('liso', new T.DodecahedronGeometry(.42).scale(.85, 1.25, .45), null, 0x4a6488); por('ciano', new T.DodecahedronGeometry(.42).scale(.62, .95, .5), null, 0x2a6ea8); for (const [a, b, c, d] of RUNA[i % 3]) caixa('azulado', (a + c) / 2, (b + d) / 2, .22, .05, Math.hypot(c - a, d - b), .05, 0xb0f0ff, { rz: Math.atan2(a - c, d - b) }); }); }); const g = new T.Group(); O.fechar(g); return g; });
  }
  function tendaDasRunas() {
    em(12.5, 50.4, 0, () => {
      const N = 8, R = 2.7, H = 2.1, A = 4.7, P = i => [S((i + .5) / N * 2 * PI - PI / N * 0) * R, K((i + .5) / N * 2 * PI) * R], face = (l, n, uv) => por('tenda', malha(l.flat(), l.map(() => n).flat(), uv, null, l.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]), null, 0xffffff);
      for (let i = 0; i < N; i++) { const [a, b] = P(i - 1), [c, d] = P(i), n = [(a + c) / 2 / R, .3, (b + d) / 2 / R]; if (i) face([[a * 1.08, 0, b * 1.08], [c * 1.08, 0, d * 1.08], [c, H, d], [a, H, b]], n, [i / 2, 0, i / 2 + .5, 0, i / 2 + .5, .9, i / 2, .9]); face([[a * 1.12, H - .08, b * 1.12], [c * 1.12, H - .08, d * 1.12], [c * .1, A, d * .1], [a * .1, A, b * .1]], [n[0], .8, n[2]], [i / 2, .06, i / 2 + .5, .06, i / 2 + .28, 1, i / 2 + .22, 1]); face([[a * 1.12, H - .42, b * 1.12], [c * 1.12, H - .42, d * 1.12], [c * 1.12, H - .06, d * 1.12], [a * 1.12, H - .06, b * 1.12]], n, [i / 2, .82, i / 2 + .5, .82, i / 2 + .5, .94, i / 2, .94]); pau([c * 1.02, 0, d * 1.02], [c * 1.02, H + .1, d * 1.02], .11); if (i !== N - 1 && i) galho([[c * 1.12, H - .1, d * 1.12], [c * 1.62, .05, d * 1.62]], .025, .025, 0xcdb48a, 'liso', 4); }
      cilindro('liso', 0, A + .05, 0, .1, .42, .5, AZUL, 8); por('metal', new T.ConeGeometry(.09, .7, 7), TR(0, A + .6, 0), OURO); por('metal', new T.SphereGeometry(.13, 8, 6), TR(0, A + .34, 0), OURO);
      por('liso', new T.CylinderGeometry(R * .96, R * .96, H, 8, 1, true, .4, 5.5), TR(0, H / 2, 0), 0x3a2420); const q = O.MAT.liso; q.side = T.DoubleSide; // o lado de dentro aparece pela entrada
      caixa('tenda', 0, .06, 1.2, 2.2, .07, 3.6, 0xd87860); for (const s of [1, -1]) por('tenda', malha([s * 1.03, 0, 2.5, s * .74, 0, 2.62, s * .5, H - .1, 2.52, s * 1.03, H - .1, 2.5], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, .2, 0, .25, .9, 0, .9], null, [0, 1, 2, 0, 2, 3]), null, 0xf0e0c8);
      caixa('madeira', -.9, .3, -.6, .9, .5, .7, 0x7a4c2c); cilindro('metal', -.9, .66, -.6, .16, .1, .2, OURO, 8); por('fogo', new T.ConeGeometry(.08, .3, 6), TR(-.9, .88, -.6), 0xf6b43c); for (let i = 0; i < 3; i++) por('pano', new T.SphereGeometry(.34, 9, 6).scale(1.2, .5, 1), TR(.5 + i * .35, .25, -1.1 + i * .3), [0xa83c34, 0x2f6f86, 0xd8a040][i]); clarao(0, 1.1, .8, 0xffa050); vaso(1.75, 2.75, .95, 0xa85c38); vaso(2.35, 2.55, .6, 0x4f7f80); vaso(-1.7, 2.8, .8, 0x9c4a30); vaso(-2.2, 3, .5, 0xc08050);
    }); poste(12.5, 50.4, 2.75);
    // o arco partido, as colunas, os pergaminhos e os cristais da arte do jogo
    em(18.2, 47.6, -.5, () => { for (const [s, n] of [[-1, 6], [1, 5]]) for (let i = 0; i < n; i++) caixa('reboco', s * 1.5 + rnd(-.06, .06), .35 + i * .68, 0, .95 + rnd(-.08, .08), .66, .95, sorte(TONS), { ry: rnd(-.05, .05) }); for (let i = 0; i < 3; i++) caixa('reboco', -1.5 + i * .95, 4.45 - i * .04, 0, .93, .62, 1, sorte([CLARA, PEDRA]), { rz: -.04 * i }); caixa('reboco', 1.2, .3, 1.5, 1.1, .6, .8, PEDRA, { ry: .6, rz: .15 }); monte(1.4, .6, 1.5, .25); monte(-1.4, .6, 1.2, .25); }); fecha(18.2, 47.6, 2.1, 1.3);
    coluna(6, 49, 3); coluna(6.4, 53, 1.8); coluna(9.6, 46.6, 2.4); cristais(18.9, 53.2, 1); cristais(6.6, 55.2, .8); cristais(8.2, 47.6, .6);
    em(15.4, 56, .4, () => { for (const [x, z, g] of [[0, 0, 0], [.7, -.5, 1]]) dentro(TR(x, .07, z, g), () => { caixa('pano', 0, 0, 0, .8, .02, .5, 0xecdcb0); for (const s of [1, -1]) cilindro('liso', s * .42, .04, 0, .07, .07, .6, 0xc8a468, 7, { rx: PI / 2 }); }); });
  }

  // ---------- 7. necrópole ----------
  function jazigo(x, z, s = 1) {
    em(x, z, 0, () => { caixa('reboco', 0, .2, .1, 4.1 * s, .5, 3.4, ESCURA, { ao: .6 }); caixa('reboco', 0, 1.6, 0, 3.4 * s, 2.5, 2.5, PEDRA); por('glifos', new T.PlaneGeometry(3.3 * s, 2.3), TR(0, 1.55, 1.255), 0xf4dcb0); caixa('reboco', 0, 3, 0, 3.8 * s, .34, 2.9, CLARA); caixa('metal', 0, 2.99, 1.46, 3.8 * s, .1, .04, OURO); for (let i = 0; i < 3; i++) caixa('reboco', 0, 3.3 + i * .32, 0, (3 - i * .9) * s, .32, 2.2 - i * .6, sorte(TONS)); caixa('reboco', 0, 1.25, 1.3, 1.5, 2.1, .14, ESCURA); caixa('liso', 0, 1.18, 1.36, 1.1, 1.8, .06, 0x140e18); por('azulado', new T.OctahedronGeometry(.16).scale(1, 1.5, .4), TR(0, 1.35, 1.42), 0x40b8e8); for (const v of [1, -1]) monte(v * 1.8 * s, 1.4, 1, .3); clarao(0, 1.4, 1.9, 0x30a8ff); }); fecha(x, z, 2 * s, 1.7);
  }
  function sarcofago(x, z, g) { em(x, z, g, () => { caixa('reboco', 0, .3, 0, 1.3, .6, 2.5, ESCURA, { ao: .6 }); dentro(TR(.25, .72, .1, .14), () => { caixa('reboco', 0, 0, 0, 1.1, .3, 2.2, CLARA); por('metal', new T.SphereGeometry(.3, 10, 7).scale(1, .5, 1.1), TR(0, .18, -.7), OURO); for (let i = 0; i < 5; i++) caixa('liso', 0, .16, -.3 + i * .28, .96 - i * .06, .03, .11, i % 2 ? OURO : AZUL); }); monte(-.8, .6, .8, .25); }); poste(x, z, .95); }

  // ---------- 8. avenida das esfinges ----------
  function esfinge(x, z, g) {
    em(x, z, g, () => {
      caixa('reboco', 0, .28, .1, 2.1, .6, 4.5, ESCURA, { ao: .6 }); caixa('reboco', 0, .62, .1, 1.9, .12, 4.3, CLARA); const b = (x, y, z, r, a, c, d, cor = PEDRA) => por('reboco', new T.SphereGeometry(r, 14, 10).scale(a, c, d), TR(x, y, z), cor);
      b(0, 1.3, -.5, .7, 1, .95, 2.1); b(0, 1.55, .55, .66, 1, 1.15, .95); for (const s of [1, -1]) { b(s * .58, 1.15, -1.45, .55, .75, 1, 1.25); b(s * .62, .85, -.75, .22, 1, .8, 2.2); galho([[s * .5, 1.1, .5], [s * .52, .92, 1.2], [s * .52, .88, 2]], .27, .2, PEDRA, 'reboco', 9); b(s * .52, .85, 2, .25, 1, .75, 1.3); } galho([[.2, 1.2, -1.9], [.9, .9, -2], [1, .8, -1.2]], .11, .09, PEDRA, 'reboco', 7);
      for (let i = 0; i < 9; i++) { const y = 2.92 - i * .15, w = .44 + .3 * S(Math.min(1, i / 7) * PI / 2); por('reboco', new T.CylinderGeometry(w, w + .035, .152, 14).scale(1, 1, .72), TR(0, y, .5 - i * .012), i % 2 ? AZUL : 0xe6bc50); } por('reboco', new T.SphereGeometry(.45, 12, 8, 0, 6.3, 0, 1.6).scale(1, .7, .8), TR(0, 2.96, .5), 0xe6bc50);
      b(0, 2.5, .78, .37, .92, 1.15, .8, CLARA); por('reboco', new T.ConeGeometry(.07, .22, 5), TR(0, 2.5, 1.09, 0, -.2), CLARA); caixa('liso', 0, 2.32, 1.05, .2, .035, .05, 0x8a5c3c); for (const s of [1, -1]) { por('liso', new T.SphereGeometry(.06, 7, 5).scale(1.4, .7, .5), TR(s * .14, 2.58, 1.05), 0x1c2a3a); caixa('liso', s * .14, 2.67, 1.05, .17, .03, .05, 0x3a4a5a); } cilindro('reboco', 0, 2.02, 1.02, .08, .06, .42, 0xe6bc50, 7, { rx: -.15 }); por('metal', new T.ConeGeometry(.06, .26, 6), TR(0, 3, .93), OURO);
      for (const s of [1, -1]) monte(s * .9, 1.4, .9, .3); monte(.7, -1.9, 1.1, .35);
    }); fecha(x, z, 1.75, 1.55);
  }
  function calcada() { // lajes gastas da avenida, da subida até a pirâmide
    for (let z = 11.4; z < 33.6; z += .62) for (let i = -2; i < 3; i++) { if (O.hash(i, z * 10, 5) < .16 + .1 * Math.abs(i)) continue; const X = m(30) + i * .98 + rnd(-.04, .04), Z = m(z); caixa('ponte', X, altura(X, Z) - .02 + rnd(-.015, .02), Z, .94, .14, .77, sorte([0xcfab78, 0xdcbc8a, 0xbf9966]), { ry: rnd(-.03, .03), rx: Math.atan2(altura(X, Z - .4) - altura(X, Z + .4), .8) }); }
    for (const [x, z, s] of [[25.4, 19.8, 1], [25.4, 24.6, 1], [25.6, 29.4, 1], [34.6, 19.8, -1], [34.6, 24.6, -1], [34.4, 29.4, -1]]) if (z !== 24.6) esfinge(x, z, s * .75); for (const [x, z] of [[27.4, 17.4], [32.6, 17.4]]) fogareu(x, z); coluna(27, 32, 3.2, true); coluna(33, 32, 2);
  }

  // ---------- 9. pirâmide ----------
  function piramide() {
    const B = 11.2, N = 15, H = .84, F = 9.2; // meio lado, degraus, altura do degrau e a linha da frente, em blocos
    dentro(TR(m(30), base(6) - .1, m(F) - B), () => {
      for (let k = 0; k < N; k++) { const w = B * (1 - k / N), y = H * (k + .5), t = [0xd9b684, 0xcfa974, 0xe0c08c][k % 3]; caixa('reboco', 0, y, 0, w * 2 - .3, H, w * 2 - .3, t); const n = Math.max(1, Math.round(w * 2 / 1.45)), l = w * 2 / n; for (let i = 0; i < n; i++) { const a = -w + l * (i + .5); if (O.hash(i, k, 7) > .06) caixa('reboco', a, y + rnd(-.02, .02), w - .45, l - .05, H - .04, .9 + rnd(-.08, .08), sorte(TONS)); for (const s of [1, -1]) caixa('reboco', s * (w - .45), y, a, .9, H - .04, l - .05, sorte(TONS)); } }
      por('metal', new T.ConeGeometry(1.35, 1.7, 4).rotateY(PI / 4), TR(0, H * N + .55, 0), 0xf0c04a); clarao(0, H * N + .8, .4, 0xffd060);
      // o pórtico: porta selada, pilares e o sol alado
      dentro(TR(0, 0, B), () => {
        for (let i = 0; i < 3; i++) caixa('reboco', 0, .12 + i * .2, .7 - i * .35, 7.4 - i * .5, .24, 2.6 - i * .5, [ESCURA, PEDRA, CLARA][i]); caixa('reboco', 0, 2.5, -.7, 6.4, 4.6, 1.8, 0xcba673); for (const s of [1, -1]) { caixa('reboco', s * 2.5, 2.6, .35, 1.3, 4.2, 1, PEDRA); por('glifos', new T.PlaneGeometry(1.05, 3.8), TR(s * 2.5, 2.6, .86), 0xffffff); } caixa('reboco', 0, 4.85, .2, 7, .7, 1.6, CLARA); caixa('metal', 0, 4.56, 1.02, 7, .12, .05, OURO); caixa('metal', 0, 5.15, 1.02, 7, .12, .05, OURO);
        caixa('liso', 0, 2.35, .22, 3.1, 3.7, .1, 0x1c1420); caixa('reboco', 0, 2.2, .3, 2.5, 3.4, .12, 0x7a5a48); caixa('metal', 0, 2.2, .38, .08, 3.4, .04, OURO); for (const s of [1, -1]) caixa('metal', s * 1.3, 2.25, .34, .12, 3.5, .1, OURO); caixa('metal', 0, 3.98, .34, 2.72, .12, .1, OURO);
        por('metal', new T.TorusGeometry(.5, .07, 6, 22), TR(0, 2.5, .42), OURO); por('azulado', new T.OctahedronGeometry(.3).scale(1.5, .8, .35), TR(0, 2.5, .42), 0x50d8a0); clarao(0, 2.5, 1, 0x40e8a0);
        por('metal', new T.SphereGeometry(.36, 12, 8).scale(1, 1, .4), TR(0, 4.86, 1.05), 0xe06030); for (const s of [1, -1]) for (let i = 0; i < 6; i++) caixa(i % 2 ? 'liso' : 'metal', s * (.62 + i * .36), 4.86 + .02 * i, 1.04, .34, .42 - i * .045, .07, i % 2 ? AZUL : OURO, { rz: s * .1 });
        for (const s of [1, -1]) { monte(s * 4.6, .6, 1.9, .35); monte(s * 7.4, .3, 2.4, .4); }
      });
    }); fecha(30, 4.6, 11.4, 4.8 * 1.3); fecha(30, 9.5, 3.7, .95);
    obelisco(21.6, 11, 5.6); obelisco(38.4, 11, 5.6); fogareu(25.6, 11.4); fogareu(34.4, 11.4);
  }

  // ---------- dunas, pedras e plantas ----------
  function arredores() {
    for (const [x, z, h] of PALMAS) palmeira(x, z, h); for (const [x, z, h] of [[42.4, 53.6, 3.8], [6.4, 38.8, 3.4]]) palmeira(x, z, h);
    for (let i = 0; i < 26; i++) { const a = i * .74 + rnd(-.2, .2), x = 30 + S(a) * rnd(5.5, 6.3), z = 41.6 + K(a) * rnd(3.4, 4.1); em(x, z, 0, () => { for (let k = 0; k < 7; k++) por('liso', new T.ConeGeometry(.05, rnd(.4, .85), 4), TR(rnd(-.3, .3), .25, rnd(-.3, .3), 0, rnd(-.3, .3), rnd(-.3, .3)), sorte([0x6f9c46, 0x86b050, 0x558238])); }); }
    muro(5.8, 31.2, 4.4); muro(13.2, 30.6, 4); muro(4.9, 39.2, 2.6, 0); coluna(15.4, 34.4, 2.2); vasos(4, 33.4); vasos(14.8, 38);
    ossada(55, 33.4, .5); caida(46.2, 33.6, -.3); coluna(45.4, 36, 2.4); coluna(45.6, 40.6, 1.6); vasos(55.4, 40.4);
    jazigo(5.6, 14.6); jazigo(14.2, 14.2); jazigo(5.4, 22.6, .85); sarcofago(10, 12.8, 0); sarcofago(15.6, 22.6, .7); fogareu(8.6, 16, true); fogareu(12.4, 24, true); vasos(3.8, 18.6);
    coluna(44.4, 24.8, 2.2); caida(55.6, 16.2, .8); coluna(50, 13.8, 2.8);
    for (let i = 0, k = 0; i < 4000 && k < 34; i++) { const X = rnd(0, 60), Z = rnd(1, 60), d = vales(X, Z); if (d > .9 || d < -1.6 || dTrilha(X, Z) < 1.7 || Math.hypot(X - 30, Z - 41.5) < 9 || (Z < 12 && Math.abs(X - 30) < 13)) continue; if (d > 0 && C.REDONDOS.some(([a, b, r]) => Math.hypot(a - m(X), b - m(Z)) < r + .8)) continue; k++; if (k % 3) cacto(X, Z, rnd(1.1, 2.3)); else seco(X, Z, rnd(.9, 1.5)); }
    for (let i = 0, k = 0; i < 6000 && k < 130; i++) { const X = rnd(1, 59), Z = rnd(1, 59), d = vales(X, Z); if (d > .55 || d < -.9 || dTrilha(X, Z) < 1.3 || (Z < 10 && Math.abs(X - 30) < 11)) continue; k++; pedra(X, Z, d > .1 ? rnd(.1, .26) : rnd(.3, .7)); }
    for (let i = 0, k = 0; i < 5000 && k < 70; i++) { const X = rnd(-6, 66), Z = rnd(-6, 60), d = -vales(X, Z), x = m(X), z = m(Z), y = altura(x, z), r = rnd(.8, 2); if (d < 1.6 || d > 9 || Math.abs(altura(x + .8, z) - altura(x - .8, z)) + Math.abs(altura(x, z + .8) - altura(x, z - .8)) < 1.8 || y - base(Z) + r > folga(X, Z) + 1) continue; k++; em(X, Z, 0, () => { rocha(0, 0, 0, r); rocha(r * .9, -.4, .5, r * .65); }); }
    for (let i = 0, k = 0; i < 900 && k < 16; i++) { const X = rnd(2, 58), Z = rnd(12, 58); if (vales(X, Z) < 1 || dTrilha(X, Z) < 1 || G.molhada(m(X), m(Z)) > -2) continue; k++; seco(X, Z, rnd(.5, .8)); }
  }

  C.construir = () => {
    pinturas(); G.calcular(); pedrasDeRuna(); window.Natureza.fecharFora(anda); chegada(); tendaDasRunas(); calcada(); piramide(); arredores();
    noChao(m(51.6), m(53), () => window.Marcos.portal(m(51.6), m(53))); C.PORTAL.y = altura(m(51.6), m(53));
  };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = []; window.Salas = {};
  const poeira = [];
  window.Marcos.mover = (dt, t) => { const w = calmo ? .1 : 1; for (const [x, v] of chapas) x.rotation = t * v * w; pedras.forEach((g, i) => { g.position.y = .14 * w * S(t * 1.1 + i * PI); }); for (const n of poeira) { const q = (t * n.v * w + n.f) % 1; n.o.position.x = n.x - 9 + 18 * q; n.o.material.opacity = .3 * S(PI * q); } };
  function montar(cidade) {
    placa(cidade, m(44.7), m(56), 'Picos Gelados'); placa(cidade, m(9.4), m(57), 'Pântano Maldito'); runas(cidade); pedras.forEach(g => cidade.add(g));
    const q = document.createElement('canvas'); q.width = 256; q.height = 64; const g = q.getContext('2d'); for (let i = 0; i < 40; i++) { const x = rnd(50, 206), y = rnd(22, 42), r = rnd(10, 22), d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(255,255,255,.15)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 256, 64); }
    const tP = new T.CanvasTexture(q); for (let i = 0; i < 16; i++) { const x = rnd(-34, 34), z = rnd(-30, 36), o = new T.Mesh(new T.PlaneGeometry(rnd(9, 14), rnd(2, 3.4)).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: tP, color: new T.Color(0xf6d49a).convertSRGBToLinear(), transparent: true, opacity: 0, depthWrite: false })); o.position.set(x, altura(x, z) + rnd(.5, 1.1), z); o.renderOrder = 3; poeira.push({ o, x, f: rnd(0, 1), v: rnd(.05, .09) }); cidade.add(o); } // areia levada pelo vento
  }
  window.Mundo = {
    limites: [m(.35), m(.35), m(59.65), m(59.85)], inicio: [m(46), m(55)], passo: 5.4, casa: .65, tufos: 900, capim: [0x8fae4a, 0x769a3e, 0xa8bc5c], campo: [-12, 4, 12, 27], aves: null, avesAlto: 5, longe: 70, inclina: .68, chao: g => G.criarChao(g),
    montar(cidade, brilho) { montar(cidade); for (const [l, cor] of LUMES) { const b = brilho(cor, 2.6); b.position.copy(l); b.material.opacity = .16; cidade.add(b); } },
    horas: {
      dia: { sol: 0xffe0ac, fs: 1.5, ceu: 0xa8c4e4, chao: 0xa87a4c, fc: .72, nevoa: 0xd8b488, noite: .25, ator: 0xfff2dc },
      tarde: { sol: 0xffa868, fs: 1.4, ceu: 0xb890a8, chao: 0x8a5638, fc: .7, nevoa: 0xc8886a, noite: .6, ator: 0xf4d4bc },
      noite: { sol: 0xc8b8e8, fs: 1, ceu: 0x7a70b0, chao: 0x6a4850, fc: .9, nevoa: 0x2c2844, ator: 0xc4bce0 }
    }, flores: null, gente: [], nomes: {}
  };
})();
