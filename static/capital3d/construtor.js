// Oficina do protótipo: texturas geradas por código e peças de construção (paredes, telhados, janelas...).
// Tudo que é parado vira poucas malhas grandes, juntadas por material e por quarteirão, para rodar em celular.
(function () {
  'use strict';
  const T = THREE;

  // ---------- acaso repetível: a cidade sai igual em toda visita ----------
  let semente = 7;
  const rnd = (a = 0, b = 1) => { semente = (semente * 16807) % 2147483647; return a + (b - a) * (semente / 2147483647); };
  const hash = (x, y, s = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
  const mod = (a, n) => ((a % n) + n) % n;
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function ruido(u, v, fx, fy, s) {
    const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
    const h = (i, j) => hash(mod(xi + i, fx), mod(yi + j, fy), s);
    const p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
    return (h(0, 0) * (1 - p) + h(1, 0) * p) * (1 - q) + (h(0, 1) * (1 - p) + h(1, 1) * p) * q;
  }

  // ---------- texturas: cada função devolve [r, g, b, altura]; a altura vira relevo ----------
  function textura(n, fn, relevo) {
    const cor = new Uint8Array(n * n * 4), alt = new Float32Array(n * n), nor = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, c = fn(x / n, y / n);
      for (let k = 0; k < 3; k++) cor[i * 4 + k] = Math.max(0, Math.min(255, c[k] * 255));
      cor[i * 4 + 3] = 255; alt[i] = c[3];
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const dx = (alt[y * n + mod(x - 1, n)] - alt[y * n + mod(x + 1, n)]) * relevo;
      const dy = (alt[mod(y - 1, n) * n + x] - alt[mod(y + 1, n) * n + x]) * relevo;
      const m = 1 / Math.hypot(dx, dy, 1);
      nor[i * 4] = (dx * m * .5 + .5) * 255; nor[i * 4 + 1] = (dy * m * .5 + .5) * 255; nor[i * 4 + 2] = (m * .5 + .5) * 255; nor[i * 4 + 3] = 255;
    }
    const mk = (d, srgb) => {
      const t = new T.DataTexture(d, n, n, T.RGBAFormat);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 4;
      t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
      if (srgb) t.encoding = T.sRGBEncoding;
      t.needsUpdate = true; return t;
    };
    return { map: mk(cor, true), normalMap: mk(nor, false) };
  }
  const cinza = (v, h) => [v, v, v, h];

  const TEX = {
    telha: () => textura(512, (u, v) => {
      const l = Math.floor(v * 6), fv = v * 6 - l, x = u * 6 + (l % 2) * .5, c = mod(Math.floor(x), 6), fu = x - Math.floor(x);
      const vao = suave(0, .05, Math.min(fu, 1 - fu)), r = hash(c, l, 3), g = ruido(u, v, 48, 24, 5);
      const canto = 1 - suave(.86, 1, fv + Math.abs(fu - .5) * .22);
      return cinza((.62 + .3 * r) * (.62 + .38 * fv) * (.45 + .55 * vao) * (.84 + .24 * g) * (.6 + .4 * canto) * 1.18, vao * (.3 + .7 * fv) * (.5 + .5 * canto) + g * .12);
    }, 5),
    pedra: () => textura(512, (u, v) => {
      const ru = u + (ruido(u, v, 14, 14, 1) - .5) * .022, rv = v + (ruido(u, v, 14, 14, 2) - .5) * .022;
      const l = Math.floor(rv * 6), fv = rv * 6 - l, n = 3 + mod(l, 2), x = ru * n + hash(mod(l, 6), 9) * .7, c = Math.floor(x), fu = x - c;
      const d = Math.min(Math.min(fu, 1 - fu) * 6 / n, Math.min(fv, 1 - fv)), b = suave(.03, .15, d), r = hash(mod(c, n), mod(l, 6), 4);
      const g = ruido(u, v, 40, 40, 6), q = ruido(u, v, 9, 9, 7), t = (.42 + .58 * b) * (.66 + .28 * r) * (.8 + .24 * g) * (.86 + .22 * q);
      return [t * 1.03, t, t * (.93 + .06 * r), b * (.7 + .3 * r) + g * .2];
    }, 4),
    tijolo: () => textura(512, (u, v) => {
      const l = Math.floor(v * 14), fv = v * 14 - l, x = u * 6 + (l % 2) * .5, c = mod(Math.floor(x), 6), fu = x - Math.floor(x);
      const d = Math.min(Math.min(fu, 1 - fu) * 2.4, Math.min(fv, 1 - fv)), b = suave(.05, .15, d), r = hash(c, l, 8), g = ruido(u, v, 60, 60, 2);
      return b < .5 ? cinza(.72 + .1 * g, 0) : cinza((.62 + .36 * r) * (.82 + .22 * g), b * .8 + g * .15);
    }, 3),
    reboco: () => textura(512, (u, v) => {
      const g = ruido(u, v, 6, 6, 1) * .5 + ruido(u, v, 17, 17, 2) * .3 + ruido(u, v, 70, 70, 3) * .2;
      const rach = suave(.0, .012, Math.abs(ruido(u, v, 7, 7, 5) - .5)), w = .8 + .24 * g;
      return [w * (.92 + .08 * rach), w * (.9 + .1 * rach), w * (.87 + .12 * rach), g * .7 + rach * .16 + ruido(u, v, 120, 120, 9) * .2];
    }, 2),
    madeira: () => textura(256, (u, v) => {
      const g = ruido(u, v, 34, 3, 1) * .55 + ruido(u, v, 80, 6, 2) * .45, k = suave(0, .1, Math.abs(ruido(u, v, 13, 1, 4) - .5)), w = (.72 + .4 * g) * (.88 + .12 * k);
      return [w, w * .97, w * .93, g * .7 + k * .5];
    }, 3),
    tabua: () => textura(256, (u, v) => {
      const p = Math.floor(u * 4), f = u * 4 - p, b = suave(0, .07, Math.min(f, 1 - f)), g = ruido(u, v, 40, 3, p);
      return cinza((.35 + .65 * b) * (.62 + .4 * g) * (.86 + .2 * hash(p, 1)), b + g * .25);
    }, 3),
    calcada: () => textura(512, (u, v) => {
      const N = 9, x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const cx = mod(xi + i, N), cy = mod(yi + j, N), px = xi + i + .5 + (hash(cx, cy, 1) - .5) * .72, py = yi + j + .5 + (hash(cx, cy, 2) - .5) * .72, d = Math.hypot(px - x, py - y);
        if (d < a) { b = a; a = d; id = hash(cx, cy, 3); } else if (d < b) b = d;
      }
      const h = suave(.02, .3, b - a), g = ruido(u, v, 50, 50, 4), w = (.5 + .5 * suave(.02, .13, b - a)) * (.5 + .26 * id) * (.82 + .26 * g);
      const q = hash(id * 97, 5); return [w * (.9 + .16 * q), w * (.87 + .09 * q), w * (.88 - .12 * q), h * .9 + g * .15]; // pedras cinzentas e pedras de areia misturadas
    }, 5),
    grama: () => textura(512, (u, v) => {
      const a = ruido(u, v, 5, 5, 1), b = ruido(u, v, 22, 22, 2), c = ruido(u, v, 110, 60, 3), d = ruido(u, v, 60, 128, 4), w = .5 + .32 * c + .24 * d;
      return [w * (.36 + .12 * a), w * (.5 + .1 * b), w * (.2 + .05 * a), c * .5 + d * .5];
    }, 2)
  };

  function tela(n, fn) {
    const c = document.createElement('canvas'); c.width = c.height = n; fn(c.getContext('2d'), n);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  const texFolha = () => tela(256, (g, n) => {
    for (let i = 0; i < 150; i++) {
      const a = rnd(0, 6.28), r = Math.sqrt(rnd()) * n * .39, l = Math.floor(rnd(110, 255));
      g.save(); g.translate(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); g.rotate(rnd(0, 6.28));
      g.fillStyle = `rgb(${l},${l},${Math.floor(l * .86)})`; g.beginPath(); g.ellipse(0, 0, n * .058, n * .028, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(-n * .05, 0); g.lineTo(n * .05, 0); g.stroke(); g.restore();
    }
  });
  const texCapim = () => tela(128, (g, n) => {
    for (let i = 0; i < 26; i++) {
      const x = rnd(n * .2, n * .8), h = rnd(n * .4, n * .95), d = rnd(-n * .2, n * .2), l = Math.floor(rnd(130, 250));
      g.fillStyle = `rgb(${l},${l},${Math.floor(l * .8)})`; g.beginPath(); g.moveTo(x - 3, n); g.quadraticCurveTo(x, n - h * .6, x + d, n - h); g.quadraticCurveTo(x + 3, n - h * .5, x + 4, n); g.fill();
    }
  });
  const texBrilho = () => tela(128, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });

  // ---------- materiais ----------
  const U = { tempo: { value: 0 }, vento: { value: 1 }, heroi: { value: new T.Vector3(0, 0, 0) }, raio: { value: 90 }, frente: { value: new T.Vector4(0, 0, 0, 0) } };
  // sombra de nuvem que passa pelo chão, só com contas: vale também no modo leve
  const NUVEM = `uniform float uTempo; float nuvem(vec2 p){ p+=vec2(.6,.25)*uTempo; float n=sin(p.x*.1+sin(p.y*.07)*1.6)+sin(p.y*.12+sin(p.x*.06+1.3)*1.7)+.4*sin((p.x+p.y)*.31+2.); return 1.-.3*smoothstep(.35,1.35,n); }\n`;
  // recorte: o que ficar entre a câmera e o herói some num círculo pontilhado, para ele nunca se perder atrás de um telhado.
  // uFrente (herói e lado da câmera): só onde o Mundo pede muroPerto, some também o muro colado nele.
  function ajustar(m, { recorte = true, vento = 0, semVirar = false, fundo = false } = {}) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: U.tempo, uVento: U.vento, uHeroi: U.heroi, uRaio: U.raio, uFrente: U.frente });
      if (recorte) s.vertexShader = 'varying vec2 vPlano;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n        vPlano=(modelMatrix*vec4(transformed,1.)).xz;');
      if (vento) s.vertexShader = 'uniform float uTempo,uVento;\n' + s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        float fz=position.x*.7+position.z*.5; transformed.x+=(sin(uTempo*1.6+fz)+.5*sin(uTempo*3.7+fz*2.3))*uVento*${vento.toFixed(3)}*${semVirar ? 'uv.y' : '1.0'};`);
      let f = s.fragmentShader;
      if (semVirar) f = f.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'));
      if (fundo) f = f.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=smoothstep(.02,.34,vColor.r);'); // a luz de dentro acompanha a cor: morre nas beiras do vão
      if (semVirar) f = f.replace(/\( gl_FrontFacing \) \? (\w+) : \w+/g, '$1');
      if (recorte) f = 'uniform vec3 uHeroi; uniform float uRaio; uniform vec4 uFrente; varying vec2 vPlano;\n' + f.replace('#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if(1./gl_FragCoord.w<uHeroi.z-1.6 || dot(vPlano-uFrente.xy,uFrente.zw)>.3){float dh=distance(gl_FragCoord.xy,uHeroi.xy);
          float pt=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          if(dh<uRaio && smoothstep(uRaio*.55,uRaio,dh)<=pt) discard;}`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => m.type + [recorte, vento, semVirar, fundo].join();
    return m;
  }
  // versão barata do mesmo material: luz por vértice, sem relevo. É o que o modo leve usa.
  function barato(m) {
    if (m.barato) return m.barato;
    const b = new T.MeshLambertMaterial({ map: m.map, color: m.color, vertexColors: m.vertexColors, alphaTest: m.alphaTest, side: m.side, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity });
    b.onBeforeCompile = m.onBeforeCompile; b.customProgramCacheKey = () => 'barato' + m.customProgramCacheKey();
    b.caro = m; m.barato = b; return b;
  }
  const MAT = {}, ESCALA = { pedra: .42, tijolo: .5, reboco: .28, madeira: .7, tabua: .8, ponte: .5, arco: .42, cantaria: .3 };
  function criarMateriais() {
    const std = (o, a) => ajustar(o.emissive ? Object.assign(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .9, metalness: 0 }, o)), { emissive: new T.Color(o.emissive).convertSRGBToLinear() }) : new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .9, metalness: 0 }, o)), a);
    for (const k of ['telha', 'pedra', 'tijolo', 'reboco', 'madeira', 'tabua']) MAT[k] = std(TEX[k]());
    MAT.telha.roughness = .72; MAT.telha.side = T.DoubleSide;
    for (const [k, de] of [['ponte', 'reboco'], ['arco', 'pedra']]) MAT[k] = std({ map: MAT[de].map, normalMap: MAT[de].normalMap }, { recorte: false }); // a ponte fica debaixo do herói: nunca é recortada
    MAT.joia = std({ roughness: .42, metalness: .55 }, { recorte: false });
    MAT.liso = std({ roughness: .8 });
    MAT.metal = std({ roughness: .42, metalness: .55 });
    MAT.vidro = std({ roughness: .18, metalness: .1, emissive: 0xffa13a, emissiveIntensity: 0 });
    MAT.vidroEscuro = std({ roughness: .15, metalness: .1 });
    MAT.interior = std({ emissive: 0xff8a2c, emissiveIntensity: .5 }, { fundo: true });
    MAT.lanterna = std({ emissive: 0xff8a24, emissiveIntensity: 0 });
    MAT.brasa = std({ emissive: 0xff5a14, emissiveIntensity: 1.6 });
    MAT.alquimia = std({ emissive: 0x3dff8a, emissiveIntensity: 1.1 });
    const folha = texFolha(), capim = texCapim();
    MAT.folha = std({ map: folha, alphaTest: .45, side: T.DoubleSide, roughness: .8 }, { vento: .05, semVirar: true });
    MAT.capim = std({ map: capim, alphaTest: .4, side: T.DoubleSide }, { vento: .09, semVirar: true, recorte: false });
    MAT.pano = std({ side: T.DoubleSide }, { vento: .07, recorte: false });
    MAT.poca = new T.MeshBasicMaterial({ map: texBrilho(), color: new T.Color(0xff8a2c).convertSRGBToLinear(), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    MAT.folha.sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: folha, alphaTest: .45 });
  }

  // ---------- juntador de geometria ----------
  const LOTES = {}, pilha = [new T.Matrix4()], topo = () => pilha[pilha.length - 1];
  const TR = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
  const dentro = (m, fn) => { pilha.push(topo().clone().multiply(m)); fn(); pilha.pop(); };
  const mundo = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(topo());
  const cores = {};
  const corLin = h => cores[h] || (cores[h] = new T.Color(h).convertSRGBToLinear());
  const QUARTEIRAO = 16, MIUDO = .5; // peças com raio menor que MIUDO ficam em malhas à parte, que o modo leve esconde ao longe

  function por(mat, g, m, hex = 0xffffff, ao = 1) {
    const M = m ? topo().clone().multiply(m) : topo(), N = new T.Matrix3().getNormalMatrix(M), e = M.elements;
    g.computeBoundingSphere(); const miudo = g.boundingSphere.radius < MIUDO && mat !== 'capim' && mat !== 'poca', k = mat + '|' + Math.floor(e[12] / QUARTEIRAO) + ',' + Math.floor(e[14] / QUARTEIRAO) + (miudo ? '|m' : '');
    const L = LOTES[k] || (LOTES[k] = { mat, miudo, p: [], n: [], u: [], c: [], i: [] });
    const P = g.attributes.position, No = g.attributes.normal, Uv = g.attributes.uv, C = g.attributes.color, base = L.p.length / 3, c = corLin(hex), v = new T.Vector3();
    let ymin = Infinity; if (ao < 1) for (let i = 0; i < P.count; i++) ymin = Math.min(ymin, P.getY(i));
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); L.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(No, i).applyMatrix3(N).normalize(); L.n.push(v.x, v.y, v.z);
      L.u.push(Uv ? Uv.getX(i) : 0, Uv ? Uv.getY(i) : 0);
      const s = ao < 1 && P.getY(i) < ymin + .01 ? ao : 1;
      L.c.push(c.r * s * (C ? C.getX(i) : 1), c.g * s * (C ? C.getY(i) : 1), c.b * s * (C ? C.getZ(i) : 1));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) L.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) L.i.push(base + i);
  }
  // sem pintura, estes só diferem no brilho, que o modo leve não usa: viram uma malha só, com um grupo para cada
  const LISOS = ['liso', 'metal', 'vidroEscuro'];
  function juntarLisos() {
    for (const k of Object.keys(LOTES)) {
      const L = LOTES[k]; if (!LISOS.includes(L.mat)) continue; const j = 'lisos' + k.slice(L.mat.length), J = LOTES[j] || (LOTES[j] = { mat: 'liso', miudo: L.miudo, p: [], n: [], u: [], c: [], i: [], grupos: [] }), base = J.p.length / 3;
      J.grupos.push([J.i.length, L.i.length, MAT[L.mat]]); for (const q of ['p', 'n', 'u', 'c']) for (const v of L[q]) J[q].push(v); for (const v of L.i) J.i.push(base + v); delete LOTES[k];
    }
  }
  function fechar(cena) {
    let tri = 0; juntarLisos();
    for (const k in LOTES) {
      const L = LOTES[k], g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
      f('position', L.p, 3); f('normal', L.n, 3); f('uv', L.u, 2); f('color', L.c, 3); g.setIndex(L.i); tri += L.i.length / 3;
      if (L.grupos) L.grupos.forEach(([a, n], i) => g.addGroup(a, n, i));
      const m = new T.Mesh(g, L.grupos ? L.grupos.map(q => q[2]) : MAT[L.mat]); m.name = L.mat; if (L.miudo) { g.computeBoundingSphere(); m.userData.miudo = true; }
      m.castShadow = !['capim', 'poca', 'interior', 'raio', 'janelaCeu'].includes(L.mat); m.receiveShadow = L.mat !== 'poca';
      if (MAT[L.mat].sombra) m.customDepthMaterial = MAT[L.mat].sombra;
      if (L.mat === 'ramo') { const a = L.i, c = []; for (let i = 0; i < a.length; i += 12) c.push(a[i], a[i + 7], a[i + 2], a[i + 2], a[i + 7], a[i + 11]); m.userData.perto = g.index; m.userData.longe = new T.BufferAttribute(new Uint32Array(c), 1); } // de longe, cada galho perde a dobra do meio
      if (L.mat === 'poca') m.renderOrder = 2;
      cena.add(m); delete LOTES[k];
    }
    return tri;
  }

  // ---------- peças simples ----------
  function caixa(mat, x, y, z, sx, sy, sz, hex, o = {}) {
    const g = new T.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, e = ESCALA[mat] || 1, D = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    const du = rnd(), dv = rnd();
    for (let i = 0; i < 24; i++) {
      const d = D[i >> 2]; let a = uv.getX(i) * d[0] * e, b = uv.getY(i) * d[1] * e;
      if (mat === 'madeira' && d[0] > d[1]) [a, b] = [b, a]; // veio acompanha o comprimento da viga
      uv.setXY(i, a + du, b + dv);
    }
    // encostada: a face de trás fica escondida na parede. vista: só a face da frente aparece.
    if (o.encostada || o.vista) g.setIndex(Array.from(g.index.array).filter(v => o.vista ? v >> 2 === 4 : v >> 2 !== 5));
    por(mat, g, TR(x, y, z, o.ry, o.rx, o.rz), hex, o.ao);
  }
  const cilindro = (mat, x, y, z, r1, r2, h, hex, seg = 10, o = {}) => por(mat, new T.CylinderGeometry(r1, r2, h, seg), TR(x, y, z, o.ry, o.rx, o.rz), hex, o.ao);
  const bola = (mat, x, y, z, r, hex) => por(mat, r < .12 ? new T.OctahedronGeometry(r) : new T.SphereGeometry(r, 8, 6), TR(x, y, z), hex);
  function viga(x1, y1, x2, y2, z, esp, hex) { const L = Math.hypot(x2 - x1, y2 - y1); caixa('madeira', (x1 + x2) / 2, (y1 + y2) / 2, z, L, esp, .12, hex, { rz: Math.atan2(y2 - y1, x2 - x1), encostada: true }); }
  function malha(p, n, u, c, idx) {
    const g = new T.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new T.Float32BufferAttribute(a, s));
    f('position', p, 3); f('normal', n, 3); f('uv', u, 2); if (c) f('color', c, 3); g.setIndex(idx); return g;
  }
  // folhas soltas viradas para fora de um centro: serve de copa, arbusto, hera e floreira
  function folhagem(n, tam, ponto, centro, cores, mat = 'folha') {
    const p = [], no = [], u = [], c = [], ix = [], v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), q = new T.Vector3();
    for (let i = 0; i < n; i++) {
      ponto(v); q.set(v.x - centro[0], v.y - centro[1], v.z - centro[2]); const prof = Math.min(1, q.length() / (centro[3] || 1)); q.normalize(); q.y += .35; q.normalize();
      a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); b.crossVectors(a, q).normalize(); a.crossVectors(b, q).addScaledVector(q, rnd(-.6, .6)).normalize();
      const s = tam * rnd(.7, 1.25) / 2, k = i * 4, col = corLin(cores[Math.floor(rnd(0, cores.length))]), l = (.42 + .62 * prof) * rnd(.85, 1.12);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => {
        p.push(v.x + (a.x * x + b.x * y) * s, v.y + (a.y * x + b.y * y) * s, v.z + (a.z * x + b.z * y) * s);
        no.push(q.x, q.y, q.z); u.push((x + 1) / 2, (y + 1) / 2); c.push(col.r * l, col.g * l, col.b * l);
      });
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    por(mat, malha(p, no, u, c, ix));
  }

  window.Oficina = { T, rnd, hash, ruido, textura, TEX, tela, texBrilho, U, ajustar, barato, NUVEM, MAT, criarMateriais, por, fechar, TR, dentro, mundo, caixa, cilindro, bola, viga, malha, folhagem, corLin, suave };
})();
