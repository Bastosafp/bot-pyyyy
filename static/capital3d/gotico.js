// Peças góticas da Catedral: pedra clara lavrada, arcos em ponta, vitrais pintados, colunas de feixe e pináculos. Servem para fora (marcos.js) e para dentro (catedral.js).
(function () {
  'use strict';
  const O = window.Oficina, { T, TR, dentro, por, caixa, cilindro, bola } = O, OURO = 0xd9ab4a, ESC = .3;

  // ---------- materiais, feitos uma vez, na hora de construir ----------
  function preparar() {
    if (O.MAT.cantaria) return;
    const { ruido, suave, hash } = O, liga = { vertexColors: true };
    O.MAT.cantaria = O.ajustar(new T.MeshStandardMaterial({ ...liga, roughness: .82, metalness: 0, ...O.textura(256, (u, v) => { // blocos grandes, com junta fina e quase da mesma cor
      const l = Math.floor(v * 6), fv = v * 6 - l, x = u * 3 + (l % 2) * .5, c = Math.floor(x) % 3, fu = x - Math.floor(x), d = Math.min(Math.min(fu, 1 - fu) * 2, Math.min(fv, 1 - fv)), b = suave(.01, .06, d);
      const w = (.86 + .14 * b) * (.93 + .07 * hash(c, l, 4)) * (.94 + .08 * ruido(u, v, 30, 30, 6)); return [w, w * .99, w * .965, b * .5 + ruido(u, v, 50, 50, 2) * .12];
    }, 2) }));
    const t = new T.CanvasTexture(pintarVitrais()); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    O.MAT.vitrais = O.ajustar(new T.MeshBasicMaterial({ ...liga, map: t, toneMapped: false, fog: false })); // vidro aceso: não perde a cor nem à noite
  }

  // uma tela só com os três desenhos: janela azul, janela vermelha e a rosácea
  function pintarVitrais() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), CHUMBO = '#17131f'; g.fillStyle = CHUMBO; g.fillRect(0, 0, 1024, 512); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const vidro = (cor, traco, desenho) => { g.beginPath(); desenho(); g.fillStyle = cor; g.fill(); g.strokeStyle = CHUMBO; g.lineWidth = traco; g.stroke(); }, um = l => l[Math.floor(r() * l.length)];
    const janela = (x0, fundo, flor, aro) => {
      g.save(); g.beginPath(); g.rect(x0, 0, 256, 512); g.clip();
      for (let y = -20; y < 530; y += 32) for (let x = x0 - 20; x < x0 + 270; x += 37) { const a = r() * 10 - 5, b = r() * 10 - 5; vidro(um(fundo), 4, () => { g.moveTo(x + a, y); g.lineTo(x + 37 + b, y + a); g.lineTo(x + 37 - a, y + 32 + b); g.lineTo(x - b, y + 32); g.closePath(); }); }
      for (const y of [150, 290, 430]) {
        vidro(aro, 7, () => g.arc(x0 + 128, y, 66, 0, 7)); vidro(fundo[0], 5, () => g.arc(x0 + 128, y, 54, 0, 7));
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; vidro(i % 2 ? flor : aro, 4, () => g.ellipse(x0 + 128 + Math.cos(a) * 31, y + Math.sin(a) * 31, 20, 10, a, 0, 7)); } vidro('#fff3c4', 4, () => g.arc(x0 + 128, y, 12, 0, 7));
      }
      for (let y = 6; y < 512; y += 28) for (const x of [x0 + 12, x0 + 244]) vidro(y % 56 < 28 ? aro : flor, 4, () => g.rect(x - 12, y, 24, 28));
      const l = g.createRadialGradient(x0 + 128, 230, 30, x0 + 128, 256, 300); l.addColorStop(0, 'rgba(255,250,220,.3)'); l.addColorStop(.6, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(10,5,30,.45)'); g.fillStyle = l; g.fillRect(x0, 0, 256, 512); g.restore();
    };
    janela(0, ['#1d5fd0', '#2a7de6', '#1747a8', '#3f9bf0', '#2452b8'], '#c93a8a', '#f4bf3c'); janela(256, ['#b92735', '#d8433a', '#8f1f3f', '#e0662f', '#a82a4a'], '#2f9a62', '#f6c94f');
    g.save(); g.translate(768, 256); vidro('#2a7de6', 0, () => g.arc(0, 0, 254, 0, 7));
    const volta = (n, fn) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i * 2 * Math.PI / n); fn(i); g.restore(); } };
    volta(24, i => vidro(['#1747a8', '#2a7de6', '#5a35b8'][i % 3], 5, () => { g.moveTo(0, 0); g.arc(0, 0, 252, -Math.PI / 24, Math.PI / 24); g.closePath(); }));
    volta(24, i => vidro(i % 2 ? '#f4bf3c' : '#d8433a', 5, () => g.arc(222, 0, 23, 0, 7)));
    volta(12, i => vidro(i % 2 ? '#c8304a' : '#e8742c', 6, () => { g.moveTo(74, 0); g.quadraticCurveTo(130, 52, 190, 0); g.quadraticCurveTo(130, -52, 74, 0); }));
    volta(12, () => vidro('#ffe08a', 4, () => g.ellipse(138, 0, 24, 11, 0, 0, 7))); volta(12, () => { g.rotate(Math.PI / 12); vidro('#35b07a', 5, () => g.arc(168, 0, 15, 0, 7)); });
    vidro('#f4bf3c', 7, () => g.arc(0, 0, 74, 0, 7)); volta(8, i => vidro(i % 2 ? '#2a7de6' : '#35b07a', 4, () => g.ellipse(42, 0, 24, 13, 0, 0, 7))); vidro('#fff6d6', 5, () => g.arc(0, 0, 20, 0, 7)); g.restore();
    return c;
  }

  // ---------- arco em ponta ----------
  // contorno de um vão de largura w: reto até p e depois dois arcos que se cruzam. e: folga para fora, para fazer molduras em volta
  function pontos(w, p, e = 0, n = 7) {
    const R = w + e, a = Math.acos(w / 2 / R), l = [[w / 2 + e, 0]], giro = (cx, de, ate) => { for (let i = 0; i <= n; i++) { const t = de + (ate - de) * i / n; l.push([cx + Math.cos(t) * R, p + Math.sin(t) * R]); } };
    giro(-w / 2, 0, a); giro(w / 2, Math.PI - a, Math.PI); l.push([-w / 2 - e, 0]); return l.map(q => new T.Vector2(...q));
  }
  const altura = (w, p, e = 0) => p + Math.sqrt((w + e) ** 2 - w * w / 4);
  const escalar = (g, k = ESC) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i) * k); return g; };
  // moldura entre as folgas a e b
  const moldura = (mat, x, y, z, w, p, a, b, prof, cor) => por(mat, escalar(new T.ExtrudeGeometry(new T.Shape([...pontos(w, p, b), ...pontos(w, p, a).reverse()]), { depth: prof, bevelEnabled: false })), TR(x, y, z), cor);
  const chapa = (mat, x, y, z, w, p, cor) => por(mat, escalar(new T.ShapeGeometry(new T.Shape(pontos(w, p)))), TR(x, y, z), cor);
  // vitral pequeno, feito com um recorte do meio da rosácea
  function florao(x, y, z, w, p) { const g = new T.ShapeGeometry(new T.Shape(pontos(w, p))), u = g.attributes.uv, h = altura(w, p); for (let i = 0; i < u.count; i++) u.setXY(i, .75 + u.getX(i) / w * .3, .5 + (u.getY(i) / h - .42) * .6 * h / w); por('vitrais', g, TR(x, y, z)); }
  // janela de vitral; qual: 0 azul, 1 vermelha
  function vitral(x, y, z, w, p, qual, pedra = 0xe9dfca) {
    const g = new T.ShapeGeometry(new T.Shape(pontos(w, p))), u = g.attributes.uv, h = altura(w, p); for (let i = 0; i < u.count; i++) u.setXY(i, (qual + .5 + u.getX(i) / w * .96) * .25, u.getY(i) / h);
    por('vitrais', g, TR(x, y, z + .03)); moldura('cantaria', x, y, z, w, p, 0, .14, .16, pedra); caixa('cantaria', x, y - .05, z + .12, w + .42, .12, .28, pedra); if (w > .8) cilindro('cantaria', x, y + p / 2, z + .07, .035, .035, p, pedra, 6);
  }
  function rosacea(x, y, z, r, pedra = 0xe9dfca) {
    const g = new T.CircleGeometry(r, 48), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .5 + u.getX(i) * .5, u.getY(i)); por('vitrais', g, TR(x, y, z + .04));
    const aro = (R, e, cor, mat = 'cantaria', dz = .06) => por(mat, new T.TorusGeometry(R, e, 6, 48), TR(x, y, z + dz), cor); aro(r + .1, .15, pedra); aro(r - .04, .05, OURO, 'metal', .15); aro(r * .29, .045, pedra);
    for (let i = 0; i < 12; i++) { const a = (i + .5) * Math.PI / 6; caixa('cantaria', x + Math.cos(a) * r * .63, y + Math.sin(a) * r * .63, z + .07, r * .7, .05, .06, pedra, { rz: a }); }
  }

  // ---------- colunas, torres e pontas ----------
  function prisma(mat, x, y, z, r1, r2, h, cor, lados = 8, k = ESC) { // faces planas
    const g = new T.CylinderGeometry(r1, r2, h, lados, 1, true).rotateY(Math.PI / lados).toNonIndexed(), u = g.attributes.uv, L = 2 * Math.PI * Math.max(r1, r2); g.computeVertexNormals(); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * L * k, u.getY(i) * h * k); por(mat, g, TR(x, y + h / 2, z), cor);
    if (r1 > .05) por(mat, new T.CircleGeometry(r1, lados).rotateX(-Math.PI / 2).rotateY(Math.PI / lados), TR(x, y + h, z), cor);
  }
  function ponta(x, y, z, r, h, cor, mat = 'cantaria') { prisma(mat, x, y, z, .01, r, h, cor, 8, mat === 'telha' ? .34 : ESC); cilindro('metal', x, y + h + .1, z, .02, .05, .36, OURO, 6); bola('metal', x, y + h + .02, z, Math.max(.07, r * .12), OURO); }
  function pinaculo(x, y, z, s, cor) { prisma('cantaria', x, y, z, .2 * s, .2 * s, .5 * s, cor, 4); prisma('cantaria', x, y + .5 * s, z, .3 * s, .24 * s, .1 * s, cor, 4); prisma('cantaria', x, y + .6 * s, z, .01, .22 * s, .95 * s, cor, 4); bola('metal', x, y + 1.58 * s, z, .07 * s, OURO); }
  function feixe(x, z, h, pedra, s = 1, y = 0) { // um pilar com quatro colunetas em volta
    for (const [a, b, dy] of [[.46, .52, 0], [.36, .46, .18]]) prisma('cantaria', x, y + dy, z, a * s, b * s, .18, pedra); cilindro('cantaria', x, y + h / 2, z, .2 * s, .2 * s, h, pedra, 14);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; cilindro('cantaria', x + Math.cos(a) * .23 * s, y + h / 2, z + Math.sin(a) * .23 * s, .075 * s, .075 * s, h, pedra, 8); }
    por('metal', new T.TorusGeometry(.3 * s, .04, 6, 20), TR(x, y + h - .5, z, 0, Math.PI / 2), OURO); prisma('cantaria', x, y + h - .46, z, .46 * s, .28 * s, .3, pedra); prisma('cantaria', x, y + h - .16, z, .5 * s, .5 * s, .16, pedra);
  }
  const cristal = (x, y, z, s) => { por('metal', new T.OctahedronGeometry(.2 * s).applyMatrix4(new T.Matrix4().makeScale(.8, 1.5, .8)), TR(x, y, z), 0x4ab8ff); por('metal', new T.TorusGeometry(.34 * s, .04 * s, 6, 24), TR(x, y, z), OURO); };
  window.Gotico = { preparar, altura, moldura, chapa, florao, vitral, rosacea, prisma, ponta, pinaculo, feixe, cristal };
})();
