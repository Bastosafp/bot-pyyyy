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
  const { estandarte } = C;
  function escudo(x, y, z, r, k) { cilindro('madeira', x, y, z, r, r, .12, 0x5b3416, 24, { rx: Math.PI / 2 }); por('metal', new T.TorusGeometry(r, .07, 6, 28), TR(x, y, z + .05), OURO); por(window.Placas.brasao(k), new T.CircleGeometry(r * .98, 28), TR(x, y, z + .07)); }
  function estatua(x, z) {
    caixa('pedra', x, .35, z, .9, .7, .9, 0x9a968e); cilindro('pedra', x, 1.2, z, .17, .36, 1.1, 0xa9a59c, 10); bola('pedra', x, 1.95, z, .22, 0xb3afa6);
    for (const s of [1, -1]) caixa('pedra', x + s * .3, 1.45, z - .12, .34, .8, .08, 0xb3afa6, { rz: s * -.35 }); C.REDONDOS.push([x, z, .5]);
  }

  function guilda() {
    casa(-42, -36, {
      w: 12, d: 6.5, andares: 2, eixo: 'x', sobe: 4.3, cor: 0xeadbc0, corTelha: 0x2f7a48, viga: 0x6b3f22, folhas: 0x2f6b43, porta: 0, larg: 1.7, altp: 2.4, chamines: [[-3.4, -.8], [3.4, -.8]], trapeiras: [0],
      alas: [{ cx: -5, cz: 1.5, w: 3.8, d: 5.6, eixo: 'z', sobe: 2.9 }, { cx: 5, cz: 1.5, w: 3.8, d: 5.6, eixo: 'z', sobe: 2.9 }],
      extra: o => { escudo(0, 4.75, o.d / 2 + .6, .78, 'guilda'); for (const s of [1, -1]) estandarte(s * 2.1, 4.4, o.d / 2 + .5, .9, 2.2, 0x2f7a48, 'guilda'); }
    });
    // quadro de missões ao lado da porta
    for (const s of [1, -1]) caixa('madeira', -37.6 + s * .95, .9, -32.9, .14, 1.8, .14, 0x7a5434); caixa('tabua', -37.6, 1.35, -32.9, 2, 1.1, .1, 0xa87a4a); for (let i = 0; i < 4; i++) caixa('liso', -38.3 + i * .46, 1.4 + (i % 2) * .12, -32.83, .32, .42, .02, 0xeadfc2, { rz: rnd(-.12, .12) });
    C.SOLIDOS.push([-38.7, -33.1, -36.5, -32.7]); cipreste(-49.3, -33.2); cipreste(-34.4, -33.6);
  }

  // Catedral gótica: nave alta entre duas torres, com naves baixas dos lados, arcobotantes, portal fundo e rosácea
  function igreja() {
    const G = window.Gotico, c = 0xe6dac4, m = 0xd3c4a8, t = 0x3f9488; G.preparar();
    dentro(TR(53, 0, -36), () => {
      const agua2 = (x1, y1, x2, y2, z1, z2) => { const L = z2 - z1, S = Math.hypot(x2 - x1, y2 - y1), s = Math.sign(x1 - x2), n = [s * (y2 - y1) / S, Math.abs(x2 - x1) / S, 0]; por('telha', O.malha([x1, y1, z1, x1, y1, z2, x2, y2, z2, x2, y2, z1], [...n, ...n, ...n, ...n], [0, 0, L * .3, 0, L * .3, S * .3, 0, S * .3], null, s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]), null, t); };
      // nave
      caixa('cantaria', 0, .3, -.7, 10, .6, 8.9, m, { ao: .6 }); caixa('cantaria', 0, 3.9, -.7, 5.4, 6.6, 8.6, c); for (const s of [1, -1]) { caixa('cantaria', s * 2.72, 7.1, -.7, .24, .24, 8.7, m); agua2(s * 2.95, 7.05, 0, 10.5, -5.1, 3.5); }
      for (const z of [3.6, -5]) por('cantaria', O.malha([-2.7, 7.2, z, 2.7, 7.2, z, 0, 10.35, z], [0, 0, z, 0, 0, z, 0, 0, z].map(Math.sign), [0, 0, 1.62, 0, .81, .95], null, z > 0 ? [0, 1, 2] : [0, 2, 1]), null, c);
      for (const s of [1, -1]) caixa('cantaria', s * 1.4, 8.92, 3.62, 4.3, .24, .34, m, { rz: -s * .862 }); for (let z = -4.6; z < 3.2; z += .6) por('metal', new T.ConeGeometry(.07, .3, 5), TR(0, 10.62, z), OURO); G.cristal(0, 11.1, 3.6, 1);
      for (const s of [1, -1]) {
        // nave baixa, janelas, contrafortes e arcobotantes
        caixa('cantaria', s * 3.65, 2, -1.1, 1.9, 2.9, 6.6, c, { ao: .8 }); caixa('cantaria', s * 4.62, 3.4, -1.1, .2, .2, 6.7, m); agua2(s * 4.85, 3.4, s * 2.7, 4.9, -4.5, 2.2); for (const z of [-4.42, 2.12]) por('cantaria', O.malha([s * 4.6, 3.4, z, s * 2.7, 3.4, z, s * 2.7, 4.75, z], [0, 0, z, 0, 0, z, 0, 0, z].map(Math.sign), [0, 0, .6, 0, .6, .4], null, s * z > 0 ? [0, 2, 1] : [0, 1, 2]), null, c);
        for (const z of [-4.2, -2.1, 0]) { caixa('cantaria', s * 4.8, 1.9, z, .56, 3.8, .42, m, { ao: .7 }); caixa('cantaria', s * 4.9, .6, z, .66, 1.2, .52, m); G.pinaculo(s * 4.8, 3.8, z, .95, m); caixa('cantaria', s * 3.75, 5.02, z, 2.5, .2, .24, m, { rz: -s * .62 }); }
        dentro(TR(s * 4.6, 0, -1.05, s * Math.PI / 2), () => { [-2.1, 0].forEach((x, i) => G.vitral(-s * x, 1.25, 0, .72, 1.1, i % 2)); }); dentro(TR(s * 2.7, 0, -1.05, s * Math.PI / 2), () => { [-2.1, 0, 2.1].forEach((x, i) => G.vitral(-s * x, 5.1, 0, .66, 1, (i + 1) % 2)); });
        // torre da frente
        dentro(TR(s * 3.5, 0, 2.7), () => {
          G.prisma('cantaria', 0, 0, 0, 1.52, 1.62, .9, m); G.prisma('cantaria', 0, .9, 0, 1.3, 1.34, 8.5, c); for (const [y, r] of [[3.5, 1.44], [6.3, 1.44], [9.3, 1.6]]) { G.prisma('cantaria', 0, y, 0, r, 1.3, .2, m); G.prisma('cantaria', 0, y + .2, 0, 1.32, r, .1, m); }
          for (let i = -2; i < 3; i++) dentro(TR(0, 0, 0, i * Math.PI / 4), () => { const z = 1.3 * .924; if (Math.abs(i) < 2 || i * s > 0) { G.vitral(0, 4.1, z, .5, 1.25, (i + 4) % 2); G.chapa('liso', 0, 6.95, z + .04, .56, 1.3, 0x1d1a2a); G.moldura('cantaria', 0, 6.95, z, .56, 1.3, 0, .12, .15, m); } if (!i) { G.moldura('cantaria', 0, 1.25, z - .05, .7, 1.2, 0, .12, .16, m); por('metal', new T.SphereGeometry(.17, 10, 7, 0, 6.283, 0, 1.7), TR(0, 7.5, z + .1), OURO); } });
          for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; G.pinaculo(Math.sin(a) * 1.4, 9.55, Math.cos(a) * 1.4, .72, m); } G.ponta(0, 9.6, 0, 1.3, 5.4, t, 'telha'); G.cristal(0, 15.5, 0, .9);
        });
      }
      // agulha no meio do telhado e a abside, no fundo
      G.prisma('cantaria', 0, 9.6, -1.6, .5, .6, 1.9, c); G.prisma('cantaria', 0, 11.5, -1.6, .66, .5, .16, m); G.ponta(0, 11.6, -1.6, .55, 3.4, t, 'telha');
      G.prisma('cantaria', 0, .3, -5, 2.5, 2.6, 5.4, c); G.prisma('cantaria', 0, 5.6, -5, 2.72, 2.5, .22, m); G.prisma('telha', 0, 5.8, -5, .05, 2.8, 2.8, t, 8, .34); for (const i of [3, 4, 5]) dentro(TR(0, 0, -5, i * Math.PI / 4), () => G.vitral(0, 1.7, 2.34, .8, 1.9, i % 2));
      // portal: três arcos, cada um mais para fora que o outro, com a porta no fundo
      dentro(TR(0, .6, 3.6), () => {
        const w = 1.8, p = 2.2; caixa('interior', 0, 1.1, .02, w, p, .04, 0x7a4a22); G.florao(0, p, .05, w, 0); caixa('cantaria', 0, p + .05, .1, w, .2, .2, m);
        [[0, .22, .28, m], [.22, .44, .48, c], [.44, .68, .68, m]].forEach(([a, b, d, cor]) => G.moldura('cantaria', 0, 0, 0, w, p, a, b, d, cor)); for (const [e, z] of [[.22, .3], [.44, .5]]) G.moldura('metal', 0, 0, z, w, p, e - .03, e + .03, .03, OURO);
        for (const s of [1, -1]) { for (const [x, z] of [[1.12, .42], [1.36, .64]]) { cilindro('cantaria', s * x, 1.1, z, .07, .07, 2, c, 10); G.prisma('cantaria', s * x, 2.05, z, .14, .08, .16, m); G.prisma('cantaria', s * x, 0, z, .1, .15, .16, m); } G.pinaculo(s * 1.85, 2.3, .4, 1.1, m); caixa('cantaria', s * 1.85, 1.15, .36, .42, 2.5, .6, m, { ao: .75 }); caixa('lanterna', s * 1.85, 1.75, .78, .2, .34, .2, 0xffd9a0); por('metal', new T.ConeGeometry(.2, .2, 4), TR(s * 1.85, 2.02, .78, .785), 0x2b2724); C.LAMPADAS.push(mundo(s * 1.85, 1.75, 1)); }
        for (let i = 0; i < 4; i++) caixa('cantaria', 0, -.08 - i * .15, .6 + i * .18, 4 + i * .5, .15, .9 + i * .36, i % 2 ? c : m);
        C.PORTAS.push({ p: mundo(-w / 2 + .02, 0, .1), q: new T.Quaternion(), w: w - .04, h: p, cor: 0x7a4a2a, centro: mundo(0, 0, 1.4) });
      });
      G.rosacea(0, 6.72, 3.62, 1.15, m); for (const s of [1, -1]) caixa('cantaria', s * 1.15, 5.45, 3.66, 2, .14, .16, m); G.moldura('cantaria', 0, 8.35, 3.6, .5, .4, 0, .1, .12, m); G.florao(0, 8.35, 3.63, .5, .4);
    });
    C.SOLIDOS.push([47.9, -43.8, 58.1, -31.7]); anjo(50, -30.4); anjo(56, -30.4); for (const s of [1, -1]) for (let i = 0; i < 3; i++) arbusto(53 + s * 2.4, -28.4 + i * 1.7, .7, i === 1 ? [0xf6c945, 0x5f8a35] : undefined);
    arvore(45.4, -33, 1.2, C.LILAS); cipreste(60, -31.4, 5.6); cipreste(60.4, -36, 6.4); cipreste(60, -40.6, 5.8); cipreste(45.6, -38.6, 6.2);
  }
  function anjo(x, z) { // guardião de asas abertas segurando um cristal
    const G = window.Gotico, p = 0xf4eee2, b = 0xe2d5bc; dentro(TR(x, 0, z), () => {
      G.prisma('cantaria', 0, 0, 0, .55, .62, .25, b); G.prisma('cantaria', 0, .25, 0, .42, .46, .6, p); G.prisma('cantaria', 0, .85, 0, .5, .42, .14, b);
      por('cantaria', new T.LatheGeometry([[.36, 0], [.3, .2], [.2, .6], [.15, .82], [.2, 1.05], [.19, 1.2], [.07, 1.3], [.06, 1.36]].map(q => new T.Vector2(...q)), 16), TR(0, .99, 0), p); por('cantaria', new T.SphereGeometry(.14, 14, 10), TR(0, 2.46, .02), p); por('metal', new T.TorusGeometry(.19, .02, 6, 24), TR(0, 2.68, -.02, 0, 1.3), OURO);
      for (const s of [1, -1]) { // asa: ombro arredondado e penas que caem, cada vez mais curtas
        por('cantaria', new T.SphereGeometry(.5, 10, 6).applyMatrix4(new T.Matrix4().makeScale(.16, .62, .12)), TR(s * .3, 2.32, -.17, 0, 0, -s * .75), p);
        for (let i = 0; i < 6; i++) por('cantaria', new T.SphereGeometry(.5, 8, 6).applyMatrix4(new T.Matrix4().makeScale(.15, 1.25 - i * .13, .06)), TR(s * (.66 - i * .075), 1.98 - i * .02, -.2 + i * .012, 0, 0, s * (.2 - i * .03)), p);
        por('cantaria', new T.CylinderGeometry(.045, .07, .4, 8), TR(s * .12, 2, .16, 0, 1.15, s * .45), p);
      }
      por('metal', new T.OctahedronGeometry(.12), TR(0, 2, .36), 0x4ab8ff);
    }); C.REDONDOS.push([x, z, .55]);
  }

  function coliseu(cx, cz, R) {
    const n = 24, c = 0xe6d8bc;
    por('liso', new T.CircleGeometry(R - 2.4, 40), TR(cx, .06, cz, 0, -Math.PI / 2), 0xe3c489);
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * 6.2832, L = 2 * R * Math.tan(Math.PI / n) + .06, portao = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .3; // a = 0 aponta para a rua
      dentro(TR(cx, 0, cz, a), () => {
        const z = R - .5;
        if (!portao) { caixa('pedra', 0, 1.35, z, L, 2.7, 1, c, { ao: .7 }); caixa('liso', 0, 1.2, z + .5, L * .5, 1.7, .06, 0x241a14, { vista: true }); }
        caixa('pedra', 0, 3.9, z, L, 2.1, 1, c); if (!portao) caixa('liso', 0, 3.85, z + .5, L * .5, 1.3, .06, 0x241a14, { vista: true });
        caixa('pedra', 0, 2.78, z + .08, L + .1, .22, 1.2, PEDRA); caixa('pedra', 0, 5, z + .05, L + .1, .26, 1.25, PEDRA); if (i % 2) caixa('pedra', 0, 5.4, z, .8, .6, .5, c); else if (!portao) estandarte(0, 3.6, z + .62, .74, 2, 0x8a2a24, 'coliseu');
        if (!portao) for (let k = 0; k < 3; k++) caixa('pedra', 0, .55 * (k + 1), z - .8 - (2 - k) * .5, L * (1 - .07 * (3 - k)), 1.1 * (k + 1), .56, 0xcdbf9f);
      });
      if (!portao) { const x = cx + Math.sin(a) * (R - 1.05), z = cz + Math.cos(a) * (R - 1.05); C.REDONDOS.push([x, z, 1.15]); }
    }
    for (const a of [.42, -.42, 1.85, -1.85, 2.75, -2.75]) torre(cx + Math.sin(a) * (R + .1), cz + Math.cos(a) * (R + .1), .9, 6, c, AZUL, { cone: 2.4 });
    for (const a of [.42, -.42]) C.REDONDOS.push([cx + Math.sin(a) * R, cz + Math.cos(a) * R, 1]);
    dentro(TR(cx, 0, cz + R + .1), () => escudo(0, 4.1, .35, .95, 'coliseu'));
  }

  function sede() {
    dentro(TR(43, 0, 30.5), () => {
      const c = 0xe2d3b6, b = { cor: c, corAlta: 0xe9dcc0, baixa: 'pedra', alta: 'reboco', corTelha: AZUL, viga: 0x8a5a2c, balanco: 0 };
      volume(Object.assign({}, b, { w: 6, d: 6, andares: 3, eixo: 'z', sobe: 4.4, porta: 0, larg: 1.8, altp: 2.4 }));
      for (const s of [1, -1]) { volume(Object.assign({}, b, { cx: s * 4.6, cz: .2, w: 3.6, d: 5, andares: 2, eixo: 'z', sobe: 2.6 })); torre(s * 6.8, 2.8, 1.25, 5.6, c, AZUL, { cone: 2.8 }); torre(s * 3.4, -3, 1.2, 10, c, AZUL, { cone: 3.2 }); estandarte(s * 2.2, 4, 3.2, .9, 2.4, AZUL, 'cla'); }
      escudo(0, 5.6, 3.12, .95, 'cla');
    });
    C.SOLIDOS.push([34.8, 26, 51.2, 34.6]); estatua(40.6, 36); estatua(45.4, 36);
  }

  function skins() {
    const v = 0x6b3fae;
    casa(-43, -3.6, {
      w: 8, d: 6, andares: 2, eixo: 'x', sobe: 3.4, cor: 0xe9dcc8, corTelha: v, viga: 0x8a5a2c, folhas: v, porta: .6, trapeiras: [-2.3, 1], chamines: [[-3, -.9]],
      extra: o => {
        torre(o.w / 2, o.d / 2 - .8, .95, 6.2, 0xe9dcc8, v, { cone: 2.4 });
        dentro(TR(-2.7, 3, o.d / 2), () => toldo(0, .4, 2.4, 1.3, [v, 0xe9d9f5])); C.vao(-2.7, 1.9, o.d / 2 + .14, 2, 1.8, 0x8a5fb0); caixa('madeira', -2.7, .92, o.d / 2 + .4, 2.3, .16, .8, 0x8a5a2c);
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

  // Torre dos Cem Andares: cinco blocos de pedra escura, cada vez mais finos, com uma escada que sobe por fora em volta deles.
  function cemAndares(x, z) {
    const P = [0x7d7893, 0x77718f, 0x706a8b, 0x696287, 0x625a83], R0 = 3.8, H = 5.4, raio = b => R0 - b * .46, N = 20;
    const roda = (mat, y, a, b, h, cor, lados = N, ao) => { const g = new T.CylinderGeometry(a, b, h, lados, 1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a * 2.6, u.getY(i) * h * .42); por(mat, g, TR(0, y, 0), cor, ao); };
    dentro(TR(x, 0, z), () => {
      for (let i = 0; i < 3; i++) roda('pedra', .16 + i * .3, R0 + 1.25 - i * .32, R0 + 1.35 - i * .32, .32, 0x8d879c, 28, .7);
      for (let b = 0; b < 5; b++) {
        const r = raio(b), y = .9 + b * H; roda('pedra', y + H / 2, r - .12, r, H, P[b], N, b ? .9 : .7);
        roda('pedra', y + H - .05, r + .22, r, .5, 0x9a94aa); roda('metal', y + H + .25, r + .2, r + .2, .14, OURO);
        for (let i = 0; i < 8; i++) { const a = (i + (b % 2) * .5) * Math.PI / 4; if (!b && !i) continue; dentro(TR(0, 0, 0, a), () => { // janela em arco acesa, com a moldura de pedra
          const d = r - .06; C.vao(0, y + 3.3, d + .04, .62, 1.5, [0x58b8ff, 0x6f8cff, 0x9a6cff, 0xc45cff, 0xff5a9a][b]); for (const s of [1, -1]) caixa('pedra', s * .42, y + 3.3, d + .04, .2, 1.7, .3, 0xa39db2); caixa('pedra', 0, y + 4.2, d + .05, 1.15, .26, .36, 0xa39db2); caixa('pedra', 0, y + 2.45, d + .08, 1.1, .16, .44, 0xa39db2); }); }
      }
      for (let i = 0; i < 8; i++) if (i) dentro(TR(0, 0, 0, i * Math.PI / 4 + .39), () => { caixa('pedra', 0, 1.9, R0 + .1, .9, 3.8, .9, 0x6f6a84, { ao: .6 }); caixa('pedra', 0, 4.1, R0 - .05, .7, .7, .7, 0x8d879c, { rx: .5 }); });
      // a escada que sobe em caracol
      const voltas = 3.4, n = 92; for (let i = 0; i < n; i++) { const k = i / n, a = .75 + k * voltas * 6.2832, y = .9 + k * H * 5, r = raio(Math.min(4, Math.floor(k * 5))); dentro(TR(0, 0, 0, a), () => { caixa('pedra', 0, y, r + .3, 1.15 * r / R0 + .12, .2, .85, 0xb3adbf); if (i % 3 === 0) caixa('metal', 0, y + .45, r + .68, .07, .8, .07, OURO); }); }
      // portão: arco de pedra, runas acesas e a passagem de mana
      dentro(TR(0, .9, R0 - .1), () => {
        C.vao(0, 1.55, .34, 2, 3.1, 0x7b5cff); for (const s of [1, -1]) { caixa('pedra', s * 1.35, 1.7, .3, .72, 3.4, .9, 0x9a94aa, { ao: .7 }); for (let i = 0; i < 4; i++) { caixa('runa', s * 1.35, .6 + i * .72, .77, .07, .42, .04, 0xbfe6ff, { rz: i % 2 ? .5 : 0 }); caixa('runa', s * 1.35 + .09, .68 + i * .72, .77, .05, .24, .04, 0xbfe6ff, { rz: i % 2 ? -.6 : .9 }); } estandarte(s * 2.35, 2.2, .55, .9, 2.6, 0x4b2c8f, 'reino'); }
        caixa('pedra', 0, 3.6, .3, 3.7, .55, 1, 0xa39db2); caixa('metal', 0, 3.93, .3, 3.9, .12, 1.1, OURO); for (let i = -2; i < 3; i++) por('metal', new T.OctahedronGeometry(i ? .18 : .34), TR(i * .75, i ? 4.15 : 4.35, .5), i ? OURO : 0x9a6cff);
        for (let i = 0; i < 3; i++) caixa('pedra', 0, -.15 - i * .3, 1.35 + i * .42, 3.6 + i * .6, .3, 1, 0xa39db2);
      });
      // coroa de pontas e o cristal do alto
      const alto = .9 + H * 5, rt = raio(4); for (let i = 0; i < 8; i++) dentro(TR(0, 0, 0, i * Math.PI / 4), () => { por('pedra', new T.ConeGeometry(.36, 2.6, 4), TR(0, alto + 1.5, rt + .05, 0, .16), 0x8d879c); });
      por('runa', new T.OctahedronGeometry(1.15), new T.Matrix4().makeScale(1, 1.9, 1).setPosition(0, alto + 3.2, 0), 0xc9a6ff); for (let i = 0; i < 4; i++) por('runa', new T.OctahedronGeometry(.28), TR(Math.sin(i * 1.57 + .5) * 1.9, alto + 2.6 + i % 2 * .9, Math.cos(i * 1.57 + .5) * 1.9), 0x9fd0ff);
    });
    C.REDONDOS.push([x, z, R0 + .9]); for (const s of [1, -1]) { estatua(x + s * 2.9, z + R0 + 3.4); poste(x + s * 3.3, z + R0 + 6); }
  }

  // [x, z, raio, nome no alto, quanto a câmera sobe para não ficar atrás de uma casa]
  const LUGARES = [[0, 0, 6.5, 'Praça do Cristal de Mana'], [0, -38, 9, 'Castelo de Eldora'], [-42, -32, 9, 'Guilda dos Aventureiros', .3], [53, -30, 7, 'Catedral de Eldora'], [-46, 26, 9, 'Coliseu'], [43, 36, 8, 'Sede do Clã', .1], [-43, -2, 5.5, 'Loja de Skins', .2], [13, -2, 5.5, 'Mercado do Aventureiro', .34], [-14, -18.6, 5.5, 'Loja do Reino', .34], [13, -18.6, 5.5, 'Casa de Alquimia', .34], [-14.5, -1.5, 5, 'Taverna de Eldora', .32],
    [-12.5, 31, 6, 'Forja'], [12.5, 31, 6, 'Refino'], [-27, 32, 5.5, 'Tenda do Merlin', .24], [55.4, 31.5, 7, 'Torre dos Cem Andares', 0, 3], [6.2, -6, 3.2, 'Portal das Regiões'], [0, 43, 5, 'Portão da Capital'], [0, 57, 7, 'Ponte para a Pradaria Inicial']];
  function construir() { guilda(); igreja(); coliseu(-46, 24.6, 6.9); sede(); skins(); portal(6.2, -8); window.Rio.ponte(); for (const [x, z] of [[-48.5, -25], [50.5, -25], [-38, 30.2], [33.5, 36.5], [-2.8, 48], [2.8, 48]]) poste(x, z); banco(-36, 29.8, .4); cemAndares(55.4, 22.8); }
  window.Marcos = { construir, portal, LUGARES };
})();
