// Os marcos da Capital que faltavam no teste: guilda, igreja, coliseu, sede do clã, loja de skins, portal e a saída pela ponte.
// Posições e cores seguem static/regions/capital_eldora.tmj.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, viga, por, folhagem } = O;
  const { volume, torre, casa, arvore, arbusto, placa, toldo, banco, poste } = C, PEDRA = 0xc9bda6, OURO = 0xd9ab4a, AZUL = 0x2c5cc0;

  function cipreste(x, z, h = 5) {
    cilindro('madeira', x, .5, z, .14, .22, 1, 0x7a5a40, 8);
    folhagem(150, .8, v => { const t = Math.pow(rnd(), 1.35), a = rnd(0, 6.283), r = (1 - t) * 1.05 * Math.sqrt(rnd(.4, 1)); v.set(x + Math.cos(a) * r, .7 + t * h, z + Math.sin(a) * r); }, [x, h * .42, z, h * .5], [0x2f6b3f, 0x3a7a48, 0x285a36]);
    C.REDONDOS.push([x, z, .5]);
  }
  const estandarte = (x, y, z, w, h, cor) => { caixa('metal', x, y + h / 2, z, w + .3, .07, .07, OURO); caixa('pano', x, y, z, w, h, .04, cor); caixa('metal', x, y, z + .03, w * .4, w * .4, .03, OURO, { rz: .785 }); };
  function escudo(x, y, z, r, cor) { cilindro('tabua', x, y, z, r, r, .1, cor, 20, { rx: Math.PI / 2 }); por('metal', new T.TorusGeometry(r, .07, 6, 24), TR(x, y, z + .04), OURO); for (const s of [1, -1]) { caixa('metal', x, y, z + .09, .09, r * 1.7, .03, 0xcfd6dc, { rz: s * .78 }); } }
  function estatua(x, z) {
    caixa('pedra', x, .35, z, .9, .7, .9, 0x9a968e); cilindro('pedra', x, 1.2, z, .17, .36, 1.1, 0xa9a59c, 10); bola('pedra', x, 1.95, z, .22, 0xb3afa6);
    for (const s of [1, -1]) caixa('pedra', x + s * .3, 1.45, z - .12, .34, .8, .08, 0xb3afa6, { rz: s * -.35 }); C.REDONDOS.push([x, z, .5]);
  }

  function guilda() {
    casa(-42, -36, {
      w: 12, d: 6.5, andares: 2, eixo: 'x', sobe: 4.3, cor: 0xeadbc0, corTelha: 0x2f7a48, viga: 0x6b3f22, folhas: 0x2f6b43, porta: 0, larg: 1.7, altp: 2.4, chamines: [[-3.4, -.8], [3.4, -.8]], trapeiras: [0],
      alas: [{ cx: -5, cz: 1.5, w: 3.8, d: 5.6, eixo: 'z', sobe: 2.9 }, { cx: 5, cz: 1.5, w: 3.8, d: 5.6, eixo: 'z', sobe: 2.9 }],
      extra: o => { escudo(0, 4.75, o.d / 2 + .6, .6, 0x2f7a48); for (const s of [1, -1]) estandarte(s * 2.1, 4.4, o.d / 2 + .5, .8, 2.2, 0x2f7a48); }
    });
    // quadro de missões ao lado da porta
    for (const s of [1, -1]) caixa('madeira', -37.6 + s * .95, .9, -32.9, .14, 1.8, .14, 0x7a5434); caixa('tabua', -37.6, 1.35, -32.9, 2, 1.1, .1, 0xa87a4a); for (let i = 0; i < 4; i++) caixa('liso', -38.3 + i * .46, 1.4 + (i % 2) * .12, -32.83, .32, .42, .02, 0xeadfc2, { rz: rnd(-.12, .12) });
    C.SOLIDOS.push([-38.7, -33.1, -36.5, -32.7]); cipreste(-49.3, -33.2); cipreste(-34.4, -33.6);
  }

  function igreja() {
    dentro(TR(53, 0, -36), () => {
      const c = 0xd8ccb4, t = 0x77734f;
      volume({ w: 7, d: 8, andares: 2, eixo: 'z', sobe: 3, cor: c, corAlta: c, baixa: 'pedra', alta: 'pedra', corTelha: t, viga: 0, balanco: 0, porta: 0, larg: 1.8, altp: 2.5, corPorta: 0x6b4226, empena: 'pedra' });
      for (const [x, z] of [[-3.7, 3.7], [3.7, 3.7], [-3.7, -3.6], [3.7, -3.6]]) torre(x, z, .85, 6.4, c, t, { cone: 2 });
      torre(0, -1, 1.9, 11.5, c, t, { cone: 3.4 });
      for (let i = 0; i < 4; i++) { const a = i * 1.571; caixa('liso', Math.sin(a) * 1.9, 10, -1 + Math.cos(a) * 1.9, 1.3, 1.7, .1, 0x3a2a1c, { ry: a }); } cilindro('metal', 0, 9.9, .98, .22, .5, .7, OURO, 12);
      cilindro('vidro', 0, 5.2, 4.2, 1.15, 1.15, .1, 0x6f8fa6, 24, { rx: Math.PI / 2 }); por('pedra', new T.TorusGeometry(1.18, .17, 6, 24), TR(0, 5.2, 4.26), PEDRA); for (let i = 0; i < 4; i++) caixa('pedra', 0, 5.2, 4.27, .08, 2.3, .06, PEDRA, { rz: i * .785 });
      for (const s of [1, -1]) estandarte(s * 2.35, 4.6, 4.3, 1.15, 2.8, 0x2f7a48);
    });
    C.SOLIDOS.push([48, -41, 58, -31.7]); estatua(50, -30.6); estatua(56, -30.6); for (const s of [1, -1]) for (let i = 0; i < 3; i++) arbusto(53 + s * 2.4, -28.6 + i * 1.7, .7, i === 1 ? [0xf6c945, 0x5f8a35] : undefined);
    arvore(46.5, -33, 1.2, C.LILAS);
  }

  function coliseu(cx, cz, R) {
    const n = 24, c = 0xe6d8bc;
    por('liso', new T.CircleGeometry(R - 2.4, 40), TR(cx, .06, cz, 0, -Math.PI / 2), 0xe3c489);
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * 6.2832, L = 2 * R * Math.tan(Math.PI / n) + .06, portao = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .3; // a = 0 aponta para a rua
      dentro(TR(cx, 0, cz, a), () => {
        const z = R - .5;
        if (!portao) { caixa('pedra', 0, 1.35, z, L, 2.7, 1, c, { ao: .7 }); caixa('liso', 0, 1.2, z + .5, L * .5, 1.7, .06, 0x241a14, { vista: true }); }
        caixa('pedra', 0, 3.9, z, L, 2.1, 1, c); caixa('liso', 0, 3.85, z + .5, L * .5, 1.3, .06, 0x241a14, { vista: true });
        caixa('pedra', 0, 2.78, z + .08, L + .1, .22, 1.2, PEDRA); caixa('pedra', 0, 5, z + .05, L + .1, .26, 1.25, PEDRA); if (i % 2) caixa('pedra', 0, 5.4, z, .8, .6, .5, c); else if (!portao) estandarte(0, 3.6, z + .62, .62, 2, AZUL);
        if (!portao) for (let k = 0; k < 3; k++) caixa('pedra', 0, .55 * (k + 1), z - .8 - (2 - k) * .5, L * (1 - .07 * (3 - k)), 1.1 * (k + 1), .56, 0xcdbf9f);
      });
      if (!portao) { const x = cx + Math.sin(a) * (R - 1.05), z = cz + Math.cos(a) * (R - 1.05); C.REDONDOS.push([x, z, 1.15]); }
    }
    for (const a of [.42, -.42, 1.85, -1.85, 2.75, -2.75]) torre(cx + Math.sin(a) * (R + .1), cz + Math.cos(a) * (R + .1), .9, 6, c, AZUL, { cone: 2.4 });
    for (const a of [.42, -.42]) C.REDONDOS.push([cx + Math.sin(a) * R, cz + Math.cos(a) * R, 1]);
    dentro(TR(cx, 0, cz + R + .1), () => escudo(0, 4.1, .35, .7, AZUL));
  }

  function sede() {
    dentro(TR(43, 0, 30.5), () => {
      const c = 0xe2d3b6, b = { cor: c, corAlta: 0xe9dcc0, baixa: 'pedra', alta: 'reboco', corTelha: AZUL, viga: 0x8a5a2c, balanco: 0 };
      volume(Object.assign({}, b, { w: 6, d: 6, andares: 3, eixo: 'z', sobe: 4.4, porta: 0, larg: 1.8, altp: 2.4 }));
      for (const s of [1, -1]) { volume(Object.assign({}, b, { cx: s * 4.6, cz: .2, w: 3.6, d: 5, andares: 2, eixo: 'z', sobe: 2.6 })); torre(s * 6.8, 2.8, 1.25, 5.6, c, AZUL, { cone: 2.8 }); torre(s * 3.4, -3, 1.2, 10, c, AZUL, { cone: 3.2 }); estandarte(s * 2.2, 4, 3.2, .8, 2.4, AZUL); }
      escudo(0, 5.6, 3.12, .8, AZUL);
    });
    C.SOLIDOS.push([34.8, 26, 51.2, 34.6]); estatua(40.6, 36); estatua(45.4, 36);
  }

  function skins() {
    const v = 0x6b3fae;
    casa(-43, -3.6, {
      w: 8, d: 6, andares: 2, eixo: 'x', sobe: 3.4, cor: 0xe9dcc8, corTelha: v, viga: 0x8a5a2c, folhas: v, porta: .6, trapeiras: [-2.3, 1], chamines: [[-3, -.9]],
      extra: o => {
        torre(o.w / 2, o.d / 2 - .8, .95, 6.2, 0xe9dcc8, v, { cone: 2.4 });
        dentro(TR(-2.7, 3, o.d / 2), () => toldo(0, .4, 2.4, 1.3, [v, 0xe9d9f5])); caixa('interior', -2.7, 1.9, o.d / 2 + .1, 2, 1.8, .06, 0x6a3f8f); caixa('madeira', -2.7, .92, o.d / 2 + .4, 2.3, .16, .8, 0x8a5a2c);
        [[-3.2, 0xf0e2ee], [-2.2, 0x3d3f7a]].forEach(([x, cor]) => { por('pano', new T.ConeGeometry(.34, .9, 10), TR(x, 1.45, o.d / 2 + .42), cor); cilindro('pano', x, 1.98, o.d / 2 + .42, .14, .17, .4, cor, 8); bola('liso', x, 2.3, o.d / 2 + .42, .12, 0xd9b48a); });
        placa(4.9, 3.6, 3.2, v, (x, y, z) => cilindro('metal', x, y, z, .2, .2, .04, OURO, 5, { rz: Math.PI / 2 }));
      }
    });
  }

  function portal(x, z) {
    const p = 0xa69a86; C.PORTAL = { x, z };
    cilindro('pedra', x, .1, z, 2, 2.15, .2, p, 28); cilindro('pedra', x, .28, z, 1.4, 1.5, .2, p, 24); dentro(TR(x, 2, z), () => { por('pedra', new T.TorusGeometry(1.15, .2, 8, 28), new T.Matrix4().makeScale(1, 1.35, 1), p); });
    for (const [a, b] of [[0, 3.78], [0, .45]]) por('metal', new T.OctahedronGeometry(.24), TR(x + a, b, z + .12), 0x4ab8ff); for (const s of [1, -1]) { por('metal', new T.OctahedronGeometry(.24), TR(x + s * 1.2, 2, z + .12), 0x4ab8ff); caixa('pedra', x + s * 1.55, .7, z + .5, .45, .9, .45, p); por('metal', new T.OctahedronGeometry(.2), TR(x + s * 1.55, 1.4, z + .5), 0x4ab8ff); }
    C.SOLIDOS.push([x - 1.8, z - .6, x + 1.8, z + .8]);
  }

  // [x, z, raio, nome no alto, quanto a câmera sobe para não ficar atrás de uma casa]
  const LUGARES = [[0, 0, 6.5, 'Praça do Cristal de Mana'], [0, -38, 9, 'Castelo de Eldora'], [-42, -32, 9, 'Guilda dos Aventureiros', .3], [53, -30, 7, 'Catedral de Eldora'], [-46, 26, 9, 'Coliseu'], [43, 36, 8, 'Sede do Clã', .1], [-43, -2, 5.5, 'Loja de Skins', .2], [13, -2, 5.5, 'Mercado do Aventureiro', .2], [-14.5, -1.5, 5, 'Taverna de Eldora', .32],
    [-12.5, 31, 6, 'Forja'], [12.5, 31, 6, 'Refino'], [-28, 26, 5.5, 'Tenda do Merlin'], [6.2, -6, 3.2, 'Portal das Regiões'], [0, 43, 5, 'Portão da Capital'], [0, 57, 7, 'Ponte para a Pradaria Inicial']];
  function construir() { guilda(); igreja(); coliseu(-46, 24.6, 6.9); sede(); skins(); portal(6.2, -8); window.Rio.ponte(); for (const [x, z] of [[-48.5, -25], [50.5, -25], [-38, 30.2], [33.5, 36.5], [-2.8, 48], [2.8, 48]]) poste(x, z); banco(-36, 29.8, .4); }
  window.Marcos = { construir, portal, LUGARES };
})();
