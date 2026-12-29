// A Pedreira de Granito: patamares com paredões de basalto, veios ocres, quatro escadarias, entulho e pinheiros,
// nos lugares e alturas de static/regions/pedreira_granito.tmj (números em pedreira_dados.js).
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, caixa, por, malha, corLin, suave, ruido, MAT } = O, { pinheiro, noChao, flor } = window.Natureza;
  const D = window.PEDREIRA, N = 120, CASA = .65, m = b => (b - 30) * 1.3, S = Math.sin, K = Math.cos;

  // ---------- dados ----------
  const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), metros = t => { const b = bytes(t), r = new Float32Array(N * N); for (let i = 0; i < r.length; i++) r[i] = (b[i * 2] + b[i * 2 + 1] * 256) / 1000 - 8; return r; };
  const ALTO = metros(D.alto), COLUNA = metros(D.coluna), PISO = bytes(D.piso);
  const casa = (x, z) => Math.min(N - 1, Math.max(0, Math.floor((z + 39) / CASA))) * N + Math.min(N - 1, Math.max(0, Math.floor((x + 39) / CASA))), dentroMapa = (x, z) => Math.abs(x) < 39 && Math.abs(z) < 39;
  const marca = (x, z) => PISO[casa(x, z) * 4 + 3], mato = (x, z) => PISO[casa(x, z) * 4 + 2] / 255;
  const alto = (x, z) => { const u = Math.min(N - 1.001, Math.max(0, (x + 39) / CASA - .5)), v = Math.min(N - 1.001, Math.max(0, (z + 39) / CASA - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (ALTO[k] * (1 - a) + ALTO[k + 1] * a) * (1 - b) + (ALTO[k + N] * (1 - a) + ALTO[k + N + 1] * a) * b; };
  const lisa = PISO.slice(); for (let i = 3; i < lisa.length; i += 4) lisa[i] = 255;
  const piso = new T.DataTexture(lisa, N, N, T.RGBAFormat); piso.magFilter = piso.minFilter = T.LinearFilter; piso.needsUpdate = true;

  const G = window.criarTerreno({
    estradas: [[2.3, [[30, -32], [30, -2]]]], terreiros: [], morros: [], planos: [], serra: [15, 8], malha: 192, neve: 99, piso,
    grama: [.85, 1.15, .6], terra: [.84, .9, 1.02], semMato: (x, z) => dentroMapa(x, z) && ((marca(x, z) & 1) || mato(x, z) < .5),
    // fora do mapa: montanhas ao norte, leste e oeste; ao sul, mata baixa, para não tapar a câmera
    nivel(x, z, fora, serra, estrada) { const f = Math.max(Math.abs(x), -z) - 39, h = alto(x, z) + .12 * (ruido((x + 80) / 160, (z + 80) / 160, 40, 40, 4) - .5); return f > 0 ? h + suave(0, 22, f) * serra * (z > 20 ? suave(48, 20, z) : 1) * suave(1.5, 12, estrada) : h; }
  });

  function criarPinturas() {
    window.Natureza.criarPinturas();
    const b = O.textura(512, (u, v) => { // face de basalto: planos quebrados, lascas e frestas na vertical
      const a = ruido(u, v, 10, 5, 31), c = ruido(u, v, 20, 10, 32), g = ruido(u, v, 110, 70, 33), l = Math.floor((a * .7 + c * .3) * 7) / 7, r = ruido(u, v, 22, 12, 34), f = suave(.2, .36, r), w = (.42 + .62 * l + .14 * c + .16 * g) * (.87 + .13 * f); return [w * 1.01, w, w * 1.02, l * 1.1 + c * .25 + f * .3 + g * .12];
    }, 4);
    MAT.basalto = O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .92 }, b)));
  }

  // ---------- basalto: colunas de seis lados encostadas; cada face só desce até a vizinha ----------
  function basalto() {
    const R = .5, PX = R * Math.sqrt(3), PZ = R * 1.5, nx = Math.ceil(78 / PX) + 1, nz = Math.ceil(78 / PZ) + 1, topo = new Float32Array(nx * nz).fill(-99), pos = (i, j) => [-39 + (i + (j & 1) * .5) * PX, -39 + j * PZ];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = pos(i, j); if (!dentroMapa(x, z) || !(marca(x, z) & 1)) continue; const grupo = O.hash(i >> 1, j >> 1, 41); topo[j * nx + i] = COLUNA[casa(x, z)] + ((marca(x, z) & 4) ? rnd(-.12, .12) : (grupo - .35) * .9 + rnd(-.12, .2)); }
    const cinzas = [0x7c7c82, 0x6c6d74, 0x89888c, 0x626369].map(corLin), OCRE = corLin(0xc47a1c), LIMO = corLin(0x6f9440), cor = new T.Color(), lotes = {};
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const y = topo[j * nx + i]; if (y < -90) continue; const [x, z] = pos(i, j), k = casa(x, z), lote = Math.floor((x + 39) / 20) + Math.floor((z + 39) / 20) * 9, L = lotes[lote] || (lotes[lote] = { p: [], n: [], u: [], c: [], i: [] });
      const base = cinzas[Math.floor(rnd(0, 4))], veio = suave(.18, .5, PISO[k * 4 + 1] / 255 + rnd(-.08, .08)), verde = Math.min(.85, mato(x, z) * 1.6) * (rnd() < .75 ? 1 : 0), r = R * 1.02, q = r * .8, chanfro = .09, uv = rnd(0, 5), b0 = L.p.length / 3, impar = j & 1;
      const pinta = (l, o, g) => { cor.copy(base).lerp(OCRE, o * .85).lerp(LIMO, g); L.c.push(cor.r * l, cor.g * l, cor.b * l); };
      let v = b0; const viz = [[i + impar, j + 1], [i + 1, j], [i + impar, j - 1], [i + impar - 1, j - 1], [i - 1, j], [i + impar - 1, j + 1]]; // na ordem das faces, a partir do sul
      for (let f = 0; f < 6; f++) {
        const a0 = f * 1.0472, a1 = a0 + 1.0472, am = a0 + .5236, [vi, vj] = viz[f], t = vi >= 0 && vj >= 0 && vi < nx && vj < nz ? topo[vj * nx + vi] : -99, fundo = Math.max(t - .25, Math.min(alto(x + S(am) * .9, z + K(am) * .9), ALTO[k]) - .7);
        L.p.push(x + S(a0) * q, y, z + K(a0) * q, x + S(a1) * q, y, z + K(a1) * q, x + S(a0) * r, y - chanfro, z + K(a0) * r, x + S(a1) * r, y - chanfro, z + K(a1) * r); for (const n of [0, 0, 1, 1]) L.n.push(S(am) * .7, .72, K(am) * .7); L.u.push(uv, y, uv + .3, y, uv, y - .2, uv + .3, y - .2); pinta(1.25, veio * .4, verde); pinta(1.25, veio * .4, verde); pinta(1.12, veio, verde * .6); pinta(1.12, veio, verde * .6); L.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4;
        if (fundo < y - chanfro) { const h = y - fundo, e = .6 - Math.min(.38, h * .1); L.p.push(x + S(a0) * r, y - chanfro, z + K(a0) * r, x + S(a1) * r, y - chanfro, z + K(a1) * r, x + S(a0) * r, fundo, z + K(a0) * r, x + S(a1) * r, fundo, z + K(a1) * r); for (let n = 0; n < 4; n++) L.n.push(S(am), 0, K(am)); const U = uv + f * .27; L.u.push(U, y * .3, U + .24, y * .3, U, fundo * .3, U + .24, fundo * .3); pinta(.72, veio, verde * .25); pinta(.72, veio, verde * .25); pinta(e, veio, 0); pinta(e, veio, 0); L.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4; }
      }
      L.p.push(x, y + .02, z); L.n.push(0, 1, 0); L.u.push(uv, y); pinta(1.2, veio * .3, verde); const c = v++;
      for (let f = 0; f < 6; f++) { L.p.push(x + S(f * 1.0472) * q, y, z + K(f * 1.0472) * q); L.n.push(0, 1, 0); L.u.push(uv + S(f * 1.0472) * .3, y + K(f * 1.0472) * .3); pinta(1.15, veio * .3, verde); } for (let f = 0; f < 6; f++) L.i.push(c, c + 1 + f, c + 1 + (f + 1) % 6); v += 6;
    }
    // cada lote fica centrado no próprio quarteirão, para a placa pular o que a câmera não vê
    for (const L of Object.values(lotes)) { let a = 0, b = 0; const n = L.p.length / 3; for (let i = 0; i < n; i++) { a += L.p[i * 3] / n; b += L.p[i * 3 + 2] / n; } for (let i = 0; i < n; i++) { L.p[i * 3] -= a; L.p[i * 3 + 2] -= b; } por('basalto', malha(L.p, L.n, L.u, L.c, L.i), TR(a, 0, b)); }
  }

  // ---------- escadarias: degraus de pedra com piso de terra entre as muretas ----------
  function escada(x0, x1, z0, z1) { const n = Math.round((z1 - z0) * 1.7), x = m((x0 + x1) / 2), l = m(x1) - m(x0) - .05, p = (m(z1) - m(z0)) / n; for (let i = 0; i < n; i++) { const z = m(z0) + (i + .5) * p, y = alto(x, z); if (Math.abs(alto(x, z - .8) - alto(x, z + .8)) < .25) continue; caixa('basalto', x, y - .27, z, l, .62, p * 1.02, [0x6a625c, 0x5c5651][i % 2]); caixa('reboco', x, y + .045, z - p * .08, l - .1, .03, p * .8, 0xa07c50); } }

  const pedra = (x, z, r, cor) => { noChao(x, z, () => por('basalto', new T.DodecahedronGeometry(r), TR(x, r * .42, z, rnd(0, 6), rnd(-.5, .5)).multiply(new T.Matrix4().makeScale(1.15, .85, 1)), cor || [0x85858a, 0x707177, 0x97969a][Math.floor(rnd(0, 3))])); if (r > .36 && marca(x, z) & 2) C.REDONDOS.push([x, z, r * .95]); };
  // entulho dos cantos, como no desenho: [x, z, meia largura, meia altura, pedras]
  const MONTES = [[16, 11.8, 2, .8, 22], [8.6, 25.4, 2.6, .7, 24], [24.6, 32.6, 2.2, 1, 20], [34.4, 27.3, 1.6, .7, 16], [28.3, 27.6, 1.2, .7, 10], [26, 38.9, 2.6, .8, 22], [24, 48.8, 1.8, 1, 18], [42.5, 47.3, 2, 1, 20], [34.6, 17.6, 2.2, .5, 16], [5.4, 37.4, .9, 1.3, 12], [50.2, 48.6, .8, 2, 16], [53, 38.2, 1, 1.2, 14], [43.2, 41, 1.6, .7, 12], [41.6, 32.6, 1.4, .8, 10], [34, 51.2, 1.4, .8, 12], [47.6, 9.6, 1.6, .6, 10], [33.5, 7.6, 1, .6, 9], [27, 8, .9, .7, 8], [27.6, 18, 1.4, .5, 10]];
  function entulho() {
    for (const [x, z, a, b, n] of MONTES) for (let i = 0; i < n; i++) { const t = rnd(0, 6.283), r = Math.sqrt(rnd()), X = m(x + S(t) * a * r), Z = m(z + K(t) * b * r); if (marca(X, Z) & 1) continue; pedra(X, Z, rnd(.14, .34) + (i % 7 ? 0 : .2)); }
    for (let i = 0; i < D.pedras.length; i += 3) pedra(m(D.pedras[i]), m(D.pedras[i + 1]), Math.min(.95, .3 + D.pedras[i + 2] * .045));
    for (let i = 0, k = 0; i < 9000 && k < 620; i++) { // lascas soltas no pé dos paredões
      const x = rnd(-38, 38), z = rnd(-38, 38); if (!(marca(x, z) & 2)) continue; const y = alto(x, z); let pe = false; for (const [a, b] of [[0, -1.1], [1.1, 0], [-1.1, 0], [0, 1.1]]) if (marca(x + a, z + b) & 1 && COLUNA[casa(x + a, z + b)] > y + .9) pe = true; if (!pe) continue; k++; pedra(x, z, rnd(.07, .24));
    }
    for (const [x, z] of [[33.2, 20.7], [34.7, 20], [36.1, 20.8], [52.2, 8.2], [26.8, 56.4], [28.6, 56.9], [30.4, 56.8], [32.2, 56.4]]) pedra(m(x), m(z), rnd(.4, .7)); // a estrada do sul acaba nas pedras
  }

  function mata() {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = m(35 + i * .72 + (j % 2) * .2), z = m(6 + j * .62); if (!(marca(x, z) & 1)) caixa('pedra', x, alto(x, z) + .02, z, .86, .12, .74, [0xb9ad98, 0xa79c89, 0xc4b8a2][(i + j) % 3], { ry: rnd(-.05, .05) }); } // calçada da trilha leste
    const postos = [], longe = (x, z, d) => postos.every(q => Math.hypot(q[0] - x, q[1] - z) > d);
    for (let i = 0; i < 6000 && postos.length < 135; i++) { const x = rnd(-38.6, 38.6), z = rnd(-38.6, 38.6), k = marca(x, z); if (k & 1 || mato(x, z) < .6 || k & 2 && rnd() < .8 || !longe(x, z, 1.7)) continue; postos.push([x, z]); if (postos.length % 3) pinheiro(x, z, z > 24 ? rnd(1.6, 2.6) : rnd(2.4, 4.4), !!(k & 2)); else noChao(x, z, () => C.arbusto(x, z, rnd(.6, 1), [0x6f9440, 0x587f36, 0x88a84a])); }
    for (let i = 0, k = 0; i < 700 && k < 70; i++) { const x = rnd(-38, 38), z = rnd(-38, 38); if (!(marca(x, z) & 1) || mato(x, z) < .25) continue; k++; const y = COLUNA[casa(x, z)]; O.dentro(TR(0, y - .1, 0), () => C.arbusto(x, z, rnd(.35, .6), [0x7ba043, 0x5f8a35, 0x91ad4c])); } // tufos nascidos na rocha
    for (let i = 0, k = 0; i < 2500 && k < 120; i++) { const x = rnd(-60, 60), z = rnd(-58, 54), f = Math.max(Math.abs(x), Math.abs(z)); if (f < 40.5 || z > 40 && k % 3 || G.dEstrada(x, z) < 2.4) continue; k++; pinheiro(x, z, z > 38 ? rnd(2.6, 4) : rnd(4, 7), false); }
  }

  C.construir = () => {
    criarPinturas(); G.calcular(); for (let i = 0; i < D.caixas.length; i += 4) { const [x, z, a, b] = D.caixas.slice(i, i + 4); C.SOLIDOS.push([-39 + x * CASA, -39 + z * CASA, -39 + (x + a) * CASA, -39 + (z + b) * CASA]); }
    basalto(); escada(8.7, 11, 15, 20.6); escada(29.6, 31.9, 21, 27.4); escada(53.1, 55.1, 19, 25.8); escada(30.9, 32.9, 43.2, 50); entulho(); mata();
    noChao(m(17.5), m(6.9), () => window.Marcos.portal(m(17.5), m(6.9))); C.PORTAL.y = alto(m(17.5), m(6.9));
  };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = []; window.Marcos.mover = null; window.Salas = {};
  window.Mundo = {
    limites: [m(.8), m(.6), m(59.2), m(56)], inicio: [m(30), m(4)], passo: 5.4, casa: .65, tufos: 5200, capim: [0x86b852, 0x9cbc58, 0x76a045, 0xb0b860], campo: [-42, -41, 42, 42], aves: 0, avesAlto: 14, horas: { noite: { ceu: 0x5b6780, chao: 0x2c2f38 } }, // noite menos azul, para a rocha continuar cinza
    chao: g => G.criarChao(g), montar() {},
    flores: (x, z, i) => { for (let j = 0; j < 3; j++) flor(x + rnd(-.5, .5), z + rnd(-.5, .5), [0xfafafa, 0xb58ad8, 0xf6d86a][Math.floor(i) % 3]); },
    gente: [['borin', m(5), m(19)]], nomes: { borin: 'Mestre Bórin' }
  };
})();
