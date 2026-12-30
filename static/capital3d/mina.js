// Lugares debaixo da terra: o que os três andares da Mina de Ferro e as Catacumbas (dungeon.js) têm em comum (caverna, luz e peças).
// Cada andar (mina1.js, mina2.js, mina3.js) só diz onde fica cada coisa, em blocos do mapa 2D. Relevo em mina*_dados.js.
window.criarMina = function (d) {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, caixa, cilindro, bola, por, malha, dentro, mundo, suave, MAT } = O, { galho } = window.Natureza;
  const D = window.MINA, R = window.criarRochedo(D), { alto, marca, piso } = R, CASA = .65, S = Math.sin, K = Math.cos, m = b => (b - 30) * 1.3, V = (x, y, z) => new T.Vector3(x, y, z);
  const PAU = [0x86643c, 0x745432, 0x967248, 0x64482c], ESCURO = 0x52391f, FERRO = 0x5a5f6e, PEDRA = d.pedra || 0x76748a, OSSO = 0xcfc0a4, sorte = l => l[Math.floor(rnd(0, l.length))];
  const COR = { quente: 0xff9a3c, verde: 0x2effa8, azul: 0x3fc4ff }, POCAS = [];

  const G = window.criarTerreno({ coberto: true,
    estradas: [], terreiros: [], morros: [], planos: [], serra: [6, 5], malha: 192, neve: 99, piso, terra: d.terra || [.8, .68, .56], grama: [.5, .5, .5], semMato: () => true, // d.chao: piso próprio, no lugar do terreno
    nivel(x, z) { const f = Math.max(Math.abs(x), -z) - 39; return alto(x, z) - suave(4.5, 9, f) * 40; } // fora da rocha só há escuro
  });

  function materiais() {
    window.Natureza.criarPinturas(); R.pintura();
    const luz = (cor, forca) => O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: forca }));
    Object.assign(MAT, { luzQuente: luz(0xffa030, .95), luzVerde: luz(0x10d888, .75), luzAzul: luz(0x14a0ff, .8), brasaViva: luz(0xff6a14, .95), lava: Object.assign(luz(0xff5208, 1.3), { emissiveMap: MAT.basalto.map, map: MAT.basalto.map }), lona: O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: T.DoubleSide })) });
  }
  const LUZ = { quente: 'luzQuente', verde: 'luzVerde', azul: 'luzAzul' };

  // ---------- base ----------
  const em = (x, z, giro, fn, y = 0) => dentro(TR(m(x), alto(m(x), m(z)) + y, m(z), giro), fn);
  // pau: viga entre dois pontos [x, y, z] do lugar
  function pau(a, b, e = .2, cor = sorte(PAU), mat = 'madeira') { const A = V(...a), v = V(...b).sub(A), L = v.length(), M = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize())).setPosition(A.addScaledVector(v, L / 2)); dentro(M, () => caixa(mat, 0, 0, 0, e, L, e, cor)); }
  function corda(a, b, cai = .3, r = .045) { const q = []; for (let i = 0; i <= 6; i++) { const t = i / 6; q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - cai * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } galho(q, r, r, 0xb08d58, 'liso', 5); }
  const poca = (x, z, r, cor, f = 1) => POCAS.push([x, z, r, cor, f]);
  function clarao(x, y, z, tipo, r = 3.4) { const l = mundo(x, y, z); l.cor = COR[tipo]; C.LAMPADAS.push(l); poca(l.x, l.z, r, COR[tipo]); }
  function lampiao(x, y, z, tipo = 'quente', luz = true) {
    caixa('metal', x, y + .34, z, .05, .24, .05, 0x2b2724); caixa(LUZ[tipo], x, y, z, .24, .32, .24, tipo === 'quente' ? 0xffb050 : tipo === 'verde' ? 0x38d898 : 0x58b8ff);
    for (const [a, h] of [[.2, .34], [-.19, .3]]) caixa('metal', x, y + a, z, h, .07, h, 0x34302e); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) caixa('metal', x + a * .13, y, z + b * .13, .035, .36, .035, 0x34302e); if (luz) clarao(x, y, z + .2, tipo);
  }
  const poste = (x, z, tipo, h = 2.1, lado = 1) => em(x, z, 0, () => { pau([0, -.2, 0], [0, h, 0], .16); pau([-.15 * lado, h - .1, 0], [.62 * lado, h - .06, 0], .12); pau([0, h - .6, 0], [.4 * lado, h - .1, 0], .08); lampiao(.5 * lado, h - .62, 0, tipo); });
  const barril = (x, z, y = 0) => em(x, z, 0, () => C.barril(0, 0, y)), caixote = (x, z, s = .8, y = 0) => em(x, z, rnd(-.2, .2), () => C.caixote(0, 0, s, y));
  const pedra = (x, z, r, y = 0) => em(x, z, rnd(0, 6), () => por('basalto', new T.DodecahedronGeometry(r), TR(0, y + r * .4, 0, 0, rnd(-.5, .5)).multiply(new T.Matrix4().makeScale(1.15, .85, 1)), sorte(d.cinzas)));

  // ---------- trilhos e vagonetes ----------
  function trilho(pontos) {
    const c = new T.CatmullRomCurve3(pontos.map(([x, z]) => V(m(x), 0, m(z))), false, 'centripetal'), L = c.getLength(), n = Math.round(L / .62); let antes = null;
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), g = Math.atan2(t.x, t.z), y = alto(p.x, p.z);
      dentro(TR(p.x, y + .07, p.z, g + rnd(-.04, .04)), () => caixa('madeira', 0, 0, 0, 1.75 + rnd(-.08, .08), .12, .26, sorte(PAU)));
      const lados = [1, -1].map(s => [p.x + K(g) * s * .58, y + .2, p.z - S(g) * s * .58]); if (antes) lados.forEach((q, k) => pau(antes[k], q, .085, 0x8a90a4, 'metal')); antes = lados;
    }
  }
  function vagonete(x, z, giro, carga, y = 0) {
    em(x, z, giro, () => {
      por('tabua', new T.CylinderGeometry(1, .8, .72, 4, 1).rotateY(.7854), new T.Matrix4().makeScale(1.15, 1, .8).setPosition(0, .72, 0), 0x6e4a2e); caixa('madeira', 0, .32, 0, 1.5, .12, .9, ESCURO);
      for (const s of [1, -1]) { caixa('metal', 0, 1.07, s * .57, 1.72, .09, .08, FERRO); caixa('metal', s * .82, 1.07, 0, .08, .09, 1.18, FERRO); for (const k of [1, -1]) { cilindro('metal', s * .5, .22, k * .5, .22, .22, .09, 0x3d3f4a, 12, { rx: Math.PI / 2 }); cilindro('metal', s * .5, .22, k * .56, .07, .07, .05, 0x8a8d98, 8, { rx: Math.PI / 2 }); } }
      if (carga) for (let i = 0; i < 16; i++) { const a = rnd(0, 6.283), r = Math.sqrt(rnd()); por(carga === 'ouro' ? 'luzQuente' : 'basalto', new T.DodecahedronGeometry(rnd(.13, .22)), TR(S(a) * r * .62, 1.05 + (1 - r) * .25, K(a) * r * .38, rnd(0, 6), rnd(0, 6)), carga === 'ouro' ? 0xd99a2c : carga === 'carvao' ? sorte([0x3c3a46, 0x4a4754]) : sorte([0x8a8ca0, 0x74768a])); } else caixa('madeira', 0, 1, 0, 1.5, .02, .95, 0x1c1512);
    }, y); if (carga === 'ouro') poca(m(x), m(z), 2, COR.quente, .6);
  }

  // ---------- madeira: escoras, cercas, escombros, barracos ----------
  function escora(x, z, giro, w, h, { tipo, fundo = 1.6, boca = false } = {}) { // portal de mina, com mão-francesa e um segundo quadro atrás
    em(x, z, giro, () => {
      for (const f of [0, -fundo]) { for (const s of [1, -1]) { pau([s * w / 2, -.3, f], [s * w / 2, h, f], .34); pau([s * w / 2, h * .58, f], [s * w * .24, h, f], .2); caixa('metal', s * w / 2, h * .3, f, .4, .1, .4, FERRO); } pau([-w / 2 - .5, h + .15, f], [w / 2 + .5, h + .15, f], .38); }
      for (const s of [1, -1, 0]) pau([s * w / 2, h + .42, .4], [s * w / 2, h + .42, -fundo - .3], .22); if (boca) caixa('liso', 0, h / 2, -fundo - .1, w, h + .3, .1, 0x07060a); if (tipo) lampiao(0, h - .55, .1, tipo);
    });
  }
  function cerca(pontos, h = .95) { const q = pontos.map(([x, z]) => V(m(x), 0, m(z))), P = []; for (let i = 1; i < q.length; i++) { const n = Math.max(1, Math.round(q[i].distanceTo(q[i - 1]) / 1.5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) P.push(q[i - 1].clone().lerp(q[i], k / n)); } P.forEach((p, i) => { const y = alto(p.x, p.z); pau([p.x, y - .2, p.z], [p.x + rnd(-.05, .05), y + h + rnd(0, .2), p.z], .2); if (!i) return; const o = P[i - 1], e = alto(o.x, o.z); for (const a of [.38, .76]) pau([o.x, e + a * h, o.z], [p.x, y + a * h + rnd(-.05, .05), p.z], .1); }); }
  function escombros(x, z, a, b, n) { for (let i = 0; i < n; i++) { const g = rnd(0, 6.283), l = rnd(.7, 1.7), X = x + rnd(-a, a), Z = z + rnd(-b, b), s = rnd(.05, .9); em(X, Z, g, () => pau([-l, .1, 0], [l, .1 + s, 0], rnd(.14, .28))); if (i % 2) pedra(X + rnd(-.6, .6), Z + rnd(-.5, .5), rnd(.2, .5)); } }
  function telheiro(x, z, w, p, h, giro = 0) { // barraco de tábuas com telhado caído para a frente
    em(x, z, giro, () => {
      for (const s of [1, -1]) { pau([s * w / 2, -.2, p / 2], [s * w / 2, h, p / 2], .24); pau([s * w / 2, -.2, -p / 2], [s * w / 2, h + .7, -p / 2], .24); pau([s * w / 2, h, p / 2 + .3], [s * w / 2, h + .7, -p / 2 - .2], .18); }
      for (let i = 0, n = Math.round(w / .34); i < n; i++) { caixa('tabua', -w / 2 + (i + .5) * w / n, h / 2 + .2, -p / 2, w / n - .03, h + .5, .08, sorte([0x6b472c, 0x5a3b24, 0x7a5233])); }
      const inc = Math.atan2(.7, p); for (let i = 0; i < 5; i++) for (let k = 0, n = Math.round((w + .9) / .8); k < n; k++) { const f = p / 2 + .3 - (i + .5) * (p + .5) / 5; caixa('tabua', -w / 2 - .45 + (k + .5) * (w + .9) / n, h + .2 + (p / 2 - f) * .7 / p + rnd(0, .05), f, (w + .9) / n - .03, .07, (p + .5) / 5 + .12, sorte([0x6e4432, 0x7d5038, 0x5f3a2b]), { rx: inc }); }
      caixa('tabua', 0, .8, p / 4, w * .6, .1, .6, 0x8a6040); for (const s of [1, -1]) pau([s * w * .26, 0, p / 4], [s * w * .26, .8, p / 4], .12);
    });
  }
  function tenda(x, z, w, p, h, cor, giro = 0) { // lona num mastro, com a porta aberta para a frente
    em(x, z, giro, () => {
      const n = 24, F = [[0, 1.06], [.4, .97], [.44, 1.03], [.62, .6], [.8, .29], [.94, .1], [1, .02]], P = [], u = [], c = [], ix = [], k = O.corLin(cor);
      F.forEach(([y, r], j) => { for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = v => Math.sign(v) * Math.pow(Math.abs(v), .72), dobra = i % 3 === 0 ? 1 : .955; P.push(q(S(a)) * w / 2 * r * dobra, y * h, q(K(a)) * p / 2 * r * dobra); u.push(i, y); const l = (.62 + .38 * y) * (i % 3 === 0 ? 1.08 : .86); c.push(k.r * l, k.g * l, k.b * l); if (j && i && !(j < 2 && (i < 3 || i > n - 2))) { const b = j * (n + 1) + i; ix.push(b - n - 2, b - n - 1, b - 1, b - 1, b - n - 1, b); } } });
      const g = malha(P, P.map(() => 0), u, c, ix); g.computeVertexNormals(); por('lona', g); caixa('liso', 0, h * .2, p * .32, w * .5, h * .42, .05, 0x120d0c); pau([0, 0, 0], [0, h + .35, 0], .12);
      for (const s of [1, -1]) { pau([s * w * .2, 0, p * .52], [s * w * .24, h * .43, p * .5], .1); corda([s * w * .46, h * .42, p * .42], [s * w * .68, .05, p * .62], .02, .025); caixa('madeira', s * w * .68, .1, p * .62, .1, .3, .1, ESCURO); }
    });
  }
  function toldo(x, z, w, p, h, cor, giro = 0) { // lona rasgada em quatro estacas
    em(x, z, giro, () => {
      const n = 10, P = [], u = [], c = [], ix = [], k = O.corLin(cor); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 - 1, b = j / n * 2 - 1, e = Math.max(Math.abs(a), Math.abs(b)), y = h + .95 * Math.pow(1 - e, 1.5) - (e > .95 ? .16 + .24 * O.hash(i, j, 3) : 0) + (Math.abs(a) > .9 && Math.abs(b) > .9 ? .25 : 0), l = .7 + .4 * (1 - e) + .12 * O.hash(i, j, 5); P.push(a * w / 2 * 1.08, y, b * p / 2 * 1.08); u.push(a, b); c.push(k.r * l, k.g * l, k.b * l); if (i && j) { const q = j * (n + 1) + i; ix.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q); } }
      const g = malha(P, P.map(() => 0), u, c, ix); g.computeVertexNormals(); por('lona', g); for (const s of [1, -1]) for (const f of [1, -1]) pau([s * w * .52, -.2, f * p * .54], [s * w * .47, h + .3, f * p * .47], .15);
    });
  }
  const jaula = (x, z, w, p, h, giro = 0) => em(x, z, giro, () => { for (const y of [.12, h]) for (const s of [1, -1]) { pau([-w / 2 - .1, y, s * p / 2], [w / 2 + .1, y, s * p / 2], .18); pau([s * w / 2, y, -p / 2 - .1], [s * w / 2, y, p / 2 + .1], .18); } for (const s of [1, -1]) for (const f of [1, -1]) pau([s * w / 2, 0, f * p / 2], [s * w / 2, h + .1, f * p / 2], .2); for (let i = 1; i < 7; i++) for (const s of [1, -1]) caixa('metal', -w / 2 + i * w / 7, h / 2, s * p / 2, .06, h, .06, FERRO); for (let i = 1; i < 5; i++) for (const s of [1, -1]) caixa('metal', s * w / 2, h / 2, -p / 2 + i * p / 5, .06, h, .06, FERRO); for (let i = 0; i < 6; i++) caixa('tabua', -w / 2 + (i + .5) * w / 6, h + .14, 0, w / 6 - .03, .07, p + .2, sorte(PAU)); caixa('madeira', 0, .16, 0, w, .06, p, ESCURO); });

  // ---------- elevador: plataforma de tábuas, tambor de corda e quatro lampiões ----------
  function elevador(x, z, w, p, zTambor) { // z: meio da plataforma; zTambor: onde fica o tambor, em blocos
    const h = alto(m(x), m(z)), t = m(zTambor) - m(z);
    em(x, z, 0, () => {
      for (let i = 0, n = Math.round(p / .42); i < n; i++) caixa('madeira', rnd(-.04, .04), .2, -p / 2 + (i + .5) * p / n, w, .14, p / n - .03, sorte([0x7d5233, 0x8a5c3a, 0x6f482c])); for (const s of [1, -1]) { caixa('madeira', s * w / 2, .3, 0, .3, .36, p + .5, ESCURO); caixa('madeira', 0, .3, s * p / 2, w + .5, .36, .3, ESCURO); }
      for (const s of [1, -1]) { for (const [f, a] of [[p / 2 - .2, 1.7], [t + 1, 2.1], [t - 1.3, 2.9]]) { pau([s * (w / 2 + .35), -.2, f], [s * (w / 2 + .35), a, f], .42); caixa('metal', s * (w / 2 + .35), a - .25, f, .5, .12, .5, FERRO); } pau([s * (w / 2 + .35), 1.2, p / 2 - .2], [s * (w / 2 + .35), 1.7, t + 1], .16); lampiao(s * (w / 2 + .35), 1.7, t - .82, 'quente'); lampiao(s * (w / 2 - .1), 1.15, p / 2 + .1, 'quente'); cilindro('madeira', s * (w / 2 - .5), 1.35, t, .72, .72, .16, 0x5c3b24, 16, { rz: Math.PI / 2 }); corda([s * w * .28, 1.2, t + .5], [s * w * .28, .3, t + 2.2], -.1, .05); }
      cilindro('madeira', 0, 1.35, t, .2, .2, w + .9, ESCURO, 10, { rz: Math.PI / 2 }); for (let i = 0; i < 9; i++) por('liso', new T.TorusGeometry(.46, .1, 6, 16), TR(-w * .22 + i * w * .055, 1.35, t, Math.PI / 2), i % 2 ? 0xcaa468 : 0xb48e54); pau([-w / 2 - .3, 2.55, t - 1.3], [w / 2 + .3, 2.55, t - 1.3], .3);
    });
  }

  // ---------- fogo, cristais e ossos ----------
  function fogueira(x, z, r = 1) { em(x, z, 0, () => { for (let i = 0; i < 12; i++) { const a = i * .5236; por('basalto', new T.DodecahedronGeometry(.24), TR(S(a) * r, .12, K(a) * r, a), sorte(d.cinzas)); } for (let i = 0; i < 6; i++) { const a = i * 1.047; pau([S(a) * r * .7, .08, K(a) * r * .7], [S(a) * .08, .55, K(a) * .08], .13, ESCURO); } tocha(0, .2, 0, 'quente'); cilindro('brasaViva', 0, .1, 0, r * .6, r * .7, .08, 0xffb060, 12); poca(m(x), m(z), 5, COR.quente); }); }
  function tocha(x, y, z, tipo) { por(LUZ[tipo], new T.ConeGeometry(.2, .62, 7), TR(x, y + .3, z), tipo === 'azul' ? 0x58b8ff : 0xffa040); por(LUZ[tipo], new T.ConeGeometry(.12, .4, 6), TR(x + .12, y + .18, z + .05, 0, 0, -.25), tipo === 'azul' ? 0xa8e0ff : 0xffd080); clarao(x, y + .3, z + .3, tipo, 4); }
  function cristais(x, z, tipo, s = 1, n = 6, y = 0, luz = true) { em(x, z, 0, () => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? rnd(.25, .6) * s : 0, h = (i ? rnd(.35, .75) : 1.3) * s; por(tipo === 'quente' ? 'brasaViva' : LUZ[tipo], new T.CylinderGeometry(.02, .17 * s * (i ? .8 : 1.3), h, 6, 1), TR(S(a) * r, h * .45, K(a) * r, a, i ? rnd(.25, .6) : .05, 0), tipo === 'quente' ? sorte([0xd87018, 0xc04c0c]) : tipo === 'verde' ? sorte([0x38d898, 0x58f0b0]) : sorte([0x3a90e8, 0x58b0ff, 0x2468c8])); } if (luz) clarao(0, .7 * s, .3, tipo, 3.2 * Math.max(1, s * .8)); }, y); }
  const costelas = (x, z, giro, s = 1) => em(x, z, giro, () => { galho([[-1.3 * s, 1.15 * s, -.3], [0, 1.4 * s, -.35], [1.3 * s, 1.1 * s, -.3]], .13 * s, .1 * s, OSSO, 'liso'); for (let i = 0; i < 5; i++) { const a = (-1.05 + i * .5) * s, h = (1.3 - Math.abs(i - 2) * .06) * s; galho([[a, h, -.3], [a - .12, h * 1.02, .35 * s], [a - .22, h * .6, .72 * s], [a - .12, -.05, .62 * s]], .11 * s, .05 * s, OSSO, 'liso'); } });
  function cranio(x, z, giro, s = 1) { em(x, z, giro, () => dentro(new T.Matrix4().makeScale(s, s, s), () => { const e = (x, y, z, a, b, c, cor = OSSO) => por('liso', new T.SphereGeometry(1, 12, 8), new T.Matrix4().makeScale(a, b, c).setPosition(x, y, z), cor); e(-.35, .5, 0, .62, .5, .5); e(.5, .38, 0, .75, .26, .3); e(-.02, .55, .4, .18, .16, .1, 0x1c1418); e(1.02, .42, .2, .1, .07, .06, 0x1c1418); for (let i = 0; i < 5; i++) por('liso', new T.ConeGeometry(.05, .24, 5), TR(.2 + i * .2, .12, .26, 0, Math.PI), 0xe6d9bd); galho([[-.7, .75, .3], [-1, 1, .4], [-1.05, 1.3, .3]], .1, .03, OSSO, 'liso'); galho([[-.4, .1, .3], [.4, .02, .3], [1.05, .08, .2]], .09, .06, OSSO, 'liso'); })); }

  // ---------- obra dos anões ----------
  function losango(y, s, z, mat = 'luzAzul', x = 0) { for (const r of [1, .45]) { const q = [[0, s * r * 1.35], [s * r, 0], [0, -s * r * 1.35], [-s * r, 0]]; q.forEach((a, i) => { const b = q[(i + 1) % 4]; pau([x + a[0], y + a[1], z], [x + b[0], y + b[1], z], .07 * Math.max(1, s), 0xd0f8ff, mat); }); } }
  function pilar(x, z, h = 4, w = 1.5) { em(x, z, 0, () => { caixa('pedra', 0, .35, 0, w * 1.35, .7, w * 1.35, PEDRA, { ao: .6 }); caixa('pedra', 0, .85, 0, w * 1.12, .35, w * 1.12, PEDRA); caixa('pedra', 0, h * .52, 0, w, h - 1, w, PEDRA); caixa('pedra', 0, h - .1, 0, w * 1.18, .4, w * 1.18, PEDRA); caixa('pedra', 0, h + .28, 0, w * 1.38, .38, w * 1.38, PEDRA); caixa('liso', 0, h * .56, w / 2 + .02, w * .62, h * .42, .03, 0x2b2f48); losango(h * .56, w * .17, w / 2 + .06); }); }
  function portaAna(x, z, w = 4, aberta = false) { // arco com runas acesas: selado, ou com as duas folhas abertas para um corredor em brasa
    em(x, z, 0, () => {
      const h = w * 1.15; caixa('pedra', 0, .12, .9, w + 3, .24, 1.8, PEDRA); caixa('pedra', 0, .34, .6, w + 1.6, .24, 1, PEDRA);
      for (const s of [1, -1]) { caixa('pedra', s * (w / 2 + .5), h / 2, 0, 1, h, 1.1, PEDRA); caixa('pedra', s * (w / 2 + .5), h + .2, 0, 1.3, .4, 1.4, PEDRA); for (let i = 0; i < 4; i++) { const y = h * .28 + i * h * .17; pau([s * (w / 2 + .5) - .16, y, .58], [s * (w / 2 + .5) + .16, y + .2, .58], .06, 0xd0f8ff, 'luzAzul'); pau([s * (w / 2 + .5) + .16, y + .2, .58], [s * (w / 2 + .5) - .1, y + .34, .58], .06, 0xd0f8ff, 'luzAzul'); } caixa('pedra', s * (w / 2 + 1.75), .6, .4, .75, 1.2, .75, PEDRA); cilindro('pedra', s * (w / 2 + 1.75), 1.35, .4, .5, .3, .3, PEDRA, 12); tocha(s * (w / 2 + 1.75), 1.5, .4, 'azul'); }
      const r = w / 2; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i + .5) * Math.PI / 9; dentro(TR(S(a) * (r + .1), h - r + K(a) * (r + .1), .1, 0, 0, -a), () => caixa('pedra', 0, 0, 0, r * .4, .62, 1.1, PEDRA)); }
      if (aberta) { caixa('liso', 0, h * .46, -.35, w, h * .92, .1, 0x1a0a06); for (let i = 0; i < 4; i++) caixa('brasaViva', 0, h * (.1 + i * .04), -.28 + i * .01, w * (.8 - i * .17), h * .1, .02, [0x7a2408, 0xa8380c, 0xd85a14, 0xffa040][i]); for (const s of [1, -1]) dentro(TR(s * w / 2, 0, .2, s * 1.05), () => { caixa('metal', -s * w * .24, h * .38, 0, w * .48, h * .76, .16, 0x454a58); for (const y of [.12, .4, .66]) caixa('metal', -s * w * .24, h * y, .1, w * .48, .16, .06, 0x6c7284); losango(h * .4, .3, .14, 'luzAzul', -s * w * .24); }); clarao(0, h * .3, 1.6, 'quente', 6); return; }
      caixa('liso', 0, (h - r) / 2, -.15, w, h - r, .3, 0x16405e); por('liso', new T.CylinderGeometry(r, r, .3, 20).rotateX(Math.PI / 2), TR(0, h - r, -.15), 0x16405e); losango(h * .5, w * .24, .06); for (const s of [1, -1]) for (const y of [.18, .82]) losango(h * y * .92, .14, .06, 'luzAzul', s * w * .33); clarao(0, h * .45, 1.4, 'azul', 5);
    });
  }
  function anao(x, z, h = 4.2) { // estátua do guardião, com machado
    em(x, z, 0, () => {
      caixa('pedra', 0, .35, 0, 2.6, .7, 2.2, PEDRA, { ao: .6 }); caixa('pedra', 0, .95, 0, 2.1, .55, 1.8, PEDRA); caixa('pedra', 0, 1.35, 0, 2.3, .28, 1.95, PEDRA);
      dentro(TR(0, 1.48, 0).multiply(new T.Matrix4().makeScale(h / 3.4, h / 3.4, h / 3.4)), () => {
        const P = 0x8a8898, e = (x, y, z, a, b, c, cor = P) => por('pedra', new T.SphereGeometry(1, 14, 10), new T.Matrix4().makeScale(a, b, c).setPosition(x, y, z), cor);
        cilindro('pedra', 0, .75, 0, .52, .78, 1.5, P, 12); caixa('pedra', 0, .7, .62, .4, 1.35, .14, 0x9a98a8); for (const s of [1, -1]) { caixa('pedra', s * .32, .12, .4, .42, .26, .7, P); e(s * .74, 1.55, 0, .34, .3, .34); galho([[s * .8, 1.5, .05], [s * .86, 1.1, .25], [s * .3, .98, .72]], .22, .17, P, 'pedra', 8); }
        e(0, 1.5, 0, .72, .48, .5); e(0, 1.02, .72, .24, .18, .16); e(0, 2.15, .04, .36, .38, .36); por('pedra', new T.ConeGeometry(.4, 1.05, 10), TR(0, 1.55, .36, 0, Math.PI - .12), 0xa3a1b0); e(0, 2.02, .36, .3, .1, .12, 0xa3a1b0); e(0, 2.13, .42, .08, .1, .09); for (const s of [1, -1]) e(s * .15, 2.24, .36, .06, .035, .04, 0x23222c);
        por('pedra', new T.SphereGeometry(.42, 14, 7, 0, 6.3, 0, 1.57), TR(0, 2.28, .02), P); cilindro('pedra', 0, 2.3, .02, .45, .45, .1, 0x9a98a8, 14); por('pedra', new T.ConeGeometry(.1, .3, 6), TR(0, 2.82, .02), P);
        pau([-1.05, .1, .35], [-1.05, 2.7, .35], .1, P, 'pedra'); for (const s of [1, -1]) por('pedra', new T.CylinderGeometry(.42, .42, .08, 12, 1, false, s > 0 ? .5 : 3.64, 2.1).rotateX(Math.PI / 2), TR(-1.05, 2.4, .35), 0x9a98a8);
      });
    });
  }
  const estandarte = (x, z) => em(x, z, 0, () => { caixa('pedra', 0, .5, 0, 2.7, 1, 1.5, PEDRA, { ao: .6 }); caixa('pedra', 0, 1.15, 0, 2.1, .3, 1.2, PEDRA); caixa('pedra', 0, 3, -.25, 2, 3.6, .7, PEDRA); caixa('pedra', 0, 4.9, -.2, 2.5, .4, 1.1, PEDRA); pau([-1.1, 4.55, .3], [1.1, 4.55, .3], .13); caixa('pano', 0, 3.15, .3, 1.45, 2.7, .04, 0x27488c); caixa('pano', 0, 1.86, .33, 1.45, .12, .04, 0xb49a52); losango(3.2, .34, .36); });
  function lapide(x, z, f = 0, giro = 0) { em(x, z, giro + rnd(-.1, .1), () => { const P = sorte([0x7e8292, 0x6d7182, 0x8a8c98]); caixa('pedra', 0, .1, 0, 1.15, .22, .62, P); if (f === 2) { pau([0, 0, 0], [0, 1.7, 0], .24, P, 'pedra'); pau([-.55, 1.2, 0], [.55, 1.2, 0], .22, P, 'pedra'); } else { caixa('pedra', 0, .65, 0, .85, 1, .26, P); por('pedra', new T.CylinderGeometry(.425, .425, .26, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), TR(0, 1.15, 0), P); if (f) caixa('pedra', 0, 1.62, 0, .2, .4, .2, P); caixa('liso', 0, .95, .14, .1, .5, .02, 0x3d4050); caixa('liso', 0, 1.02, .14, .36, .09, .02, 0x3d4050); } }); }
  function corrente(a, b, cai = .8) { const A = V(...a), B = V(...b), n = Math.round(A.distanceTo(B) / .34), p = t => A.clone().lerp(B, t).add(V(0, -cai * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) { const q = p((i + .5) / n), v = p((i + 1) / n).sub(p(i / n)).normalize(), M = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(1, 0, 0), v)).multiply(TR(0, 0, 0, 0, i % 2 ? Math.PI / 2 : 0)); M.setPosition(Math.max(-99, q.x), q.y, q.z); por('metal', new T.TorusGeometry(.2, .065, 6, 10), M.multiply(new T.Matrix4().makeScale(1.25, .85, 1)), 0x4c4f60); } }

  // ---------- chão bloqueado sem peça em cima: pedras, para a parede não ser invisível ----------
  function entulho() {
    const vazio = (x, z) => !(d.pecas || []).some(([a, b, c, e]) => x > a && x < c && z > b && z < e);
    for (let i = 0; i < D.borda.length; i += 2) { const x = (D.borda[i] + .5) / 2, z = (D.borda[i + 1] + .5) / 2; if (vazio(x, z)) pedra(x + rnd(-.12, .12), z + rnd(-.12, .12), rnd(.22, .46)); }
    for (let i = 0, k = 0; i < 6000 && k < 380; i++) { const x = rnd(-38, 38), z = rnd(-38, 38); if (!(marca(x, z) & 2)) continue; if (![[0, -1], [1, 0], [-1, 0], [0, 1]].some(([a, b]) => !(marca(x + a, z + b) & 2))) continue; k++; const r = rnd(.06, .2); dentro(TR(x, alto(x, z), z, rnd(0, 6)), () => por('basalto', new T.DodecahedronGeometry(r), TR(0, r * .4, 0, 0, rnd(-.5, .5)), sorte(d.cinzas))); }
  }

  // luz no chão: uma malha só, colada no relevo. No modo leve é ela que ilumina
  function clareiras(grupo) {
    const p = [], n = [], u = [], c = [], ix = [], N = 6; for (const [x, z, r, cor, f] of POCAS) { const k = O.corLin(cor), b = p.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = i / N * 2 - 1, e = j / N * 2 - 1, X = x + a * r, Z = z + e * r; p.push(X, G.altura(X, Z) + .06, Z); n.push(0, 1, 0); u.push(i / N, j / N); c.push(k.r * f, k.g * f, k.b * f); if (i && j) { const q = b + j * (N + 1) + i; ix.push(q - N - 2, q - 1, q - N - 1, q - N - 1, q - 1, q); } } }
    const o = new T.Mesh(malha(p, n, u, c, ix), new T.MeshBasicMaterial({ map: O.texBrilho(), vertexColors: true, transparent: true, opacity: .34, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.renderOrder = 2; o.name = 'poca'; grupo.add(o);
  }

  function brasas() { for (const [x, z, r = 3] of d.brasas || []) em(x, z, 0, () => clarao(0, .9, .6, 'quente', r)); }

  C.construir = () => {
    materiais(); d.materiais?.(); G.calcular(); R.basalto({ cinzas: d.cinzas, margem: d.margem ?? 6 }); d.montar(); brasas(); entulho();
    // só vale a parede do mapa: as peças já estão em chão fechado
    C.SOLIDOS.length = C.REDONDOS.length = 0; for (let i = 0; i < D.caixas.length; i += 4) { const [x, z, a, b] = D.caixas.slice(i, i + 4); C.SOLIDOS.push([-39 + x * CASA, -39 + z * CASA, -39 + (x + a) * CASA, -39 + (z + b) * CASA]); }
    if (d.portal) { const [x, z] = d.portal.map(m); window.Natureza.noChao(x, z, () => window.Marcos.portal(x, z)); C.PORTAL.y = alto(x, z); }
  };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = d.lugares || []; window.Marcos.mover = null; window.Salas = {};
  // debaixo da terra não tem dia nem noite
  const luz = { dir: [-.25, 1, .42], sol: 0xe2d8ec, fs: 1.35, ceu: 0x8f8aa6, chao: 0x5a4636, fc: 1, nevoa: 0x0b0914, exp: 1.12, noite: 1, ator: 0xd8cfd8, ...d.luz };
  window.Mundo = {
    limites: [m(.6), m(d.norte || .6), m(59.4), m(59.6)], inicio: d.inicio.map(m), passo: 5.4, casa: .65, tufos: 0, campo: [-40, -40, 40, 42], aves: null, avesAlto: 10, longe: 46, horas: { dia: luz, tarde: luz, noite: luz }, inclina: d.inclina, muroPerto: d.muroPerto, chao: d.chao || (g => G.criarChao(g)),
    montar(cidade) { if (D.agua.length) R.rios(cidade, D.agua, { corre: d.corre ?? 1, tom: d.tom || [.62, .72, .95], lava: d.lava }); clareiras(cidade); d.aoMontar?.(cidade); }, gente: [], nomes: {}
  };
  return { D, R, m, alto, em, bola: (...a) => O.bola(...a), pau, corda, poca, clarao, lampiao, poste, barril, caixote, pedra, trilho, vagonete, escora, cerca, escombros, telheiro, tenda, toldo, jaula, elevador, fogueira, tocha, cristais, costelas, cranio, losango, pilar, portaAna, anao, estandarte, lapide, corrente, PEDRA, PAU, ESCURO, FERRO, sorte };
};
