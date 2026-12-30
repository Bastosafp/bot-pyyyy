// Paredões das regiões de pedra: lê o relevo tirado do desenho do mapa (tools/gerar_relevo_*.py) e ergue as colunas de basalto.
window.criarRochedo = function (D) {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, por, malha, corLin, suave, ruido, MAT } = O, N = 120, CASA = .65, S = Math.sin, K = Math.cos;

  // ---------- dados ----------
  const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), metros = t => { const b = bytes(t), r = new Float32Array(N * N); for (let i = 0; i < r.length; i++) r[i] = (b[i * 2] + b[i * 2 + 1] * 256) / 1000 - 8; return r; };
  const ALTO = metros(D.alto), COLUNA = metros(D.coluna), PISO = bytes(D.piso);
  const casa = (x, z) => Math.min(N - 1, Math.max(0, Math.floor((z + 39) / CASA))) * N + Math.min(N - 1, Math.max(0, Math.floor((x + 39) / CASA))), dentroMapa = (x, z) => Math.abs(x) < 39 && Math.abs(z) < 39;
  const marca = (x, z) => PISO[casa(x, z) * 4 + 3], mato = (x, z) => PISO[casa(x, z) * 4 + 2] / 255;
  const alto = (x, z) => { const u = Math.min(N - 1.001, Math.max(0, (x + 39) / CASA - .5)), v = Math.min(N - 1.001, Math.max(0, (z + 39) / CASA - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (ALTO[k] * (1 - a) + ALTO[k + 1] * a) * (1 - b) + (ALTO[k + N] * (1 - a) + ALTO[k + N + 1] * a) * b; };
  const lisa = PISO.slice(); for (let i = 3; i < lisa.length; i += 4) lisa[i] = 255;
  const piso = new T.DataTexture(lisa, N, N, T.RGBAFormat); piso.magFilter = piso.minFilter = T.LinearFilter; piso.needsUpdate = true;

  function pintura() {
    const b = O.textura(512, (u, v) => { // face de basalto: planos quebrados, lascas e frestas na vertical
      const a = ruido(u, v, 10, 5, 31), c = ruido(u, v, 20, 10, 32), g = ruido(u, v, 110, 70, 33), l = Math.floor((a * .7 + c * .3) * 7) / 7, r = ruido(u, v, 22, 12, 34), f = suave(.2, .36, r), w = (.42 + .62 * l + .14 * c + .16 * g) * (.87 + .13 * f); return [w * 1.01, w, w * 1.02, l * 1.1 + c * .25 + f * .3 + g * .12];
    }, 4);
    MAT.basalto = O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .92 }, b)));
  }

  // ---------- basalto: colunas de seis lados encostadas; cada face só desce até a vizinha ----------
  function basalto({ cinzas = [0x7c7c82, 0x6c6d74, 0x89888c, 0x626369], neve = 99 } = {}) { // neve: altura em que o topo fica branco
    const R = .5, PX = R * Math.sqrt(3), PZ = R * 1.5, nx = Math.ceil(78 / PX) + 1, nz = Math.ceil(78 / PZ) + 1, topo = new Float32Array(nx * nz).fill(-99), pos = (i, j) => [-39 + (i + (j & 1) * .5) * PX, -39 + j * PZ];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = pos(i, j); if (!dentroMapa(x, z) || !(marca(x, z) & 1)) continue; const grupo = O.hash(i >> 1, j >> 1, 41); topo[j * nx + i] = COLUNA[casa(x, z)] + ((marca(x, z) & 4) ? rnd(-.12, .12) : (grupo - .35) * .9 + rnd(-.12, .2)); }
    const tons = cinzas.map(corLin), NEVE = corLin(0xeef4ff), OCRE = corLin(0xc47a1c), LIMO = corLin(0x6f9440), cor = new T.Color(), lotes = {};
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const y = topo[j * nx + i]; if (y < -90) continue; const [x, z] = pos(i, j), k = casa(x, z), lote = Math.floor((x + 39) / 20) + Math.floor((z + 39) / 20) * 9, L = lotes[lote] || (lotes[lote] = { p: [], n: [], u: [], c: [], i: [] });
      const base = tons[Math.floor(rnd(0, 4))], veio = suave(.18, .5, PISO[k * 4 + 1] / 255 + rnd(-.08, .08)), verde = y > neve + 1 ? 0 : Math.min(.85, mato(x, z) * 1.6) * (rnd() < .75 ? 1 : 0), r = R * 1.02, q = r * .8, chanfro = .09, uv = rnd(0, 5), b0 = L.p.length / 3, impar = j & 1;
      const branco = y > neve && rnd() < suave(0, 3, y - neve) * .85 ? 1 : 0, pinta = (l, o, g, topo = 0) => { cor.copy(base).lerp(OCRE, o * .85).lerp(branco ? NEVE : LIMO, branco ? topo : g); L.c.push(cor.r * l, cor.g * l, cor.b * l); };
      let v = b0; const viz = [[i + impar, j + 1], [i + 1, j], [i + impar, j - 1], [i + impar - 1, j - 1], [i - 1, j], [i + impar - 1, j + 1]]; // na ordem das faces, a partir do sul
      for (let f = 0; f < 6; f++) {
        const a0 = f * 1.0472, a1 = a0 + 1.0472, am = a0 + .5236, [vi, vj] = viz[f], t = vi >= 0 && vj >= 0 && vi < nx && vj < nz ? topo[vj * nx + vi] : -99, fundo = Math.max(t - .25, Math.min(alto(x + S(am) * .9, z + K(am) * .9), ALTO[k]) - .7);
        L.p.push(x + S(a0) * q, y, z + K(a0) * q, x + S(a1) * q, y, z + K(a1) * q, x + S(a0) * r, y - chanfro, z + K(a0) * r, x + S(a1) * r, y - chanfro, z + K(a1) * r); for (const n of [0, 0, 1, 1]) L.n.push(S(am) * .7, .72, K(am) * .7); L.u.push(uv, y, uv + .3, y, uv, y - .2, uv + .3, y - .2); pinta(1.25, veio * .4, verde, 1); pinta(1.25, veio * .4, verde, 1); pinta(1.12, veio, verde * .6, .8); pinta(1.12, veio, verde * .6, .8); L.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4;
        if (fundo < y - chanfro) { const h = y - fundo, e = .6 - Math.min(.38, h * .1); L.p.push(x + S(a0) * r, y - chanfro, z + K(a0) * r, x + S(a1) * r, y - chanfro, z + K(a1) * r, x + S(a0) * r, fundo, z + K(a0) * r, x + S(a1) * r, fundo, z + K(a1) * r); for (let n = 0; n < 4; n++) L.n.push(S(am), 0, K(am)); const U = uv + f * .27; L.u.push(U, y * .3, U + .24, y * .3, U, fundo * .3, U + .24, fundo * .3); pinta(.72, veio, verde * .25); pinta(.72, veio, verde * .25); pinta(e, veio, 0); pinta(e, veio, 0); L.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4; }
      }
      L.p.push(x, y + .02, z); L.n.push(0, 1, 0); L.u.push(uv, y); pinta(1.2, veio * .3, verde, 1); const c = v++;
      for (let f = 0; f < 6; f++) { L.p.push(x + S(f * 1.0472) * q, y, z + K(f * 1.0472) * q); L.n.push(0, 1, 0); L.u.push(uv + S(f * 1.0472) * .3, y + K(f * 1.0472) * .3); pinta(1.15, veio * .3, verde, 1); } for (let f = 0; f < 6; f++) L.i.push(c, c + 1 + f, c + 1 + (f + 1) % 6); v += 6;
    }
    // cada lote fica centrado no próprio quarteirão, para a placa pular o que a câmera não vê
    for (const L of Object.values(lotes)) { let a = 0, b = 0; const n = L.p.length / 3; for (let i = 0; i < n; i++) { a += L.p[i * 3] / n; b += L.p[i * 3 + 2] / n; } for (let i = 0; i < n; i++) { L.p[i * 3] -= a; L.p[i * 3 + 2] -= b; } por('basalto', malha(L.p, L.n, L.u, L.c, L.i), TR(a, 0, b)); }
  }

  return { alto, casa, dentroMapa, marca, mato, piso, pintura, basalto, ALTO, COLUNA };
};
