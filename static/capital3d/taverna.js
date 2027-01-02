// Interiores: toda sala tem 16 x 11 e é vista de frente, sem a parede da rua para a câmera enxergar. Aqui ficam a casca, as peças comuns e a taverna.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, viga, por, malha, folhagem, MAT } = O;
  let X = 8, Z = 5.5; const H = 4.4, VIGA = 0x6b4527, CLARA = 0xa87848, PEDRA = 0xb8aa94;
  let solidos, redondos, velas, fogo, luzes;
  const PEDRAS = { baixo: ['pedra', 0xa89a84], alto: ['reboco', 0xe2cda6], viga: VIGA };

  // superfície dividida em pedaços: no modo leve a luz é calculada nos cantos, e sem isso a parede não clareia perto do fogo
  function painel(mat, x, y, w, h, hex, esc) {
    const g = new T.PlaneGeometry(w, h, Math.max(1, Math.round(w / .8)), Math.max(1, Math.round(h / .8))), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * esc, uv.getY(i) * h * esc);
    por(mat, g, TR(x, y + h / 2, 0), hex);
  }
  function parede(L, e) {
    const VIGA = e.viga, esc = { pedra: .42, tijolo: .5, reboco: .28, tabua: .5, cantaria: .3 }; painel(e.baixo[0], 0, 0, L, 1.2, e.baixo[1], esc[e.baixo[0]]); painel(e.alto[0], 0, 1.2, L, H - 1.2, e.alto[1], esc[e.alto[0]]);
    if (e.liso) return; // parede de pedra, sem o madeirame das casas
    viga(-L / 2, 1.2, L / 2, 1.2, .06, .2, VIGA); viga(-L / 2, H - .1, L / 2, H - .1, .08, .28, VIGA);
    const n = Math.round(L / 2.6); for (let i = 0; i <= n; i++) caixa('madeira', -L / 2 + i * L / n, H / 2, .06, .24, H, .2, VIGA, { encostada: true });
  }
  function janela(x) {
    dentro(TR(x, 1.75, .04), () => {
      caixa('janelaCeu', 0, .8, .02, 1.3, 1.6, .02, 0xffffff, { vista: true });
      for (const s of [1, -1]) { caixa('madeira', s * .72, .8, .08, .16, 1.9, .2, VIGA); caixa('madeira', 0, .8 + s * .86, .08, 1.6, .16, .22, VIGA); caixa('pano', s * .95, .72, .16, .42, 1.9, .05, 0x74352f); }
      caixa('madeira', 0, .8, .06, .07, 1.6, .06, VIGA); caixa('madeira', 0, .8, .06, 1.3, .07, .06, VIGA); caixa('metal', 0, 1.75, .18, 2.5, .05, .05, 0x3a3633);
      // facho de luz da janela até o assoalho
      por('raio', malha([-.7, 1.5, .1, 0, 1.5, .1, .7, 1.5, .1, -1.1, -1.7, 3.6, 0, -1.7, 3.6, 1.1, -1.7, 3.6], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5]));
    });
  }
  function vela(x, y, z, h = .2) { cilindro('liso', x, y + h / 2, z, .045, .055, h, 0xf2e6c8, 7); por('lanterna', new T.ConeGeometry(.028, .1, 5), TR(x, y + h + .06, z), 0xffd9a0); velas.push(mundo(x, y + h + .07, z)); }
  function caneca(x, y, z) { cilindro('tabua', x, y + .12, z, .1, .085, .24, 0xb07c48, 9); cilindro('liso', x, y + .245, z, .085, .085, .03, 0xf6edd8, 9); caixa('metal', x + .13, y + .12, z, .05, .15, .03, 0x3a3633); }
  function prato(x, y, z, oque) {
    cilindro('liso', x, y + .02, z, .23, .17, .04, 0xd9cdb8, 12);
    if (oque === 'pao') for (let i = 0; i < 3; i++) por('liso', new T.SphereGeometry(.12, 8, 6), TR(x - .1 + i * .1, y + .1, z + (i % 2) * .07).multiply(new T.Matrix4().makeScale(1, .75, 1.4)), 0xc98a45);
    else if (oque === 'queijo') { por('liso', new T.CylinderGeometry(.17, .17, .12, 10, 1, false, 0, 4.6), TR(x, y + .1, z), 0xf0c24a); }
    else { cilindro('liso', x, y + .09, z, .17, .1, .12, 0x9a6b4a, 12); cilindro('liso', x, y + .145, z, .145, .145, .02, 0xd0743a, 12); }
  }
  function cadeira(x, z, r) {
    dentro(TR(x, 0, z, r), () => {
      caixa('madeira', 0, .55, 0, .56, .08, .54, CLARA); for (const a of [1, -1]) { caixa('madeira', a * .23, .27, .21, .07, .54, .07, VIGA); caixa('madeira', a * .23, .62, -.23, .07, 1.24, .07, VIGA); }
      for (const h of [.85, 1.1]) caixa('madeira', 0, h, -.23, .46, .13, .05, CLARA);
    });
    redondos.push([x, z, .3]);
  }
  function mesa(x, z, itens) {
    cilindro('madeira', x, .92, z, 1.02, .98, .1, CLARA, 18); cilindro('metal', x, .9, z, 1.03, 1.03, .05, 0x3a3633, 18); cilindro('madeira', x, .46, z, .13, .2, .84, VIGA, 8);
    for (const a of [0, 1.57]) caixa('madeira', x, .06, z, 1.1, .12, .16, VIGA, { ry: a }); redondos.push([x, z, 1]);
    vela(x, .97, z); caneca(x + .45, .97, z + .3); caneca(x - .5, .97, z - .25); itens.forEach((q, i) => prato(x + Math.cos(i * 2.2 + .4) * .58, .97, z + Math.sin(i * 2.2 + 2) * .58, q));
  }
  function lustre(x, z) {
    por('metal', new T.TorusGeometry(.85, .05, 6, 24), TR(x, 3.25, z, 0, Math.PI / 2), 0x2f2b28); for (const r of [0, 1.57]) caixa('madeira', x, 3.24, z, 1.7, .07, .09, VIGA, { ry: r });
    cilindro('metal', x, 4.1, z, .025, .025, 1.7, 0x2f2b28, 5); for (let i = 0; i < 6; i++) { const a = i * 1.047; vela(x + Math.cos(a) * .85, 3.28, z + Math.sin(a) * .85, .17); }
    luzes.push(new T.Vector3(x, 2.9, z));
  }

  function lareira(x) {
    dentro(TR(x, 0, -Z), () => {
      caixa('pedra', 0, .08, .95, 3.5, .16, 1.9, 0x8f8372); for (const s of [1, -1]) caixa('pedra', s * 1.2, .95, .55, .75, 1.7, 1.1, PEDRA);
      caixa('pedra', 0, 2.15, .55, 3.15, .7, 1.1, PEDRA); caixa('pedra', 0, 3.45, .42, 2.3, 1.95, .84, 0xa89a84); caixa('pedra', 0, .9, .1, 1.7, 1.6, .1, 0x3a2e28); caixa('madeira', 0, 2.55, .72, 3.6, .22, .9, VIGA);
      for (let i = 0; i < 5; i++) cilindro('madeira', -.35 + i * .17, .3 + (i % 2) * .16, .6 + (i % 3) * .08, .1, .1, 1, 0x4a3020, 7, { rz: Math.PI / 2 + (i - 2) * .16, ry: (i - 2) * .22 });
      caixa('brasa', 0, .2, .6, 1.2, .08, .6, 0xff7a2c); fogo.push(mundo(0, .32, .62)); luzes.push(mundo(0, 1.3, 1.7));
      cilindro('metal', 0, 1.55, .62, .02, .02, .7, 0x2b2927, 5); por('metal', new T.SphereGeometry(.34, 12, 8, 0, 6.283, 1.25, 1.9), TR(0, 1.2, .62), 0x2b2927); cilindro('liso', 0, 1.29, .62, .31, .31, .02, 0xb8642c, 12);
      for (const s of [1, -1]) { caixa('metal', 0, 3.6, .87, .1, 1.7, .03, 0xb9c0c8, { rz: s * .8 }); caixa('metal', s * .5, 3.12, .9, .4, .07, .06, 0xc99a3c, { rz: s * .8 }); } // espadas cruzadas atrás do emblema da casa
      vela(-1.45, 2.66, .85, .26); vela(-1.2, 2.66, .8, .16); vela(1.4, 2.66, .85, .22); cilindro('liso', .8, 2.8, .8, .1, .13, .28, 0x3f6f8f, 9);
      for (let i = 0; i < 7; i++) cilindro('madeira', 2.05 + (i % 3) * .24 - (i > 4 ? -.12 : i > 2 ? -.12 : 0), .14 + Math.floor(i / 3) * .2, .7, .11, .11, .8, 0x6d4a2e, 7, { rx: Math.PI / 2 });
    });
    solidos.push([x - 1.75, -Z, x + 1.75, -Z + 1.9]); solidos.push([x + 1.75, -Z, x + 2.8, -Z + 1.2]);
  }

  function balcao() {
    caixa('tabua', 4.5, .52, -2.2, 5.4, 1.04, .7, 0x96643a, { ao: .7 }); for (let i = 0; i < 7; i++) caixa('madeira', 1.85 + i * .88, .52, -1.82, .12, 1.04, .08, VIGA, { encostada: true });
    caixa('madeira', 4.5, 1.1, -2.2, 5.7, .12, .98, CLARA); caixa('metal', 4.5, .2, -1.6, 5.3, .05, .05, 0xc99a3c); solidos.push([1.65, -2.7, 7.35, -1.7]);
    [2.2, 3.4, 5.5, 6.7].forEach(x => { cilindro('madeira', x, .72, -1.1, .27, .27, .09, CLARA, 12); cilindro('madeira', x, .36, -1.1, .06, .08, .7, VIGA, 7); cilindro('madeira', x, .04, -1.1, .24, .26, .08, VIGA, 12); redondos.push([x, -1.1, .2]); });
    caneca(2.3, 1.16, -2.05); caneca(2.6, 1.16, -2.3); caneca(6.3, 1.16, -2); prato(3.2, 1.16, -2.1, 'queijo'); prato(5.6, 1.16, -2.15, 'pao'); vela(6.85, 1.16, -2.3); vela(1.95, 1.16, -2.4);
    // barris deitados com torneira e prateleiras de garrafas
    for (let i = 0; i < 3; i++) {
      const x = 2.4 + i * 1.12; for (const [a, b, z] of [[.42, .5, -4.55], [.5, .42, -5.05]]) cilindro('tabua', x, .85, z, a, b, .5, 0x9a6b3f, 14, { rx: Math.PI / 2 });
      cilindro('tabua', x, .85, -4.29, .4, .4, .03, 0xb98650, 14, { rx: Math.PI / 2 }); for (const z of [-4.36, -4.62]) por('metal', new T.TorusGeometry(z < -4.5 ? .48 : .44, .025, 5, 16), TR(x, .85, z), 0x3a3633); caixa('metal', x, .62, -4.18, .06, .07, .22, 0xc99a3c); caixa('metal', x, .7, -4.12, .04, .14, .04, 0xc99a3c);
    }
    caixa('madeira', 3.5, .2, -4.8, 3.5, .3, 1, VIGA); const vidros = [0x3f8f5a, 0x9a3b2c, 0x3f6f9f, 0xc98a2c, 0x7a4a8f, 0xb9c9b0];
    for (const [y, x0, x1] of [[1.75, 2.85, 7.4], [2.5, 2.85, 7.4], [.95, 6, 7.4]]) {
      caixa('madeira', (x0 + x1) / 2, y, -5.2, x1 - x0, .08, .5, CLARA); for (let x = x0 + .2; x < x1 - .1; x += rnd(.2, .32)) {
        if (rnd() < .22) { caneca(x, y + .04, -5.15); x += .12; continue; } const h = rnd(.26, .42), c = vidros[Math.floor(rnd(0, 6))]; cilindro('vidroEscuro', x, y + .04 + h / 2, -5.15, .075, .08, h, c, 8); cilindro('vidroEscuro', x, y + .1 + h, -5.15, .03, .04, .14, c, 6);
      }
    }
    caixa('madeira', 6.7, .45, -5.2, 1.4, .9, .5, VIGA); solidos.push([1.6, -Z, X, -4.2]);
  }

  function escada() {
    const n = 11; for (let i = 0; i < n; i++) { const h = .3 * (i + 1), z = 2.4 - i * .52; caixa('tabua', -7.25, h / 2, z, 1.4, h, .52, 0x8a5c36, { ao: .75 }); caixa('madeira', -7.25, h + .02, z + .03, 1.5, .07, .58, CLARA); if (i % 2 === 0) caixa('madeira', -6.52, h + .5, z, .07, 1, .07, VIGA); }
    caixa('madeira', -7.25, 3.35, -4.35, 1.5, .1, 2.3, CLARA); const L = Math.hypot(5.2, 3); caixa('madeira', -6.52, 2.85, -.2, .11, .12, L, VIGA, { rx: Math.atan2(3, 5.2) }); caixa('madeira', -6.52, .75, 2.62, .17, 1.5, .17, VIGA); bola('madeira', -6.52, 1.56, 2.62, .13, CLARA);
    solidos.push([-X, -Z, -6.45, 2.7]);
  }

  function gato(x, z) { // dorme perto do fogo
    const g = (r, a, b, c, dx, dy, dz, cor) => por('liso', new T.SphereGeometry(r, 10, 7), TR(x + dx, dy, z + dz).multiply(new T.Matrix4().makeScale(a, b, c)), cor);
    g(.3, 1.35, .72, 1, 0, .2, 0, 0xc77f3c); g(.17, 1, .9, 1, .34, .2, .16, 0xd08a45); g(.08, 1, .7, 1, .42, .15, .29, 0xf0e0c8); for (const s of [0, .15]) por('liso', new T.ConeGeometry(.055, .12, 4), TR(x + .27 + s, .38, z + .15), 0xb06c30);
    por('liso', new T.TorusGeometry(.32, .055, 5, 14, 2.6), TR(x, .1, z, 0, Math.PI / 2, .5), 0xb06c30); redondos.push([x, z, .35]);
  }

  // e: { baixo, alto, viga, piso: 'pedra' ou cores de tábua, fundo: [x das janelas], lados: false }
  function sala(e, mobiliar) {
    const antesXZ = [X, Z]; if (e.tamanho) [X, Z] = e.tamanho; try { return montar(e, mobiliar); } finally { [X, Z] = antesXZ; }
  }
  function montar(e, mobiliar) {
    MAT.janelaCeu = MAT.janelaCeu || new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    MAT.raio = MAT.raio || new T.MeshBasicMaterial({ color: 0xffd9a0, vertexColors: true, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    e = Object.assign({}, PEDRAS, e); solidos = []; redondos = []; velas = []; fogo = []; luzes = []; const antes = [C.SOLIDOS.length, C.REDONDOS.length];
    if (e.piso === 'pedra') dentro(TR(0, 0, Z, 0, -Math.PI / 2), () => painel(e.pedra || 'pedra', 0, 0, X * 2, Z * 2, e.corPiso || 0x8d8478, .3));
    // assoalho de tábuas desencontradas
    else for (let i = 0; i < 28; i++) for (let z = -Z - rnd(0, 1.6); z < Z;) {
      const c = Math.min(rnd(1.5, 2.6), Z - z), a = Math.max(z, -Z), L = z + c - a, w = X * 2 / 28; if (L > .05) {
        const g = new T.PlaneGeometry(w - .02, L - .02, 1, Math.max(1, Math.round(L / .9))).rotateX(-Math.PI / 2), uv = g.attributes.uv, u = rnd(), v = rnd(); for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w * .7 + u, uv.getY(k) * L * .7 + v);
        por('madeira', g, TR(-X + (i + .5) * w, 0, a + L / 2), (e.piso || [0xa8743f, 0x9a6838, 0xb37e49, 0x8f6034])[Math.floor(rnd(0, 4))]);
      } z += c;
    }
    caixa('pedra', 0, -.32, 0, X * 2 + .7, .6, Z * 2 + .7, 0x3f342c);
    dentro(TR(0, 0, -Z), () => { parede(X * 2, e); (e.fundo || []).forEach(janela); }); dentro(TR(-X, 0, 0, Math.PI / 2), () => parede(Z * 2, e)); dentro(TR(X, 0, 0, -Math.PI / 2), () => { parede(Z * 2, e); if (e.lados !== false) { janela(-1.375); janela(1.375); } });
    for (const s of [1, -1]) { caixa(e.pedra || 'pedra', s * (X / 2 + .55), .16, Z + .12, X - 1.1, .5, .35, 0x8f8372); caixa(e.pedra || 'madeira', s * (X / 2 + .55), .44, Z + .12, X - 1.1, .08, .45, e.viga); if (!e.fechada) caixa(e.pedra || 'madeira', s * 1.1, .55, Z + .12, .25, 1.1, .4, e.viga); }
    if (e.fechada) { caixa('madeira', 0, .16, Z + .12, 2.3, .5, .35, e.viga); caixa('madeira', 0, .44, Z + .12, 2.3, .08, .45, e.viga); } // quarto: não tem saída para a rua
    if (e.trave !== false) caixa('madeira', 0, H + .1, -2.4, X * 2, .32, .3, e.viga); mobiliar();
    solidos.push(...C.SOLIDOS.splice(antes[0])); redondos.push(...C.REDONDOS.splice(antes[1]));
    return { solidos, redondos, velas, fogo, luzes, limites: [-X + .4, -Z + .4, X - .4, Z - .3] };
  }

  const taverna = () => sala({ fundo: [1.33] }, () => {
    for (const x of [2.6, 3.7, 5.4]) folhagem(12, .3, v => v.set(x + rnd(-.1, .1), 3.8 + rnd(-.3, .2), -2.4 + rnd(-.1, .1)), [x, 3.2, -2.4, .7], [0x6f8a45, 0x8a7a3c, 0x9a6f9f]);

    lareira(-4.1); balcao(); escada(); lustre(0, -3.9); luzes.push(new T.Vector3(4.6, 2.7, -1));
    // tapete, mesas e fregueses
    cilindro('liso', 0, .015, 2.2, 1.75, 1.75, .03, 0x6b2428, 32); por('liso', new T.RingGeometry(1.42, 1.55, 36), TR(0, .035, 2.2, 0, -Math.PI / 2), 0xd9ab4a); por('liso', new T.RingGeometry(.86, .94, 36), TR(0, .035, 2.2, 0, -Math.PI / 2), 0xd9ab4a); por('liso', new T.CircleGeometry(.86, 36), TR(0, .034, 2.2, 0, -Math.PI / 2), 0x3f5f3a);
    for (let i = 0; i < 20; i++) { const a = i * .31416; por('liso', new T.CircleGeometry(.11, 4), TR(Math.cos(a) * 1.18, .036, 2.2 + Math.sin(a) * 1.18, 0, -Math.PI / 2), i % 2 ? 0xd9ab4a : 0xe9dcc0); caixa('liso', Math.cos(a) * 1.82, .012, 2.2 + Math.sin(a) * 1.82, .2, .02, .05, 0xe9dcbc, { ry: -a }); }
    for (let i = 0; i < 8; i++) por('liso', new T.CircleGeometry(.3, 3, i * .785 + .2, .4), TR(0, .036, 2.2, 0, -Math.PI / 2).multiply(new T.Matrix4().makeScale(2.3, 2.3, 1)), i % 2 ? 0xd9ab4a : 0xe9dcc0);
    por(window.Placas.brasao('taverna'), new T.CircleGeometry(.48, 30), TR(-4.1, 3.55, -Z + 1.12)); por('metal', new T.TorusGeometry(.5, .05, 6, 30), TR(-4.1, 3.55, -Z + 1.1), 0xd9ab4a); caixa('liso', 0, .02, 4.8, 1.5, .03, .8, 0x5c4a33);
    mesa(-4.3, .6, ['sopa', 'pao']); cadeira(-5.6, .6, Math.PI / 2); cadeira(-3.1, 1.3, -2.1); mesa(-4.4, 3.8, ['queijo', 'sopa']); cadeira(-5.75, 3.8, Math.PI / 2); cadeira(-3.1, 4, -Math.PI / 2);
    mesa(4.6, 2.4, ['pao', 'queijo', 'sopa']); cadeira(6, 2.4, -Math.PI / 2); cadeira(4.6, 3.8, Math.PI); cadeira(3.2, 2.2, Math.PI / 2);
    // quadro de avisos
    dentro(TR(-1.33, 2.15, -Z + .1), () => { caixa('tabua', 0, 0, 0, 1.2, 1, .08, 0x8a5c36); for (const s of [1, -1]) { caixa('madeira', 0, s * .53, .03, 1.35, .1, .12, VIGA); caixa('madeira', s * .63, 0, .03, .1, 1.1, .12, VIGA); } for (let i = 0; i < 6; i++) caixa('liso', -.38 + (i % 3) * .38, .22 - Math.floor(i / 3) * .45, .06, .26, .34, .01, 0xeadfc2, { rz: rnd(-.12, .12) }); });
    C.barril(7.2, 4.6); C.barril(6.4, 4.8); C.barril(6.9, 4.7, 1); C.caixote(-7.2, 4.6, .8); C.caixote(-7.2, 4.6, .55, .8); gato(-5.2, -2.9);
    cilindro('pedra', 2, .3, 4.9, .34, .24, .6, 0xa65a3c, 12); folhagem(26, .6, v => v.set(2 + rnd(-.4, .4), rnd(.7, 1.6), 4.9 + rnd(-.35, .35)), [2, .7, 4.9, .9], [0x5f8a35, 0x4c7a2c]); redondos.push([2, 4.9, .35]);
  });
  // o quarto do jogador, em cima da taverna. CAMA é onde ele acorda (motor.js)
  const CAMA = { x: -2.3, z: -2.3, topo: .74, pe: [-.75, -1.6] };
  const quarto = () => sala({ tamanho: [4.4, 3.9], fundo: [.25], lados: false, trave: false, fechada: true, baixo: ['tabua', 0x9a6b42] }, () => {
    dentro(TR(0, 0, -Z), () => { for (const s of [1, -1]) viga(s * X, 2.9, 0, H + .2, .12, .2, VIGA); }); // caibros do telhado
    // cama com a cabeceira na parede, colcha de retalhos dobrada no pé
    dentro(TR(CAMA.x, 0, CAMA.z), () => {
      for (const a of [1, -1]) { caixa('madeira', a * .92, .7, -1.42, .14, 1.4, .14, VIGA); bola('madeira', a * .92, 1.45, -1.42, .11, CLARA); caixa('madeira', a * .92, .4, 1.3, .14, .8, .14, VIGA); bola('madeira', a * .92, .85, 1.3, .1, CLARA); caixa('madeira', a * .92, .38, -.05, .1, .26, 2.6, CLARA); }
      caixa('tabua', 0, .92, -1.42, 1.75, .8, .08, CLARA); caixa('tabua', 0, .48, 1.3, 1.75, .42, .08, CLARA); caixa('pano', 0, .58, -.05, 1.74, .26, 2.62, 0xefe6d2);
      por('pano', new T.SphereGeometry(.5, 14, 10).applyMatrix4(new T.Matrix4().makeScale(1.25, .26, .6)), TR(0, .78, -1), 0xfaf5e8);
      const R = [0x3f6f8f, 0xa3423a, 0xd9ab4a, 0x4f7a4a, 0xe9dcc0]; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) caixa('pano', -.72 + i * .36, .75, .72 + j * .36, .355, .1, .355, R[(i + j * 2) % 5]); for (const a of [1, -1]) caixa('pano', a * .91, .6, .9, .04, .36, .74, R[0]);
    }); solidos.push([CAMA.x - 1, -Z, CAMA.x + 1, -.85]);
    // o baú da família, no pé da cama
    dentro(TR(-2.3, 0, -.28), () => {
      caixa('tabua', 0, .36, 0, 1.5, .56, .8, 0x9a5f33); por('tabua', new T.CylinderGeometry(.4, .4, 1.5, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI), TR(0, .66, 0), 0xa86a3a);
      for (const x of [-.62, 0, .62]) { caixa('metal', x, .36, .01, .12, .6, .84, 0xd9ab4a); por('metal', new T.CylinderGeometry(.42, .42, .12, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI), TR(x, .66, 0), 0xd9ab4a); }
      caixa('metal', 0, .62, .44, .26, .3, .06, 0xf0cf78); caixa('liso', 0, .6, .475, .05, .11, .02, 0x2a1b10); for (const s of [1, -1]) caixa('madeira', s * .6, .05, 0, .2, .1, .84, VIGA);
    }); solidos.push([-3.1, -.72, -1.5, .16]);
    // criado-mudo com a vela, escrivaninha debaixo da janela
    caixa('tabua', -3.85, .36, -3.45, .7, .72, .6, CLARA); caixa('metal', -3.85, .45, -3.13, .1, .05, .04, 0xd9ab4a); vela(-3.85, .72, -3.45); luzes.push(new T.Vector3(-3.5, 1.9, -2.6)); solidos.push([-4.4, -Z, -3.4, -3]);
    caixa('madeira', .25, .84, -3.4, 1.5, .09, .8, CLARA); for (const a of [1, -1]) for (const b of [1, -1]) caixa('madeira', .25 + a * .65, .4, -3.4 + b * .3, .09, .8, .09, VIGA); solidos.push([-.5, -Z, 1, -2.95]);
    caixa('liso', .05, .9, -3.35, .42, .015, .52, 0xf3e8cb, { ry: .15 }); for (let i = 0; i < 3; i++) caixa('liso', .72, .92 + i * .07, -3.5, .36, .065, .28, [0x7a2f2f, 0x2f4f7a, 0x3f6b45][i], { ry: i * .2 }); cilindro('metal', .4, .95, -3.6, .05, .06, .12, 0x23262b, 8); caixa('liso', .43, 1.1, -3.6, .02, .28, .05, 0xf7f2e4, { rz: -.3 }); vela(-.25, .88, -3.55);
    // a porta da escada, com a luz da taverna subindo
    dentro(TR(3.1, 0, -Z + .05), () => {
      caixa('liso', 0, 1.3, .01, 1.35, 2.6, .02, 0x1c110a); for (let i = 0; i < 4; i++) caixa('madeira', 0, .05 + i * .1, .05 + i * .004, 1.3, .02, .03, 0x6b4527); caixa('lanterna', 0, .3, .03, .9, .34, .01, 0xe08a3a);
      for (const s of [1, -1]) caixa('madeira', s * .77, 1.35, .08, .18, 2.7, .22, VIGA); caixa('madeira', 0, 2.72, .08, 1.75, .2, .26, VIGA);
      dentro(TR(.68, 0, .1, -1.9), () => { caixa('tabua', .62, 1.28, 0, 1.24, 2.5, .09, CLARA); for (const y of [.5, 2]) caixa('metal', .5, y, .06, .95, .09, .03, 0x2f2b28); bola('metal', 1.1, 1.25, .09, .07, 0xd9ab4a); });
    }); luzes.push(new T.Vector3(3, 1.6, -2.6)); solidos.push([3.95, -Z, X, -2.3]);
    // capa e elmo de guarda na parede, com a espada de madeira de quem treina
    caixa('madeira', 1.65, 2.35, -Z + .12, .9, .12, .1, VIGA); for (const x of [1.4, 1.9]) bola('madeira', x, 2.3, -Z + .24, .06, CLARA);
    for (let i = 0; i < 4; i++) caixa('pano', 1.27 + i * .11, 1.72, -Z + .2 + (i % 2) * .04, .12, 1.15, .05, 0x2c4fae); por('metal', new T.SphereGeometry(.2, 14, 9, 0, 6.283, 0, 1.75), TR(1.9, 2.25, -Z + .3), 0xaeb6be); caixa('metal', 1.9, 2.18, -Z + .5, .05, .2, .04, 0xd9ab4a);
    dentro(TR(1.95, 1.45, -Z + .16, 0, 0, .2), () => { caixa('madeira', 0, 0, 0, .1, .9, .04, CLARA); caixa('madeira', 0, -.42, .01, .34, .08, .07, VIGA); caixa('madeira', 0, -.6, 0, .07, .3, .05, VIGA); });
    // guarda-roupa, estante baixa, tapete e planta
    caixa('tabua', 3.95, 1.1, .1, .8, 2.2, 1.5, 0x96643a); for (const s of [1, -1]) caixa('tabua', 3.53, 1.15, .1 + s * .36, .05, 1.9, .66, CLARA); for (const s of [1, -1]) bola('metal', 3.48, 1.1, .1 + s * .09, .05, 0xd9ab4a); caixa('madeira', 3.95, 2.25, .1, .95, .12, 1.65, VIGA); solidos.push([3.45, -.75, X, .95]);
    cilindro('liso', .6, .015, .4, 1.35, 1.35, .03, 0x2f5f6b, 32); for (const [a, b, c] of [[1.06, 1.16, 0xd9ab4a], [.55, .72, 0xa3423a], [0, .3, 0xd9ab4a]]) por('liso', a ? new T.RingGeometry(a, b, 36) : new T.CircleGeometry(b, 24), TR(.6, .035, .4, 0, -Math.PI / 2), c);
    cilindro('pedra', -3.85, .24, 3.2, .28, .2, .48, 0xa65a3c, 12); folhagem(18, .45, v => v.set(-3.85 + rnd(-.3, .3), rnd(.55, 1.15), 3.2 + rnd(-.25, .25)), [-3.85, .55, 3.2, .7], [0x5f8a35, 0x4c7a2c]); redondos.push([-3.85, 3.2, .3]);
    luzes.push(new T.Vector3(0, 2.8, 1.2));
  });
  window.Interior = { quarto, CAMA, sala, vela, cadeira, lustre, caneca, prato, taverna, bater: (s, r) => { solidos.push(...s); if (r) redondos.push(...r); }, luz: (x, y, z) => luzes.push(new T.Vector3(x, y, z)), chama: (x, y, z) => fogo.push(mundo(x, y, z)), X, Z, H };
})();
