// O interior de cada prédio com serviço. perto: onde fica a porta na rua. gente: quem atende e quem só faz companhia.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, I = window.Interior, { T, rnd, TR, dentro, caixa, cilindro, bola, por, folhagem } = O;
  const { sala, vela, cadeira, lustre, bater, luz, chama, X, Z } = I, ESCURA = 0x4d3322, VIGA = 0x6b4527, CLARA = 0xa87848, OURO = 0xd9ab4a, ACO = 0xb9c0c8, FERRO = 0x3a3d42;
  const deitar = (x, y, z) => TR(x, y, z, 0, -Math.PI / 2);

  // ---------- peças ----------
  function balcao(x, z, w, cor, tampo = CLARA, viga = VIGA) {
    caixa('tabua', x, .52, z, w - .3, 1.04, .7, cor, { ao: .7 }); caixa('madeira', x, 1.1, z, w, .12, .98, tampo); caixa('metal', x, .16, z + .37, w - .3, .1, .04, OURO);
    const n = Math.round(w / .95); for (let i = 0; i <= n; i++) caixa('madeira', x - w / 2 + .2 + i * (w - .4) / n, .52, z + .38, .12, 1.04, .08, viga, { encostada: true });
    bater([[x - w / 2, z - .5, x + w / 2, z + .5]]);
  }
  function tapete(x, z, w, d, cor, borda = OURO) { caixa('liso', x, .015, z, w, .03, d, cor); for (const s of [1, -1]) { caixa('liso', x + s * (w / 2 - .18), .034, z, .07, .01, d - .3, borda); caixa('liso', x, .034, z + s * (d / 2 - .18), w - .3, .01, .07, borda); } }
  function bandeira(x, y, z, w, h, cor) { caixa('metal', x, y + h / 2, z, w + .3, .07, .07, OURO); caixa('pano', x, y, z, w, h, .04, cor); caixa('metal', x, y + .1, z + .03, w * .36, w * .36, .03, OURO, { rz: .785 }); for (const s of [1, -1]) caixa('pano', x + s * w * .25, y - h / 2 - .1, z, w * .5, .26, .03, cor); }
  function escudo(x, y, z, r, cor) { cilindro('tabua', x, y, z, r, r, .1, cor, 20, { rx: Math.PI / 2 }); por('metal', new T.TorusGeometry(r, .07, 6, 24), TR(x, y, z + .04), OURO); for (const s of [1, -1]) caixa('metal', x, y, z + .09, .1, r * 2.5, .03, ACO, { rz: s * .78 }); bola('metal', x, y, z + .12, r * .22, OURO); }
  function estante(x, z, w, h, encher) {
    caixa('madeira', x, h / 2, z - .22, w, h, .06, ESCURA); for (const s of [1, -1]) caixa('madeira', x + s * w / 2, h / 2, z, .1, h, .5, VIGA);
    const n = Math.round(h / .7); for (let i = 0; i <= n; i++) { const y = .1 + i * (h - .16) / n; caixa('madeira', x, y, z, w, .07, .5, CLARA); if (i < n) for (let k = x - w / 2 + .2; k < x + w / 2 - .12;) k += encher(k, y + .04, z, i); }
    bater([[x - w / 2, z - .3, x + w / 2, z + .3]]);
  }
  const livros = (x, y, z) => { const e = rnd(.07, .13), h = rnd(.34, .5); caixa('liso', x, y + h / 2, z + .04, e, h, .32, [0x7a2f2f, 0x2f4f7a, 0x3f6b45, 0x8a6a2c, 0x5a3a6b][Math.floor(rnd(0, 5))]); return e + (rnd() < .1 ? .22 : .015); };
  function caixote(x, z, cor, forma = 'fruta') { C.caixote(x, z, .8); for (let i = 0; i < 10; i++) forma === 'fruta' ? bola('liso', x + rnd(-.28, .28), .84 + rnd(0, .1), z + rnd(-.28, .28), .13, cor) : por('pedra', new T.DodecahedronGeometry(rnd(.13, .2)), TR(x + rnd(-.25, .25), .84, z + rnd(-.25, .25), i), cor); }
  function saco(x, z, cor = 0xc9ab7a) { por('pano', new T.SphereGeometry(.36, 10, 8), TR(x, .34, z).multiply(new T.Matrix4().makeScale(1, 1.05, .9)), cor); cilindro('pano', x, .74, z, .2, .11, .2, cor, 9); bater([], [[x, z, .3]]); }
  function lingotes(x, y, z, cor, n = 3) { for (let c = 0; c < n; c++) for (let i = 0; i < n - c; i++) por('metal', new T.CylinderGeometry(.1, .14, .62, 4, 1).rotateY(.785).rotateX(Math.PI / 2), TR(x + (i - (n - c - 1) / 2) * .26, y + .09 + c * .16, z), cor); }
  function moedas(x, y, z, n = 14) { for (let i = 0; i < n; i++) cilindro('metal', x + rnd(-.2, .2), y + rnd(.01, .1), z + rnd(-.16, .16), .06, .06, .02, 0xf0c24a, 8, { rx: rnd(-.3, .3) }); }
  function manequim(x, z, cor, detalhe, armadura) {
    cilindro('madeira', x, .06, z, .34, .38, .12, VIGA, 12); cilindro('madeira', x, .5, z, .05, .06, .9, VIGA, 6);
    if (armadura) { cilindro('metal', x, 1.25, z, .36, .25, .74, cor, 10); for (const s of [1, -1]) { por('metal', new T.SphereGeometry(.2, 10, 6), TR(x + s * .4, 1.55, z), detalhe); cilindro('metal', x + s * .46, 1.18, z, .09, .1, .56, cor, 8); } por('metal', new T.SphereGeometry(.21, 12, 8), TR(x, 1.92, z), cor); caixa('liso', x, 1.9, z + .19, .26, .05, .06, 0x15151a); caixa('pano', x, 2.18, z - .05, .06, .24, .3, 0xb8383a); caixa('metal', x, 1.3, z + .33, .16, .16, .04, OURO, { rz: .785 }); }
    else { por('pano', new T.ConeGeometry(.52, 1.15, 14, 1, true), TR(x, .92, z), cor); cilindro('pano', x, 1.42, z, .2, .26, .5, cor, 12); for (const s of [1, -1]) cilindro('pano', x + s * .32, 1.3, z, .07, .12, .6, cor, 8, { rz: s * .42 }); por('metal', new T.TorusGeometry(.26, .035, 6, 18), deitar(x, 1.2, z), detalhe); por('pano', new T.TorusGeometry(.2, .06, 6, 16), deitar(x, 1.66, z), detalhe); bola('liso', x, 1.9, z, .18, 0xe6cfae); }
    bater([], [[x, z, .4]]);
  }
  const espada = (x, y, z, h, cor = ACO) => { caixa('metal', x, y, z, .11, h, .04, cor); caixa('metal', x, y + h / 2 + .03, z, .36, .07, .07, OURO); caixa('madeira', x, y + h / 2 + .16, z, .06, .24, .06, ESCURA); };
  function fornalha(x, w, boca) {
    dentro(TR(x, 0, -Z), () => {
      caixa('pedra', 0, .4, .95, w, .8, 1.9, 0x7d7468, { ao: .6 }); for (const s of [1, -1]) caixa('pedra', s * (w / 2 - .45), 1.5, .8, .9, 1.5, 1.6, 0x8f8372); caixa('pedra', 0, 2.5, .8, w, .6, 1.6, 0x9a8f7e); caixa('pedra', 0, 3.6, .6, w * .62, 1.7, 1.2, 0x7d7468);
      caixa('pedra', 0, 1.5, .1, w - 1.8, 1.5, .1, 0x2b211c); caixa('brasa', 0, .84, .9, w - 1.9, .12, 1.3, 0xff7a2c); caixa('brasa', 0, 1.35, .18, w - 2, 1, .05, boca); caixa('metal', 0, 2.2, 1.62, w - 1.7, .12, .08, FERRO);
      for (let i = 0; i < 9; i++) por('pedra', new T.DodecahedronGeometry(rnd(.1, .17)), TR(rnd(-w / 2 + 1.1, w / 2 - 1.1), .92, rnd(.6, 1.4), i), 0x2a2320); chama(-.35, .95, .9); chama(.35, .95, .9);
    });
    luz(x, 1.7, -Z + 2.3); bater([[x - w / 2, -Z, x + w / 2, -Z + 1.95]]);
  }

  // ---------- salas ----------
  function bau(x, z, r, cor = 0x7a4a26) { // baú aberto, transbordando de ouro
    dentro(TR(x, 0, z, r), () => { caixa('tabua', 0, .32, 0, 1.2, .64, .8, cor); por('tabua', new T.CylinderGeometry(.4, .4, 1.2, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), TR(0, .72, -.42, 0, -1.9), cor); for (const s of [-.5, 0, .5]) caixa('metal', s, .33, .02, .1, .68, .82, OURO); caixa('metal', 0, .62, 0, 1.02, .1, .62, 0xf0c24a); for (let i = 0; i < 26; i++) cilindro('metal', rnd(-.46, .46), .7 + rnd(0, .08), rnd(-.26, .26), .08, .08, .025, 0xf6cf55, 8, { rx: rnd(-.5, .5) }); }); bater([], [[x, z, .7]]);
  }
  const gema = (x, y, z, r, cor, alto = 1.5) => por('metal', new T.OctahedronGeometry(r).applyMatrix4(new T.Matrix4().makeScale(.8, alto, .8)), TR(x, y, z, x * 3), cor);
  function frasco(x, y, z, s, cor) { por('vidroEscuro', new T.SphereGeometry(.13 * s, 10, 8), TR(x, y + .12 * s, z), cor); cilindro('vidroEscuro', x, y + .29 * s, z, .04 * s, .05 * s, .16 * s, cor, 8); cilindro('madeira', x, y + .39 * s, z, .05 * s, .04 * s, .07 * s, 0xb98650, 7); }
  function vaso(x, z, flores) { cilindro('liso', x, .32, z, .3, .2, .64, 0x3f6f9f, 14); cilindro('metal', x, .62, z, .31, .31, .06, OURO, 14); folhagem(22, .5, v => v.set(x + rnd(-.38, .38), rnd(.7, 1.3), z + rnd(-.38, .38)), [x, .5, z, .7], [0x5f8a35, 0x7da23f]); for (let i = 0; i < 12; i++) bola('liso', x + rnd(-.4, .4), rnd(.9, 1.45), z + rnd(-.3, .4), .08, flores[i % flores.length]); bater([], [[x, z, .35]]); }

  // Loja do Reino, da Flora: gemas, baús e flores
  const reino = () => sala({ fundo: [-6, 6], trave: false, alto: ['reboco', 0xe9dcc0], baixo: ['tabua', 0x8f2f35], viga: 0x6b3a1e, piso: [0xa8743f, 0x9a6838, 0xb37e49, 0x8f6034] }, () => {
    const AZUL = 0x2c4fae, VERMELHO = 0xa3212f;
    // vitrine real: coroa no alto e gemas de todas as cores nas prateleiras
    estante(0, -5.05, 7, 3, (x, y, z, i) => { const c = [0x4ab8ff, 0xff5a6a, 0x5ad08a, 0xc98aff, 0xffc64a][Math.floor(rnd(0, 5))]; if (rnd() < .55) { caixa('pano', x + .18, y + .05, z, .42, .1, .38, i % 2 ? AZUL : VERMELHO); gema(x + .18, y + .26, z + .02, .13, c); return .56; } caixa('tabua', x + .22, y + .14, z, .44, .28, .34, 0x7a4a26); caixa('metal', x + .22, y + .15, z + .18, .1, .12, .02, OURO); caixa('metal', x + .22, y + .29, z, .46, .03, .36, OURO); return .6; });
    dentro(TR(0, 3.55, -Z + .5), () => { caixa('tabua', 0, 0, -.14, 2.6, .9, .1, VERMELHO); for (const s of [1, -1]) { caixa('metal', 0, s * .45, -.1, 2.7, .07, .1, OURO); caixa('metal', s * 1.3, 0, -.1, .07, .9, .1, OURO); } caixa('metal', 0, -.18, 0, .9, .16, .12, OURO); for (let i = -2; i < 3; i++) { por('metal', new T.ConeGeometry(.1, i % 2 ? .3 : .44, 6), TR(i * .2, .06, 0), OURO); bola('metal', i * .2, i % 2 ? .22 : .3, 0, .05, 0xfff0b8); } });
    balcao(0, -2.1, 5.6, VERMELHO, 0xc08a52, 0x6b3a1e); moedas(-1.9, 1.16, -1.95, 24); for (const [x, c] of [[.9, 0x4ab8ff], [1.4, 0xff5a6a], [1.9, 0x5ad08a]]) { cilindro('metal', x, 1.22, -2, .15, .2, .1, OURO, 12); gema(x, 1.5, -2, .15, c); } caixa('liso', -.9, 1.18, -1.95, .6, .05, .44, 0xf3e8cb, { ry: .15 }); vela(2.5, 1.16, -2.25); vela(-2.5, 1.16, -2.25); luz(0, 3, -1);
    // pedestais com as gemas grandes
    for (const [x, z, c] of [[-4.6, .4, 0x4ab8ff], [4.6, .4, 0xc98aff]]) { cilindro('pedra', x, .1, z, .62, .7, .2, 0xd8ccb2, 16); cilindro('pedra', x, .55, z, .36, .46, .8, 0xe6dcc6, 16); cilindro('pedra', x, 1, z, .56, .4, .14, 0xd8ccb2, 16); por('metal', new T.TorusGeometry(.44, .04, 6, 24), deitar(x, 1.08, z), OURO); gema(x, 1.72, z, .36, c, 1.6); for (let i = 0; i < 4; i++) gema(x + Math.cos(i * 1.57) * .34, 1.24, z + Math.sin(i * 1.57) * .34, .11, c); bater([], [[x, z, .65]]); }
    bau(-6.7, -3, .5); bau(6.7, -3, -.5); bau(6.8, 2.6, -1.1, 0x5a3420); vaso(-3.9, -3.9, [0xff8aa8, 0xffffff, 0xffd35c]); vaso(3.9, -3.9, [0xffd35c, 0xff8aa8, 0xffffff]); vaso(-7, 4, [0xc98aff, 0xffffff]); vaso(7, 4.3, [0xff6a5a, 0xffd35c]);
    for (const s of [1, -1]) dentro(TR(s * (X - .12), 0, -.6, -s * Math.PI / 2), () => bandeira(0, 2.8, 0, 1.1, 2.1, s > 0 ? AZUL : VERMELHO)); dentro(TR(-6.9, 0, 1.4, 1.2), () => { caixa('tabua', 0, .45, 0, 1.5, .9, .8, 0x7a4a26); for (let i = 0; i < 4; i++) cilindro('liso', -.5 + i * .32, 1, 0, .07, .07, .7, 0xf3e8cb, 8, { rx: Math.PI / 2 }); }); bater([[-7.6, .6, -6.2, 2.2]]);
    luz(-4.8, 2.8, 2.4); luz(4.8, 2.8, 2.4); lustre(-2.9, 3.3); tapete(0, 2, 3.4, 5, AZUL); cilindro('metal', 0, .035, 2, .5, .5, .01, OURO, 24);
  });

  // Tenda do Merlin: panos listrados, estrelas, livros e a bola de cristal
  const tenda = () => sala({ fundo: [], lados: false, alto: ['tabua', 0x33265f], baixo: ['tabua', 0x4a3420], viga: 0x8a6238, piso: [0x7f5630, 0x74502c, 0x8a5c30, 0x6b4826] }, () => {
    const ROXO = 0x5a35a0, CREME = 0xe8d8b0, estrela = (x, y, z, r) => { for (const a of [0, .785]) caixa('metal', x, y, z, r, r, .03, 0xffd35c, { rz: a }); };
    const panos = L => { const n = Math.round(L / .8); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + .5) * L / n; cilindro('liso', x, 2.65, .2, L / n * .56, L / n * .5, 3.5, i % 2 ? CREME : ROXO, 10); por('liso', new T.SphereGeometry(L / n * .58, 10, 6).applyMatrix4(new T.Matrix4().makeScale(1, .6, .8)), TR(x, 4.15, .42), i % 2 ? ROXO : CREME); } caixa('metal', 0, 4.35, .5, L, .08, .08, OURO); };
    dentro(TR(0, 0, -Z), () => { panos(X * 2); for (const [x, y, r] of [[-6.2, 3, .24], [-2.6, 3.3, .18], [2.4, 3.2, .22], [6.4, 2.9, .2]]) estrela(x, y, .78, r); }); for (const s of [1, -1]) dentro(TR(s * X, 0, 0, -s * Math.PI / 2), () => panos(Z * 2));
    // mesa da bola de cristal e balcão
    balcao(1.6, -2, 4.6, 0x3a2a86, 0x9a6b3f, 0x5a3a24); estrela(1.6, .55, -1.6, .34); cilindro('metal', 2.9, 1.24, -2, .18, .26, .16, OURO, 14); bola('liso', 2.9, 1.24, -2, .1, OURO); por('alquimia', new T.SphereGeometry(.27, 18, 14), TR(2.9, 1.55, -2), 0x8fd0ff); caixa('liso', .7, 1.2, -1.95, .7, .08, .5, 0x7a2f2f, { ry: .2 }); caixa('liso', .7, 1.25, -1.95, .62, .03, .44, 0xf3e8cb, { ry: .2 }); moedas(-.1, 1.16, -1.9, 12); vela(3.6, 1.16, -2.2); luz(2.4, 2.6, -.8);
    estante(-4.6, -4.75, 4.6, 3, (x, y, z, i) => { if (i === 1 || rnd() < .25) { frasco(x + .1, y, z, 1, [0xff5a6a, 0x4ab8ff, 0x5ad08a, 0xffc64a][Math.floor(rnd(0, 4))]); return .34; } return livros(x, y, z); });
    estante(5.6, -4.75, 3.4, 2.4, (x, y, z, i) => { if (i % 2) { for (let k = 0; k < 3; k++) cilindro('liso', x + .14 + (k % 2) * .1, y + .08 + k * .09, z, .05, .05, .42, 0xefe0b8, 7, { rx: Math.PI / 2 }); return .5; } frasco(x + .12, y, z, 1.15, [0xc98aff, 0xff8a3c, 0x4be08a][Math.floor(rnd(0, 3))]); return .38; });
    // globo dos astros, baús de viagem e luneta
    dentro(TR(-5.6, 0, .6), () => { cilindro('madeira', 0, .08, 0, .5, .58, .16, VIGA, 14); cilindro('madeira', 0, .5, 0, .07, .1, .8, VIGA, 8); por('liso', new T.SphereGeometry(.46, 20, 14), TR(0, 1.36, 0), 0x2f4f9a); for (const [a, b] of [[0, 0], [1.2, .5], [.5, 1.4]]) por('metal', new T.TorusGeometry(.58, .025, 6, 36), TR(0, 1.36, 0, a, b), OURO); for (let i = 0; i < 9; i++) bola('metal', Math.cos(i * 2.4) * .44 * Math.cos(i * .7), 1.36 + Math.sin(i * .7) * .42, Math.sin(i * 2.4) * .44 * Math.cos(i * .7), .035, 0xfff0b8); }); bater([], [[-5.6, .6, .62]]);
    dentro(TR(6, 0, 1.4, -.6), () => { for (let i = 0; i < 3; i++) caixa('madeira', Math.cos(i * 2.09) * .3, .62, Math.sin(i * 2.09) * .3, .06, 1.3, .06, VIGA, { rz: Math.cos(i * 2.09) * .4, rx: -Math.sin(i * 2.09) * .4 }); cilindro('metal', 0, 1.5, 0, .1, .15, 1.3, OURO, 12, { rx: -1.05 }); cilindro('vidroEscuro', 0, 1.18, .57, .15, .15, .04, 0x8fd0ff, 12, { rx: -1.05 }); }); bater([], [[6, 1.4, .6]]);
    bau(-6.5, 3.4, 1); C.caixote(6.6, 3.9, .9); C.caixote(6.5, 3.8, .55, .9); C.barril(5.5, 4.4); saco(-5.3, 4.4, 0x8a6aa0); for (const [x, z] of [[-3, -2.6], [5, -.9]]) { cilindro('metal', x, .7, z, .03, .05, 1.4, OURO, 6); caixa('lanterna', x, 1.55, z, .22, .3, .22, 0xffd9a0); por('metal', new T.ConeGeometry(.22, .2, 6), TR(x, 1.8, z), OURO); bater([], [[x, z, .2]]); }
    luz(-4.2, 2.6, 1.2); luz(4.6, 2.6, 2.4); tapete(0, 2, 5, 4.8, ROXO); for (const [x, z, r] of [[0, 2, .5], [-1.6, .5, .2], [1.6, .5, .2], [-1.6, 3.5, .2], [1.6, 3.5, .2]]) caixa('liso', x, .036, z, r, .01, r, 0xffd35c, { ry: .785 });
  });

  // Casa de alquimia do Paracelso: caldeirão, alambique e ervas secando
  const alquimia = () => sala({ fundo: [6], piso: 'pedra', corPiso: 0x8f9488, baixo: ['pedra', 0x8d8a76], alto: ['reboco', 0xd6dcc0], viga: 0x4d3a24 }, () => {
    const VERDE = 0x2f6b55;
    dentro(TR(-4, 0, -2.3), () => { // caldeirão grande sobre brasas
      for (let i = 0; i < 10; i++) por('pedra', new T.DodecahedronGeometry(.22), TR(Math.cos(i * .628) * 1.1, .14, Math.sin(i * .628) * 1.1, i), 0x8f8372); cilindro('brasa', 0, .1, 0, .8, .9, .12, 0xff7a2c, 14); por('metal', new T.SphereGeometry(.95, 20, 12, 0, 6.283, 1.05, 2.1), TR(0, 1.05, 0), 0x34363b); por('metal', new T.TorusGeometry(.84, .09, 8, 28), deitar(0, 1.5, 0), 0x45484f); cilindro('alquimia', 0, 1.42, 0, .8, .8, .05, 0x1f7a4a, 24); for (const [x, z, r] of [[-.3, .2, .13], [.25, -.1, .17], [.1, .4, .1], [-.2, -.35, .09]]) por('alquimia', new T.SphereGeometry(r, 10, 6), TR(x, 1.46, z), 0x3fae72); caixa('madeira', .35, 1.95, -.1, .08, 1.3, .08, CLARA, { rz: -.35 });
    }); bater([], [[-4, -2.3, 1.35]]); luz(-4, 2.2, -.9);
    estante(-3.4, -5.05, 6.4, 3.3, (x, y, z, i) => { const c = [0xff5a6a, 0x4ab8ff, 0x5ad08a, 0xffc64a, 0xc98aff, 0xff8a3c][Math.floor(rnd(0, 6))]; if (rnd() < .2) { cilindro('liso', x + .14, y + .15, z, .15, .12, .3, 0xb98a5a, 10); return .38; } frasco(x + .1, y, z, rnd(.9, 1.3), c); return .34; });
    // bancada com o alambique
    balcao(2.9, -1.9, 5, VERDE, 0xa87848, 0x4d3a24); por('vidroEscuro', new T.SphereGeometry(.28, 14, 10), TR(1.5, 1.62, -1.9), 0xff8a5a); cilindro('metal', 1.5, 1.24, -1.9, .1, .18, .14, 0x3a3d42, 10); cilindro('vidroEscuro', 1.5, 1.98, -1.9, .06, .1, .24, 0xffb08a, 8); por('metal', new T.TorusGeometry(.4, .035, 6, 16, Math.PI), TR(1.9, 2.06, -1.9), 0xc98a4a); for (let i = 0; i < 4; i++) por('metal', new T.TorusGeometry(.13, .025, 6, 16), deitar(2.3, 1.55 + i * .12, -1.9), 0xc98a4a); frasco(2.3, 1.16, -1.9, 1.1, 0x4be08a);
    cilindro('pedra', 3.5, 1.27, -1.9, .2, .14, .22, 0xcfc6b4, 12); caixa('madeira', 3.58, 1.46, -1.9, .06, .36, .06, CLARA, { rz: -.5 }); caixa('liso', 4.4, 1.19, -1.85, .62, .06, .46, 0x2f5a3a, { ry: -.2 }); caixa('liso', 4.4, 1.23, -1.85, .54, .03, .4, 0xf3e8cb, { ry: -.2 }); vela(5.1, 1.16, -2.1); luz(3, 2.8, -.5);
    // maços de ervas pendurados na trave
    for (let i = 0; i < 7; i++) { const x = .8 + i * .95, c = [0x6f8a45, 0x9a6f9f, 0xc9a04a, 0x8aa85a][i % 4]; cilindro('liso', x, 4, -2.4, .015, .015, .34, 0xd8c49a, 4); for (let k = 0; k < 5; k++) cilindro('liso', x + Math.cos(k * 1.257) * .07, 3.56, -2.4 + Math.sin(k * 1.257) * .07, .025, .07, .6, c, 6, { rz: -Math.cos(k * 1.257) * .2, rx: Math.sin(k * 1.257) * .2 }); cilindro('liso', x, 3.82, -2.4, .06, .06, .06, 0xa3212f, 8); }
    // mesa de colheita: cogumelos, raízes e cestos
    caixa('madeira', -5.9, .84, 2, 2.2, .1, 1.5, CLARA); for (const a of [1, -1]) for (const b of [1, -1]) caixa('madeira', -5.9 + a * .95, .4, 2 + b * .6, .13, .8, .13, VIGA); for (const [x, z, s, c] of [[-6.5, 1.7, 1, 0xc8303a], [-6.2, 2.1, .7, 0xc8303a], [-5.7, 1.6, .9, 0x4a8fd0], [-5.3, 2, .65, 0x4a8fd0]]) { cilindro('liso', x, .89 + .12 * s, z, .05 * s, .07 * s, .24 * s, 0xf0e6d0, 8); por('liso', new T.SphereGeometry(.17 * s, 12, 7, 0, 6.283, 0, 1.6), TR(x, .89 + .22 * s, z), c); for (let i = 0; i < 4; i++) bola('liso', x + Math.cos(i * 1.57) * .1 * s, .89 + .34 * s, z + Math.sin(i * 1.57) * .1 * s, .025, 0xffffff); } bater([[-7.1, 1.2, -4.7, 2.8]]);
    C.barril(-7, 4.2); C.barril(-6.2, 4.6); saco(6.9, 4.2, 0x8aa070); saco(6.1, 4.5); vaso(7, 1.6, [0xc98aff, 0xffffff]); vaso(7, .2, [0x4ab8ff, 0xffffff]); estante(6.9, -5.05, 1.6, 2.2, livros); luz(4.6, 2.7, 2.6); lustre(-1, 3.2); tapete(0, 2.6, 3, 3.6, VERDE); cilindro('liso', 0, .036, 2.6, .55, .55, .01, OURO, 24); cilindro('liso', 0, .04, 2.6, .44, .44, .01, VERDE, 24);
  });

  const forja = () => sala({ piso: 'pedra', corPiso: 0x7d766c, baixo: ['pedra', 0x857b6e], alto: ['pedra', 0x9a8f80], viga: ESCURA }, () => {
    fornalha(-4.3, 4.4, 0xff9a4c);
    // fole ao lado do forno
    dentro(TR(-7, 0, -3.1, .5), () => { caixa('madeira', 0, .4, 0, .16, .8, .9, ESCURA); por('pano', new T.CylinderGeometry(.16, .5, 1.1, 4).rotateX(Math.PI / 2), TR(0, .95, 0), 0x7a4a2c); caixa('madeira', 0, 1.35, 0, .7, .07, 1.2, CLARA, { rx: .18 }); }); bater([[-7.6, -3.7, -6.4, -2.5]]);
    // bigorna sobre o cepo, com a peça em brasa
    cilindro('madeira', 0, .3, -1.25, .42, .5, .6, VIGA, 12); caixa('metal', 0, .68, -1.25, .5, .2, .34, FERRO); caixa('metal', 0, .88, -1.25, 1, .22, .42, 0x565b63); por('metal', new T.ConeGeometry(.19, .55, 10).rotateZ(Math.PI / 2), TR(-.76, .9, -1.25), 0x565b63); caixa('brasa', .1, 1.02, -1.22, .8, .05, .12, 0xffb03a); bater([], [[0, -1.25, .55]]); luz(0, 1.9, -.4);
    // tina para temperar
    cilindro('tabua', 2.1, .42, -2.1, .55, .46, .84, 0x7a5434, 16); cilindro('vidroEscuro', 2.1, .8, -2.1, .48, .48, .03, 0x2f5f7a, 16); for (const y of [.2, .66]) por('metal', new T.TorusGeometry(.53, .03, 5, 18), deitar(2.1, y, -2.1), FERRO); bater([], [[2.1, -2.1, .55]]);
    // parede das armas prontas
    dentro(TR(4.6, 0, -Z + .1), () => { caixa('tabua', 0, 2.3, .03, 5.6, 2.1, .08, 0x6b4a30); for (const y of [1.5, 3.1]) caixa('madeira', 0, y, .12, 5.6, .12, .14, ESCURA); for (let i = 0; i < 4; i++) espada(-2.4 + i * .5, 2.2, .2, 1.15 + (i % 2) * .25); escudo(.1, 2.3, .15, .52, 0xb8383a); for (let i = 0; i < 3; i++) { const x = 1.1 + i * .62; caixa('madeira', x, 2.25, .2, .07, 1.5, .07, VIGA); caixa('metal', x + .17, 2.72, .2, .3, .34, .05, ACO); caixa('metal', x + .33, 2.72, .2, .07, .54, .04, 0xdfe5ea); caixa('metal', x - .08, 2.72, .2, .14, .14, .06, FERRO); } });
    // bancada, carvão e metais
    balcao(4.6, -4.4, 5, 0x6b4a30, 0x8a6238, ESCURA); lingotes(3, 1.16, -4.4, 0xb87333); lingotes(4.2, 1.16, -4.4, ACO); lingotes(5.4, 1.16, -4.4, OURO, 2); caixa('metal', 6.3, 1.24, -4.3, .5, .14, .16, FERRO); caixa('madeira', 6.3, 1.2, -4, .07, .07, .6, CLARA); vela(2.4, 1.16, -4.5);
    manequim(6.6, -.9, 0x8f98a3, 0xc9a24a, true); manequim(6.6, 1.5, 0x4a4e5c, ACO, true); luz(5.6, 2.6, .8);
    caixote(-6.9, .3, 0x25211f, 'pedra'); caixote(-6.9, 1.4, 0x9a6a4a, 'pedra'); C.barril(-6.9, 3); C.barril(-6.2, 3.7); C.barril(-7, 4.2); lingotes(-5.4, 0, 1.2, ACO, 4); bater([[-6, .8, -4.8, 1.6]]);
    bandeira(1, 3, -Z + .16, .9, 1.7, 0xb8383a); dentro(TR(-X + .12, 0, .6, Math.PI / 2), () => bandeira(0, 2.8, 0, 1, 2, 0xb8383a)); tapete(0, 3.2, 2.6, 2.6, 0x5c3a30, 0x9a6b3f); C.barril(5.6, 4.6); C.caixote(6.7, 4.5, .8);
  });

  const refino = () => sala({ piso: 'pedra', corPiso: 0x8d7f70, baixo: ['tijolo', 0xa8644a], alto: ['tijolo', 0xb87a5c], viga: ESCURA }, () => {
    fornalha(-4.6, 3.8, 0xffb45a);
    // cadinho que derrama metal nos moldes
    cilindro('metal', -1.6, 1.5, -4.2, .55, .36, .8, FERRO, 14); cilindro('brasa', -1.6, 1.88, -4.2, .47, .47, .05, 0xffb03a, 14); for (const s of [1, -1]) caixa('metal', -1.6 + s * .75, 1.1, -4.2, .12, 2.2, .12, FERRO); caixa('metal', -1.6, 2.15, -4.2, 1.7, .1, .12, FERRO); caixa('brasa', -1.6, .72, -3.6, .16, 1.1, .06, 0xffc04a); caixa('pedra', -1.6, .14, -3.3, 1.6, .28, .9, 0x7d7468); for (let i = 0; i < 3; i++) caixa('brasa', -2.05 + i * .45, .29, -3.25, .3, .03, .6, 0xff9a2c); bater([[-2.5, -4.8, -.7, -2.8]]); luz(-1.6, 1.4, -2.7);
    balcao(2.4, -1.5, 3.6, 0x7a4f36); lingotes(1.3, 1.16, -1.5, ACO); lingotes(2.2, 1.16, -1.5, 0xb87333); vela(3.9, 1.16, -1.7); for (const s of [1, -1]) { cilindro('metal', 3.1 + s * .3, 1.42, -1.4, .15, .08, .06, OURO, 10); } caixa('metal', 3.1, 1.4, -1.4, .05, .5, .05, OURO); caixa('metal', 3.1, 1.64, -1.4, .7, .04, .04, OURO);
    // couros esticados, tecidos e metais refinados
    for (const [x, c] of [[-6.9, 0xa8703f], [-5.5, 0x8a5a36]]) dentro(TR(x, 0, 1.7, .35), () => { for (const s of [1, -1]) caixa('madeira', s * .6, 1, 0, .1, 2, .1, VIGA); for (const y of [.35, 1.9]) caixa('madeira', 0, y, 0, 1.3, .1, .1, VIGA); por('liso', new T.CircleGeometry(.56, 9), TR(0, 1.12, .04).multiply(new T.Matrix4().makeScale(.9, 1.2, 1)), c); for (let i = 0; i < 6; i++) { const a = i * 1.047; caixa('liso', Math.cos(a) * .55, 1.12 + Math.sin(a) * .7, .03, .2, .03, .02, 0xe6d3b0, { rz: a }); } }); bater([[-7.6, 1.2, -4.8, 2.2]]);
    estante(3.4, -5.05, 3.2, 2.8, (x, y, z, i) => { if (i % 2) { lingotes(x + .2, y, z, [ACO, OURO, 0xb87333][Math.floor(rnd(0, 3))], 2); return .62; } cilindro('pano', x + .12, y + .15, z, .14, .14, .44, [0x8a4fd0, 0x3f6f9f, 0xb8383a, 0xe6d3b0][Math.floor(rnd(0, 4))], 10, { rx: Math.PI / 2 }); return .32; });
    estante(6.5, -5.05, 2, 2.8, (x, y, z) => { cilindro('vidroEscuro', x, y + .16, z, .09, .1, .32, [0x3f8f5a, 0x7a4a8f, 0xc98a2c][Math.floor(rnd(0, 3))], 8); return .27; });
    caixote(6.8, -1.2, 0xb87333, 'pedra'); caixote(6.8, -.1, 0x8f98a3, 'pedra'); caixote(6.8, 1, 0x4aa8d8, 'pedra'); for (let i = 0; i < 9; i++) cilindro('madeira', 6.2 + (i % 3) * .4, .17 + Math.floor(i / 3) * .3, 3.4, .16, .16, 1.8, 0x7d5636, 8, { rx: Math.PI / 2 }); bater([[5.9, 2.4, 7.3, 4.4]]);
    luz(4.5, 2.8, 1); saco(-6.8, 3.9); saco(-6, 4.3, 0xb8986a); C.barril(-7, -1); C.barril(-6.9, -.1); tapete(0, 3.3, 2.4, 2.4, 0x6b3a2c);
  });

  const guilda = () => sala({ fundo: [6], alto: ['reboco', 0xe6d8b4], viga: 0x5a3a24, piso: [0x9a6838, 0x8a5c30, 0xa8743f, 0x7f5630] }, () => {
    // quadro de missões
    dentro(TR(-4.6, 0, -Z + .12), () => {
      caixa('tabua', 0, 2.2, .04, 4.6, 2.5, .1, 0xa87a4a); for (const s of [1, -1]) { caixa('madeira', 0, 2.2 + s * 1.3, .1, 4.9, .18, .18, 0x5a3a24); caixa('madeira', s * 2.35, 2.2, .1, .18, 2.7, .18, 0x5a3a24); }
      for (let i = 0; i < 18; i++) { const x = -1.9 + (i % 6) * .76 + rnd(-.08, .08), y = 3 - Math.floor(i / 6) * .78 + rnd(-.06, .06), r = rnd(-.09, .09); caixa('liso', x, y, .11, .5, .62, .01, [0xf3e8cb, 0xeadfc2, 0xe3d2a6][i % 3], { rz: r }); for (let k = 0; k < 3; k++) caixa('liso', x, y + .12 - k * .1, .12, .34 - k * .06, .025, .005, 0x6b5a48, { rz: r }); bola('metal', x, y + .26, .13, .035, [0xb8383a, 0x2f7a48, OURO][i % 3]); }
      caixa('tabua', 0, 3.85, .12, 2, .42, .1, 0x2f7a48); caixa('metal', 0, 3.85, .18, .2, .2, .03, OURO, { rz: .785 });
    }); luz(-4.4, 3, -3);
    balcao(2.6, -2, 5.6, 0x2f6b43, CLARA, 0x5a3a24); for (let i = 0; i < 4; i++) caixa('liso', .6, 1.18 + i * .05, -2.1, .5, .05, .66, [0x7a2f2f, 0x2f4f7a, 0xd9c79a, 0x3f6b45][i], { ry: i * .13 }); caixa('liso', 1.7, 1.17, -1.9, .55, .02, .72, 0xf3e8cb, { ry: .1 }); cilindro('metal', 2.25, 1.26, -2, .08, .1, .16, 0x23262b, 8); caixa('liso', 2.3, 1.48, -2, .03, .42, .06, 0xf7f2e4, { rz: -.35 }); por('metal', new T.SphereGeometry(.15, 12, 6, 0, 6.283, 0, 1.57), TR(4.2, 1.16, -1.8), OURO); bola('metal', 4.2, 1.33, -1.8, .035, OURO); vela(4.9, 1.16, -2.1);
    estante(3.1, -5.05, 3.4, 3.4, livros); bandeira(.2, 2.9, -Z + .16, 1, 2.1, 0x2f7a48); escudo(.2, 1.15, -Z + .16, .4, 0x2f7a48);
    // mesa com o mapa das regiões
    caixa('madeira', -4.4, .86, 1.3, 3, .12, 1.9, CLARA); for (const a of [1, -1]) for (const b of [1, -1]) caixa('madeira', -4.4 + a * 1.3, .4, 1.3 + b * .75, .16, .8, .16, VIGA); caixa('liso', -4.4, .935, 1.3, 2.4, .02, 1.4, 0xe6d3a0); for (const [x, z, w, d, c] of [[-.6, -.2, .8, .5, 0x8aa85a], [.4, .2, .7, .6, 0xc9a55f], [.7, -.35, .4, .3, 0x6f9fb8]]) caixa('liso', -4.4 + x, .95, 1.3 + z, w, .01, d, c, { ry: x }); for (const [x, z, c] of [[-.5, -.1, 0xb8383a], [.5, .3, 0x2f5fb3], [.8, -.3, OURO]]) { cilindro('metal', -4.4 + x, 1.05, 1.3 + z, .02, .02, .22, FERRO, 5); caixa('pano', -4.32 + x, 1.12, 1.3 + z, .16, .1, .02, c); } vela(-5.6, .92, .7); bater([[-5.9, .3, -2.9, 2.3]]); cadeira(-5.2, 3, Math.PI); cadeira(-3.6, 3, Math.PI);
    lustre(-.6, 3.6); luz(3, 2.8, -.6); tapete(0, 2.6, 3.4, 4, 0x2f6b43); dentro(TR(-X + .12, 0, -1.4, Math.PI / 2), () => bandeira(0, 2.8, 0, 1, 2, 0x2f7a48)); manequim(7, 3.6, 0x8f98a3, 0x2f7a48, true); C.barril(7, -3.6); caixa('madeira', 6.6, .45, .3, .6, .12, 2.6, CLARA); for (const s of [1, -1]) caixa('madeira', 6.6, .2, .3 + s, .5, .4, .14, VIGA); bater([[6.2, -1, 7, 1.6]]);
  });

  const cla = () => sala({ piso: 'pedra', corPiso: 0xb0a590, baixo: ['pedra', 0xb0a48e], alto: ['pedra', 0xcabd9f], viga: 0x5a3a24 }, () => {
    const AZUL = 0x2c4fae; tapete(0, .9, 2.6, 8.4, AZUL); for (let i = 0; i < 2; i++) caixa('pedra', 0, .1 + i * .18, -4.6 - i * .3, 7 - i, .2, 1.9 - i * .6, 0xc9bda6); bater([[-3.5, -Z, 3.5, -3.7]]);
    // cadeira do líder e brasão
    caixa('tabua', 0, .8, -4.75, 1.3, .5, .9, 0x6b4226); caixa('tabua', 0, 1.75, -5.1, 1.4, 2, .2, 0x6b4226); caixa('pano', 0, 1.65, -4.97, 1, 1.5, .06, AZUL); for (const s of [1, -1]) { caixa('madeira', s * .6, 1.2, -4.75, .16, .14, .9, OURO); bola('metal', s * .65, 2.85, -5.1, .13, OURO); } escudo(0, 3.6, -Z + .2, .62, AZUL); luz(0, 2.8, -2.8);
    for (const s of [1, -1]) { bandeira(s * 2, 2.6, -Z + .16, 1.1, 2.6, AZUL); manequim(s * 3.2, -4.1, 0x9aa3ae, OURO, true); cilindro('pedra', s * 4.6, 2.1, -4.9, .32, .38, 4.2, 0xd8ccb2, 14); caixa('pedra', s * 4.6, .15, -4.9, 1, .3, 1, 0xb8aa94); }
    // mesa do conselho
    cilindro('madeira', -4.8, .92, .4, 1.5, 1.45, .12, CLARA, 24); cilindro('madeira', -4.8, .45, .4, .25, .5, .84, VIGA, 10); cilindro('liso', -4.8, .99, .4, 1.05, 1.05, .02, 0xe6d3a0, 24); caixa('metal', -4.8, 1.01, .4, .3, .02, .3, AZUL, { ry: .785 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .3; cilindro('metal', -4.8 + Math.cos(a) * .7, 1.08, .4 + Math.sin(a) * .7, .05, .08, .16, [AZUL, 0xb8383a][i % 2], 8); } vela(-4.8, 1, -.7); bater([], [[-4.8, .4, 1.5]]); cadeira(-6.8, .4, Math.PI / 2); cadeira(-4.8, 2.4, Math.PI); cadeira(-2.9, .9, -1.8);
    // tesouro
    bau(6.9, -3.2, -.5); bau(7, -1.7, -.8);
    balcao(4.9, 1.4, 3.2, 0x2f4a7a); caixa('liso', 4.2, 1.17, 1.4, .6, .02, .7, 0xf3e8cb); caixa('liso', 5.4, 1.2, 1.35, .5, .1, .4, 0x7a2f2f); vela(6.1, 1.16, 1.3); lustre(-3, 3.2); luz(5.2, 2.8, 1);
    dentro(TR(-X + .12, 0, -2.6, Math.PI / 2), () => bandeira(0, 2.8, 0, 1.1, 2.2, AZUL)); dentro(TR(-X + .12, 0, 2.6, Math.PI / 2), () => bandeira(0, 2.8, 0, 1.1, 2.2, AZUL));
  });

  const mercado = () => sala({ fundo: [-6.2, 6.2], alto: ['reboco', 0xf0dcae], viga: 0x6b4222 }, () => {
    estante(0, -5.05, 9.4, 3.1, (x, y, z, i) => {
      const c = [0xb8383a, 0x3f6f9f, 0xc98a2c, 0x3f8f5a, 0x7a4a8f][Math.floor(rnd(0, 5))], k = Math.floor(rnd(0, 4));
      if (k === 0) { cilindro('vidroEscuro', x + .08, y + .15, z, .1, .12, .3, c, 9); cilindro('vidroEscuro', x + .08, y + .36, z, .04, .05, .12, c, 6); return .32; } if (k === 1) { caixa('tabua', x + .18, y + .17, z, .4, .34, .34, 0x9a6b3f); caixa('metal', x + .18, y + .17, z + .18, .08, .1, .02, OURO); return .5; }
      if (k === 2) { cilindro('pano', x + .15, y + .16, z, .15, .15, .42, c, 10, { rx: Math.PI / 2 }); return .36; } cilindro('liso', x + .14, y + .14, z, .17, .11, .28, c, 10); return .42;
    });
    balcao(0, -2.1, 6, 0xb86a2c, CLARA, 0x5a3420);
    caixa('metal', -1.9, 1.5, -2.1, .06, .7, .06, OURO); caixa('metal', -1.9, 1.84, -2.1, 1, .05, .05, OURO, { rz: .1 }); for (const s of [1, -1]) { cilindro('metal', -1.9 + s * .46, 1.5 + s * .05, -2.1, .2, .1, .07, OURO, 12); cilindro('metal', -1.9 + s * .46, 1.68 + s * .05, -2.1, .01, .01, .3, OURO, 4); } cilindro('metal', -1.9, 1.18, -2.1, .2, .26, .06, OURO, 12); moedas(-1.44, 1.56, -2.1, 6);
    moedas(1.3, 1.16, -1.9, 26); caixa('liso', 2.1, 1.18, -2.1, .6, .06, .72, 0x7a2f2f, { ry: .12 }); caixa('liso', 2.1, 1.22, -2.1, .52, .02, .64, 0xf3e8cb, { ry: .12 }); vela(2.75, 1.16, -2.3); luz(0, 3, -1.2);
    // bancas de toldo
    for (const [x, cor, frutas] of [[-5.6, 0xf08a2c, [0xc9302c, 0x7fa83a, 0xe8a22c]], [5.6, 0x2f5fb3, [0x8a4fd0, 0x4aa8d8, 0xe0483f]]]) {
      for (const s of [1, -1]) caixa('madeira', x + s * 1.5, 1.2, .1, .12, 2.4, .12, VIGA); for (let i = 0; i < 6; i++) caixa('pano', x - 1.4 + i * .56, 2.42, .45, .56, .05, 1.5, i % 2 ? 0xf7e3bb : cor, { rx: .3 }); caixa('madeira', x, .8, .45, 3.2, .1, 1.2, CLARA, { rx: .16 }); caixa('tabua', x, .4, .3, 3, .8, .8, 0x9a6b3f);
      frutas.forEach((c, i) => { for (let k = 0; k < 9; k++) bola('liso', x - 1 + i + ((k % 3) - 1) * .26, .97 - (Math.floor(k / 3) - 1) * .05, .45 + (Math.floor(k / 3) - 1) * .3, .13, c); }); bater([[x - 1.6, -.4, x + 1.6, 1.1]]);
    } luz(-5.4, 2.7, 2.4); luz(5.4, 2.7, 2.4);
    saco(-7, 3.2); saco(-6.2, 3.7, 0xb8986a); saco(-7, 4.3, 0xd8c49a); C.barril(6.9, 3.6); C.barril(6.2, 4.3); C.caixote(7, 4.6, .8); lustre(-3.2, 3.4); tapete(0, 2.6, 3.2, 3.6, 0x2f5fb3); C.caixote(-7.2, -3.4, .9); C.caixote(-7.2, -3.4, .6, .9); C.barril(7.1, -3.3);
  });

  const skins = () => sala({ fundo: [], alto: ['reboco', 0xd9c6ea], baixo: ['tabua', 0x5a3a7a], viga: 0x4a2f5f, piso: [0x8a5c4a, 0x7d5244, 0x96664f, 0x704a3c] }, () => {
    const ROXO = 0x6b3fae;
    // três espelhos e o palco de prova
    for (const [x, r] of [[-1.6, .35], [0, 0], [1.6, -.35]]) dentro(TR(x, 0, -Z + .5 + Math.abs(x) * .16, r), () => { caixa('metal', 0, 1.9, 0, 1.36, 2.9, .1, OURO); caixa('vidroEscuro', 0, 1.9, .06, 1.16, 2.7, .03, 0x8fa8c8); caixa('liso', -.2, 2.2, .08, .1, 1.9, .01, 0xe6f0ff, { rz: -.25 }); bola('metal', 0, 3.42, 0, .14, OURO); });
    cilindro('madeira', 0, .12, -3.7, 1.5, 1.6, .24, 0x7a5234, 28); cilindro('liso', 0, .25, -3.7, 1.35, 1.35, .03, ROXO, 28); bater([[-2.6, -Z, 2.6, -2.4]]); luz(0, 3, -2.2);
    // provador e araras de roupa
    dentro(TR(5.6, 0, -4.4), () => { caixa('metal', 0, 3.3, .9, 3.4, .08, .08, OURO); for (let i = 0; i < 12; i++) caixa('pano', -1.5 + i * .27, 1.7, .9 + (i % 2) * .08, .28, 3.1, .07, i % 2 ? 0x8a3f9f : ROXO); }); bater([[3.8, -Z, 7.6, -3.2]]);
    for (const [z, cs] of [[-2.6, [0xb8383a, 0x2f5fb3, 0xf0e2ee, 0x3f8a5a, 0x2a2a3a, 0xe0a848]]]) dentro(TR(-5.4, 0, z), () => { for (const s of [1, -1]) { caixa('madeira', s * 1.6, 1.05, 0, .1, 2.1, .1, VIGA); caixa('madeira', s * 1.6, .06, 0, .12, .12, .9, VIGA); } caixa('madeira', 0, 2.05, 0, 3.3, .08, .08, OURO); cs.forEach((c, i) => { const x = -1.25 + i * .5; caixa('pano', x, 1.35, 0, .34, 1.15, .22, c); for (const s of [1, -1]) caixa('pano', x + s * .05, 1.62, .12, .1, .5, .1, c); caixa('metal', x, 1.98, 0, .3, .04, .04, OURO); }); }); bater([[-7.1, -3.1, -3.7, -2.1]]);
    [[-6.6, .6, 0x3d3f7a, OURO], [-5, 1.6, 0xb8383a, 0xf0e2ee], [-6.6, 3.2, 0xf0e2ee, ROXO], [6.8, 3.4, 0x2a2a3a, 0xb8383a]].forEach(m => manequim(...m)); manequim(6.8, 1.6, 0xd9ab4a, 0xf0e2ee, true); luz(-5, 2.8, 1.4);
    balcao(4.4, -1.2, 3.6, ROXO, 0xb98a5a, 0x4a2f5f); for (let i = 0; i < 4; i++) cilindro('pano', 3.2 + i * .3, 1.29, -1.2, .13, .13, .7, [0xe0a848, 0xb8383a, 0x3f9fe0, 0xf0e2ee][i], 10, { rx: Math.PI / 2 }); por('metal', new T.OctahedronGeometry(.16), TR(5.2, 1.36, -1.1), 0xc98aff); vela(5.8, 1.16, -1.3); luz(4.8, 2.7, .6); lustre(-2.8, 3.4); tapete(0, 2, 4, 4.6, 0x4a2f7a);
  });

  window.Salas = {
    taverna: { nome: 'Taverna de Eldora', placa: 'Taverna', perto: [-14.5, -2.2], construir: I.taverna, gente: [['barda', -1.7, -2.5], ['cliente1', 2.8, -.9], ['cliente2', -5.9, 2.2], ['cliente3', 6.2, 1.2]] },
    forja: { nome: 'Forja do Thorek', placa: 'Forja', perto: [-16.3, 33.3], construir: forja, gente: [['thorek', .1, -2.25]] },
    refino: { nome: 'Casa de Refino', placa: 'Refino', perto: [9.9, 33], construir: refino, gente: [['refinador', 2.4, -2.45]] },
    guilda: { nome: 'Guilda dos Aventureiros', placa: 'Guilda', perto: [-42, -32], construir: guilda, gente: [['lyria', 3.3, -2.95, [[3.3, -2.95], [.6, -2.95]]]] },
    cla: { nome: 'Sede do Clã', placa: 'Sede do Clã', perto: [43, 34.5], construir: cla, gente: [['intendente', 4.9, .45]] },
    mercado: { nome: 'Mercado do Aventureiro', placa: 'Mercado', perto: [13, 0], construir: mercado, gente: [['mercadora', 0, -3.05]] },
    skins: { nome: 'Loja de Skins', placa: 'Loja de Skins', perto: [-42.4, 0], construir: skins, gente: [['costureira', 4.4, -2.15]] },
    reino: { nome: 'Loja do Reino', placa: 'Loja do Reino', perto: [-14, -20], construir: reino, gente: [['flora', 0, -3.05]] },
    merlin: { nome: 'Tenda do Merlin', placa: 'Tenda do Merlin', perto: [-27, 32.6], construir: tenda, gente: [['merlin', 1.2, -3]] },
    alquimia: { nome: 'Casa de Alquimia do Paracelso', placa: 'Alquimia', perto: [11.4, -20], construir: alquimia, gente: [['paracelso', 3, -2.85]] }
  };
})();
