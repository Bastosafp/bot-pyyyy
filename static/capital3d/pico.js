// O Pico do Grifo: trilha em zigue-zague do vale até o ninho nevado, paredões, dois rios em cachoeira, pinheiros e portal,
// nos lugares de static/regions/pico_grifo.tmj (números em pico_dados.js).
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, por, malha, folhagem, suave, ruido, MAT } = O, { criarPinturas, pinheiro, noChao, flor, galho } = window.Natureza, { texAgua } = window.Rio;
  const D = window.PICO, R = window.criarRochedo(D), { casa, dentroMapa, marca, mato, alto, piso, COLUNA } = R, CASA = .65, m = b => (b - 30) * 1.3, S = Math.sin, K = Math.cos;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, NEVE = 13;

  // na beirada o piso não tem trilha: a cor da borda se repete na serra de fora
  const bordas = piso.image.data; for (let i = 0; i < 120; i++) for (const k of [i, 119 * 120 + i, i * 120, i * 120 + 119]) if (k < 119 * 120 || i < 58 || i > 66) { bordas[k * 4] = 40; bordas[k * 4 + 2] = 255; }

  const G = window.criarTerreno({
    estradas: [[1.3, [[31.2, 58], [31.2, 92]]]], terreiros: [], morros: [], planos: [], serra: [17, 10], malha: 192, neve: NEVE, piso,
    grama: [.95, 1.2, .62], terra: [1, .95, .86], semMato: (x, z) => dentroMapa(x, z) && ((marca(x, z) & 5) || mato(x, z) < .5 || alto(x, z) > NEVE - 1.5),
    // fora do mapa a serra continua ao norte e dos lados; ao sul é vale, para não tapar a câmera
    nivel(x, z, fora, serra, estrada) { const f = Math.max(Math.abs(x), -z) - 39, h = alto(x, z) + .14 * (ruido((x + 80) / 160, (z + 80) / 160, 40, 40, 4) - .5); const crista = Math.abs(ruido((x + 80) / 160, (z + 80) / 160, 14, 14, 9) - .5) * 26 + Math.abs(ruido((x + 80) / 160, (z + 80) / 160, 34, 34, 10) - .5) * 9; return f > 0 ? h + (suave(0, 20, f) * serra + suave(1, 9, f) * crista) * (1 - .6 * suave(52, 34, Math.abs(x)) * suave(-34, -40, z)) * suave(34, 6, z) * suave(1.5, 12, estrada) : h; }
  });

  // ---------- rios: uma fita que desce em degraus; onde cai, vira cachoeira ----------
  const QUEDAS = [];
  function rios(grupo) {
    const p = [], n = [], u = [], c = [], ix = [], L = 8;
    for (const curso of D.agua) {
      const eixo = new T.CatmullRomCurve3(curso.map(([x, z]) => new T.Vector3(m(x), 0, m(z))), false, 'centripetal'), nos = curso.length - 1, q = nos * 8; let anda = 0, antes = null, caindo = 0;
      for (let i = 0; i <= q; i++) {
        const t = i / q, k = Math.min(nos - 1, Math.floor(t * nos)), f = t * nos - k, e = curso[k], g = curso[k + 1], o = eixo.getPoint(t), d = eixo.getTangent(t), y = (e[2] + (g[2] - e[2]) * f) * 1.3, l = (e[3] + (g[3] - e[3]) * f) * 1.3 + .45, passo = antes ? Math.hypot(o.x - antes.x, o.z - antes.z, y - antes.y) : 0;
        const cai = Math.min(1, Math.max(0, ((e[2] - g[2]) / Math.hypot(g[0] - e[0], g[1] - e[1]) - .22) * 4)); anda += passo;
        if (caindo > .5 && cai < .5) QUEDAS.push([o.x, y, o.z, l]); caindo = cai; antes = { x: o.x, y, z: o.z };
        for (let j = 0; j <= L; j++) { const s = j / L * 2 - 1; p.push(o.x - d.z * s * l, y + cai * .12 * (1 - s * s), o.z + d.x * s * l); n.push(0, 1, 0); u.push(s * l, anda); c.push(cai, Math.abs(s), 0); if (i && j) { const b = i * (L + 1) + j + (p.base || 0); ix.push(b - L - 2, b - L - 1, b - 1, b - 1, b - L - 1, b); } }
      }
      p.base = p.length / 3;
    }
    const mat = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: true }), tA = texAgua();
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tAgua: { value: tA } }); s.vertexShader = 'varying vec2 vRio;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRio=uv;');
      s.fragmentShader = 'uniform float uTempo; uniform sampler2D tAgua; varying vec2 vRio;\n' + s.fragmentShader.replace('#include <color_fragment>', `
        float t=uTempo*${calmo ? '.15' : '1.'}, cai=vColor.r, lado=vColor.g; vec2 q=vec2(vRio.x,vRio.y-t*1.1);
        float a=texture2D(tAgua,q*vec2(.2,.15)).r, b=texture2D(tAgua,q.yx*vec2(.21,.17)+vec2(.3,t*.02)).r, fio=texture2D(tAgua,vec2(vRio.x*.42,(vRio.y-t*4.2)*.045)).r, fino=texture2D(tAgua,vec2(vRio.x*.9+.3,(vRio.y-t*5.5)*.07)).r;
        float rede=min(a,b)*1.7+a*.2, beira=smoothstep(.62,.96,lado+(a-.4)*.3);
        vec3 cor=mix(vec3(.004,.2,.42),vec3(.03,.36,.52),rede)+vec3(.05,.2,.22)*rede; cor=mix(cor,vec3(.75,.85,.88),beira*.75);
        vec3 queda=mix(vec3(.12,.42,.62),vec3(.92,.97,1.),smoothstep(.12,.62,fio*.8+fino*.7)); cor=mix(cor,queda,smoothstep(.15,.7,cai));
        diffuseColor.rgb=cor*mix(.42,.7,cai); diffuseColor.a=mix(.93,.96,cai)*(1.-smoothstep(.93,1.,lado));`);
    };
    const o = new T.Mesh(malha(p, n, u, c, ix), mat); o.name = 'agua'; o.receiveShadow = true; o.renderOrder = 1; grupo.add(o);
  }

  // ---------- pinheiros do mapa, com neve do meio da serra para cima ----------
  const GRANDES = [[6.5, 5], [10.5, 6], [14.5, 6], [16.5, 10], [4.5, 13], [10.5, 13], [3.5, 18], [10.5, 19], [23.5, 5], [27.5, 6], [29.2, 3], [30.4, 1.8], [35, 3], [33.6, 1.8], [37.5, 5], [42.5, 7], [50.5, 2], [55.5, 5], [52.5, 7], [49.5, 14], [46.5, 16]];
  const TRIOS = [[8.4, 6], [2.4, 13], [12.5, 14], [20.3, 22], [.7, 23], [.7, 26], [23.3, 29], [.7, 31], [2.4, 35], [20.3, 35], [13.3, 37], [20.3, 40], [23.3, 44], [11.3, 51], [16.4, 53], [13.4, 54], [11.4, 55], [15.4, 56], [17.4, 56], [8.4, 57], [5.4, 58], [12.4, 58], [23.4, 57], [21.4, 59], [57.5, 10], [44.4, 14], [58.5, 17], [49.4, 19], [47.4, 20], [49.4, 21], [47.3, 24], [38.4, 25], [59.3, 25], [58.4, 28], [58.4, 32], [39.4, 32], [33.3, 33], [51.4, 36], [49.4, 39], [57.4, 39], [51.4, 44], [58.4, 44], [42.4, 48], [42.4, 50], [35.4, 50], [37.4, 51], [40.4, 51], [35.4, 54], [57.4, 56], [48.4, 58]];
  const TRILHAS = D.trilhas.map(l => l.map(([x, z]) => [m(x), m(z)])), dTrilha = (x, z) => { let d = 99; for (const l of TRILHAS) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], u = l[i][0] - a, v = l[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - a - u * t, z - b - v * t)); } return d; };
  const NEVADO = [0xbfd6cf, 0x9dbfb2, 0xd8e6e4], VERDE = [0x4d9d58, 0x3f8a4c, 0x5fae62];
  function pino(x, z, h) {
    if (marca(x, z) & 4) return; const naRocha = marca(x, z) & 1, frio = alto(x, z) + rnd(-1.2, 1.2) > NEVE - 3.5;
    dentro(TR(0, naRocha ? COLUNA[casa(x, z)] - alto(x, z) - .1 : 0, 0), () => pinheiro(x, z, h, !!(marca(x, z) & 2), frio ? NEVADO : VERDE));
  }
  // o tronco do desenho pode cair na trilha: anda para o lado até liberar
  function fora(x, z) { for (let i = 0; i < 12 && dTrilha(x, z) < 1.7; i++) { const e = .3, dx = dTrilha(x + e, z) - dTrilha(x - e, z), dz = dTrilha(x, z + e) - dTrilha(x, z - e), d = Math.hypot(dx, dz) || 1; x += dx / d * .25; z += dz / d * .25; } return [x, z]; }
  function mata() {
    for (const [x, z] of GRANDES) pino(...fora(m(x), m(z)), rnd(4.6, 5.6));
    for (const [x, z] of TRIOS) for (const [a, b, h] of [[0, -.35, 3.6], [-.7, .25, 2.7], [.75, .2, 2.2]]) pino(...fora(m(x) + a, m(z) + b), h * rnd(.9, 1.1));
    for (let i = 0, k = 0; i < 5000 && k < 130; i++) { const x = rnd(-38.6, 38.6), z = rnd(-14, 38.6), q = marca(x, z); if (q & 5 || mato(x, z) < .6 || alto(x, z) > NEVE - 4 || dTrilha(x, z) < 1.8 || q & 2 && z < 12 && rnd() < .6) continue; k++; noChao(x, z, () => C.arbusto(x, z, rnd(.45, .95), [0x4f8a3f, 0x3f7a3a, 0x6fa04a])); }
    for (let i = 0, k = 0; i < 2500 && k < 110; i++) { const x = rnd(-62, 62), z = rnd(-60, 56), f = Math.max(Math.abs(x), Math.abs(z)), y = G.altura(x, z); if (f < 40.5 || y > 26 || z > 39 && k % 3 || G.dEstrada(x, z) < 2.6) continue; k++; pinheiro(x, z, z > 39 ? rnd(2.6, 4) : rnd(4, 7), false, y > NEVE - 2 ? NEVADO : VERDE); }
  }

  const CINZAS = [0x8d8377, 0x7b7268, 0x9a9084, 0x716a63], pedra = (x, z, r) => { if (marca(x, z) & 5) return; const y = alto(x, z); noChao(x, z, () => { por('basalto', new T.DodecahedronGeometry(r), TR(x, r * .4, z, rnd(0, 6), rnd(-.5, .5)).multiply(new T.Matrix4().makeScale(1.15, .85, 1)), CINZAS[Math.floor(rnd(0, 4))]); if (y > NEVE - 1 && r > .3) por('liso', new T.SphereGeometry(r * .8, 8, 4, 0, 6.3, 0, 1.2), TR(x, r * .62, z).multiply(new T.Matrix4().makeScale(1.1, .5, 1)), 0xf2f6ff); }); if (r > .36 && marca(x, z) & 2) C.REDONDOS.push([x, z, r * .95]); };
  function pedras() {
    for (let i = 0; i < D.pedras.length; i += 3) { const x = m(D.pedras[i]), z = m(D.pedras[i + 1]); if (dTrilha(x, z) > 1.9) pedra(x, z, Math.min(.85, .3 + D.pedras[i + 2] * .045)); }
    for (let i = 0, k = 0; i < 9000 && k < 560; i++) { // lascas no pé dos paredões
      const x = rnd(-38, 38), z = rnd(-38, 38); if (!(marca(x, z) & 2)) continue; const y = alto(x, z); if (![[0, -1.1], [1.1, 0], [-1.1, 0]].some(([a, b]) => marca(x + a, z + b) & 1 && COLUNA[casa(x + a, z + b)] > y + .8)) continue; k++; pedra(x, z, rnd(.07, .28));
    }
    for (const [x, z] of [[11.6, 41.2], [15.4, 50.6], [50.8, 48.6]]) for (let i = 0; i < 9; i++) { const a = rnd(0, 6.283), r = rnd(.3, 1.5), X = m(x) + K(a) * r, Z = m(z) + S(a) * r; noChao(X, Z, () => por('basalto', new T.CylinderGeometry(.24, .3, .2, 7), TR(X, .06, Z, a), CINZAS[i % 4])); } // pedras rasas dos vaus
  }

  function penhascos() { // rochas da serra de fora, onde ninguém anda
    for (let i = 0; i < 90; i++) {
      const x = -60 + i % 15 * 8.5 + rnd(-3, 3), z = -58 + Math.floor(i / 15) * 7 + (i % 2) * 3 + rnd(-1.5, 1.5) + (i > 44 ? 14 : 0), f = Math.max(Math.abs(x), -z) - 39; if (f < 2.6) continue; const g = rnd(-.5, .5), n = Math.floor(rnd(9, 20)), topo = rnd(2.2, 5);
      for (let j = 0; j < n; j++) { const t = (j / n - .5) * n * .42, l = rnd(-1, 1), X = x + K(g) * t - S(g) * l, Z = z + S(g) * t + K(g) * l, h = topo * (1 - Math.abs(j / n - .5)) * rnd(.7, 1.1), y = G.altura(X, Z); por('basalto', new T.CylinderGeometry(.52, .56, h + 6, 6, 1), TR(X, y + h / 2 - 3, Z), CINZAS[j % 4]); if (y + h > NEVE - 1) por('liso', new T.CylinderGeometry(.44, .54, .12, 6, 1), TR(X, y + h + .05, Z), 0xeef4ff); }
    }
  }

  // ---------- ninho do grifo, com os ovos dourados ----------
  const NINHO = [m(32), m(2.1)];
  function ninho() {
    noChao(...NINHO, () => dentro(TR(NINHO[0], 0, NINHO[1]), () => {
      const W = [0x7a5636, 0x5f4128, 0x94703f, 0x6d4c2e];
      for (let i = 0; i < 90; i++) { const a = rnd(0, 6.283), h = rnd(0, 1), r = 1.15 + h * .45 + rnd(-.12, .12), l = rnd(.35, .7), y = .1 + h * .62; galho([[S(a - l) * r, y + rnd(-.08, .08), K(a - l) * r], [S(a) * (r + .1), y + rnd(-.04, .14), K(a) * (r + .1)], [S(a + l) * (r + rnd(-.05, .3)), y + rnd(-.05, .22), K(a + l) * (r + rnd(-.05, .3))]], rnd(.05, .085), .025, W[i % 4], 'madeira', 5); }
      O.cilindro('palha', 0, .24, 0, 1.2, 1, .3, 0xe8c98a, 16);
      folhagem(40, .34, v => { const a = rnd(0, 6.283), r = Math.sqrt(rnd()) * 1.05; v.set(S(a) * r, .42 + rnd(0, .1), K(a) * r); }, [0, -.2, 0, 1.2], [0xf3e6c4, 0xe0c890, 0xfaf4e2]);
      for (const [x, z, g] of [[-.38, .05, .25], [.4, -.05, -.3], [.02, .5, .1]]) por('ouro', new T.SphereGeometry(.38, 14, 12), TR(x, .74, z, 0, .12, g).multiply(new T.Matrix4().makeScale(.92, 1.3, .92)), 0xffdf8a);
    }));
    C.REDONDOS.push([...NINHO, 1.15]);
  }

  C.construir = () => {
    criarPinturas(); R.pintura(); MAT.ouro = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .15, emissive: new T.Color(0xffb52e).convertSRGBToLinear(), emissiveIntensity: .28 }));
    G.calcular(); for (let i = 0; i < D.caixas.length; i += 4) { const [x, z, a, b] = D.caixas.slice(i, i + 4); C.SOLIDOS.push([-39 + x * CASA, -39 + z * CASA, -39 + (x + a) * CASA, -39 + (z + b) * CASA]); }
    R.basalto({ cinzas: CINZAS, neve: NEVE - 1 }); pedras(); penhascos(); mata(); ninho(); noChao(m(37.3), m(57.2), () => window.Marcos.portal(m(37.3), m(57.2))); C.PORTAL.y = alto(m(37.3), m(57.2));
  };
  window.Marcos.construir = () => {}; window.Marcos.LUGARES = []; window.Marcos.mover = null; window.Salas = {};
  window.Mundo = {
    horas: { dia: { exp: .84, fs: 2.35 }, tarde: { exp: .88 } }, limites: [m(.8), m(1), m(59.2), m(59.4)], inicio: [m(31.2), m(55)], passo: 5.4, casa: .65, tufos: 5600, capim: [0x7fb84a, 0x93c258, 0x6aa540, 0xa8c860], campo: [-42, -20, 42, 43], aves: null, avesAlto: 14, chao: g => G.criarChao(g),
    montar(cidade, brilho) { rios(cidade); for (const [x, y, z, l] of QUEDAS) { const b = brilho(0xdff2ff, l * 2.6); b.position.set(x, y + .5, z); b.material.opacity = .3; cidade.add(b); } const o = brilho(0xffc34a, 3.2); o.position.set(NINHO[0], alto(...NINHO) + 1, NINHO[1] + .4); o.material.opacity = .3; cidade.add(o); },
    flores: (x, z, i) => { for (let j = 0; j < 3; j++) flor(x + rnd(-.5, .5), z + rnd(-.5, .5), [0xfafafa, 0x9ab4f0, 0xf6d86a][Math.floor(i) % 3]); },
    gente: [], nomes: {}
  };
})();
