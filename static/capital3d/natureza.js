// Natureza das regiões fora da Capital: pinturas, pinheiros, flores e cogumelos, sempre apoiados no relevo (terreno.js).
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, caixa, cilindro, bola, por, malha, suave, ruido, MAT } = O;
  const altura = (x, z) => window.Terreno.altura(x, z), PINHO = [0x5fb062, 0x4d9d58, 0x74bd66];
  const noChao = (x, z, fn) => dentro(TR(0, altura(x, z), 0), fn);

  // ---------- pinturas próprias ----------
  function criarPinturas() {
    const palha = O.textura(512, (u, v) => {
      const l = Math.floor(v * 3), f = v * 3 - l, a = ruido(u, v, 120, 5, 1), b = ruido(u, v, 46, 3, 2), c = ruido(u, v, 9, 9, 3), ponta = suave(1, .86, f + .16 * a), w = (.6 + .42 * a) * (.74 + .3 * b) * (.86 + .2 * c) * (.62 + .38 * ponta) * (.8 + .25 * f);
      return [w * 1.2, w * .86, w * .36, a * .7 + b * .4 + ponta * .4];
    }, 4);
    MAT.palha = O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .95, side: T.DoubleSide }, palha)));
    MAT.piso = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, map: MAT.madeira.map, normalMap: MAT.madeira.normalMap }), { recorte: false });
    MAT.roxo = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: new T.Color(0x8a2cff).convertSRGBToLinear(), emissiveIntensity: 1.9 }));
    const ramo = O.tela(256, (g, n) => { // um galho de pinheiro visto de cima: a ponta fica no alto da pintura
      for (let i = 0; i < 520; i++) {
        const y = Math.sqrt(rnd()) * .94 + .03, larg = Math.pow(Math.sin(Math.PI * Math.min(1, y * .62 + .02)), .8) * .47, x = .5 + rnd(-1, 1) * larg, l = Math.floor(rnd(95, 200) + 55 * y), a = (x - .5) * 1.5 + rnd(-.22, .22), c = rnd(.06, .12) * n;
        g.strokeStyle = `rgb(${l},${l},${Math.floor(l * .9)})`; g.lineWidth = rnd(2.4, 5); g.lineCap = 'round'; g.beginPath(); g.moveTo(x * n, y * n); g.lineTo(x * n + Math.sin(a) * c, y * n + Math.cos(a) * c); g.stroke();
      }
    });
    MAT.ramo = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, map: ramo, alphaTest: .4, side: T.DoubleSide, roughness: .85 }), { vento: .03, semVirar: true }); MAT.ramo.sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: ramo, alphaTest: .4 });
  }

  // ---------- plantas ----------
  function pinheiro(x, z, h, colide = true, cores = PINHO) {
    noChao(x, z, () => dentro(TR(x, -.1, z, rnd(0, 6)), () => {
      const R = h * .29, andares = h > 6 ? 8 : 6, cor = O.corLin(cores[Math.floor(rnd(0, cores.length))]); cilindro('madeira', 0, h * .13, 0, h * .03, h * .052, h * .28, 0x8a5a38, 8, { ao: .6 });
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; caixa('madeira', Math.sin(a) * h * .05, .1, Math.cos(a) * h * .05, h * .03, .16, h * .09, 0x7a4e30, { ry: a, rx: .3 }); }
      const p = [], n = [], u = [], c = [], ix = [];
      for (let k = 0; k < andares; k++) {
        const t = k / andares, r = R * Math.pow(1 - t, .85) + h * .03, y = h * (.2 + .74 * t), cai = h * (.13 - .05 * t), q = k > andares - 3 ? 6 : 8, giro = rnd(0, 6), l = r * 1.02 * 6.283 / q * .62;
        por('liso', new T.ConeGeometry(r * .62, h * .24, 6, 1, true), TR(0, y + h * .07, 0, giro), 0x1f4a30);
        for (let i = 0; i < q; i++) {
          const a = giro + i / q * 6.283 + rnd(-.1, .1), s = Math.sin(a), o = Math.cos(a), f = r * rnd(.92, 1.1), b = p.length / 3, claro = .72 + .4 * t + rnd(-.07, .07);
          for (const [d, v] of [[.02, 0], [.62, .55], [1, 1]]) for (const e of [-1, 1]) { const w = e * l * (v ? 1 : .5); p.push(s * f * d + o * w, y + h * .16 * (1 - t * .5) - cai * Math.pow(d, 1.5) * 1.5 - Math.abs(e) * v * .04, o * f * d - s * w); n.push(s * .7 + o * e * .25, .75, o * .7 - s * e * .25); u.push((e + 1) / 2, v); const L = claro * (.45 + .62 * d); c.push(cor.r * L, cor.g * L, cor.b * L); }
          ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5);
        }
      }
      por('ramo', malha(p, n, u, c, ix));
    }));
    if (colide) C.REDONDOS.push([x, z, h * .055 + .1]);
  }
  const arvore = (x, z, s, cores) => noChao(x, z, () => C.arvore(x, z, s, cores));
  // no mapa há troncos dentro do rio ou em cima da estrada: ficam na beira
  function arredar(x, z) { for (let i = 0; i < 24; i++) { const a = window.Terreno.molhada(x, z) + 1.1, e = .55 - window.Terreno.dEstrada(x, z), f = a > e ? window.Terreno.molhada : (p, q) => -window.Terreno.dEstrada(p, q); if (Math.max(a, e) <= 0) break; const dx = f(x + .3, z) - f(x - .3, z), dz = f(x, z + .3) - f(x, z - .3), d = Math.hypot(dx, dz) || 1; x -= dx / d * .3; z -= dz / d * .3; } return [x, z]; }
  // só a parte que se vê de cima: 17 triângulos em vez de 84 por flor (há centenas por mapa e a placa do celular sente)
  const petalas = new T.BufferGeometry(); { const p = [], n = [], ix = []; for (let k = 0; k < 5; k++) { const a = k * 1.257, s = Math.sin(a), c = Math.cos(a); for (const [l, r] of [[-1, .025], [1, .025], [1, .085], [-1, .085]]) { p.push(s * r + c * .03 * l, .012 + (r > .05 ? .02 : 0), c * r - s * .03 * l); n.push(0, 1, 0); } const o = k * 4; ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } petalas.setAttribute('position', new T.Float32BufferAttribute(p, 3)); petalas.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); petalas.setIndex(ix); }
  const miolo = new T.ConeGeometry(.035, .035, 4, 1, true);
  function flor(x, z, cor) { const y = altura(x, z), h = rnd(.16, .3); for (let k = 0; k < 14; k++) rnd(); /* sorteios da flor antiga: sem eles o enfeite do mapa muda de lugar */ por('liso', new T.ConeGeometry(.02, h, 3, 1, true), TR(x, y + h / 2, z), 0x5f8a35); por('liso', petalas, TR(x, y + h, z), cor); por('liso', miolo, TR(x, y + h + .028, z), 0xf6c33a); }
  function cogumelo(x, z, s, cor = 0xd8342c) { cilindro('liso', x, .13 * s, z, .05 * s, .07 * s, .26 * s, 0xf3ead6, 7); por('liso', new T.SphereGeometry(.16 * s, 9, 5, 0, 6.3, 0, 1.6), TR(x, .24 * s, z), 0xd8342c); for (let k = 0; k < 4; k++) bola('liso', x + Math.sin(k * 1.6) * .1 * s, .33 * s, z + Math.cos(k * 1.6) * .1 * s, .025, 0xffffff); }

  // galho ou raiz: um tubo que afina, passando pelos pontos dados
  function galho(pontos, r0, r1, cor, mat = 'madeira', lados = 6) {
    const c = new T.CatmullRomCurve3(pontos.map(p => new T.Vector3(...p))), n = Math.max(3, pontos.length * 2), F = c.computeFrenetFrames(n), L = c.getLength(), p = [], no = [], u = [], ix = [], v = new T.Vector3();
    for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), r = r0 + (r1 - r0) * i / n; for (let k = 0; k <= lados; k++) { const a = k / lados * 6.2832; v.copy(F.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)); p.push(q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); no.push(v.x, v.y, v.z); u.push(k / lados, i / n * L * .5); if (i < n && k < lados) { const b = i * (lados + 1) + k; ix.push(b, b + 1, b + lados + 1, b + 1, b + lados + 2, b + lados + 1); } } }
    por(mat, malha(p, no, u, null, ix), null, cor);
  }

  // tábua com o nome do lugar, presa em dois paus; o texto fica numa malha própria. Chamar em Mundo.montar.
  function placa(grupo, x, z, texto, giro = 0) {
    const q = document.createElement('canvas'); q.width = 512; q.height = 128; const g = q.getContext('2d'); g.fillStyle = '#4a3524'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#32231a'; g.lineWidth = 4; for (const y of [42, 86]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + 3); g.stroke(); }
    let t = 62; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e6d5a4'; do g.font = `bold ${--t}px Georgia, serif`; while (g.measureText(texto).width > 470); g.fillText(texto, 256, 66);
    const tx = new T.CanvasTexture(q); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; const y = altura(x, z), o = new T.Mesh(new T.PlaneGeometry(2.6, .65), new T.MeshLambertMaterial({ map: tx, emissive: 0x2a2a2a, emissiveMap: tx })); o.position.set(x + Math.sin(giro) * .09, y + 1.5, z + Math.cos(giro) * .09); o.rotation.y = giro; grupo.add(o);
    dentro(TR(x, y, z, giro), () => { for (const s of [1, -1]) cilindro('madeira', s * 1.05, .85, -.06, .08, .1, 2, 0x4a3726, 7, { rz: s * .04 }); caixa('madeira', 0, 1.5, 0, 2.75, .78, .1, 0x5b4330); }); C.REDONDOS.push([x + Math.cos(giro) * 1.05, z - Math.sin(giro) * 1.05, .2], [x - Math.cos(giro) * 1.05, z + Math.sin(giro) * 1.05, .2]);
  }

  function criarPas(eixo, escala = 1) { // pás de moinho: malha à parte, para girar
    for (let i = 0; i < 4; i++) dentro(TR(0, 0, 0, 0, 0, i * Math.PI / 2 + .6), () => {
      caixa('madeira', 0, 2.5, 0, .2, 5, .18, 0x7a4c2a); caixa('pano', .52, 3.1, -.03, .82, 3.3, .03, 0xf1e4c8);
      for (const x of [.1, .96]) caixa('madeira', x, 3.1, .03, .1, 3.45, .1, 0x8a5a34); for (let k = 0; k < 4; k++) caixa('madeira', .52, 1.42 + k * 1.13, .04, .95, .1, .1, 0x8a5a34); for (let k = 0; k < 3; k++) caixa('madeira', .52, 1.98 + k * 1.13, .05, 1.38, .06, .05, 0x9a6a40, { rz: .92 });
    });
    por('madeira', new T.CylinderGeometry(.42, .42, .5, 12).rotateX(1.571), null, 0x6b4326); por('metal', new T.CylinderGeometry(.2, .26, .62, 10).rotateX(1.571), null, 0x4a4a50);
    const pas = new T.Group(); O.fechar(pas); pas.position.copy(eixo); pas.scale.setScalar(escala); pas.children.forEach(o => { o.castShadow = false; }); return pas; // giram sempre: sombra parada no chão ficaria errada
  }

  // fecha tudo o que não é chão: junta as casas de 16 px em retângulos. anda recebe blocos.
  function fecharFora(anda) {
    const m = b => (b - 30) * 1.3;
    const fechada = (i, j) => !anda((i + .5) / 2, (j + .5) / 2), usada = new Uint8Array(120 * 120); for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) { if (usada[j * 120 + i] || !fechada(i, j)) continue; let w = 1, h = 1; while (i + w < 120 && fechada(i + w, j) && !usada[j * 120 + i + w]) w++; for (; j + h < 120; h++) { let ok = true; for (let k = i; k < i + w; k++) if (!fechada(k, j + h) || usada[(j + h) * 120 + k]) { ok = false; break; } if (!ok) break; } for (let a = 0; a < h; a++) usada.fill(1, (j + a) * 120 + i, (j + a) * 120 + i + w); C.SOLIDOS.push([m(i / 2), m(j / 2), m((i + w) / 2), m((j + h) / 2)]); }
  }

  window.Natureza = { fecharFora, galho, criarPas, criarPinturas, noChao, pinheiro, arvore, arredar, flor, cogumelo, placa };
})();
