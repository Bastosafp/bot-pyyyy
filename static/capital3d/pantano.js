// Pântano Maldito: ilhas de lama numa água verde, passarelas de tábua, o círculo das runas, a ossada e o cemitério.
// Aqui o 3D vem primeiro: static/regions/pantano_maldito.tmj e a imagem dele saem desta página (tools/gerar_mapa_pantano.py). Medidas em blocos.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, por, malha, suave, ruido, MAT } = O, { galho, noChao, placa } = window.Natureza, { texAgua } = window.Rio;
  const S = Math.sin, K = Math.cos, m = b => (b - 30) * 1.3, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, sorte = l => l[Math.floor(rnd(0, l.length))];
  const AGUA = -.16, TABUADO = .2, CASCA = 0x6a584a, PEDRA = 0x8b948a, CLARA = 0xa6aea2, ESCURA = 0x5c655e, OSSO = 0xa89a76, PAU = [0x7a5c3e, 0x6a4e34, 0x886a48, 0x5c432d];

  // ---------- desenho: ilhas [x, z, a, b] e passarelas ----------
  const ILHAS = [[30, 53.5, 8.8, 5.4], [12, 47, 9.2, 7], [48.5, 47, 9.2, 7], [30, 33.5, 9.5, 7.8], [9.5, 27.5, 7.6, 7.6], [50.5, 27.5, 7.8, 7.6], [30, 11.5, 16, 8.8], [6.5, 11, 4.8, 4.2]];
  const PONTES = [[[30, 56], [30, 64]], [[30, 50.5], [30, 38.8]], [[24.6, 53], [17.6, 50]], [[35.4, 53], [43, 50]], [[11, 43], [10, 32.8]], [[49, 43], [50, 32.8]], [[14.8, 28.4], [23, 31.7]], [[45.2, 28.4], [37, 31.7]], [[30, 28], [30, 17.6]], [[11, 23], [18, 15.2]], [[49.5, 23], [43, 15.2]], [[8.8, 11], [17, 11.5]], [[55.5, 27.5], [58, 27.5]], [[4, 11], [1.9, 11]]];
  const MEIA = 1.62, linhas = PONTES.map(([a, b]) => [m(a[0]), m(a[1]), m(b[0]), m(b[1])]);
  function praia(x, z) { // metros até a beira: positivo em terra
    let d = -30; for (const [a, b, p, q] of ILHAS) { const X = (x - m(a)) / (p * 1.3), Z = (z - m(b)) / (q * 1.3); d = Math.max(d, (1 - Math.hypot(X, Z)) * (p + q) * .65); }
    return d + 2.6 * (ruido((x + 80) / 160, (z + 80) / 160, 22, 22, 41) - .5) + 1.1 * (ruido((x + 80) / 160, (z + 80) / 160, 60, 60, 42) - .5);
  }
  function naPonte(x, z, f = 0) { for (const [a, b, p, q] of linhas) { const dx = p - a, dz = q - b, L = Math.hypot(dx, dz), t = ((x - a) * dx + (z - b) * dz) / L, l = Math.abs((x - a) * dz - (z - b) * dx) / L; if (t > f && t < L - f && l < MEIA - f) return true; } return false; }
  const CIRCULO = [m(30), m(33.5)], LODO = [[8.6, 50, 1.9], [15.6, 44, 1.7], [16.6, 50.6, 1.3], [6.6, 44.2, 1.2]], SANGUE = [[6, 30.6, 1.8], [12.8, 24.8, 1.6], [6.2, 24.2, 1.3]];
  // lama em manchas soltas, não em rodas: uma no meio de cada ilha e muitas pequenas em volta
  const TERRA = ILHAS.flatMap(([x, z, a, b], i) => [[m(x), m(z), a * .5, b * .48], ...Array.from({ length: Math.round(a * 1.5) }, (_, k) => { const g = k * 2.4 + i, r = .35 + .6 * O.hash(i, k, 71); return [m(x) + S(g) * a * 1.2 * r, m(z) + K(g) * b * 1.2 * r, .7 + 1.7 * O.hash(i, k, 72), .5 + 1.1 * O.hash(i, k, 73)]; })]);

  const G = window.criarTerreno({
    estradas: [[.75, [[30, 57], [30, 44]]], [.7, [[26, 53.4], [17, 49.6], [11.5, 45], [10.4, 36], [9.6, 28], [11.2, 23], [18, 15], [26, 14]]], [.7, [[34, 53.4], [43, 49.8], [48.6, 45], [49.8, 36], [50.4, 28], [49.4, 23], [42, 15], [34, 14]]], [.8, [[30, 27], [30, 9]]]],
    terreiros: TERRA, morros: [], planos: [], malha: 224, neve: 99, grama: [.42, .5, .27], terra: [.24, .3, .3], orla: [.1, .085, .035], folhas: .45, semMato: (x, z) => praia(x, z) < .7 || naPonte(x, z, -.4) || [...LODO, ...SANGUE].some(([a, b, r]) => Math.hypot(x - m(a), z - m(b)) < r * 1.5),
    nivel(x, z) {
      const d = praia(x, z), perto = suave(5.6, 8.5, Math.hypot(x - CIRCULO[0], z - CIRCULO[1])), cova = suave(1.5, 9, d) * suave(m(15.5), m(9), z) * 1.1; // o cemitério sobe até o arco
      return suave(-2.6, 1, d) * 1.5 - 1.42 + suave(1, 4, d) * (.42 * ruido((x + 80) / 160, (z + 80) / 160, 30, 30, 43) * perto) + cova;
    }
  });
  const chaoEm = window.Rio.chaoEm, altura = (x, z) => naPonte(x, z, -.1) ? Math.max(TABUADO, chaoEm(x, z)) : Math.max(AGUA - .5, chaoEm(x, z));
  G.altura = altura; Object.assign(window.Rio, { altura, molhado: (x, z, folga = 0) => praia(x, z) < folga * .8 - .15 && !naPonte(x, z, folga), criar(grupo) { grupo.add(lago()); } });

  // ---------- pinturas ----------
  const nevoas = [], bolhas = []; let anel;
  function pinturas() {
    window.Natureza.criarPinturas(); const luz = (cor, f, o) => O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .35, emissive: new T.Color(cor).convertSRGBToLinear(), emissiveIntensity: f }, o)));
    Object.assign(MAT, { verdeVivo: luz(0x10c878, .62), lilas: luz(0x8a4cf0, .55), ciano: luz(0x10a8d0, .5), chama: luz(0x18e080, .9), liquido: O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .1 }), { recorte: false }) });
    const barba = O.tela(256, (g, n) => { for (let i = 0; i < 46; i++) { const x = rnd(.1, .9) * n, l = rnd(.3, 1) * (1 - Math.abs(x / n - .5)) * n, c = Math.floor(rnd(110, 220)); g.strokeStyle = `rgb(${c},${c},${Math.floor(c * .8)})`; g.lineWidth = rnd(1.5, 4); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-6, 6), l * .4, x + rnd(-8, 8), l * .7, x + rnd(-6, 6), l); g.stroke(); } });
    MAT.barba = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, map: barba, alphaTest: .35, side: T.DoubleSide, roughness: .95 }), { vento: .05, semVirar: true }); MAT.barba.sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: barba, alphaTest: .35 });
  }

  // ---------- água verde ----------
  function lago() {
    const n = 512, L = 160, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = praia((i + .5) / n * L - 80, (j + .5) / n * L - 80), k = (j * n + i) * 4; d[k] = 255 * Math.min(1, Math.max(0, (v + 7) / 8)); d[k + 3] = 255; }
    const tM = new T.DataTexture(d, n, n, T.RGBAFormat); tM.magFilter = tM.minFilter = T.LinearFilter; tM.needsUpdate = true;
    const mat = new T.MeshLambertMaterial({ transparent: true, depthWrite: false }); mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tAgua: { value: texAgua() }, tM: { value: tM } });
      s.vertexShader = 'varying vec2 vL; varying vec3 vO;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vL=position.xz; vO=-mvPosition.xyz;');
      s.fragmentShader = 'uniform float uTempo; uniform sampler2D tAgua,tM; varying vec2 vL; varying vec3 vO;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        float t=uTempo*${calmo ? '.12' : '.7'}, f=1.-texture2D(tM,vL/160.+.5).r; // f: 0 na beira, 1 no fundo
        float mole=texture2D(tAgua,vL*.022+vec2(t*.006,-t*.004)).g-.5; vec2 k=vL+mole*2.2;
        float a=texture2D(tAgua,k*.11+vec2(t*.011,t*.008)).r, b=texture2D(tAgua,k.yx*.16+vec2(-t*.01,.4+t*.012)).r, rede=min(a,b);
        float fundo=smoothstep(.1,.75,f); vec3 cor=mix(vec3(.055,.09,.028),vec3(.012,.045,.018),fundo); cor+=vec3(.012,.05,.03)*rede*(.6+mole);
        float lodo=smoothstep(.12,.3,texture2D(tAgua,vL*.035+.2).g-.42+.2*(1.-fundo)); cor=mix(cor,vec3(.055,.1,.02),lodo*.55); // manchas de limo
        float vai=.155+.02*sin(t*1.3+vL.x*.6+vL.y*.4)+mole*.05; cor=mix(cor,vec3(.16,.24,.14),(1.-smoothstep(.004,.02,abs(f-vai)))*.5);
        float espelho=pow(1.-max(0.,dot(normalize(vO),(viewMatrix*vec4(0.,1.,0.,0.)).xyz)),2.);
        #ifdef USE_FOG
          cor=mix(cor,fogColor*1.1,espelho*.3);
        #endif
        cor+=vec3(.25,.9,.6)*pow(clamp(a*b*1.8,0.,1.),3.)*(.03+espelho*.12);
        diffuseColor.rgb=cor*1.25; diffuseColor.a=mix(.72,.97,smoothstep(.1,.4,f));`);
    };
    const o = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), mat); o.position.y = AGUA; o.renderOrder = 1; o.receiveShadow = true; o.name = 'agua'; return o;
  }

  // ---------- plantas ----------
  const barbas = (x, y, z, n, r, l) => { for (let i = 0; i < n; i++) { const h = l * rnd(.6, 1.2); por('barba', new T.PlaneGeometry(rnd(.6, 1.1), h).translate(0, -h / 2, 0), TR(x + rnd(-r, r), y, z + rnd(-r, r), rnd(0, 3.14)), sorte([0x8a9a68, 0x7a8a5c, 0x9aa878])); } };
  function seca(x, z, s = 1, o = {}) { // árvore morta, torta, com raízes na lama e musgo pendurado
    const y0 = Math.max(altura(x, z), -.7), cor = sorte([CASCA, 0x5e4d44, 0x74614f]), v = rnd(-.35, .35);
    dentro(TR(x, y0, z, rnd(0, 6.28)), () => {
      galho([[0, -.5, 0], [.12 * s, 1.1 * s, v * .4], [(-.22 + v) * s, 2.3 * s, .1], [(.12 + v) * s, 3.5 * s, v * s]], .56 * s, .26 * s, cor, 'madeira', 9);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + rnd(-.3, .3), l = rnd(1, 1.7) * s; galho([[S(a) * .25 * s, .75 * s, K(a) * .25 * s], [S(a) * l * .5, .32 * s, K(a) * l * .5], [S(a + .3) * l, -.25, K(a + .3) * l]], .2 * s, .07 * s, cor, 'madeira', 5); }
      for (let i = 0; i < (o.galhos || 6); i++) {
        const a = i * 2.4 + rnd(-.4, .4), h = rnd(2.2, 3.5) * s, l = rnd(1.5, 2.6) * s, X = v * s * h / 3.5 / s, p = [S(a) * l + X, h + rnd(.5, 1.6) * s, K(a) * l]; galho([[X, h, 0], [X + S(a) * l * .5, h + rnd(.1, .7) * s, K(a) * l * .5], p], .17 * s, .06 * s, cor, 'madeira', 6);
        for (let k = 0; k < 2; k++) { const b = a + (k ? .7 : -.7), q = rnd(.7, 1.4) * s; galho([p, [p[0] + S(b) * q * .5, p[1] + rnd(0, .5) * s, p[2] + K(b) * q * .5], [p[0] + S(b + .3) * q, p[1] + rnd(.2, 1) * s, p[2] + K(b + .3) * q]], .065 * s, .02, cor, 'madeira', 4); }
        if (i % 2 === 0) barbas(p[0] * .75, p[1] - .15 * s, p[2] * .75, 3, .35 * s, 1.1 * s);
      }
      if (o.lampiao) { const P = [1.5 * s, 2.5 * s, .4]; galho([[0, 2.9 * s, 0], [.8 * s, 3.4 * s, .2], [P[0], P[1] + .9, P[2]]], .15 * s, .07, cor); lampiao(...P); }
    });
    if (praia(x, z) > -.8) C.REDONDOS.push([x, z, .55 * s]);
  }
  function lampiao(x, y, z) { caixa('metal', x, y + .55, z, .035, .6, .035, 0x2b2f2c); caixa('verdeVivo', x, y, z, .26, .36, .26, 0x38c888); for (const [a, h] of [[.23, .38], [-.22, .34]]) caixa('metal', x, y + a, z, h, .07, h, 0x34382f); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) caixa('metal', x + a * .14, y, z + b * .14, .035, .4, .035, 0x34382f); clarao(x, y, z + .2, 0x3dffa0); }
  function clarao(x, y, z, cor) { const l = mundo(x, y, z); l.cor = cor; C.LAMPADAS.push(l); }
  function juncos(x, z, n = 9) { const y = Math.max(altura(x, z), AGUA - .3); for (let i = 0; i < n; i++) { const a = x + rnd(-.5, .5), b = z + rnd(-.5, .5), h = rnd(.8, 1.7), t = rnd(-.2, .2); por('liso', new T.ConeGeometry(.045, h, 4), TR(a, y + h / 2, b, rnd(0, 6), t), sorte([0x6d8040, 0x55702f, 0x87924e])); if (i % 4 === 0) cilindro('liso', a, y + h * .92, b, .06, .06, .3, 0x5f3d24, 6, { rx: t }); } }
  function lumes(x, z, n = 4, mat = 'verdeVivo') { // cogumelos que brilham
    for (let i = 0; i < n; i++) { const a = x + rnd(-.55, .55), b = z + rnd(-.55, .55), s = rnd(.7, 1.7), y = altura(a, b); cilindro('liso', a, y + .16 * s, b, .035 * s, .06 * s, .32 * s, 0xcfd8c4, 6); por(mat, new T.SphereGeometry(.17 * s, 9, 5, 0, 6.3, 0, 1.5), TR(a, y + .28 * s, b, 0, rnd(-.2, .2)), mat === 'lilas' ? 0x8e68d8 : 0x2fae84); }
  }
  function cristais(x, z, s = 1, luz = true) { const y = Math.max(altura(x, z), AGUA - .2); dentro(TR(x, y, z, rnd(0, 6)), () => { for (const [a, h, i] of [[0, 1.5, 0], [.4, 1, .3], [2.4, 1.1, .32], [4.2, .8, .4], [5.4, .6, .45]]) { const r = h * .17 * s; dentro(TR(S(a) * i * s, -.1, K(a) * i * s, a, i * .9), () => { cilindro('ciano', 0, h * .4 * s, 0, r, r * .75, h * .8 * s, 0x4fb8d0, 6); por('ciano', new T.ConeGeometry(r, h * .35 * s, 6), TR(0, h * .975 * s, 0), 0x8fe4f4); }); } if (luz) clarao(0, .9 * s, .4, 0x35d8f0); }); }
  function toco(x, z, r = .5, fumo) { noChao(x, z, () => { cilindro('madeira', x, .35, z, r, r * 1.3, .9, 0x4a3b34, 10, { ao: .6 }); cilindro('madeira', x, .81, z, r * .88, r * .88, .03, 0x8c7458, 10); for (let i = 0; i < 5; i++) { const a = i * 1.257; galho([[x + S(a) * r * .7, .4, z + K(a) * r * .7], [x + S(a) * r * 1.4, .15, z + K(a) * r * 1.4], [x + S(a) * r * 2, -.1, z + K(a) * r * 2]], .13, .05, 0x4a3b34, 'madeira', 5); } }); if (praia(x, z) > -.5) C.REDONDOS.push([x, z, r]); if (fumo) C.FUMACA.push(new T.Vector3(x, altura(x, z) + .8, z)); }
  const estaca = (x, z, h) => { const y = Math.max(altura(x, z), -.8), r = rnd(.12, .2); dentro(TR(x, y, z, rnd(0, 6), rnd(-.12, .12)), () => { cilindro('madeira', 0, h / 2 - .2, 0, r * .85, r, h + .4, sorte([0x4e4034, 0x5b4a39]), 8); por('madeira', new T.ConeGeometry(r * .85, .4, 8), TR(0, h + .2, 0), 0x6c5a45); }); };
  const pedra = (x, z, r, cor = sorte([0x596058, 0x6a7268, 0x4a524c])) => dentro(TR(x, Math.max(altura(x, z), AGUA - .1) + r * .3, z, rnd(0, 6), rnd(-.4, .4)), () => por('ponte', new T.DodecahedronGeometry(r).scale(1.2, .75, 1), null, cor));

  // ---------- passarelas ----------
  function passarela([a, b, p, q], quebra) {
    const dx = p - a, dz = q - b, L = Math.hypot(dx, dz), g = Math.atan2(dx, dz), n = Math.round(L / .42);
    const no = t => TABUADO - .07; dentro(TR(a, 0, b, g), () => {
      for (let i = 0; i < n; i++) { const t = (i + .5) * L / n; if (quebra && t > L - 1.6 && i % 2) continue; const X = a + dx * t / L, Z = b + dz * t / L; if (chaoEm(X, Z) > TABUADO + .06) continue; caixa('piso', rnd(-.09, .09), no(t) + rnd(-.015, .015), t, MEIA * 2 + rnd(-.3, .15), .1, L / n - rnd(.03, .07), sorte(PAU), { ry: rnd(-.035, .035), rz: quebra && t > L - 1.6 ? rnd(-.15, .15) : 0 }); }
      for (const s of [1, -1]) { caixa('piso', s * MEIA * .72, no(0) - .13, L / 2, .16, .16, L, 0x4d3826); const k = Math.max(2, Math.round(L / 2.6)); for (let i = 0; i <= k; i++) { const t = .3 + (L - .6) * i / k; if (praia(a + dx * t / L, b + dz * t / L) > 1.4) continue; cilindro('piso', s * (MEIA + .06), .1, t, .11, .13, 1.9, 0x4a3726, 7, { rx: rnd(-.05, .05), rz: rnd(-.05, .05) }); } }
    });
  }
  function fechada(x, z, giro) { // passagem quebrada: duas estacas cruzadas com corda
    const y = altura(x, z); dentro(TR(x, y, z, giro), () => { for (const s of [1, -1]) { cilindro('piso', s * 1.5, .6, 0, .13, .16, 1.7, 0x4a3726, 8); caixa('madeira', 0, .75, s * .05, 3.3, .2, .09, 0x6a4e34, { rz: s * .36 }); } }); const e = 1.75; C.SOLIDOS.push([x - (giro ? .35 : e), z - (giro ? e : .35), x + (giro ? .35 : e), z + (giro ? e : .35)]);
  }

  // ---------- círculo das runas ----------
  const chapaLume = (r, desenha) => { const q = document.createElement('canvas'); q.width = q.height = 1024; const g = q.getContext('2d'); g.translate(512, 512); g.strokeStyle = g.fillStyle = '#2cc4b8'; g.lineCap = 'round'; g.shadowColor = '#18e0e0'; g.shadowBlur = 22; desenha(g); const t = new T.CanvasTexture(q); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const o = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); o.position.set(CIRCULO[0], chaoEm(...CIRCULO) + .12, CIRCULO[1]); o.renderOrder = 2; return o; };
  function runas(grupo) {
    const roda = (g, r, l) => { g.lineWidth = l; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
    anel = chapaLume(5.2, g => { roda(g, 486, 14); roda(g, 366, 8); for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * Math.PI / 12); g.translate(0, -426); g.lineWidth = 9; g.beginPath(); const p = [[-16, -26], [16, -26], [-16, 0], [16, 0], [-16, 26], [16, 26], [0, -26], [0, 26]]; for (let k = 0; k < 4; k++) { const a = p[Math.floor(O.hash(i, k, 61) * 8)], b = p[Math.floor(O.hash(i, k, 62) * 8)]; g.moveTo(...a); g.lineTo(...b); } g.stroke(); g.restore(); } }); grupo.add(anel);
    grupo.add(chapaLume(3.6, g => { roda(g, 470, 9); roda(g, 210, 12); g.lineWidth = 9; for (const v of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 4; i++) g.lineTo(S(v + i * 2.0944) * 460, K(v + i * 2.0944) * 460); g.stroke(); } for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(S(i * 1.0472) * 330, K(i * 1.0472) * 330, 36, 0, 7); g.stroke(); } }));
    clarao(CIRCULO[0], chaoEm(...CIRCULO) + .8, CIRCULO[1], 0x25e6e0);
    for (const [x, z, s] of [[23.4, 35.6, 1.3], [36.6, 36.2, 1.2], [24.2, 29.6, 1], [36, 29.4, 1.25], [27.2, 39.6, .8]]) cristais(m(x), m(z), s); for (const [x, z, f] of [[22.8, 32.2, 1], [37.8, 33.2, 1], [25.6, 38.4], [34.6, 39], [33.8, 28.2], [26.4, 27.6]]) toco(m(x), m(z), rnd(.45, .62), f);
  }

  // ---------- ossada: costelas e crânio de uma fera enorme ----------
  function ossada(x, z) {
    noChao(x, z, () => dentro(TR(x, 0, z, .12), () => {
      galho([[0, 1.5, -3], [.1, 2.35, -1.4], [0, 2.4, .4], [0, 1.4, 2.4], [.1, .3, 3.6]], .24, .12, OSSO, 'liso', 7);
      for (let i = 0; i < 7; i++) { const t = -2.7 + i * .78, h = [1.7, 2.15, 2.4, 2.45, 2.25, 1.85, 1.4][i], w = [1, 1.4, 1.65, 1.7, 1.55, 1.25, .9][i]; por('liso', new T.DodecahedronGeometry(.3), TR(0, h, t, rnd(0, 3)), OSSO); for (const s of [1, -1]) if (!(i === 4 && s > 0)) galho([[0, h, t], [s * w * .85, h * .92, t + .1], [s * w, h * .45, t + .15], [s * w * .72, -.15, t + .1]], .16, .07, sorte([OSSO, 0x988a68, 0xb5a985]), 'liso', 6); }
      dentro(TR(.1, .55, -4.3, .1, .12), () => { por('liso', new T.SphereGeometry(.85, 14, 10).scale(1, .82, 1.05), TR(0, .3, .2), OSSO); por('liso', new T.SphereGeometry(.6, 12, 9).scale(.95, .7, 1.5), TR(0, .05, -.8), 0x9c8f6d); for (const s of [1, -1]) { por('liso', new T.SphereGeometry(.24, 9, 7), TR(s * .46, .45, -.42), 0x14140f); por('verdeVivo', new T.SphereGeometry(.07, 7, 5), TR(s * .5, .47, -.6), 0x38c888); galho([[s * .5, .8, .5], [s * 1.1, 1.3, .7], [s * 1.25, 1.9, .2]], .17, .03, 0xb5a988, 'liso', 6); for (let k = 0; k < 4; k++) por('liso', new T.ConeGeometry(.07, .32, 5), TR(s * .42, -.32, -.6 - k * .27, 0, Math.PI), 0xc4b894); } });
    })); C.SOLIDOS.push([x - 1.75, z - 5.5, x + 1.75, z + 3.2]); barbas(x, altura(x, z) + 2.2, z, 7, .9, 1);
  }

  // ---------- cemitério ----------
  function lapide(x, z, tipo) {
    const c = sorte([PEDRA, CLARA, 0x7c857c]); noChao(x, z, () => dentro(TR(x, 0, z, rnd(-.12, .12), rnd(-.1, .06), rnd(-.09, .09)), () => {
      caixa('pedra', 0, .06, 0, 1.05, .3, .5, ESCURA); if (tipo === 1) { caixa('pedra', 0, .85, 0, .24, 1.4, .2, c); caixa('pedra', 0, 1.12, 0, .86, .24, .2, c); por('pedra', new T.TorusGeometry(.27, .06, 6, 14), TR(0, 1.12, 0), c); }
      else if (tipo === 2) { cilindro('pedra', 0, .9, 0, .2, .3, 1.5, c, 4, { ry: .785 }); por('pedra', new T.ConeGeometry(.2, .35, 4), TR(0, 1.8, 0, .785), c); } else { caixa('pedra', 0, .65, 0, .8, .95, .2, c); por('pedra', new T.CylinderGeometry(.4, .4, .2, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), TR(0, 1.12, 0), c); for (const [w, y] of [[.46, 1.12], [.5, .92], [.36, .74]]) caixa('liso', 0, y, .105, w, .045, .012, 0x3f463f); }
    })); noChao(x, z + .95, () => por('ponte', new T.SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.6).scale(.5, .24, .9), TR(x, -.03, z + .95), 0x5b4d38)); C.REDONDOS.push([x, z, .5]);
  }
  function fogareu(x, z) { noChao(x, z, () => { caixa('pedra', x, .3, z, 1, .6, 1, ESCURA, { ao: .6 }); caixa('pedra', x, 1.3, z, .68, 1.5, .68, PEDRA); caixa('pedra', x, 2.12, z, .95, .22, .95, CLARA); for (let i = 0; i < 5; i++) por('chama', new T.ConeGeometry(.2 - i * .02, .75 - i * .1, 7), TR(x + S(i * 2.2) * .16, 2.5, z + K(i * 2.2) * .16, 0, rnd(-.15, .15)), 0x0f7a48); clarao(x, 2.6, z + .2, 0x3dffa0); }); C.SOLIDOS.push([x - .5, z - .5, x + .5, z + .5]); }
  function arco(x, z) {
    noChao(x, z, () => dentro(TR(x, 0, z), () => {
      for (let i = 0; i < 4; i++) caixa('pedra', 0, .1 + i * .22, 1.7 - i * .42 - .9, 6.6 - i * .35, .24, 2.6 - i * .1, i % 2 ? PEDRA : 0x79827a); const Y = .9;
      for (const s of [1, -1]) { caixa('pedra', s * 2.2, Y + .25, -.6, 1.35, .5, 1.35, ESCURA); for (let i = 0; i < 6; i++) caixa('pedra', s * 2.2 + rnd(-.04, .04), Y + .8 + i * .58, -.6, 1 + rnd(-.05, .05), .56, 1, sorte([PEDRA, CLARA, 0x79827a])); caixa('pedra', s * 2.2, Y + 4.2, -.6, 1.4, .3, 1.3, CLARA); }
      for (let i = 0; i < 11; i++) { if (i === 7) continue; const a = (i + .5) / 11 * Math.PI; caixa('pedra', K(a) * 2.2, Y + 4.4 + S(a) * 1.9, -.6, .68, .85, .95, sorte([PEDRA, CLARA]), { rz: a - Math.PI / 2 }); }
      for (const s of [1, -1]) { barbas(s * 2.2, Y + 4.1, .05, 5, .5, 1.6); galho([[s * 2.7, 0, .1], [s * 2.5, 2, .05], [s * 1.9, 3.6, .02], [s * 2.4, 5, -.1]], .09, .03, 0x4c5a34, 'liso', 5); } barbas(0, Y + 5.9, -.4, 7, 1.6, 1.4);
      caixa('pedra', -3.4, .2, 1.9, .8, .5, .6, CLARA, { ry: .5, rz: .2 }); caixa('pedra', 3.2, .15, 2.1, .6, .4, .7, PEDRA, { ry: -.6 });
    })); C.SOLIDOS.push([x - 3.4, z - 1.9, x + 3.4, z + 2.1]);
  }
  function grade(x0, x1, z) { for (let x = x0; x <= x1; x += .42) { const y = altura(x, z), k = Math.round((x - x0) / .42); if (k % 7 === 3) continue; cilindro('metal', x, y + .55, z, .03, .035, 1.2, 0x33382f, 5, { rx: rnd(-.08, .08) }); por('metal', new T.ConeGeometry(.055, .2, 5), TR(x, y + 1.22, z), 0x4a5046); if (k % 7 < 6) caixa('metal', x + .2, y + .95, z, .46, .05, .04, 0x33382f); } C.SOLIDOS.push([x0 - .1, z - .12, x1 + .1, z + .12]); }

  // ---------- tudo no lugar ----------
  C.construir = () => {
    pinturas(); G.calcular(); linhas.forEach((l, i) => passarela(l, i > 11)); fechada(m(57.5), m(27.5), 1.5708); fechada(m(2.4), m(11), 1.5708);
    arco(m(30), m(5.2)); fogareu(m(25.6), m(6.6)); fogareu(m(34.4), m(6.6)); [18.4, 21.2, 24, 36, 38.8, 41.6].forEach((x, i) => { lapide(m(x), m(9 + (i % 3 === 1 ? .3 : 0)), i % 3); lapide(m(x + (i < 3 ? -.2 : .2)), m(14 + (i % 2) * .4), (i + 1) % 3); }); grade(m(18.6), m(26.4), m(17)); grade(m(33.6), m(41.2), m(17));
    ossada(m(54.2), m(24)); for (const [x, z, r] of LODO) charco(m(x), m(z), r, 0x5a3b1c); for (const [x, z, r] of SANGUE) charco(m(x), m(z), r, 0x6a0f18);
    for (const [x, z, s, o] of [[22.6, 55.6, 1.15, { lampiao: true }], [37.6, 58.6, 1], [5, 41.6, 1.2], [19, 43.6, 1, { lampiao: true }], [4.8, 50.6, 1], [55.4, 42.8, 1.2, { lampiao: true }], [42, 44, 1], [54.6, 51.6, 1.1], [22.4, 28.6, 1.2], [38, 38.2, 1.15, { lampiao: true }], [3.8, 22.4, 1.1], [15.2, 31.8, 1, { lampiao: true }], [45, 23.4, 1.1, { lampiao: true }], [55.6, 32.2, 1], [16.2, 6.6, 1.3], [43.6, 7, 1.35, { lampiao: true }], [45, 12.4, .95], [4.2, 8.6, .95, { lampiao: true }],
      [20.4, 38.6, 1.1], [40.2, 42.6, 1], [20.6, 21.4, 1.1], [39.4, 21.6, 1.2], [1.8, 36.2, 1.2], [58, 38, 1.2], [58.4, 16, 1.2], [1.6, 17, 1], [50.4, 6, 1.2], [10.6, 3.4, 1.1], [21, 60.8, 1.2], [40.4, 59.6, 1.2]]) seca(m(x), m(z), s, o);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = 46 + 9 * O.hash(i, 1, 5), x = S(a) * r, z = K(a) * r; if (Math.abs(x) < 6 && z > 0) continue; if (i % 3) seca(x, z, 1.2 + O.hash(i, 2, 5), { galhos: 5 }); else dentro(TR(x * 1.25, -2, z * 1.25, i), () => { let h = 0; for (let k = 0; k < 5; k++) { const e = rnd(3, 5) * (1 - k * .1); por('ponte', new T.CylinderGeometry(2.6 * (1 - k * .19), 3.1 * (1 - k * .17), e, 7), TR(rnd(-.4, .4), h + e / 2, rnd(-.4, .4), rnd(0, 3)), sorte([0x4c5552, 0x586160])); h += e * .9; } }); }
    for (let i = 0, j = 0, l = 0; i < 6000 && (j < 95 || l < 70); i++) { const x = rnd(-41, 41), z = rnd(-41, 41), d = praia(x, z); if (naPonte(x, z, -.7)) continue; if (d > -1.3 && d < -.1 && j < 95) { j++; if (j % 5 === 0) estaca(x, z, rnd(.8, 1.9)); else if (j % 5 === 1) pedra(x, z, rnd(.25, .6)); else juncos(x, z); } else if (d < -1.8 && l < 70) { l++; const r = rnd(.28, .62); por('ponte', new T.CircleGeometry(r, 14, .4, 5.5).rotateX(-Math.PI / 2), TR(x, AGUA + .025, z, rnd(0, 6)), sorte([0x4f7038, 0x5f8040, 0x3f5c34])); if (l % 6 === 0) por('lilas', new T.ConeGeometry(.12, .2, 6, 1, true).rotateX(Math.PI), TR(x, AGUA + .12, z), 0xd8b8f8); } }
    for (let i = 0, k = 0; i < 900 && k < 46; i++) { const x = rnd(-38, 38), z = rnd(-38, 38), d = praia(x, z); if (d < .3 || d > 1.7 || naPonte(x, z, -.6)) continue; k++; lumes(x, z, 4, k % 3 ? 'verdeVivo' : 'lilas'); if (k % 6 === 0) clarao(x, altura(x, z) + .5, z, k % 3 ? 0x3dffa0 : 0xa070ff); }
    for (const [x, z, s] of [[16.8, 9.6, 1], [44.6, 9.8, 1.1], [3, 14.2, .8], [57.4, 21, .9], [21.8, 48, .8], [40, 47.6, .9]]) cristais(m(x), m(z), s, true);
    noChao(m(35), m(55.8), () => window.Marcos.portal(m(35), m(55.8))); C.PORTAL.y = altura(m(35), m(55.8));
  };
  function charco(x, z, r, cor) { const y = altura(x, z), n = 44, p = [0, y + .1, 0], q = [0, 1, 0], c = [], ix = [], k = O.corLin(cor); p[0] = x; p[2] = z; c.push(k.r, k.g, k.b); let h = y; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, e = r * 1.2 * (1 + .13 * S(a * 3 + r * 9) + .08 * S(a * 5 + r * 4)); h = Math.max(h, altura(x + S(a) * e, z + K(a) * e)); p.push(x + S(a) * e, 0, z + K(a) * e); q.push(0, 1, 0); c.push(k.r * .55, k.g * .55, k.b * .55); ix.push(0, i + 1, (i + 1) % n + 1); } for (let i = 0; i <= n; i++) p[i * 3 + 1] = h + .02; por('liquido', malha(p, q, p.map(() => 0).slice(0, (n + 1) * 2), c, ix)); for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28); pedra(x + S(a) * r * 1.35, z + K(a) * r * 1.35, rnd(.12, .26)); } for (let i = 0; i < 4; i++) bolhas.push([x + rnd(-.6, .6) * r, h + .02, z + rnd(-.6, .6) * r, cor, rnd(0, 6), rnd(.1, .2)]); }

  window.Marcos.construir = () => {}; window.Marcos.LUGARES = []; window.Salas = {};
  const vivas = [];
  window.Marcos.mover = (dt, t) => { const w = calmo ? .1 : 1; if (anel) anel.rotation.y = t * .06 * w; for (const n of nevoas) { n.o.position.x = n.x + 5 * S(t * .05 * w + n.f); n.o.position.z = n.z + 3 * K(t * .04 * w + n.f); } for (const b of vivas) { const c = (t * .45 * w + b.f) % 1.6; b.o.scale.setScalar(c < 1 ? b.r * c : .001); } };
  function montar(cidade) {
    placa(cidade, m(56.1), m(29.6), 'Forja · em breve'); placa(cidade, m(5.6), m(9.4), 'Deserto · em breve'); placa(cidade, m(26.4), m(57), 'Floresta Sombria');
    runas(cidade); for (const [x, y, z, cor, f, r] of bolhas) { const o = new T.Mesh(new T.SphereGeometry(1, 9, 6, 0, 6.3, 0, 1.6), new T.MeshStandardMaterial({ color: new T.Color(cor).convertSRGBToLinear(), roughness: .2 })); o.position.set(x, y, z); vivas.push({ o, f, r }); cidade.add(o); }
    const q = document.createElement('canvas'); q.width = q.height = 128; const g = q.getContext('2d'); for (let i = 0; i < 26; i++) { const x = rnd(34, 94), y = rnd(46, 82), r = rnd(14, 32), d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(255,255,255,.16)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }
    const tN = new T.CanvasTexture(q); for (let i = 0; i < 22; i++) { const x = rnd(-40, 40), z = rnd(-40, 40), o = new T.Mesh(new T.PlaneGeometry(rnd(14, 22), rnd(10, 15)).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tN, color: new T.Color(0x9fd8c0).convertSRGBToLinear(), transparent: true, opacity: .34, depthWrite: false })); o.position.set(x, rnd(.55, 1.3), z); o.rotation.y = rnd(0, 6); o.renderOrder = 3; nevoas.push({ o, x, z, f: rnd(0, 6) }); cidade.add(o); }
  }
  window.Mundo = {
    limites: [m(.35), m(.35), m(59.65), m(59.85)], inicio: [m(30), m(55)], passo: 5.4, casa: .65, tufos: 5200, capim: [0x7d8f42, 0x66803a, 0x93994e, 0x56702f], campo: [-39, -39, 39, 39], aves: null, longe: 58, inclina: .66, montar, chao: g => G.criarChao(g),
    horas: {
      dia: { sol: 0xd4cede, fs: 1.3, ceu: 0x9a92c8, chao: 0x3a4a36, fc: .98, nevoa: 0x5c7a72, noite: .66, ator: 0xd4dcd4 },
      tarde: { sol: 0xd89a9a, fs: 1.3, ceu: 0x8a7eb4, chao: 0x36402f, fc: .95, nevoa: 0x5a5a72, noite: .8, ator: 0xccbcc0 },
      noite: { fs: .9, ceu: 0x4a5a94, chao: 0x20302a, fc: 1.15, nevoa: 0x0c1f20 }
    },
    flores: (x, z, i) => { if (Math.floor(i) % 4 === 0) lumes(x, z, 2, 'lilas'); else juncos(x, z, 4); }, gente: [], nomes: {}
  };
})();
