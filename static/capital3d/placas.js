// Plaquinhas das lojas: a tabuleta de madeira com desenho, pendurada num poste ao lado da porta, e o letreiro com o nome que aparece quando a pessoa chega perto.
(function () {
  'use strict';
  const O = window.Oficina, { T, TR, por, caixa, cilindro, bola } = O, OURO = '#e9b957', CREME = '#fbf0d6', LADO = 128, COLUNAS = 4;

  // cada desenho cabe num círculo de raio 1 em volta do zero
  const forma = (g, cor, ...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = cor; g.fill(); };
  const roda = (g, cor, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = cor; g.fill(); };
  const DESENHOS = {
    taverna: ['#7a3b1e', g => { g.strokeStyle = CREME; g.lineWidth = .13; g.beginPath(); g.arc(.42, .12, .26, -1.5, 1.5); g.stroke(); forma(g, '#e0a040', [-.5, -.28], [.4, -.28], [.34, .6], [-.44, .6]); forma(g, '#f4c469', [-.34, -.2], [-.16, -.2], [-.16, .5], [-.3, .5]); for (const [x, y, r] of [[-.4, -.36, .2], [-.12, -.46, .25], [.2, -.4, .22], [.4, -.32, .14]]) roda(g, '#fffaf0', x, y, r); }],
    forja: ['#54402f', g => { forma(g, '#aeb6bf', [-.62, .1], [.62, .1], [.5, .28], [.2, .34], [.2, .5], [.42, .64], [-.42, .64], [-.2, .5], [-.2, .34], [-.4, .3]); g.save(); g.rotate(-.5); forma(g, '#b97a45', [-.06, -.5], [.06, -.5], [.06, .06], [-.06, .06]); forma(g, '#e3e8ec', [-.34, -.72], [.34, -.72], [.34, -.42], [-.34, -.42]); g.restore(); for (const [x, y] of [[-.5, -.14], [.52, -.2], [.66, -.02]]) roda(g, '#ffb03a', x, y, .06); }],
    refino: ['#6b3a2c', g => { const barra = (x, y, a, b) => { forma(g, a, [x - .3, y + .14], [x - .2, y - .14], [x + .2, y - .14], [x + .3, y + .14]); forma(g, b, [x - .2, y - .14], [x + .2, y - .14], [x + .14, y - .07], [x - .14, y - .07]); }; barra(-.32, .48, '#e0a040', '#ffe08a'); barra(.32, .48, '#aeb6bf', '#eef2f5'); barra(0, .17, '#c9733a', '#f0a878'); g.beginPath(); g.moveTo(0, -.76); g.quadraticCurveTo(.44, -.28, .18, -.06); g.lineTo(-.18, -.06); g.quadraticCurveTo(-.42, -.3, 0, -.76); g.fillStyle = '#ff9a3c'; g.fill(); roda(g, '#ffe58a', 0, -.2, .12); }],
    guilda: ['#2f6b43', g => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); g.rotate(.72); forma(g, '#dfe5ea', [-.07, -.78], [0, -.92], [.07, -.78], [.07, .5], [-.07, .5]); forma(g, OURO, [-.22, .5], [.22, .5], [.22, .6], [-.22, .6]); g.restore(); } g.beginPath(); g.moveTo(-.42, -.42); g.lineTo(.42, -.42); g.lineTo(.42, .06); g.quadraticCurveTo(.38, .42, 0, .6); g.quadraticCurveTo(-.38, .42, -.42, .06); g.closePath(); g.fillStyle = CREME; g.fill(); g.strokeStyle = OURO; g.lineWidth = .09; g.stroke(); forma(g, '#2f7a48', [0, -.26], [.2, .04], [0, .34], [-.2, .04]); }],
    cla: ['#2c4fae', g => { forma(g, OURO, [-.5, -.8], [-.42, -.8], [-.42, .8], [-.5, .8]); roda(g, OURO, -.46, -.8, .11); forma(g, CREME, [-.42, -.64], [.66, -.64], [.44, -.24], [.66, .16], [-.42, .16]); forma(g, '#c8303a', [.02, -.5], [.2, -.24], [.02, .02], [-.16, -.24]); }],
    mercado: ['#9a5a1e', g => { const pilha = (x, n) => { for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(x, .5 - i * .17, .28, .13, 0, 0, 7); g.fillStyle = '#b8801c'; g.fill(); g.beginPath(); g.ellipse(x, .45 - i * .17, .28, .13, 0, 0, 7); g.fillStyle = '#ffd35c'; g.fill(); } }; pilha(-.38, 3); pilha(.4, 2); pilha(.02, 5); roda(g, '#b8801c', 0, -.56, .25); roda(g, '#ffe58a', 0, -.58, .21); forma(g, '#c98a24', [0, -.72], [.1, -.58], [0, -.44], [-.1, -.58]); }],
    skins: ['#6b3fae', g => { forma(g, '#f4d9ff', [-.2, -.7], [-.08, -.6], [.08, -.6], [.2, -.7], [.3, -.34], [.16, -.1], [.6, .66], [-.6, .66], [-.16, -.1], [-.3, -.34]); forma(g, OURO, [-.18, -.14], [.18, -.14], [.2, -.02], [-.2, -.02]); forma(g, '#d9a8f5', [-.05, .04], [.05, .04], [.16, .66], [-.16, .66]); for (const [x, y] of [[.58, -.5], [-.6, -.3]]) forma(g, '#fff6c8', [x, y - .18], [x + .05, y - .05], [x + .18, y], [x + .05, y + .05], [x, y + .18], [x - .05, y + .05], [x - .18, y], [x - .05, y - .05]); }],
    coliseu: ['#8a2a24', g => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); g.rotate(.78); forma(g, '#dfe5ea', [-.09, -.7], [0, -.88], [.09, -.7], [.09, .42], [-.09, .42]); forma(g, OURO, [-.26, .42], [.26, .42], [.26, .54], [-.26, .54]); forma(g, '#6b3f20', [-.06, .54], [.06, .54], [.06, .82], [-.06, .82]); g.restore(); } roda(g, OURO, 0, -.02, .2); roda(g, '#c8303a', 0, -.02, .13); }],
    igreja: ['#24455c', g => { const petala = (n, r, a, b, cores, d = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i * 6.2832 / n + d); g.beginPath(); g.ellipse(0, -r, a, b, 0, 0, 7); g.fillStyle = cores[i % cores.length]; g.fill(); g.restore(); } }; petala(8, .56, .17, .26, ['#4aa8ff', '#ffcf5c']); petala(8, .3, .09, .14, ['#ff6a5a', '#5ad08a'], .3927); roda(g, '#fff6d6', 0, 0, .14); }],
    reino: ['#a3212f', g => { forma(g, '#ffd35c', [-.66, .4], [-.7, -.34], [-.32, .02], [0, -.6], [.32, .02], [.7, -.34], [.66, .4]); forma(g, '#d99a2b', [-.66, .44], [.66, .44], [.62, .62], [-.62, .62]); for (const [x, y, c] of [[-.7, -.42, '#fff0b8'], [0, -.68, '#fff0b8'], [.7, -.42, '#fff0b8'], [-.36, .24, '#4aa8ff'], [0, .2, '#ff5a6a'], [.36, .24, '#5ad08a']]) roda(g, c, x, y, .1); }],
    merlin: ['#3a2a86', g => { g.beginPath(); g.moveTo(.3, -.84); g.quadraticCurveTo(-.24, -.44, -.42, .36); g.lineTo(.44, .36); g.quadraticCurveTo(.26, -.2, .3, -.84); g.fillStyle = '#7fb2ff'; g.fill(); g.beginPath(); g.ellipse(0, .42, .78, .2, 0, 0, 7); g.fillStyle = '#5a8fe6'; g.fill(); forma(g, OURO, [-.42, .2], [.42, .2], [.45, .36], [-.43, .36]); for (const [x, y, r] of [[.02, -.1, .13], [.56, -.44, .1], [-.58, -.3, .12]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .62832 - 1.571, q = i % 2 ? r * .45 : r * 1.3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = '#ffe58a'; g.fill(); } }],
    alquimia: ['#1f5a4a', g => { forma(g, '#dff5ee', [-.16, -.66], [.16, -.66], [.16, -.2], [.56, .46], [.44, .68], [-.44, .68], [-.56, .46], [-.16, -.2]); forma(g, '#4be08a', [-.3, .12], [.3, .12], [.5, .46], [.4, .6], [-.4, .6], [-.5, .46]); forma(g, '#b97a45', [-.2, -.82], [.2, -.82], [.18, -.64], [-.18, -.64]); for (const [x, y, r] of [[-.12, .34, .09], [.16, .44, .07], [.06, .2, .05]]) roda(g, '#d6ffe6', x, y, r); }]
  };
  function medalha(g, k, x, y, r) { // o disco pintado com aro de ouro
    g.save(); g.translate(x, y); roda(g, '#5b3416', 0, 0, r); roda(g, OURO, 0, 0, r * .95); roda(g, '#8a5a1c', 0, 0, r * .84); roda(g, DESENHOS[k][0], 0, 0, r * .8);
    const l = g.createRadialGradient(0, -r * .4, 0, 0, 0, r * .8); l.addColorStop(0, 'rgba(255,255,255,.26)'); l.addColorStop(1, 'rgba(0,0,0,.22)'); roda(g, l, 0, 0, r * .8); g.scale(r * .66, r * .66); DESENHOS[k][1](g); g.restore();
  }
  function placaDe(nome, k) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), F = '800 46px Alegreya, Georgia, serif', A = 132; g.font = F; const L = Math.ceil(g.measureText(nome).width); c.width = L + 190; c.height = A; g.font = F;
    const x0 = 54, x1 = c.width - 10, y0 = 26, y1 = 106, m = (y0 + y1) / 2, tabua = f => { g.beginPath(); g.moveTo(x0, y0 + f); g.lineTo(x1 - 26 - f * .6, y0 + f); g.lineTo(x1 - f * 1.3, m); g.lineTo(x1 - 26 - f * .6, y1 - f); g.lineTo(x0, y1 - f); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9; g.shadowOffsetY = 4; tabua(0); const d = g.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, '#8a5730'); d.addColorStop(.5, '#6b3f20'); d.addColorStop(1, '#4a2913'); g.fillStyle = d; g.fill(); g.restore();
    g.save(); tabua(0); g.clip(); g.strokeStyle = 'rgba(30,14,4,.35)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = y0 + 6 + i * 9; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < c.width; x += 24) g.lineTo(x, y + Math.sin(x * .03 + i * 1.9) * 2.4); g.stroke(); } g.restore();
    g.lineJoin = 'round'; tabua(2); g.strokeStyle = '#3a1f0d'; g.lineWidth = 4; g.stroke(); tabua(8); g.strokeStyle = OURO; g.lineWidth = 3.5; g.stroke(); roda(g, OURO, x1 - 27, m, 5);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineWidth = 7; g.strokeStyle = 'rgba(35,16,5,.85)'; g.strokeText(nome, 126, m + 3); g.fillStyle = CREME; g.fillText(nome, 126, m + 3); medalha(g, k, 62, m, 57); return c;
  }
  // nome em cima da porta
  function letreiro(k, d, pai) {
    const c = placaDe(d.placa, k), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, fog: false, toneMapped: false, depthTest: false })); s.scale.set(c.width / c.height * 1.02, 1.02, 1); s.position.set(d.porta.x, d.alturaPlaca || 3.6, d.porta.z + .5); s.renderOrder = 5; pai.add(s); d.letreiro = s;
  }
  // poste com a tabuleta redonda, ao lado de cada porta. Todas saem da mesma imagem, para pesar pouco
  function postes(salas) {
    const ks = Object.keys(salas).filter(k => !salas[k].dentroDe), c = document.createElement('canvas'); c.width = LADO * COLUNAS; c.height = LADO * Math.ceil(ks.length / COLUNAS); const g = c.getContext('2d'); ks.forEach((k, i) => medalha(g, k, (i % COLUNAS + .5) * LADO, (Math.floor(i / COLUNAS) + .5) * LADO, LADO / 2));
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; O.MAT.placas = O.ajustar(new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .7, metalness: 0 }));
    ks.forEach((k, i) => {
      const d = salas[k], [dx, dz] = d.poste || [1.95, .5], x = d.porta.x + dx, z = d.porta.z + dz, s = -Math.sign(dx), bx = x + s * .62, FERRO = 0x2b2724;
      cilindro('pedra', x, .14, z, .2, .28, .28, 0xb5a88f, 8); cilindro('madeira', x, 1.5, z, .075, .095, 2.8, 0x6b4527, 8); por('metal', new T.ConeGeometry(.13, .2, 6), TR(x, 2.98, z), 0xd9ab4a); caixa('madeira', x + s * .56, 2.62, z, 1.3, .1, .1, 0x6b4527); bola('metal', x + s * 1.22, 2.62, z, .08, 0xd9ab4a);
      por('metal', new T.TorusGeometry(.34, .022, 5, 12, Math.PI / 2), TR(x + s * .36, 2.24, z, s > 0 ? 0 : Math.PI, 0, Math.PI / 2), FERRO); for (const q of [-.2, .2]) cilindro('metal', bx + q, 2.47, z, .012, .012, .24, FERRO, 4);
      cilindro('madeira', bx, 1.95, z, .47, .47, .08, 0x5b3416, 24, { rx: Math.PI / 2 }); por('metal', new T.TorusGeometry(.47, .035, 6, 28), TR(bx, 1.95, z), 0xd9ab4a);
      for (const r of [0, Math.PI]) { const q = new T.CircleGeometry(.45, 28), u = q.attributes.uv; for (let j = 0; j < u.count; j++) u.setXY(j, (i % COLUNAS + u.getX(j)) / COLUNAS, 1 - (Math.floor(i / COLUNAS) + 1 - u.getY(j)) * LADO / c.height); por('placas', q, TR(bx, 1.95, z + (r ? -.045 : .045), r)); }
      window.Cidade.REDONDOS.push([x, z, .2]);
    });
  }
  // o mesmo desenho da tabuleta, para os estandartes e o piso de dentro da loja
  function brasao(k) {
    const nome = 'brasao_' + k; if (O.MAT[nome]) return nome;
    const c = document.createElement('canvas'); c.width = c.height = LADO * 2; medalha(c.getContext('2d'), k, LADO, LADO, LADO); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    O.MAT[nome] = O.ajustar(new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .7, metalness: 0 })); return nome;
  }
  window.Placas = { letreiro, postes, brasao };
})();
