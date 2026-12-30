// Forja Abandonada: salas de laje quente cortadas por rios de lava, a grande fornalha, a bigorna das correntes, o canil de metal e o cofre da chave de Valdhar.
// O lugar de cada coisa (em blocos) está em tools/gerar_relevo_forja.py: mudou uma peça de lugar aqui, mude em MOVEIS lá.
(function () {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, caixa, cilindro, por, malha, dentro, ruido, suave, MAT } = O, S = Math.sin, K = Math.cos, PI = Math.PI;
  const M = window.criarMina({
    cinzas: [0x5d5250, 0x4d4444, 0x6b5f5b, 0x433b3d], pedra: 0x85776c, inicio: [30, 55], corre: .3, lava: true, inclina: .7, muroPerto: true,
    luz: { sol: 0xffdcb4, fs: 1.2, ceu: 0x8e7a80, chao: 0x6a3c22, fc: .95, nevoa: 0x120a09, ator: 0xf0d8c4 }, materiais, montar, aoMontar, chao: piso
  });
  const { D, R, m, em, pau, corda, clarao, poca, lampiao, barril, caixote, pedra, trilho, vagonete, escora, cerca, escombros, jaula, tocha, cristais, corrente, anao, losango, sorte } = M;
  const PEDRA = 0x85776c, CLARA = 0x9c8c7d, ESCURA = 0x5c5350, TONS = [PEDRA, CLARA, 0x766a62, 0x8b7a68], FERRO = 0x565b68, ACO = 0x7d8494, OURO = 0xc29a4a, MADEIRA = 0x6b472c;
  const marca = (x, z) => R.marca(m(x), m(z)), aberto = (x, z) => !!(marca(x, z) & 8), LAVA = D.agua.map(c => c.map(([x, z]) => [x, z])), naPonte = (x, z, f = 0) => D.pontes.some(([a, b, c, d]) => x > a - f && x < c + f && z > b - f && z < d + f);
  const daLava = (x, z) => Math.min(...LAVA.map(c => Math.min(...c.map(p => Math.hypot(x - p[0], z - p[1])))));

  function materiais() {
    const laje = O.textura(512, (u, v) => { // lajes largas em fiadas desencontradas, gastas nas beiras
      const N = 4, j = Math.floor(v * N), x = u * 3 + (j % 2) * .5 + .12 * (O.hash(j, 1, 5) - .5), i = Math.floor(x), a = x - i, b = v * N - j, h = O.hash(i % 3, j, 7), parte = h < .35 ? Math.abs(a - .4 - h * .5) * 1.3 : 1, lado = Math.min(a * 1.3, (1 - a) * 1.3, b, 1 - b, parte + .01), g = ruido(u, v, 90, 90, 71), n = ruido(u, v, 10, 10, 72), junta = suave(.01, .06, lado + .03 * (n - .5)), rach = suave(0, .03, Math.abs(ruido(u, v, 8, 8, 73) - .5)), w = (.52 + .16 * O.hash(i % 3, j, 8) + .17 * n + .13 * g) * (.38 + .62 * junta) * (.84 + .16 * rach);
      return [w * 1.03, w * .95, w * .84, junta * .8 + rach * .14 + g * .16];
    }, 3), luz = (cor, f) => O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: f }));
    MAT.lajota = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...laje }), { recorte: false }); MAT.luzRoxa = luz(0x9030ff, 1.1); MAT.fogo = luz(0xff5408, .8);
  }

  // ---------- piso: laje cor de barro, escurecida de fuligem perto do fogo e das paredes ----------
  function piso(grupo) {
    const q = { p: [], n: [], u: [], c: [], i: [] }, tem = (i, j) => i >= 0 && j >= 0 && i < 120 && j < 120 && !!(marca((i + .5) / 2, (j + .5) / 2) & 24);
    for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) {
      if (!tem(i, j)) continue; const b = q.p.length / 3;
      for (const [a, e] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const X = i + a, Z = j + e, x = X / 2, z = Z / 2, fora = [[0, 0], [-1, 0], [0, -1], [-1, -1]].filter(([c, d]) => !tem(X + c, Z + d)).length, f = O.hash(X, Z, 9) * .1 + ruido(X / 120, Z / 120, 14, 14, 77) * .95 + .3, l = .47 * f * (1 - fora * .1), quente = Math.max(0, 1 - daLava(x, z) / 3.2);
        q.p.push(m(x), 0, m(z)); q.n.push(0, 1, 0); q.u.push(X / 9, Z / 9); q.c.push(l * (1 + quente * .55), l * (.83 - quente * .05), l * (.69 - quente * .3));
      } q.i.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    const o = new T.Mesh(malha(q.p, q.n, q.u, q.c, q.i), MAT.lajota); o.name = 'lajota'; o.receiveShadow = true; grupo.add(o); return () => true;
  }

  // ---------- paredes: altas no fundo de cada sala, baixas dos lados e só uma mureta na frente ----------
  const bloco = (x, z, w, h, p, g, y = 0) => dentro(TR(x, y, z, g), () => { const n = Math.max(1, Math.round(h / .75)); for (let i = 0; i < n; i++) caixa('pedra', rnd(-.02, .02), (i + .5) * h / n, 0, w - .03, h / n - .025, p + rnd(-.05, .05), sorte(TONS), i ? {} : { ao: .55 }); });
  function paredes() {
    const feito = new Set();
    const lado = (x0, z0, x1, z1, nx, nz, h) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .9);
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, X = x + nx * .3, Z = z + nz * .3; if (aberto(X, Z) || (marca(X, Z) & 4) || daLava(X, Z) < 1.05) continue;
        const id = Math.round(X * 2) + '_' + Math.round(Z * 2); if (feito.has(id)) continue; feito.add(id);
        const g = nx ? PI / 2 : 0, px = m(x + nx * .32), pz = m(z + nz * .32), w = L / n * 1.3; bloco(px, pz, w, h, .8, g); dentro(TR(px, h, pz, g), () => { caixa('pedra', 0, .1, 0, w + .02, .22, 1.02, CLARA); if (nz < 0 && i % 4 === 2) { caixa('pedra', 0, -h / 2, .5, .62, h, .3, ESCURA); caixa('metal', 0, -h * .32, .67, .7, .1, .05, FERRO); caixa('metal', 0, -h * .72, .67, .7, .1, .05, FERRO); } });
      }
    };
    D.salas.forEach(([a, b, c, d], i) => { const alta = i < 7 ? 2.9 : 1.9; lado(a, b, c, b, 0, -1, alta); lado(a, b, a, d, -1, 0, 1.15); lado(c, b, c, d, 1, 0, 1.15); lado(a, d, c, d, 0, 1, .38); });
  }

  // ---------- calhas e pontes ----------
  function calhas() {
    for (const c of D.agua) for (let i = 1; i < c.length; i++) {
      const [x0, z0, y0] = c[i - 1], [x1, z1, y1] = c[i]; if (y0 > 0 || y1 > 0) continue; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / .62)), g = -Math.atan2(dz, dx);
      for (let k = 0; k < n; k++) for (const s of [1, -1]) { const t = (k + .5) / n, x = x0 + dx * t - dz / L * s * .97, z = z0 + dz * t + dx / L * s * .97; if (naPonte(x, z, -.2) || daLava(x, z) < .8) continue; dentro(TR(m(x), 0, m(z), g + rnd(-.03, .03)), () => caixa('pedra', 0, -.12, 0, L / n * 1.3 + .02, .74 + rnd(-.03, .05), .42, sorte([ESCURA, 0x6a5e58, 0x544a48]))); }
    }
    for (const c of D.agua) for (let i = 2; i < c.length; i += 3) { const [x, z] = c[i]; poca(m(x), m(z), 4.6, 0xff6a1c, 1.15); if (i % 6 === 2) em(x, z, 0, () => { const l = O.mundo(0, .4, 0); l.cor = 0xff7a28; window.Cidade.LAMPADAS.push(l); }); }
    em(13, 31.95, 0, () => { caixa('pedra', 0, -.05, 0, 2.7, 1, .5, ESCURA); caixa('metal', 0, .47, 0, 2.2, .08, .4, FERRO); });
    for (const [a, b, c, d] of D.pontes) {
      const w = (c - a) * 1.3, p = (d - b) * 1.3; em((a + c) / 2, (b + d) / 2, 0, () => {
        for (let i = 0, n = Math.round(w / .34); i < n; i++) caixa('madeira', -w / 2 + (i + .5) * w / n, .06, rnd(-.04, .04), w / n - .03, .12, p + .1, sorte([0x7d5233, 0x8a5c3a, 0x6f482c])); for (const s of [1, -1]) { caixa('madeira', 0, .02, s * p / 2, w + .1, .22, .2, 0x4a3020); for (const x of [-w / 2 + .1, 0, w / 2 - .1]) { pau([x, -.2, s * p / 2], [x, .95, s * p / 2], .17, 0x55391f); caixa('metal', x, .5, s * p / 2, .22, .08, .22, FERRO); } pau([-w / 2, .85, s * p / 2], [w / 2, .85, s * p / 2], .1, 0x7a5636); }
      });
    }
    for (const c of D.agua) if (c[0][2] > 0) em(c[0][0], 3, 0, () => { caixa('pedra', 0, 3.1, .1, 2.6, .5, 1.3, CLARA); for (const s of [1, -1]) caixa('pedra', s * 1.1, 1.4, .1, .5, 2.9, 1.2, PEDRA, { ao: .6 }); caixa('liso', 0, 1.6, -.3, 1.8, 2.8, .3, 0x1a0b08); clarao(0, 1.6, .9, 'quente', 5); }); // bica
  }

  // ---------- fornalhas ----------
  // boca em arco com o fogo lá dentro; w: largura da boca
  function boca(w, h, z) {
    const r = w / 2, reto = h - r; caixa('liso', 0, h / 2, z - .5, w, h, .1, 0x2a0d06);
    for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i + .5) * PI / 9; dentro(TR(S(a) * (r + .18), reto + K(a) * (r + .18), z + .04, 0, 0, -a), () => caixa('pedra', 0, 0, 0, r * .4, .5, .5, i === 4 ? OURO : CLARA)); } for (const s of [1, -1]) for (let i = 0, n = Math.max(1, Math.round(reto / .55)); i < n; i++) caixa('pedra', s * (r + .18), (i + .5) * reto / n, z + .04, .52, reto / n - .03, .5, sorte([CLARA, PEDRA]));
    for (let i = 0; i < 4; i++) { const k = 1 - i * .2, c = [0x8a1c04, 0xc83c08, 0xe8780c, 0xf0b040][i], b = w * .92 * k, e = h * .84 * k, q = new T.Shape(); q.moveTo(-b / 2, 0); q.lineTo(-b / 2, e * .45); q.quadraticCurveTo(-b * .42, e * .8, -b * .24, e * .66); q.quadraticCurveTo(-b * .06, e * 1.1, b * .04, e * .98); q.quadraticCurveTo(b * .16, e * .7, b * .26, e * .78); q.quadraticCurveTo(b * .42, e * .7, b / 2, e * .4); q.lineTo(b / 2, 0); por('fogo', new T.ShapeGeometry(q, 6), TR(0, .05, z - .42 + i * .05), c); }
    for (let i = 0; i < w * 7; i++) por(i % 3 ? 'basalto' : 'brasaViva', new T.DodecahedronGeometry(rnd(.1, .22)), TR(rnd(-r, r) * .92, .1, z - .2 + rnd(-.12, .35), rnd(0, 6)), i % 3 ? 0x3a3030 : 0xff8a3a);
  }
  function fornalha(x, z) { // do oeste: corpo de pedra, coifa de ferro e chaminé
    em(x, z, 0, () => {
      caixa('pedra', 0, .16, .1, 5.6, .32, 3.9, ESCURA, { ao: .55 }); for (const s of [1, -1]) bloco2(s * 2.02, 1.5, .1, 1.35, 2.6, 3); caixa('pedra', 0, 1.6, -.9, 2.8, 3.1, 1, PEDRA); caixa('pedra', 0, 3, .1, 5.6, .5, 3.4, CLARA); por('metal', new T.CylinderGeometry(.85, 2.3, 1.2, 4, 1).rotateY(PI / 4), new T.Matrix4().makeScale(1.1, 1, .8).setPosition(0, 3.8, -.1), 0x4b4348); caixa('metal', 0, 3.3, 1.3, 4.6, .14, .12, 0x6c5a50); cilindro('pedra', 0, 5, -.1, .6, .7, 1.6, 0x6a5e5a, 10); cilindro('metal', 0, 5.3, -.1, .72, .72, .16, FERRO, 10);
      dentro(TR(0, .3, 0), () => boca(2.5, 2.3, 1.55)); clarao(0, 1.2, 2.6, 'quente', 6.4);
    });
  }
  const bloco2 = (x, y, z, w, h, p) => { const n = Math.round(h / .65); for (let i = 0; i < n; i++) caixa('pedra', x, y - h / 2 + (i + .5) * h / n + .15, z, w - rnd(0, .04), h / n - .03, p - rnd(0, .06), sorte(TONS)); };
  function grande() { // a Grande Fornalha: fachada de castelo, escada, estátuas e foles
    em(30, 5, 0, () => {
      caixa('pedra', 0, .2, 0, 17, .4, 5.2, ESCURA, { ao: .55 }); for (let i = 0; i < 3; i++) caixa('pedra', 0, .2 + i * .24, 2.75 - i * .34, 7.4 - i * .3, .24, .5, sorte([CLARA, PEDRA]));
      for (const s of [1, -1]) { bloco2(s * 3.75, 2.8, -.2, 1.9, 5, 3.4); bloco2(s * 6.6, 2.1, -.4, 3.6, 3.6, 2.9); caixa('pedra', s * 6.6, 4.1, -.4, 3.9, .3, 3.2, CLARA); caixa('pedra', s * 3.75, 5.5, -.2, 2.2, .35, 3.7, CLARA); for (const k of [-1, 0, 1]) caixa('pedra', s * 6.6 + k * 1.3, 4.5, .8, .7, .55, .7, PEDRA); for (const y of [1.4, 3.2, 4.6]) caixa('metal', s * 3.75, y, 1.53, 2, .14, .08, FERRO); bandeira(s * 6.6, 3.9, 1.13); }
      caixa('pedra', 0, 5.4, -.5, 6, 1.6, 2.8, PEDRA); caixa('pedra', 0, 6.3, -.5, 6.6, .4, 3.2, CLARA); por('metal', new T.CylinderGeometry(1.5, 4, 2, 4, 1).rotateY(PI / 4), new T.Matrix4().makeScale(1.05, 1, .6).setPosition(0, 7.5, -.5), 0x4b4348); cilindro('pedra', 0, 9.3, -.5, 1.05, 1.2, 1.9, 0x6a5e5a, 12); cilindro('metal', 0, 9.9, -.5, 1.22, 1.22, .2, FERRO, 12); losango(5.45, .55, 1, 'fogo');
      dentro(TR(0, .85, 0), () => boca(5.2, 4.5, 1.2)); clarao(0, 1.6, 4, 'quente', 11); clarao(0, 3, 3, 'quente', 5); for (const s of [1, -1]) { braseiro(s * 3.9, 2.35); }
    });
  }
  const bandeira = (x, y, z) => { pau([x - .8, y, z], [x + .8, y, z], .1, 0x4a3020); for (let i = 0; i < 3; i++) caixa('pano', x + (i - 1) * .43, y - 1.05 - (i === 1 ? .2 : 0), z + .04, .43, 2 + (i === 1 ? .4 : 0), .04, 0x8e2c22); caixa('pano', x, y - .16, z + .07, 1.3, .12, .03, 0xc7a067); for (const [a, b] of [[0, -.75], [0, -1.35], [-.24, -1.05], [.24, -1.05]]) dentro(TR(x + a, y + b, z + .08, 0, 0, PI / 4), () => caixa('pano', 0, 0, 0, .3, .1, .02, 0xd9b27a)); };
  const braseiro = (x, z, y = 0) => { cilindro('metal', x, y + .5, z, .1, .3, 1, 0x3b3c46, 8); cilindro('metal', x, y + 1.1, z, .48, .26, .34, 0x4a4c58, 10); for (let i = 0; i < 6; i++) por('brasaViva', new T.DodecahedronGeometry(.14), TR(x + S(i) * .24, y + 1.27, z + K(i) * .24), 0xffa050); for (const [a, h, c] of [[0, .85, 0xd84a08], [.14, .6, 0xe8780c], [-.15, .55, 0xe8780c], [.02, .5, 0xf6b43c]]) por('fogo', new T.ConeGeometry(.2 - h * .06, h, 7), TR(x + a, y + 1.25 + h / 2, z + (h < .52 ? .12 : 0)), c); clarao(x, y + 1.7, z + .3, 'quente', 4.4); };

  // ---------- salão da bigorna ----------
  function bigorna() {
    for (const [r, h] of [[7, .05], [6.1, .1], [5.2, .15]]) { const n = Math.round(r * 5); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI; dentro(TR(m(30) + S(a) * (r - .45), 0, m(32.6) + K(a) * (r - .45), a), () => caixa('pedra', 0, 0, 0, r * 2 * PI / n - .05, h, .86, sorte([0x7b706a, 0x8d8178, 0x6d625e]))); } } por('pedra', new T.CylinderGeometry(4.35, 4.35, .16, 32), TR(m(30), 0, m(32.6)), 0x6f6560);
    em(30, 32.4, 0, () => {
      caixa('pedra', 0, .3, 0, 5.4, .6, 3, ESCURA, { ao: .55 }); caixa('metal', 0, .72, 0, 4.2, .3, 2.5, 0x3e414d); caixa('metal', 0, 1, 0, 3.2, .36, 2, 0x474b58); });
    dentro(TR(m(30), .5, m(32.4)), () => { por('metal', new T.CylinderGeometry(1.7, .95, 1, 4, 1).rotateY(PI / 4), new T.Matrix4().makeScale(1.05, 1, .72).setPosition(0, 1.4, 0), 0x4a4e5c); caixa('metal', 0, 2.25, 0, 5, .72, 1.9, 0x626878); caixa('metal', 0, 2.64, 0, 5.04, .1, 1.94, 0x9aa2b4);
      por('metal', new T.ConeGeometry(.8, 1.9, 14).rotateZ(PI / 2), new T.Matrix4().makeScale(1, .62, 1).setPosition(-3.4, 2.32, 0), 0x747b8c); caixa('metal', 3, 2.36, 0, 1.2, .46, 1.5, 0x525766); // chifre e cauda
      for (let i = 0; i < 9; i++) pau([-1.9 + i * .46, 2.12 + .1 * S(i * 2), .97], [-1.72 + i * .46, 2.4 - .08 * S(i * 3), .97], .06, 0xff7a2a, 'fogo'); // a frase marcada a fogo
      dentro(TR(.4, 2.7, .1, .5), () => { pau([-.2, .3, 0], [2.7, .42, .1], .2, MADEIRA); caixa('metal', -.5, .42, 0, .95, .8, .85, FERRO); for (const s of [1, -1]) caixa('metal', -.5 + s * .5, .42, 0, .1, .88, .93, ACO); }); clarao(-.4, 2.6, 1.3, 'quente', 5);
    });
    for (const s of [1, -1]) { // correntes do Cristal, frias, presas em argolões
      em(30 + s * 5.9, 36.9, 0, () => { caixa('pedra', 0, .35, 0, 1.6, .7, 1.6, ESCURA, { ao: .55 }); caixa('pedra', 0, .85, 0, 1.2, .3, 1.2, CLARA); por('metal', new T.TorusGeometry(.5, .13, 8, 18), TR(0, 1.35, 0, s * .8), ACO); clarao(0, 1.2, .6, 'azul', 3.4); });
      dentro(TR(m(30), 0, m(32.4)).multiply(new T.Matrix4().makeScale(1.7, 1.7, 1.7)), () => { corrente([s * 2, 1.4, .35], [s * 4.4, .75, 3.3], .22); corrente([s * 1.5, 1.7, .6], [s * 2, 1.4, .62], .05); });
    }
    em(30, 25.4, 0, () => { for (const s of [1, -1]) bandeira(s * 6.2, 2.8, -1.35); }); for (const x of [21.5, 38.5]) anao(x, 25.4, 3.4); for (const x of [21.2, 38.8]) em(x, 40, 0, () => { caixa('pedra', 0, .25, 0, 1.3, .5, 1.3, ESCURA); braseiro(0, 0, .5); });
  }

  // ---------- cofre da chave de Valdhar, já arrombado, e a fenda ----------
  function cofre() {
    em(30, 11.6, 0, () => {
      for (let i = 0; i < 3; i++) caixa('pedra', 0, .14 + i * .28, 0, 9.2 - i * .7, .28, 4 - i * .55, [ESCURA, PEDRA, 0x4c4450][i], i ? {} : { ao: .55 }); caixa('metal', 0, .86, 0, 7.5, .05, 2.6, OURO); caixa('pedra', 0, .89, 0, 7.2, .06, 2.35, 0x3f3844);
      for (const s of [1, -1]) { caixa('pedra', s * 3.1, 1.9, -.5, .8, 2.1, .9, PEDRA); caixa('metal', s * 3.1, 3.02, -.5, 1, .16, 1.1, OURO); cristais2(s * 3.1, 3.1, -.5); }
      caixa('metal', 0, 1.75, -.7, 2.6, 1.8, .9, 0x3c3f4c); caixa('liso', 0, 1.75, -.22, 1.9, 1.35, .04, 0x140a1c); for (const [x, y, w, h] of [[0, 2.55, 2.6, .18], [0, .98, 2.6, .18], [-1.2, 1.75, .2, 1.7], [1.2, 1.75, .2, 1.7]]) caixa('metal', x, y, -.22, w, h, .12, OURO); // cofre vazio
      dentro(TR(1.25, 1.75, -.15, -1.9), () => { caixa('metal', -1, 0, 0, 2, 1.5, .16, 0x474b58); por('metal', new T.TorusGeometry(.34, .07, 6, 16), TR(-1, 0, .14), OURO); }); // porta arrancada
      const f = [[-1.1, .94, -.1], [-.5, .94, .35], [-.85, .94, .7], [.1, .94, 1.05], [-.2, .94, 1.3]]; for (let i = 1; i < f.length; i++) pau(f[i - 1], f[i], .15, 0xd8a8ff, 'luzRoxa'); const g = [[-.35, 1, -.24], [.12, 1.45, -.2], [-.2, 1.8, -.2], [.3, 2.35, -.2], [.1, 3.3, -.3]]; for (let i = 1; i < g.length; i++) pau(g[i - 1], g[i], .17 - i * .02, 0xe0b8ff, 'luzRoxa');
      const l = O.mundo(0, 1.7, .6); l.cor = 0xa040ff; window.Cidade.LAMPADAS.push(l); poca(l.x, l.z + .6, 5.4, 0x9a40ff, 1.2);
    });
  }
  const cristais2 = (x, y, z) => { for (let i = 0; i < 4; i++) por('luzRoxa', new T.CylinderGeometry(.02, .12, i ? .45 : .8, 6), TR(x + S(i * 2) * .18 * !!i, y + (i ? .2 : .4), z + K(i * 2) * .18 * !!i, 0, 0, i ? .3 * S(i * 2) : 0), 0xb070ff); };

  // ---------- pátio, oficina e canil ----------
  function guindaste(x, z, lado, carga) { em(x, z, 0, () => { caixa('pedra', 0, .2, 0, 1.9, .4, 1.9, ESCURA, { ao: .55 }); for (const s of [1, -1]) { pau([s * .75, .2, .7], [s * .22, 4, .1], .2); pau([s * .75, .2, -.7], [s * .22, 4, -.1], .2); } for (const y of [1.3, 2.6]) caixa('madeira', 0, y, 0, 1.3 - y * .2, .14, 1.2 - y * .2, MADEIRA); pau([-lado * 1.1, 3.6, 0], [lado * 3.5, 5.1, 0], .3, 0x5a3c26); caixa('metal', -lado * 1, 3.5, 0, .8, .7, .7, FERRO); caixa('metal', lado * 3.3, 5, 0, .4, .4, .44, FERRO); corrente([lado * 3.35, 4.9, 0], [lado * 3.35, 3.5, 0], 0); if (carga) { for (let i = 0; i < 4; i++) caixa('metal', lado * 3.35 + (i % 2 - .5) * .5, 3.05 + Math.floor(i / 2) * .24, 0, .44, .2, .9, sorte([ACO, 0x8c93a4])); caixa('madeira', lado * 3.35, 2.88, 0, 1.3, .1, 1.1, MADEIRA); } else por('metal', new T.TorusGeometry(.26, .08, 6, 12, 4.4), TR(lado * 3.35, 3.2, 0), ACO); }); }
  const lingotes = (x, z, g = 0) => em(x, z, g, () => { caixa('madeira', 0, .08, 0, 1.9, .16, 1.4, MADEIRA); [4, 3, 2].forEach((n, y) => { for (let i = 0; i < n; i++) por('metal', new T.CylinderGeometry(.2, .28, 1.15, 4, 1).rotateY(PI / 4).rotateX(PI / 2), TR((i - (n - 1) / 2) * .44, .32 + y * .3, 0), sorte([ACO, 0x8c93a4, 0x6b7180])); }); });
  function golemDeitado(x, z) { em(x, z, 0, () => { // golem inacabado na mesa de montagem
    caixa('pedra', 0, .35, 0, 5.4, .7, 2.6, ESCURA, { ao: .55 }); caixa('metal', 0, .74, 0, 5, .08, 2.3, FERRO); const C1 = 0xa0755a, C2 = 0x87604a; caixa('metal', 0, 1.2, 0, 1.7, .85, 1.5, C1); cilindro('fogo', 0, 1.66, 0, .28, .28, .08, 0xffa040, 10); por('metal', new T.SphereGeometry(.42, 12, 8), TR(-1.35, 1.2, 0), C2); caixa('metal', -1.35, 1.5, 0, .12, .2, .5, 0x2a1a14); for (const s of [1, -1]) por('metal', new T.SphereGeometry(.45, 10, 8), TR(-.7, 1.2, s * .98), C2); caixa('metal', .25, 1.05, 1, 1.2, .42, .42, C1); por('metal', new T.DodecahedronGeometry(.36), TR(1.05, 1.05, 1), C2); caixa('metal', 1.45, 1.05, -.42, 1.1, .5, .52, C1); caixa('metal', 2.15, 1.1, -.42, .4, .66, .6, C2); }); }
  const engrenagem = (x, y, z, r, rx = PI / 2, cor = OURO) => dentro(TR(x, y, z, 0, rx - PI / 2), () => { por('metal', new T.TorusGeometry(r * .72, r * .16, 6, 18), null, cor); por('metal', new T.TorusGeometry(r * .2, r * .1, 6, 10), null, cor); for (let i = 0; i < 10; i++) { const a = i * PI / 5; dentro(TR(S(a) * r * .92, K(a) * r * .92, 0, 0, 0, -a), () => caixa('metal', 0, 0, 0, r * .24, r * .24, r * .26, cor)); } for (let i = 0; i < 2; i++) dentro(TR(0, 0, 0, 0, 0, i * PI / 2), () => caixa('metal', 0, 0, 0, r * 1.4, r * .14, r * .16, cor)); });
  function bancada(x, z, w, giro) { em(x, z, giro, () => { caixa('madeira', 0, 1, 0, w, .16, 1.5, 0x7d5638); for (const a of [-w / 2 + .2, w / 2 - .2]) for (const s of [1, -1]) caixa('madeira', a, .5, s * .55, .2, 1, .2, MADEIRA); caixa('madeira', 0, .35, 0, w - .3, .1, 1.2, MADEIRA); caixa('tabua', 0, 1.9, -.75, w, 1.7, .1, 0x5a3e2a); engrenagem(-w * .32, 2, -.62, .5); engrenagem(-w * .32 + .78, 2.35, -.62, .34, PI / 2, 0x9a7a3c); engrenagem(w * .3, 1.95, -.62, .42, PI / 2, ACO); por('metal', new T.SphereGeometry(.34, 12, 9), TR(.1, 1.4, .1), OURO); for (const s of [1, -1]) por('fogo', new T.SphereGeometry(.07, 6, 5), TR(.1 + s * .13, 1.45, .4), 0xffc060); caixa('metal', w * .28, 1.16, .2, .9, .16, .3, OURO, { ry: .4 }); engrenagem(-w * .2, 1.14, .3, .28, PI, 0x9a7a3c); caixote2(w * .32, .42); lampiao(w * .46, 1.4, .3, 'quente', false); }); }
  const caixote2 = (x, y) => { caixa('madeira', x, y + .22, 0, .7, .44, .7, 0x6a4a30); engrenagem(x, y + .55, 0, .26, PI * .8); };

  function montar() {
    paredes(); calhas(); grande(); cofre(); bigorna(); for (const z of [23.5, 28.5, 33.5]) fornalha(5.2, z);
    // 1. porta de ferro: vista por dentro, só os batentes, para não tapar quem chega
    for (const x of [26.2, 33.8]) em(x, 58.7, 0, () => { bloco2(0, 1.1, 0, 1.5, 2, 1.1); caixa('pedra', 0, 2.35, 0, 1.8, .3, 1.4, CLARA); caixa('metal', 0, 1.3, .6, 1.1, 1.7, .1, FERRO); braseiro(0, 0, 2.4); }); em(30, 58.75, 0, () => { caixa('metal', 0, .04, 0, 5.2, .08, 1, FERRO); for (let i = 0; i < 7; i++) caixa('metal', -2.2 + i * .73, .1, 0, .12, .05, .9, ACO); });
    caixote(23.8, 49, .9); caixote(24.5, 49.6, .7); barril(23.8, 49.9); caixote(23.8, 49, .6, .9); barril(35.7, 49); barril(36.4, 49.4); lampiaoDePe(36.2, 49.9); for (const s of [1, -1]) em(30 + s * 4.8, 48.1, 0, () => bandeira(0, 2.7, .1));
    // 2. pátio dos golens
    golemDeitado(6.5, 43.2); guindaste(6, 52, 1, true); guindaste(17, 43.5, -1, false); lingotes(18.6, 54.8); vagonete(6.5, 54.9, .1, 'carvao'); em(12, 41, 0, () => { for (const x of [-3.6, 6.2]) bandeira(x, 2.7, .1); });
    // 3. oficina dos autômatos
    bancada(43, 42.2, 5.6, 0); bancada(55.2, 47.6, 4.6, -PI / 2); guindaste(52.5, 43, -1, false); guindaste(43, 53, 1, true); vagonete(54.7, 54.1, -.2, 'ferro'); em(54.2, 41, 0, () => { engrenagem(0, 1.7, .25, 1.1, PI / 2, 0x8a6c38); engrenagem(1.6, 2.2, .22, .7, PI / 2, ACO); });
    trilho([[8, 54.9], [13, 52.6], [19, 51.3], [28, 51.8], [36, 51.2], [42, 51], [48, 52.4], [53.4, 54.1]]);
    // 6. canil de metal
    jaula(46.4, 22.7, 3.5, 2.4, 2.1); jaula(55.5, 22.7, 3.5, 2.4, 2.1); jaula(45, 28.9, 2.3, 3.5, 2); for (const [x, z] of [[46.4, 22.7], [45, 28.9]]) em(x, z, 0, () => { por('metal', new T.TorusGeometry(.4, .09, 6, 14).rotateX(PI / 2), TR(.3, .3, .2), OURO); for (let i = 0; i < 4; i++) pau([rnd(-.8, .8), .25, rnd(-.6, .6)], [rnd(-.8, .8), .3, rnd(-.6, .6)], .1, sorte([ACO, 0xa8987a]), 'metal'); });
    // 7. grande fornalha
    lingotes(42.2, 16.5); caixote(16.9, 16.2, .8); barril(17, 17); for (const x of [18, 42]) em(x, 3, 0, () => bandeira(0, 2.7, .1));
    // passagens fechadas, escoras de madeira nas portas e fuligem pelo chão
    escora(4.7, 10, PI / 2, 4.4, 3, { boca: true }); escombros(4.4, 10, .4, 1.6, 7); for (const [x, z, w] of [[30, 41.2, 5], [12, 36.6, 5], [48, 36.6, 5], [30, 18.2, 5], [51, 13.2, 5]]) escora(x, z, 0, w, 3.4, { tipo: 'quente', fundo: 1 });
    for (let i = 0, n = 0; i < 900 && n < 120; i++) { const x = rnd(3, 57), z = rnd(3, 58); if (!(marca(x, z) & 2) || [[.8, 0], [-.8, 0], [0, -.8]].every(([a, b]) => marca(x + a, z + b) & 2)) continue; n++; pedra(x, z, rnd(.06, .16)); }
    window.Natureza.noChao(m(34.7), m(55.1), () => window.Marcos.portal(m(34.7), m(55.1))); window.Cidade.PORTAL.y = 0;
  }
  const lampiaoDePe = (x, z) => M.poste(x, z, 'quente', 2.2, -1);
  function aoMontar(cidade) { const P = window.Natureza.placa; P(cidade, m(24.6), m(56), 'Mina de Ferro'); P(cidade, m(6.6), m(8.5), 'Pântano · em breve'); }
})();
