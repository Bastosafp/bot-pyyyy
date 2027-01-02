// O que muda no quarto: cinco lugares (tapete, canto, luz, parede, cama), cada um com a peça de casa e três temas, e a estante dos troféus.
// A casca, o baú, a escrivaninha e a capa de Bento ficam em taverna.js. Preço e posse são do servidor (modules/quarto.py).
(function () {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, por, folhagem, MAT } = O, CAMA = window.Interior.CAMA;
  const X = 4.4, Z = 3.9, VIGA = 0x6b4527, CLARA = 0xa87848, OURO = 0xe0b04a, PI = Math.PI;
  let luzes, redondos;

  // ---------- panos pintados ----------
  function pintado(nome, w, h, pintar, o = {}) {
    nome = 'quarto_' + nome; if (MAT[nome]) return nome;
    const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping;
    MAT[nome] = O.ajustar(new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .92, metalness: 0, ...o }), { recorte: false }); return nome;
  }
  const disco = (g, x, y, r, cor) => { g.fillStyle = cor; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
  const folha = (g, x, y, r, giro, cor) => { g.save(); g.translate(x, y); g.rotate(giro); g.fillStyle = cor; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .75, 0, 0, r); g.quadraticCurveTo(-r * .75, 0, 0, -r); g.fill(); g.strokeStyle = 'rgba(255,255,220,.3)'; g.lineWidth = Math.max(1, r * .07); g.beginPath(); g.moveTo(0, -r * .8); g.lineTo(0, r * .8); g.stroke(); g.restore(); };
  const flor = (g, x, y, r, cor) => { for (let i = 0; i < 5; i++) disco(g, x + Math.cos(i * 1.257) * r, y + Math.sin(i * 1.257) * r, r * .72, cor); disco(g, x, y, r * .6, '#ffd35c'); };
  function trama(g, w, h, f) { for (let y = 0; y < h; y += 4) for (let x = (y / 4 % 2) * 3; x < w; x += 6) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd(0, f)})`; g.fillRect(x, y, 5, 3); } }
  function coroa(g, x, y, r, cor) { g.fillStyle = cor; g.beginPath(); g.moveTo(x - r, y + r * .6); g.lineTo(x - r * 1.1, y - r * .5); g.lineTo(x - r * .5, y); g.lineTo(x, y - r * .9); g.lineTo(x + r * .5, y); g.lineTo(x + r * 1.1, y - r * .5); g.lineTo(x + r, y + r * .6); g.closePath(); g.fill(); g.fillRect(x - r, y + r * .7, r * 2, r * .22); for (const [a, b] of [[-1.1, -.6], [0, -1], [1.1, -.6]]) disco(g, x + a * r, y + b * r, r * .16, cor); }
  function adamascado(g, n, fundo, tom) { // um losango de folhas que se repete
    g.fillStyle = fundo; g.fillRect(0, 0, n, n); for (const [x, y] of [[n / 2, n / 2], [0, 0], [n, 0], [0, n], [n, n]]) { for (let i = 0; i < 4; i++) { const a = i * PI / 2; folha(g, x + Math.sin(a) * n * .13, y - Math.cos(a) * n * .13, n * .12, a, tom); folha(g, x + Math.sin(a + .785) * n * .15, y - Math.cos(a + .785) * n * .15, n * .07, a + .785, tom); } disco(g, x, y, n * .03, tom); }
  }
  function xadrez(g, w, h) {
    g.fillStyle = '#a3423a'; g.fillRect(0, 0, w, h); const p = w / 4; for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(247,236,214,.55)'; g.fillRect(i * p + p * .3, 0, p * .34, h); g.fillRect(0, i * p + p * .3, w, p * .34); g.fillStyle = 'rgba(40,58,84,.55)'; g.fillRect(i * p + p * .84, 0, p * .07, h); g.fillRect(0, i * p + p * .84, w, p * .07); } trama(g, w, h, .09);
  }
  function relva(g, w, h) { g.fillStyle = '#3f6b35'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) folha(g, rnd(0, w), rnd(0, h), rnd(6, 15), rnd(0, 6.3), ['#4f7f3c', '#62954a', '#37602f', '#7bab55', '#2f5429'][i % 5]); }
  function bosquePintado(g, w, h) { // parede: clareira com sol entre os troncos
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#cfe8b8'); s.addColorStop(.55, '#f3f0c4'); s.addColorStop(1, '#86b06a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 3; k++) { const n = [13, 9, 6][k], esc = [.5, .8, 1.25][k], cor = ['#a9c794', '#79a06a', '#4c6b3f'][k], chao = h * [.72, .8, .9][k];
      g.fillStyle = cor; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 32) g.lineTo(x, chao + Math.sin(x * 2 * PI / w * (k + 2)) * 14); g.lineTo(w, h); g.fill();
      for (let i = 0; i < n; i++) { const x = (i + .5) * w / n + Math.sin(i * 7.3 + k) * w / n * .28, l = 15 * esc; g.fillStyle = ['#9a8f6c', '#7a6244', '#553c28'][k]; g.beginPath(); g.moveTo(x - l, chao + 24); g.quadraticCurveTo(x - l * .5, h * .4, x - l * .4, 0); g.lineTo(x + l * .4, 0); g.quadraticCurveTo(x + l * .5, h * .4, x + l, chao + 24); g.fill(); for (let j = 0; j < 46; j++) folha(g, x + rnd(-85, 85) * esc, rnd(-10, h * .36) * (1.1 - k * .12), rnd(9, 20) * esc, rnd(0, 6.3), [['#b9d6a0', '#a2c38b', '#cfe3b4'], ['#82ad66', '#6b9656', '#99bf78'], ['#4f7f3c', '#3f6b35', '#6c9c4c']][k][j % 3]); } }
    g.globalCompositeOperation = 'screen'; for (let i = 0; i < 6; i++) { const x = w * (i + .3) / 6, f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, 'rgba(255,244,190,.34)'); f.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 46, 0); g.lineTo(x + 130, h); g.lineTo(x + 30, h); g.fill(); } g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 70; i++) flor(g, rnd(0, w), rnd(h * .84, h), rnd(3, 6), ['#ff9ac4', '#ffffff', '#c79bff'][i % 3]);
  }

  // ---------- formas ----------
  // um pano de chão deitado, com o desenho inteiro em cima
  const estendido = (mat, x, z, g, hex) => por(mat, g, TR(x, .035, z, 0, -PI / 2), hex);
  // parede forrada acima do lambri, nas três paredes. rep = largura de um desenho; 0 estica um desenho só
  function forrar(mat, rep, hex) {
    for (const [L, m] of [[X * 2, TR(0, 0, -Z + .02)], [Z * 2, TR(-X + .02, 0, 0, PI / 2)], [Z * 2, TR(X - .02, 0, 0, -PI / 2)]]) dentro(m, () => {
      const h = 3.1, g = new T.PlaneGeometry(L, h, 11, 4), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, rep ? uv.getX(i) * L / rep : uv.getX(i) * L / 8.8, rep ? uv.getY(i) * h / rep : uv.getY(i)); por(mat, g, TR(0, 1.25 + h / 2, 0), hex);
    });
  }
  // manta que cai dos dois lados da cama; z0 e z1 são onde começa e termina
  function manta(mat, z0, z1, queda, alto = .8) {
    const w = 1.78, L = z1 - z0, g = new T.PlaneGeometry(w + queda * 2, L, 16, 8).rotateX(-PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = Math.abs(x) - w / 2, onda = Math.sin(z * 9 + x * 3) * .012; if (f > 0) p.setXYZ(i, Math.sign(x) * (w / 2 + .09 + Math.sin(z * 8) * .03 * f / queda), alto - f, z); else p.setY(i, alto + .05 * Math.cos(x / w * PI) + onda); }
    g.computeVertexNormals(); por(mat, g, TR(CAMA.x, 0, CAMA.z + (z0 + z1) / 2));
  }
  const travesseiro = (x, z, hex, s = 1, mat = 'pano', y = .84) => por(mat, new T.SphereGeometry(.5, 14, 10).applyMatrix4(new T.Matrix4().makeScale(.82 * s, .3 * s, .56 * s)), TR(CAMA.x + x, y, CAMA.z + z, 0, -.3), hex);
  function luzinha(x, y, z, hex, tam) { luzes.push([mundo(x, y, z), hex, tam]); }
  function chama(x, y, z, tam = .75) { por('lanterna', new T.ConeGeometry(.03, .11, 6), TR(x, y, z), 0xffd9a0); luzinha(x, y + .02, z, 0xffa64a, tam); }
  function vela(x, y, z, h = .2, hex = 0xf2e6c8) { cilindro('liso', x, y + h / 2, z, .045, .055, h, hex, 7); chama(x, y + h + .06, z); }
  function cogumelo(x, y, z, s, hex, brilha) { cilindro('liso', x, y + .13 * s, z, .045 * s, .07 * s, .26 * s, 0xf2ead2, 7); por(brilha ? 'alquimia' : 'liso', new T.SphereGeometry(.17 * s, 12, 7, 0, 6.283, 0, 1.6).scale(1, .8, 1), TR(x, y + .24 * s, z), hex); if (brilha) luzinha(x, y + .3 * s, z, 0x7dffc0, 1.1 * s); else for (let i = 0; i < 4; i++) bola('liso', x + Math.cos(i * 1.7) * .1 * s, y + .33 * s, z + Math.sin(i * 1.7) * .1 * s, .025 * s, 0xffffff); }
  // as quatro vigas do lado onde dá para pendurar uma luz
  const nasVigas = fn => { for (const s of [1, -1]) for (const z of [-1.3, 1.3]) dentro(TR(s * (X - .2), 2.45, z, -s * PI / 2), fn); };
  const jarro = (x, z, hex, s = 1) => cilindro('pedra', x, .24 * s, z, .28 * s, .2 * s, .48 * s, hex, 12);

  const PECAS = {
    tapete: {
      casa() {
        cilindro('liso', .6, .015, .4, 1.35, 1.35, .03, 0x2f5f6b, 32); for (const [a, b, c] of [[1.06, 1.16, 0xd9ab4a], [.55, .72, 0xa3423a], [0, .3, 0xd9ab4a]]) estendido('liso', .6, .4, a ? new T.RingGeometry(a, b, 36) : new T.CircleGeometry(b, 24), c);
      },
      aconchego() {
        const m = pintado('tapete_a', 512, 384, (g, w, h) => {
          g.fillStyle = '#ead9b6'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f3a34'; g.fillRect(0, 0, w, 40); g.fillRect(0, h - 40, w, 40); g.fillRect(0, 0, 40, h); g.fillRect(w - 40, 0, 40, h);
          for (const [cor, y] of [['#2f5f6b', 74], ['#c98a3a', 110], ['#c98a3a', h - 110], ['#2f5f6b', h - 74]]) { g.strokeStyle = cor; g.lineWidth = 11; g.beginPath(); for (let x = 48; x <= w - 48; x += 26) g.lineTo(x, y + ((x - 48) / 26 % 2 ? 12 : -12)); g.stroke(); }
          for (const x of [150, 256, 362]) { g.fillStyle = '#8f3a34'; g.beginPath(); g.moveTo(x, h / 2 - 46); g.lineTo(x + 46, h / 2); g.lineTo(x, h / 2 + 46); g.lineTo(x - 46, h / 2); g.fill(); flor(g, x, h / 2, 12, '#ead9b6'); } trama(g, w, h, .12);
        });
        caixa('liso', .6, .015, .5, 3.3, .03, 2.4, 0x8f3a34); estendido(m, .6, .5, new T.PlaneGeometry(3.3, 2.4, 4, 3)); for (let i = 0; i < 24; i++) for (const s of [1, -1]) caixa('liso', .6 + s * 1.73, .015, -.64 + i * .1, .16, .02, .035, 0xf3e6c8);
      },
      bosque() {
        const m = pintado('tapete_b', 512, 512, (g, w) => { relva(g, w, w); for (let i = 0; i < 40; i++) folha(g, 256 + Math.cos(i * .157) * 205, 256 + Math.sin(i * .157) * 205, 34, i * .157 + 1.1, i % 2 ? '#8fbf5f' : '#5f9247'); for (let i = 0; i < 16; i++) flor(g, 256 + Math.cos(i * .3927) * 150, 256 + Math.sin(i * .3927) * 150, 11, ['#ff9ac4', '#ffffff', '#c79bff'][i % 3]); for (let i = 0; i < 8; i++) folha(g, 256 + Math.cos(i * .785) * 52, 256 + Math.sin(i * .785) * 52, 46, i * .785 + PI / 2, '#a8d173'); flor(g, 256, 256, 22, '#ffe9f3'); });
        estendido(m, .6, .4, new T.CircleGeometry(1.6, 40)); folhagem(120, .24, v => { const a = rnd(0, 6.283); v.set(.6 + Math.cos(a) * rnd(1.48, 1.66), .05, .4 + Math.sin(a) * rnd(1.48, 1.66)); }, [.6, -.6, .4, 1.8], [0x5f9247, 0x7bab55, 0x4f7f3c]);
      },
      real() {
        const m = pintado('tapete_r', 512, 384, (g, w, h) => {
          adamascado(g, 128, '#9c1f33', '#ab3044'); g.drawImage(g.canvas, 0, 0, 128, 128, 0, 0, 128, 128); for (let x = 0; x < w; x += 128) for (let y = 0; y < h; y += 128) if (x || y) g.drawImage(g.canvas, 0, 0, 128, 128, x, y, 128, 128);
          for (const [d, l, c] of [[10, 20, '#e0b04a'], [34, 5, '#f6dc92'], [52, 12, '#3a1730'], [68, 4, '#e0b04a']]) { g.strokeStyle = c; g.lineWidth = l; g.strokeRect(d, d, w - 2 * d, h - 2 * d); }
          disco(g, w / 2, h / 2, 74, '#3a1730'); g.strokeStyle = '#e0b04a'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h / 2, 74, 0, 6.3); g.stroke(); coroa(g, w / 2, h / 2 + 4, 40, '#f0c860'); for (const [x, y] of [[100, 100], [w - 100, 100], [100, h - 100], [w - 100, h - 100]]) for (let i = 0; i < 4; i++) folha(g, x + Math.cos(i * 1.571 + .785) * 14, y + Math.sin(i * 1.571 + .785) * 14, 18, i * 1.571 + .785 + 1.571, '#f0c860'); trama(g, w, h, .07);
        });
        caixa('liso', .6, .015, .5, 3.5, .03, 2.6, OURO); estendido(m, .6, .5, new T.PlaneGeometry(3.42, 2.52, 4, 3)); for (let i = 0; i < 18; i++) for (const s of [1, -1]) por('metal', new T.ConeGeometry(.045, .17, 5), TR(.6 + s * 1.83, .03, -.72 + i * .144, 0, 0, s * -1.571), OURO);
      }
    },
    canto: {
      casa() { jarro(-3.85, 3.2, 0xa65a3c); folhagem(18, .45, v => v.set(-3.85 + rnd(-.3, .3), rnd(.55, 1.15), 3.2 + rnd(-.25, .25)), [-3.85, .55, 3.2, .7], [0x5f8a35, 0x4c7a2c]); redondos.push([-3.85, 3.2, .3]); },
      aconchego() { // gato dormindo numa almofada, com a cesta de novelos
        por('pano', new T.SphereGeometry(.62, 18, 10).scale(1, .26, .86), TR(-3.6, .15, 2.75), 0x2f5f6b); por('liso', new T.TorusGeometry(.56, .05, 6, 26).rotateX(PI / 2).scale(1, 1, .86), TR(-3.6, .16, 2.75), 0xe9dcc0); dentro(TR(-3.62, .2, 2.72, .5).multiply(new T.Matrix4().makeScale(.8, .8, .8)), () => window.Interior.gato(0, 0));
        por('tabua', new T.CylinderGeometry(.3, .22, .36, 14, 1, true), TR(-3.9, .18, 3.5), 0xb98a52); cilindro('liso', -3.9, .05, 1.7, .22, .22, .05, 0x7a5430, 14); for (const [x, y, z, c] of [[-.1, .34, .05, 0xc9455a], [.1, .36, -.07, 0xe0a848], [.02, .44, .09, 0x5f8f9f]]) { por('liso', new T.SphereGeometry(.15, 12, 8), TR(-3.9 + x, y, 1.7 + z), c); for (const a of [0, .9, 1.8]) por('liso', new T.TorusGeometry(.15, .012, 4, 18), TR(-3.9 + x, y, 1.7 + z, a, a), 0xfff3da); }
        redondos.push([-3.6, 2.75, .5], [-3.9, 1.7, .3]);
      },
      bosque() { // árvore pequena com cogumelos acesos
        jarro(-3.75, 3, 0x6f7d5a, 1.35); cilindro('liso', -3.75, .64, 3, .34, .34, .04, 0x3c2c1c, 12); for (let i = 0; i < 5; i++) cilindro('madeira', -3.75 + Math.sin(i * .8) * .07, .78 + i * .2, 3, .065 - i * .007, .08 - i * .007, .24, 0x6a4b30, 7, { rz: Math.cos(i * .8) * -.25 });
        for (const [x, z, r] of [[.25, .05, 1], [-.22, .1, -1]]) cilindro('madeira', -3.75 + x * .6, 1.55, 3 + z, .03, .045, .5, 0x6a4b30, 6, { rz: -r * .8 });
        folhagem(70, .42, v => { const a = rnd(0, 6.283), b = rnd(-.4, 1.4), r = rnd(.3, .58); v.set(-3.75 + Math.cos(a) * Math.cos(b) * r, 1.85 + Math.sin(b) * r * .8, 3 + Math.sin(a) * Math.cos(b) * r); }, [-3.75, 1.75, 3, .6], [0xf2a7c8, 0xffc9dd, 0xe887b2, 0xfbe3ec]);
        cogumelo(-3.52, .66, 3.14, .9, 0x53e0a8, true); cogumelo(-3.98, .66, 3.1, .7, 0x53e0a8, true); cogumelo(-3.1, 0, 3.35, 1.2, 0xd8453a); cogumelo(-2.9, 0, 3.15, .8, 0xd8453a); redondos.push([-3.75, 3, .42]);
      },
      real() { // armadura de gala no pedestal
        dentro(TR(-3.65, 0, 2.95, .55), () => {
          const A = 0xdfe6ee; caixa('pedra', 0, .1, 0, .95, .2, .8, 0xded6ca); caixa('metal', 0, .22, 0, .84, .05, .7, OURO);
          for (const s of [1, -1]) { caixa('metal', s * .15, .31, .05, .19, .13, .34, A); cilindro('metal', s * .15, .55, 0, .11, .085, .42, A, 10); por('metal', new T.SphereGeometry(.115, 10, 7), TR(s * .15, .77, .04), OURO); cilindro('metal', s * .14, .93, 0, .13, .11, .3, A, 10); por('metal', new T.SphereGeometry(.19, 12, 8, 0, 6.283, 0, 1.7), TR(s * .33, 1.52, 0, 0, 0, -s * .3), A); cilindro('metal', s * .39, 1.28, .03, .08, .07, .42, A, 9, { rz: s * .12 }); por('metal', new T.SphereGeometry(.09, 9, 7), TR(s * .36, 1.03, .12), OURO); }
          por('metal', new T.SphereGeometry(.33, 16, 12).scale(1, 1.05, .72), TR(0, 1.38, 0), A); cilindro('metal', 0, 1.1, 0, .22, .27, .14, OURO, 14); caixa('liso', 0, 1.02, .2, .22, .3, .03, 0x9c1f33); caixa('metal', 0, 1.4, .235, .05, .34, .03, OURO); caixa('metal', 0, 1.46, .235, .26, .05, .03, OURO);
          por('metal', new T.SphereGeometry(.21, 16, 12).scale(.95, 1.15, 1), TR(0, 1.86, .01), A); caixa('liso', 0, 1.88, .195, .26, .045, .04, 0x14161c); caixa('metal', 0, 1.8, .21, .035, .24, .03, OURO); por('metal', new T.TorusGeometry(.2, .03, 6, 18).rotateX(PI / 2), TR(0, 1.7, 0), OURO);
          for (let i = 0; i < 7; i++) por('pano', new T.SphereGeometry(.085 - i * .006, 8, 6), TR(0, 2.14 - i * i * .012, .1 - i * .075), 0xb3243c);
          caixa('metal', 0, .74, .3, .075, .95, .025, 0xeef3f8); por('metal', new T.ConeGeometry(.053, .1, 4), TR(0, .22, .3, .785, PI), 0xeef3f8); caixa('metal', 0, 1.2, .3, .34, .05, .06, OURO); cilindro('liso', 0, 1.3, .3, .028, .028, .18, 0x3a1730, 7); bola('metal', 0, 1.41, .3, .05, OURO);
        }); redondos.push([-3.65, 2.95, .52]);
      }
    },
    luz: {
      casa() { vela(-3.85, .72, -3.45); vela(-.25, .88, -3.55); },
      aconchego() { // abajur, lampião e um fio de lâmpadas
        cilindro('madeira', -3.85, .78, -3.45, .13, .17, .1, VIGA, 12); cilindro('metal', -3.85, .98, -3.45, .03, .04, .34, OURO, 8); por('vidro', new T.CylinderGeometry(.15, .28, .34, 16, 1, true), TR(-3.85, 1.27, -3.45), 0xf7dfae); por('liso', new T.TorusGeometry(.28, .018, 5, 20).rotateX(PI / 2), TR(-3.85, 1.1, -3.45), 0xa3423a); bola('lanterna', -3.85, 1.2, -3.45, .09, 0xffe2ae); luzinha(-3.85, 1.2, -3.4, 0xffb45e, 2.1);
        cilindro('metal', -.25, .92, -3.55, .1, .12, .08, 0x5a4630, 10); cilindro('vidroEscuro', -.25, 1.06, -3.55, .07, .09, .22, 0xffe6bc, 10); cilindro('metal', -.25, 1.19, -3.55, .03, .1, .07, 0x5a4630, 10); luzinha(-.25, 1.06, -3.45, 0xffa64a, 1);
        for (const [x0, x1] of [[-4.2, -1.4], [-1.4, 1.4], [1.4, 4.2]]) { let a = null; for (let i = 0; i <= 10; i++) { const k = i / 10, x = x0 + (x1 - x0) * k, y = 4.1 - Math.sin(k * PI) * .42, z = -Z + .42; if (a) { const L = Math.hypot(x - a[0], y - a[1]); caixa('liso', (x + a[0]) / 2, (y + a[1]) / 2, z, L, .018, .018, 0x3a2a1c, { rz: Math.atan2(y - a[1], x - a[0]) }); } a = [x, y]; if (i % 2) { por('lanterna', new T.SphereGeometry(.055, 8, 6), TR(x, y - .08, z), [0xffd98a, 0xffb26a, 0xffe9bd][i % 3]); luzinha(x, y - .08, z, 0xffb04e, .5); } } }
      },
      bosque() { // cogumelos no criado-mudo, pote de vaga-lumes e lanternas de folha
        cogumelo(-3.95, .72, -3.45, 1.25, 0x53e0a8, true); cogumelo(-3.68, .72, -3.3, .8, 0x53e0a8, true); cilindro('liso', -3.85, .74, -3.42, .26, .28, .05, 0x4f7f3c, 12);
        cilindro('vidroEscuro', -.25, 1.02, -3.55, .11, .11, .26, 0xd8ffe0, 12); cilindro('tabua', -.25, 1.18, -3.55, .09, .09, .06, 0xa87848, 10); for (let i = 0; i < 5; i++) luzinha(-.25 + Math.sin(i * 2.4) * .07, .95 + i * .04, -3.5, 0xd8ff6a, .34);
        nasVigas(() => { cilindro('madeira', 0, .32, .2, .02, .03, .5, 0x6a4b30, 6, { rx: 1.3 }); cilindro('liso', 0, .1, .38, .008, .008, .28, 0x6a4b30, 4); por('alquimia', new T.SphereGeometry(.13, 10, 8).scale(1, 1.25, 1), TR(0, -.14, .38), 0x8dffb4); for (let i = 0; i < 5; i++) por('liso', new T.ConeGeometry(.07, .22, 4), TR(Math.cos(i * 1.257) * .08, .03, .38 + Math.sin(i * 1.257) * .08, -i * 1.257, 0, .5), 0x4f7f3c); luzinha(0, -.14, .42, 0x7dffa0, 1.5); });
      },
      real() { // castiçais de ouro com cristal
        cilindro('metal', -3.85, .74, -3.45, .15, .18, .05, OURO, 14); cilindro('metal', -3.85, .96, -3.45, .025, .04, .42, OURO, 8); por('metal', new T.TorusGeometry(.18, .02, 6, 16, PI).rotateX(PI), TR(-3.85, 1.2, -3.45), OURO); for (const [x, y] of [[-.18, 1.2], [0, 1.18], [.18, 1.2]]) { cilindro('metal', -3.85 + x, y, -3.45, .05, .03, .04, OURO, 9); vela(-3.85 + x, y + .02, -3.45, .15, 0xfffaf0); }
        cilindro('metal', -.25, .92, -3.55, .09, .12, .07, OURO, 12); por('metal', new T.OctahedronGeometry(.13).scale(.75, 1.5, .75), TR(-.25, 1.15, -3.55), 0x8fd0ff); luzinha(-.25, 1.15, -3.45, 0x7ab8ff, 1);
        nasVigas(() => { por('metal', new T.CylinderGeometry(.13, .13, .05, 14).rotateX(PI / 2), TR(0, 0, .05), OURO); por('metal', new T.OctahedronGeometry(.07), TR(0, 0, .1), 0xc9455a); for (const s of [1, -1]) { por('metal', new T.TorusGeometry(.14, .018, 5, 12, PI).rotateX(PI), TR(s * .14, .06, .16), OURO); cilindro('metal', s * .28, .08, .16, .055, .03, .05, OURO, 9); vela(s * .28, .1, .16, .17, 0xfffaf0); } });
      }
    },
    parede: {
      casa() { },
      aconchego() { // papel florido, quadros e bandeirinhas
        forrar(pintado('papel_a', 256, 256, (g, w) => { g.fillStyle = '#efe3c6'; g.fillRect(0, 0, w, w); for (const x of [0, 128]) { g.fillStyle = '#c9d2ae'; g.fillRect(x, 0, 52, w); g.fillStyle = '#a9b78c'; g.fillRect(x, 0, 4, w); g.fillRect(x + 48, 0, 4, w); } for (const [x, y] of [[90, 48], [218, 176]]) { folha(g, x - 15, y + 15, 13, -.9, '#7f9a63'); folha(g, x + 15, y + 15, 13, .9, '#7f9a63'); flor(g, x, y, 10, '#c9655f'); } for (const [x, y] of [[90, 176], [218, 48]]) flor(g, x, y, 5, '#e0a848'); trama(g, w, w, .04); }), 1.7);
        const quadro = (x, y, w, h, pinta, i) => dentro(TR(x, y, .06), () => { caixa('madeira', 0, 0, 0, w + .14, h + .14, .07, [VIGA, 0xb98a52, 0x8a5230][i % 3]); por(pintado('quadro' + i, 256, 192, pinta), new T.PlaneGeometry(w, h), TR(0, 0, .045)); });
        const ceu = (g, a, b) => { const s = g.createLinearGradient(0, 0, 0, 192); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, 0, 256, 192); };
        const casa = g => { ceu(g, '#7ab8e0', '#f6e3b4'); g.fillStyle = '#6f9a55'; g.fillRect(0, 130, 256, 62); g.fillStyle = '#e9dcc0'; g.fillRect(92, 84, 84, 60); g.fillStyle = '#a3423a'; g.beginPath(); g.moveTo(80, 86); g.lineTo(134, 42); g.lineTo(188, 86); g.fill(); g.fillStyle = '#6b4527'; g.fillRect(124, 108, 22, 36); disco(g, 42, 96, 30, '#4c7a3c'); disco(g, 220, 100, 24, '#4c7a3c'); };
        const lago = g => { ceu(g, '#f2b27a', '#fbe6b8'); disco(g, 176, 84, 22, '#fff3cf'); g.fillStyle = '#7a6a8f'; g.beginPath(); g.moveTo(0, 112); g.lineTo(62, 50); g.lineTo(120, 112); g.lineTo(170, 72); g.lineTo(256, 112); g.fill(); g.fillStyle = '#4f8fa8'; g.fillRect(0, 110, 256, 82); g.fillStyle = 'rgba(255,243,207,.6)'; for (let i = 0; i < 6; i++) g.fillRect(160 - i * 3, 118 + i * 11, 34 + i * 6, 4); };
        const vaso = g => { ceu(g, '#3f5a5f', '#2f464c'); g.fillStyle = '#c98a3a'; g.fillRect(100, 118, 56, 56); for (let i = 0; i < 9; i++) flor(g, 128 + Math.cos(i * 2.2) * (16 + i * 4), 84 + Math.sin(i * 2.2) * (12 + i * 3), 11, ['#ff9ac4', '#fff3da', '#c9655f'][i % 3]); };
        dentro(TR(-X + .03, 0, 0, PI / 2), () => { quadro(-.45, 2.75, 1, .74, casa, 0); quadro(.55, 2.45, .6, .46, vaso, 1); quadro(.5, 3.25, .62, .46, lago, 2); }); dentro(TR(X - .03, 0, 0, -PI / 2), () => { quadro(0, 3.1, 1.1, .8, lago, 2); });
        for (let i = 0; i < 13; i++) { const k = i / 12, s = new T.Shape(); s.moveTo(-.16, 0); s.lineTo(.16, 0); s.lineTo(0, -.34); por('pano', new T.ShapeGeometry(s), TR(-X + .32, 3.95 - Math.sin(k * PI) * .35, 2.9 - k * 6, PI / 2), [0xa3423a, 0xe0a848, 0x5f8f9f, 0xf3e6c8][i % 4]); }
      },
      bosque() { // clareira pintada e hera nas vigas
        forrar(pintado('mural_b', 1024, 512, bosquePintado), 0); const verdes = [0x4f7f3c, 0x62954a, 0x3f6b35, 0x8fbf5f];
        const hera = (m, n, L) => dentro(m, () => folhagem(n, .3, v => { const x = rnd(-L, L); v.set(x, 4.25 - Math.pow(rnd(), 2) * (1.1 + Math.sin(x * 3) * .5), .2 + rnd(0, .14)); }, [0, 4.2, -.6, 1.4], verdes));
        hera(TR(0, 0, -Z), 120, X); hera(TR(-X, 0, 0, PI / 2), 90, Z); hera(TR(X, 0, 0, -PI / 2), 90, Z); for (let i = 0; i < 22; i++) { const s = i % 3, t = rnd(-3.6, 3.6); por('liso', new T.SphereGeometry(.06, 6, 5), s ? TR((s > 1 ? 1 : -1) * (X - .36), rnd(3.4, 4.2), t) : TR(t, rnd(3.6, 4.2), -Z + .4), [0xff9ac4, 0xffffff, 0xc79bff][i % 3]); }
      },
      real() { // adamascado azul, friso de ouro e estandartes
        forrar(pintado('papel_r', 256, 256, (g, n) => { adamascado(g, n, '#2a3f78', '#3f5a9c'); trama(g, n, n, .03); }), 1.25); for (const [m, L] of [[TR(0, 0, -Z), X * 2], [TR(-X, 0, 0, PI / 2), Z * 2], [TR(X, 0, 0, -PI / 2), Z * 2]]) dentro(m, () => { for (const y of [1.34, 4.12]) caixa('metal', 0, y, .06, L, .07, .06, OURO); });
        const m = pintado('estandarte', 256, 512, (g, w, h) => { g.fillStyle = '#9c1f33'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e0b04a'; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28); coroa(g, w / 2, h * .36, 56, '#f0c860'); for (let i = 0; i < 3; i++) folha(g, w / 2 + (i - 1) * 42, h * .64, 40, (i - 1) * .5, '#f0c860'); trama(g, w, h, .07); }, { side: T.DoubleSide });
        for (const s of [1, -1]) dentro(TR(s * (X - .12), 0, s < 0 ? 0 : 2.55, -s * PI / 2), () => { for (const x of s < 0 ? [-.6, .6] : [0]) { por(m, new T.PlaneGeometry(.8, 1.7, 1, 3), TR(x, 3.05, .04)); cilindro('metal', x, 3.93, .05, .035, .035, 1, OURO, 8, { rz: PI / 2 }); for (const t of [1, -1]) bola('metal', x + t * .5, 3.93, .05, .065, OURO); for (let i = 0; i < 7; i++) por('metal', new T.ConeGeometry(.035, .12, 5), TR(x - .36 + i * .12, 2.14, .04, 0, PI), OURO); } });
      }
    },
    cama: {
      casa() { dentro(TR(CAMA.x, 0, CAMA.z), () => { por('pano', new T.SphereGeometry(.5, 14, 10).applyMatrix4(new T.Matrix4().makeScale(1.25, .26, .6)), TR(0, .78, -1), 0xfaf5e8); const R = [0x3f6f8f, 0xa3423a, 0xd9ab4a, 0x4f7a4a, 0xe9dcc0]; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) caixa('pano', -.72 + i * .36, .75, .72 + j * .36, .355, .1, .355, R[(i + j * 2) % 5]); for (const a of [1, -1]) caixa('pano', a * .91, .6, .9, .04, .36, .74, R[0]); }); },
      aconchego() { // manta xadrez, travesseiros fofos e o urso
        const m = pintado('manta_a', 256, 256, xadrez, { side: T.DoubleSide }); manta(m, -.55, 1.24, .42); dentro(TR(CAMA.x, 0, CAMA.z), () => { por('pano', new T.CylinderGeometry(.09, .09, 1.95, 10).rotateZ(PI / 2), TR(0, .87, -.55), 0xf7ecd6); }); travesseiro(-.43, -1.02, 0xf7ecd6); travesseiro(.43, -1.02, 0xf7ecd6); travesseiro(0, -.82, 0xc9655f, .62, 'pano', .96);
        dentro(TR(CAMA.x + .5, .93, CAMA.z - .62, -.25), () => { const U = 0xa8703f, C = 0xe6c79a, e = (r, x, y, z, c, k = 1) => por('liso', new T.SphereGeometry(r, 12, 9).scale(1, k, 1), TR(x, y, z), c); e(.16, 0, .14, 0, U, 1.1); e(.1, 0, .13, .09, C); e(.13, 0, .39, .01, U); e(.06, 0, .36, .12, C); e(.02, 0, .38, .18, 0x2a1b10); for (const s of [1, -1]) { e(.05, s * .1, .5, 0, U); e(.016, s * .05, .42, .125, 0x2a1b10); e(.065, s * .17, .2, .06, U, 1.3); e(.075, s * .11, .04, .16, U); } caixa('liso', 0, .28, .12, .16, .05, .04, 0xa3212f); });
      },
      bosque() { // manta de folhas e arco florido na cabeceira
        const m = pintado('manta_b', 256, 256, (g, w) => { relva(g, w, w); for (let i = 0; i < 18; i++) flor(g, rnd(10, w - 10), rnd(10, w - 10), 7, ['#ff9ac4', '#ffffff', '#c79bff'][i % 3]); }, { side: T.DoubleSide }); manta(m, -.55, 1.24, .42);
        travesseiro(-.43, -1.02, 0xe8f2d4); travesseiro(.43, -1.02, 0xe8f2d4); dentro(TR(CAMA.x, 0, CAMA.z), () => {
          const verdes = [0x4f7f3c, 0x62954a, 0x8fbf5f]; por('madeira', new T.TorusGeometry(.92, .05, 7, 22, PI).scale(1, .62, 1), TR(0, 1.42, -1.42), 0x6a4b30); folhagem(70, .24, v => { const a = rnd(0, PI); v.set(Math.cos(a) * .92 + rnd(-.06, .06), 1.42 + Math.sin(a) * .57 + rnd(-.06, .08), -1.36 + rnd(-.04, .1)); }, [0, 1.2, -1.7, 1], verdes);
          for (let i = 0; i < 11; i++) { const a = .15 + i * .284; por('liso', new T.IcosahedronGeometry(.075), TR(Math.cos(a) * .94, 1.42 + Math.sin(a) * .6, -1.28), [0xff9ac4, 0xffffff, 0xc79bff][i % 3]); } for (const a of [1, -1]) folhagem(18, .2, v => v.set(a * .92 + rnd(-.09, .09), rnd(.1, .8), 1.34 + rnd(-.04, .1)), [a * .92, .4, 1.2, .5], verdes); luzinha(0, 1.9, -1.2, 0xd8ff8a, .6);
        });
      },
      real() { // veludo bordado, borda de pele e cabeceira com a coroa
        const m = pintado('manta_r', 256, 256, (g, w) => { adamascado(g, w, '#4a2468', '#6a3c90'); for (const [d, l] of [[6, 10], [24, 3]]) { g.strokeStyle = '#e0b04a'; g.lineWidth = l; g.strokeRect(d, d, w - 2 * d, w - 2 * d); } trama(g, w, w, .04); }, { side: T.DoubleSide }); manta(m, -.5, 1.24, .46);
        dentro(TR(CAMA.x, 0, CAMA.z), () => {
          for (let i = 0; i < 13; i++) por('liso', new T.SphereGeometry(.1, 7, 6), TR(-.9 + i * .15, .86, -.52 + Math.sin(i * 2.1) * .02), 0xfbf6ee); caixa('pano', 0, 1.3, -1.34, 1.62, .86, .07, 0x6a3c90); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) bola('metal', -.62 + i * .31, 1.05 + j * .25, -1.29, .03, OURO);
          for (const [x, y, w, h] of [[0, 1.76, 1.8, .09], [0, .86, 1.8, .07], [-.86, 1.3, .09, .95], [.86, 1.3, .09, .95]]) caixa('metal', x, y, -1.32, w, h, .1, OURO); for (let i = -2; i <= 2; i++) { const h = i ? (Math.abs(i) > 1 ? .2 : .14) : .28; por('metal', new T.ConeGeometry(.07, h, 5), TR(i * .13, 1.84 + h / 2, -1.32), OURO); bola('metal', i * .13, 1.87 + h, -1.32, .035, i % 2 ? 0x8fd0ff : 0xc9455a); } caixa('metal', 0, 1.84, -1.32, .66, .09, .1, OURO);
          for (const a of [1, -1]) { por('metal', new T.SphereGeometry(.13, 12, 9), TR(a * .92, .87, 1.3), OURO); por('metal', new T.SphereGeometry(.14, 12, 9), TR(a * .92, 1.47, -1.42), OURO); }
        }); travesseiro(-.43, -1, 0xfbf6ee); travesseiro(.43, -1, 0xfbf6ee); travesseiro(0, -.78, 0xb3243c, .6, 'pano', .98);
      }
    }
  };

  // ---------- troféus: uma taça a cada chefe da Torre e uma cabeça a cada marca do Bestiário ----------
  const MARCAS = { torre: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], bestiario: [1, 5, 15, 30, 50] };
  function taca(i) {
    const hex = i > 8 ? 0x8fe3ff : [0xc07a42, 0xd3dce4, 0xf3c64e][Math.floor(i / 3)], s = .9 + i * .03; dentro(TR(0, 0, 0, 0, 0, 0).multiply(new T.Matrix4().makeScale(s, s, s)), () => {
      cilindro('tabua', 0, .05, 0, .085, .1, .1, 0x4a2f1c, 10); cilindro('metal', 0, .14, 0, .02, .05, .1, hex, 8); por('metal', new T.SphereGeometry(.1, 12, 8, 0, 6.283, 1.45, 1.7).scale(1, 1.35, 1), TR(0, .31, 0), hex); por('metal', new T.TorusGeometry(.1, .012, 5, 14).rotateX(PI / 2), TR(0, .325, 0), hex); for (const a of [1, -1]) por('metal', new T.TorusGeometry(.045, .012, 5, 10), TR(a * .115, .26, 0), hex); if (i > 8) por('metal', new T.OctahedronGeometry(.07), TR(0, .42, 0), 0xffffff);
    }); if (i > 8) luzinha(0, .4, .05, 0x8fe3ff, .9);
  }
  const CABECAS = [
    () => { por('joia', new T.SphereGeometry(.17, 14, 10, 0, 6.283, 0, 1.9), TR(0, .05, 0), 0x5fc46a); },
    () => { por('liso', new T.SphereGeometry(.14, 12, 9), TR(0, .16, 0), 0x6fa04a); for (const s of [1, -1]) por('liso', new T.ConeGeometry(.05, .24, 5), TR(s * .2, .2, 0, 0, 0, -s * 1.3), 0x6fa04a); por('liso', new T.ConeGeometry(.03, .1, 5), TR(0, .14, .15, 0, 1.6), 0x5a8a3c); },
    () => { por('liso', new T.SphereGeometry(.15, 12, 9), TR(0, .15, 0), 0x7a5236); cilindro('liso', 0, .11, .14, .06, .075, .12, 0xa8795a, 10, { rx: PI / 2 }); for (const s of [1, -1]) { por('liso', new T.ConeGeometry(.02, .12, 5), TR(s * .09, .12, .15, 0, 0, -s * .3), 0xfff6e0); por('liso', new T.ConeGeometry(.045, .1, 4), TR(s * .1, .29, 0), 0x5f3f28); } },
    () => { por('liso', new T.SphereGeometry(.14, 12, 9), TR(0, .16, 0), 0x8a94a3); por('liso', new T.ConeGeometry(.075, .2, 8), TR(0, .12, .15, 0, PI / 2), 0xa9b3c0); bola('liso', 0, .13, .25, .025, 0x1c1e24); for (const s of [1, -1]) por('liso', new T.ConeGeometry(.05, .15, 4), TR(s * .09, .33, 0), 0x6f7987); },
    () => { por('liso', new T.SphereGeometry(.14, 12, 9), TR(0, .17, 0), 0xfaf3e2); por('metal', new T.ConeGeometry(.055, .18, 6), TR(0, .14, .17, 0, 2), OURO); for (const s of [1, -1]) { por('liso', new T.ConeGeometry(.04, .17, 4), TR(s * .1, .34, -.03, 0, 0, -s * .35), 0xc98a45); for (let i = 0; i < 3; i++) por('liso', new T.ConeGeometry(.04, .2, 4), TR(s * (.13 + i * .03), .08 + i * .05, -.07, 0, 0, s * 2.2), 0xc98a45); } }
  ];
  function estante({ torre = 0, bestiario = 0 }) {
    dentro(TR(-2.9, 0, -Z), () => {
      for (const y of [2.33, 3.02]) { caixa('madeira', 0, y, .24, 2.66, .07, .38, CLARA); for (const x of [-1.15, 0, 1.15]) caixa('madeira', x, y - .12, .17, .07, .18, .24, VIGA); }
      const fila = (marcas, tem, y, passo, peca) => marcas.forEach((m, i) => dentro(TR((i - (marcas.length - 1) / 2) * passo, y, .25), () => { if (tem >= m) peca(i); else cilindro('tabua', 0, .02, 0, .08, .09, .04, 0x4a2f1c, 10); })); // lugar vazio: só a base
      fila(MARCAS.torre, torre, 3.055, .262, taca); fila(MARCAS.bestiario, bestiario, 2.365, .5, i => { caixa('tabua', 0, .03, 0, .3, .06, .24, 0x4a2f1c); dentro(TR(0, .05, 0), CABECAS[i]); });
    });
  }

  // uso: { cama: 'real', ... }; o que falta é a peça de casa
  function montar(uso, trofeus) {
    luzes = []; redondos = []; const g = new T.Group(); for (const p in PECAS) (PECAS[p][uso[p]] || PECAS[p].casa)(); estante(trofeus); O.fechar(g);
    return { grupo: g, luzes, redondos };
  }
  window.Quarto = { montar, MARCAS };
})();
