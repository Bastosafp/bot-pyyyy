// Motor dos mapas 3D dentro do jogo: chão, luz, herói, moradores e câmera.
// Não tem laço nem controles próprios: quem chama Motor.quadro() a cada quadro é static/js/capital3d.js, na página do jogo.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, U, MAT } = O;
  // window.Mundo é o que cada região tem de seu (pradaria.js); sem ele, vale a Capital
  const W = Object.assign({ limites: [-58, -40, 58, 71], inicio: [0, 10.5], passo: 4.9, tufos: 9000, campo: [-58, -41, 58, 56], aves: -6 }, window.Mundo), CAPITAL = !window.Mundo;
  const el = id => document.getElementById(id);
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, toque = matchMedia('(pointer: coarse)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  // placas antigas já abrem no modo leve e sem suavização de bordas, que só pode ser escolhida na criação
  const fraca = (() => {
    try {
      const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
      g.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|Basic Render|Intel.*HD Graphics(?! [56]\d\d)|Adreno \(TM\) [345]\d\d|Mali-(4|T)|PowerVR/i.test(n);
    } catch (e) { return true; }
  })();
  let render;
  try { render = new T.WebGLRenderer({ canvas: el('tela'), antialias: !fraca, powerPreference: 'high-performance' }); }
  catch (e) { window.Motor = { pronto: Promise.reject(e) }; return; }
  render.outputEncoding = T.sRGBEncoding; render.toneMapping = T.ACESFilmicToneMapping;
  render.shadowMap.enabled = true; render.shadowMap.type = T.PCFSoftShadowMap; render.shadowMap.autoUpdate = false;
  let leve = false, escolheu = false, escala = 1, lutando = false;
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 1, 170);
  // a rua e as salas ocupam o mesmo lugar no espaço; só uma aparece por vez. Cada sala é montada na primeira visita.
  const cidade = new T.Group(), SALAS = window.Salas; let lugar = 'cidade', sala = null; cena.add(cidade);
  cena.fog = new T.Fog(0xffffff, 40, 120); cena.background = new T.Color();

  // ---------- luz ----------
  const sol = new T.DirectionalLight(0xffffff, 1), ceu = new T.HemisphereLight(0xffffff, 0x666666, 1);
  sol.castShadow = true; Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 });
  sol.shadow.bias = -.0006; sol.shadow.normalBias = .05; cena.add(sol, sol.target, ceu);
  const pontos = [0, 1, 2].map(() => { const l = new T.PointLight(new T.Color(0xffa050).convertSRGBToLinear(), 0, 11, 1.6); cena.add(l); return l; });
  const HORAS = {
    dia: { dir: [-.62, .95, .6], sol: 0xfff0d6, fs: 2.5, ceu: 0xc4dcff, chao: 0x8a7a56, fc: .95, nevoa: 0xc3dbea, exp: .92, noite: 0, ator: 0xffffff },
    tarde: { dir: [-.95, .5, .5], sol: 0xffb469, fs: 2.6, ceu: 0xa9b4e6, chao: 0x7d5c40, fc: 1, nevoa: 0xe9bd93, exp: .95, noite: .45, ator: 0xffe3c2 },
    noite: { dir: [.55, .95, .45], sol: 0x86a4ff, fs: .95, ceu: 0x4a62a8, chao: 0x2c3050, fc: 1.25, nevoa: 0x101a38, exp: 1.12, noite: 1, ator: 0x8593c4 }
  };
  for (const k in W.horas || {}) Object.assign(HORAS[k], W.horas[k]); // luz própria da região
  const DENTRO = {};
  for (const [k, v] of Object.entries({
    dia: { fs: .85, ceu: 0xf0e4d8, fc: 1.05, janela: 0xd9ecff, raio: .3 }, tarde: { fs: .5, ceu: 0xe4c8b0, fc: .8, janela: 0xffa958, raio: .26 }, noite: { fs: .3, ceu: 0xa89cb0, fc: .62, janela: 0x1b2a58, raio: .03 }
  })) DENTRO[k] = Object.assign({ dir: [.02, 1, .55], sol: 0xffe6cc, chao: 0x6a5544, nevoa: 0x0d0908, exp: 1.05, noite: 1, ator: 0xf0d2b2 }, v);
  const luz = { dir: new T.Vector3(), sol: new T.Color(), ceu: new T.Color(), chao: new T.Color(), nevoa: new T.Color(), ator: new T.Color(), fs: 0, fc: 0, exp: 1, noite: 0 };
  let hora = 'tarde', mudando = 1;
  function misturarLuz(k) {
    const dentro = !!sala, h = (dentro ? DENTRO : HORAS)[hora];
    if (dentro) { MAT.janelaCeu.color.setHex(h.janela).convertSRGBToLinear(); MAT.raio.opacity = h.raio; }
    luz.dir.lerp(new T.Vector3(...h.dir).normalize(), k);
    for (const c of ['sol', 'ceu', 'chao', 'nevoa', 'ator']) luz[c].lerp(new T.Color(h[c]), k);
    for (const c of ['fs', 'fc', 'exp', 'noite']) luz[c] = lerp(luz[c], h[c], k);
    sol.color.copy(luz.sol).convertSRGBToLinear(); sol.intensity = luz.fs; ceu.color.copy(luz.ceu).convertSRGBToLinear(); ceu.groundColor.copy(luz.chao).convertSRGBToLinear(); ceu.intensity = luz.fc;
    cena.fog.color.copy(luz.nevoa).convertSRGBToLinear(); cena.background.copy(cena.fog.color); render.toneMappingExposure = luz.exp;
    const acender = (m, v) => { m.emissiveIntensity = v; if (m.barato) m.barato.emissiveIntensity = v; };
    acender(MAT.vidro, .08 + luz.noite * 1.05); acender(MAT.lanterna, .1 + luz.noite * 1.6); acender(MAT.interior, .2 + luz.noite * .7); MAT.poca.opacity = luz.noite * luz.noite * .85;
    brilhos.forEach(b => { b.material.opacity = luz.noite * .75; }); sombraNova = true;
  }

  // ---------- chão: grama e calçada misturadas por uma máscara desenhada a partir das ruas ----------
  const TAM = 128;
  function criarChao() {
    const n = 1024, c = document.createElement('canvas'), g = (c.width = c.height = n, c.getContext('2d')), px = v => (v + TAM / 2) / TAM * n, e = n / TAM;
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgb(0,34,0)'; for (const [a, b, x, z] of C.SOLIDOS) for (let k = 0; k < 6; k++) g.fillRect(px(a) - k * 2, px(b) - k * 2, (x - a) * e + k * 4, (z - b) * e + k * 4);
    g.globalCompositeOperation = 'lighten'; g.fillStyle = '#f00'; for (let k = 6; k >= 0; k--) { g.fillStyle = `rgb(${255 - k * 38},0,0)`; for (const [x, z, w, h] of C.RUAS) g.fillRect(px(x - w / 2) - k * 1.4, px(z - h / 2) - k * 1.4, w * e + k * 2.8, h * e + k * 2.8); }
    for (const p of C.PORTAS) g.fillRect(px(p.centro.x - .9), px(p.centro.z - .4), 1.8 * e, 2.6 * e);
    const mask = new T.CanvasTexture(c); mask.flipY = false;
    const gr = O.TEX.grama(), ca = O.TEX.calcada(), m = O.ajustar(new T.MeshStandardMaterial(Object.assign({ roughness: .95 }, { map: gr.map, normalMap: ca.normalMap })), { recorte: false });
    // manchas largas da grama guardadas no azul da máscara: o chão leve lê tudo de uma vez
    const im = g.getImageData(0, 0, n, n), tg = gr.map.image, lin = v => { v = ((v % tg.width) + tg.width) % tg.width; return v | 0; }; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const c = v => (v / e - TAM / 2) * .043 * tg.width; im.data[(z * n + x) * 4 + 2] = Math.min(255, 510 * Math.pow(tg.data[(lin(c(z)) * tg.width + lin(c(x))) * 4 + 1] / 255, 2.2)); } g.putImageData(im, 0, 0);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: U.tempo, tCal: { value: ca.map }, tMas: { value: mask } });
      s.fragmentShader = 'uniform sampler2D tCal,tMas; float misto;\n' + O.NUVEM + window.Rio.GLSL + s.fragmentShader.replace('#include <map_fragment>', `
        float grama=gramaRio(vUv); if(grama<0.) discard;
        vec4 g1=mapTexelToLinear(texture2D(map,vUv*.21)), g2=mapTexelToLinear(texture2D(map,vUv*.043)), ca=mapTexelToLinear(texture2D(tCal,vUv*.36));
        vec2 mu=(vUv+${(TAM / 2).toFixed(1)})/${TAM.toFixed(1)}; mu+=vec2(sin(vUv.y*1.9)+sin(vUv.y*4.3),sin(vUv.x*1.7)+sin(vUv.x*4.9))*.0011; float borda=texture2D(tCal,vUv*.36).g-.42;
        vec3 mk=texture2D(tMas,mu).rgb; misto=smoothstep(.44,.56,mk.r+borda*1.1);
        vec3 gm=g1.rgb*(.5+g2.g*3.4); gm=mix(gm,vec3(.16,.11,.065)*(.6+g1.g*3.),smoothstep(.02,.5,mk.r+borda*.4)*.75);
        float guia=smoothstep(.99,.86,mk.r)*.42; diffuseColor.rgb*=mix(gm,ca.rgb*vec3(.8,.75,.69)*(.62+g2.g*2.3)*(1.-guia),misto)*(1.-.62*mk.g)*(.45+.55*smoothstep(0.,.3,grama))*nuvem(vUv);`)
        .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vUv \)/g, 'texture2D( normalMap, vUv*.36 )').replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*misto;'));
    };
    m.customProgramCacheKey = () => 'chao';
    // no leve o chão ocupa quase a tela toda: menos leituras de pintura, e a conta da margem só perto do rio
    const l = O.barato(m); l.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: U.tempo, tCal: { value: ca.map }, tMas: { value: mask } });
      s.fragmentShader = 'uniform sampler2D tCal,tMas;\n' + O.NUVEM + window.Rio.GLSL + s.fragmentShader.replace('#include <map_fragment>', `
        float grama=vUv.y>50.?gramaRio(vUv):1.; if(grama<0.) discard;
        vec4 g1=mapTexelToLinear(texture2D(map,vUv*.21)), tc=texture2D(tCal,vUv*.36), ca=mapTexelToLinear(tc);
        vec3 mk=texture2D(tMas,(vUv+${(TAM / 2).toFixed(1)})/${TAM.toFixed(1)}).rgb; float borda=tc.g-.42, onda=mk.b*.5;
        vec3 gm=g1.rgb*(.5+onda*3.4); gm=mix(gm,vec3(.16,.11,.065)*(.6+g1.g*3.),smoothstep(.02,.5,mk.r+borda*.4)*.75);
        float guia=smoothstep(.99,.86,mk.r)*.42; diffuseColor.rgb*=mix(gm,ca.rgb*vec3(.8,.75,.69)*(.62+onda*2.3)*(1.-guia),smoothstep(.44,.56,mk.r+borda*1.1))*(1.-.62*mk.g)*(.45+.55*smoothstep(0.,.3,grama))*nuvem(vUv);`);
    }; l.customProgramCacheKey = () => 'chaoLeve';
    const p = new T.PlaneGeometry(TAM * 1.7, TAM * 1.7).rotateX(-Math.PI / 2), uv = p.attributes.uv, po = p.attributes.position; for (let i = 0; i < 4; i++) uv.setXY(i, po.getX(i), po.getZ(i));
    mask.wrapS = mask.wrapT = T.ClampToEdgeWrapping;
    const chao = new T.Mesh(p, m); chao.receiveShadow = true; chao.renderOrder = 1; cidade.add(chao); // por último entre os opacos: não pinta o que as casas já cobrem
    MAT.chao = m;
    const dados = g.getImageData(0, 0, n, n).data;
    return (x, z) => { const i = (Math.floor(px(z)) * n + Math.floor(px(x))) * 4; return dados[i] > 60 || dados[i + 1] > 150 || window.Rio.molhado(x, z, 1.7) || window.Rio.altura(x, z) > 0; };
  }

  // ---------- praça e Cristal de Mana ----------
  const cristais = []; let espiral;
  function criarPraca() {
    const S = O.suave, t = O.textura(1024, (u, v) => {
      const x = (u - .5) * 14.4, y = (v - .5) * 14.4, r = Math.hypot(x, y), a = Math.atan2(y, x), anel = Math.floor(r / .62), n = Math.max(6, Math.round((anel + .5) * 7)), k = (a / 6.2832 + .5) * n + (anel % 2) * .5, fr = r / .62 - anel, fa = k - Math.floor(k);
      const d = Math.min(Math.min(fr, 1 - fr), Math.min(fa, 1 - fa) * 1.4), b = S(.03, .12, d), id = O.hash(Math.floor(k) % n, anel, 2), g = O.ruido(u, v, 90, 90, 3);
      const q = Math.abs(((a / 6.2832 * 8 + 8) % 1) - .5) * 2, estrela = r < 2.6 + 3 * Math.pow(q, 2.2) && r < 5.5, faixa = r > 5.9 && r < 6.35;
      const w = (.35 + .65 * b) * (.6 + .2 * id) * (.82 + .26 * g), c = estrela ? [.62, .72, .86] : faixa ? [1.12, .86, .5] : [1, .93, .82];
      return [w * c[0], w * c[1], w * c[2], b + g * .2];
    }, 4);
    const m = O.ajustar(new T.MeshStandardMaterial(Object.assign({ roughness: .85, color: new T.Color(.8, .78, .75) }, t)), { recorte: false }); MAT.praca = m;
    const p = new T.Mesh(new T.CircleGeometry(7, 64).rotateX(-Math.PI / 2), m); p.position.y = .035; p.receiveShadow = true; cidade.add(p);
    // pedestal de oito lados da arte original
    const P = 0xb3a78f, oito = (y, a, b, h, cor = P) => O.cilindro('ponte', 0, y, 0, a, b, h, cor, 8, { ry: Math.PI / 8, ao: .8 });
    oito(.12, 3, 3.1, .24, 0x8a7f6b); oito(.5, 2.1, 2.3, .55, 0x9c8f78); oito(1.1, 1.75, 1.8, .75, 0x5f6b82); oito(1.58, 2.15, 1.8, .24, 0x9c8f78); oito(1.8, 1.8, 2.1, .2, 0x8a7f6b); oito(1.93, 1.5, 1.55, .08, 0x5f6b82);
    MAT.runa = O.ajustar(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: new T.Color(0x2f9cff).convertSRGBToLinear(), emissiveIntensity: .9 })); const OURO = 0xd9ab4a;
    for (const [y, r] of [[.8, 2.13], [1.72, 2.16], [1.92, 1.83]]) oito(y, r, r, .07, OURO);
    for (let i = 0; i < 8; i++) O.dentro(O.TR(0, 0, 0, i * Math.PI / 4), () => { // em cada lado: uma runa acesa, flores no degrau e uma quina dourada
      const z = 1.78 * .924, R = [[[0, .4, 0], [.1, .22, .8], [-.1, .22, -.8]], [[-.1, .36, 0], [.1, .36, 0], [0, .26, 1.1]], [[0, .4, 0], [0, .22, 1.57]], [[0, .24, .78], [0, .24, -.78], [0, .4, 0]]][i % 4];
      O.caixa('metal', 0, 1.1, z - .02, .78, .6, .05, OURO); O.caixa('liso', 0, 1.1, z + .01, .68, .5, .05, 0x24324c); for (const [x, h, g] of R) O.caixa('runa', x, 1.1, z + .05, .055, h, .03, 0xbfe6ff, { rz: g });
      O.folhagem(9, .34, v => v.set(rnd(-.72, .72), rnd(.26, .48), rnd(2.38, 2.66)), [0, .1, 2.5, .5], [0x5f8a35, 0x4c7a2c, 0x76993d]); for (let k = 0; k < 7; k++) O.bola('liso', rnd(-.75, .75), rnd(.44, .6), rnd(2.4, 2.68), .06, [0x6fb6ff, 0xf4f0e8, 0xf6c945][(k + i) % 3]);
      O.dentro(O.TR(0, 0, 0, Math.PI / 8), () => { O.cilindro('metal', 0, 1.1, 1.8, .07, .07, .74, OURO, 6); O.por('metal', new T.OctahedronGeometry(.13), O.TR(0, 2.1, 1.86), 0x4ab8ff); });
    });
    const mc = new T.MeshStandardMaterial({ color: 0x1565d0, emissive: 0x0336a0, emissiveIntensity: .8, roughness: .12, metalness: .15, flatShading: true });
    mc.color.convertSRGBToLinear();
    const cr = (r, h, x, y, z) => { const g = new T.OctahedronGeometry(r), o = new T.Mesh(g, mc); o.scale.set(1, h, 1); o.position.set(x, y, z); o.castShadow = r > .4; cidade.add(o); return o; };
    cristais.push({ o: cr(.8, 2, 0, 3.9, 0), v: .9, r: 0, y: 3.9 }); for (let i = 0; i < 4; i++) cristais.push({ o: cr(.17, 2, 0, 3, 0), v: 1.2, r: 1.55, a: i * 1.57, y: 3.3 + (i % 2) * 1.1 });
    const aro = new T.Mesh(new T.TorusGeometry(1.4, .035, 6, 48).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false, fog: false })); cidade.add(aro); cristais.push({ o: aro, v: 1, r: 0, y: 3.9 });
    const b = brilho(0x4ab8ff, 6); b.position.set(0, 3.6, 0); b.material.opacity = .5; cidade.add(b);
    const l = new T.PointLight(0x4ab8ff, 1.1, 13, 1.5); l.position.set(0, 3, 0); cidade.add(l); pontos.push(l); C.REDONDOS.push([0, 0, 3.1]);
  }
  function criarPortal() { // redemoinho
    if (!C.PORTAL) return; // andar sem portal
    const q = document.createElement('canvas'); q.width = q.height = 128; const d = q.getContext('2d'), gd = d.createRadialGradient(64, 64, 4, 64, 64, 64); gd.addColorStop(0, '#dff6ff'); gd.addColorStop(.3, '#3fb4ff'); gd.addColorStop(1, '#0a3fae'); d.fillStyle = gd; d.fillRect(0, 0, 128, 128);
    d.strokeStyle = 'rgba(214,244,255,.75)'; d.lineCap = 'round'; for (let k = 0; k < 5; k++) { d.beginPath(); for (let i = 0; i < 40; i++) { const r = 4 + i * 1.5, a = k * 1.257 + i * .11; d.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } d.lineWidth = 5 - k * .6; d.stroke(); }
    const tp = new T.CanvasTexture(q); tp.encoding = T.sRGBEncoding; const eixoP = new T.Group(); espiral = new T.Mesh(new T.CircleGeometry(1.1, 32), new T.MeshBasicMaterial({ map: tp, fog: false, side: T.DoubleSide })); eixoP.scale.set(1, 1.35, 1); const yP = 2 + (C.PORTAL.y || 0); eixoP.position.set(C.PORTAL.x, yP, C.PORTAL.z); eixoP.add(espiral); cidade.add(eixoP); const bp = brilho(0x3fa8ff, 5); bp.position.set(C.PORTAL.x, yP, C.PORTAL.z + .4); bp.material.opacity = .45; cidade.add(bp);
  }
  const tBrilho = O.texBrilho(), brilhos = [];
  const brilho = (cor, s) => { const b = new T.Sprite(new T.SpriteMaterial({ map: tBrilho, color: cor, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); b.scale.set(s, s, 1); return b; };

  // ---------- partículas calculadas na placa de vídeo: fumaça e brilhos no ar ----------
  const sistemas = [];
  function particulas(base, porPonto, tipo, cor, grupo = cidade) {
    const p = [], s = []; base.forEach(b => { for (let i = 0; i < porPonto; i++) { p.push(b.x, b.y, b.z); s.push(rnd(), rnd()); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 2));
    const m = new T.ShaderMaterial({
      uniforms: { t: U.tempo, mapa: { value: tBrilho }, cor: { value: new T.Color(cor) }, esc: { value: 1 }, forca: { value: 1 } }, transparent: true, depthWrite: false, blending: tipo ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `attribute vec2 s; uniform float t,esc; varying float a; void main(){ vec3 p=position; float k;
        ${tipo === 2 ? 'k=fract(t*(.9+s.y*.5)+s.x); p+=vec3((s.y-.5)*1.1*(1.-k*.8)+sin(t*7.+s.y*30.)*.05,k*1.15,(fract(s.x*7.)-.5)*.35); a=(1.-k)*smoothstep(0.,.1,k); float z=.62*(1.-k)+.1;'
          : tipo ? 'k=fract(t*.07+s.x); p+=vec3(sin(t*.5+s.y*40.)*1.6,k*3.5,cos(t*.4+s.x*40.)*1.6); a=sin(k*3.1416); float z=.16+.1*s.y;'
          : 'k=fract(t*.085+s.x); p+=vec3(k*k*2.6+sin(k*7.+s.y*6.)*.25*k,k*4.6,-k*.8); a=smoothstep(0.,.12,k)*(1.-k); float z=.7+k*2.6;'}
        vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=z*esc/-q.z; }`,
      fragmentShader: 'uniform sampler2D mapa; uniform vec3 cor; uniform float forca; varying float a; void main(){ gl_FragColor=vec4(cor,texture2D(mapa,gl_PointCoord).a*a*forca); }'
    });
    const o = new T.Points(g, m); o.frustumCulled = false; grupo.add(o); sistemas.push(m); return m;
  }

  // ---------- atores: os sprites do jogo atual, em pé no mundo 3D, com sombra da própria silhueta ----------
  const atores = [], LINHA = { baixo: 0, esq: 1, dir: 2, cima: 3 };
  function ator(img, x, z, o = {}) {
    const t = new T.Texture(img); t.encoding = T.sRGBEncoding; t.needsUpdate = true;
    if (o.pose) { t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; } else { t.repeat.set(1 / 3, 1 / 4); t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
    const alt = o.alt || (o.id ? 1.95 : 2.15), g = new T.PlaneGeometry(alt, alt, 16, 20).translate(0, alt / 2 - .04, 0);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, alphaTest: .45, toneMapped: false }));
    const s = new T.Mesh(g.clone().rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, color: 0x05060c, transparent: true, opacity: .42, alphaTest: .1, depthWrite: false }));
    const pe = new T.Mesh(new T.PlaneGeometry(1.1, .7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tBrilho, color: 0x05060c, transparent: true, opacity: .6, depthWrite: false }));
    s.position.y = .065; pe.position.y = .06; cena.add(m, s, pe);
    const a = Object.assign({ m, s, pe, t, x, z, olha: 0, anda: false, fase: rnd(0, 3), lugar: 'cidade', alt }, o); atores.push(a); if (a.id || a.pose) a.dobra = dobravel(m.material, a);
    if (a.id && !a.rota && a.lugar === 'cidade') C.REDONDOS.push([x, z, .3]);
    if (a.braco) { // braço solto: gira no cotovelo, na frente do corpo; a malha é filha do corpo e segue posição, giro e visibilidade
      const [im, ex, ey] = a.braco, tb = new T.Texture(im); tb.encoding = T.sRGBEncoding; tb.needsUpdate = true; tb.anisotropy = 4; const px = ex * alt, py = ey * alt - .04;
      a.braco = new T.Mesh(new T.PlaneGeometry(alt, alt).translate(-px, alt / 2 - .04 - py, 0), new T.MeshBasicMaterial({ map: tb, alphaTest: .45, toneMapped: false })); a.braco.material.color = m.material.color; a.braco.position.set(px, py, .03); a.cotovelo = [px, py]; a.bate = 0;
      a.faisca = brilho(0xffb03a, 1.1); a.faisca.position.set(.1, 1.06, 1); a.faisca.material.opacity = 0; m.add(a.braco, a.faisca);
    }
    return a;
  }
  // personagem 3D no esqueleto universal: usa a luz da cidade e vira o corpo de verdade, sem trocar de desenho
  // mesma cor de pintura dos outros moradores: sem o sol forte nem o filtro de cinema; o sol só dá o volume
  function pintura3d(modelo) {
    const material = modelo.material.clone(); material.toneMapped = false;
    material.onBeforeCompile = s => { s.uniforms.sol = { value: luz.dir }; s.fragmentShader = 'uniform vec3 sol;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', 'reflectedLight.directDiffuse = diffuseColor.rgb * mix( .74, 1.04, smoothstep( -.35, .45, dot( normal, normalize( ( viewMatrix * vec4( sol, 0. ) ).xyz ) ) ) );').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', ''); }; return material;
  }
  function ator3d(modelo, x, z, o = {}) {
    const material = pintura3d(modelo), b = window.Esqueleto.criar({ ...modelo, material }), pe = new T.Mesh(new T.PlaneGeometry(1.25, .95).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tBrilho, color: 0x05060c, transparent: true, opacity: .75, depthWrite: false })); pe.position.y = .06; b.grupo.scale.setScalar(o.escala || 1.1); cena.add(b.grupo, pe);
    const a = Object.assign({ boneco: b, material, m: b.grupo, pe, x, z, olha: 0, anda: false, lugar: 'cidade' }, o); a.giro = a.olha; atores.push(a); return a;
  }
  // Moradores que já têm corpo 3D e o tamanho de cada um. O modelo chega depois que o mapa abre; se falhar, entra o desenho.
  const MORADOR_3D = { varek: 1.1, selene: 1.04, thorek: 1.05, paracelso: 1.06, flora: 1, lyria: 1, mercadora: 1.02, refinador: 1.04, intendente: 1.06, costureira: 1, bruxa: 1.02, sylas: 1.08, grom: 1.06, elara: 1, borin: 1.08, barda: 1.04, anselmo: 1.1, cliente1: 1.08, cliente2: 1.06, cliente3: 1.06, merlin: 1.12 }, ARMA_MORADOR = { selene: 'cajado_selene', thorek: 'martelo_thorek', merlin: 'cajado_merlin' }, NA_MAO = { paracelso: E => E.frasco(0x3fbf2c), flora: E => E.frasco(0x62d83a), mercadora: E => E.moeda(), refinador: E => E.tenaz(), intendente: E => E.pergaminho(), costureira: E => E.tesoura(), bruxa: E => E.colher(), sylas: E => E.machado(), grom: E => E.machado(0x5a3a22, 0x8d9096), elara: E => E.cesta(), borin: E => E.picareta() }, OFICIO = { thorek: 'trabalhar', bruxa: 'mexer' };
  // gente da taverna: o corpo de uma classe, vestido com o primeiro conjunto dela
  const DA_CLASSE = {
    anselmo: ['bardo', null, ['colete_viajante', 'calcas_viajante', 'botas_macias']], barda: ['bardo_f', 'alaude_simples', ['colete_viajante', 'calcas_viajante', 'botas_macias', 'luvas_sem_dedos']], cliente1: ['guerreiro', 'espada_ferro', ['peitoral_ferro', 'calcas_ferro', 'botas_ferro', 'luvas_ferro']],
    cliente2: ['cacador', 'arco_batedor', ['peitoral_batedor', 'calcas_batedor', 'botas_batedor', 'luvas_batedor']], cliente3: ['monge', null, ['gi_iniciado', 'calcas_iniciado', 'sandalias_iniciado', 'faixas_iniciado']]
  };
  const retrato2d = async id => sprites[id] = sprites[id] || await carregar(window.SPRITES[id]);
  async function morador(id, x, z, o = {}) {
    const escala = MORADOR_3D[id], classe = DA_CLASSE[id], nome = NOMES[id] && id; // sem nome, não tem conversa
    if (escala) try {
      const [m, arma] = await Promise.all([modelo3d(classe ? classe[0] : 'npc_' + id), NA_MAO[id] ? NA_MAO[id](window.Esqueleto) : ARMA_MORADOR[id] && modelo3d(ARMA_MORADOR[id])]); m.geo.computeBoundingSphere(); m.geo.boundingSphere.radius *= 1.4; if (m.geoLonge) m.geoLonge.boundingSphere = m.geo.boundingSphere;
      const a = ator3d(m, x, z, { ...o, id: nome, escala, morador: classe ? { geo: m.geo } : m, alt: escala * 1.87 }); a.boneco.corpo.frustumCulled = a.boneco.contorno.frustumCulled = true;
      if (classe) { armar(a, classe[1]); trajar(a, classe[2]); }
      if (arma) { a.pinturaArma = [pintura3d(arma)]; a.boneco.segurar({ ...arma, material: a.pinturaArma[0] }); }
      if (id === 'bruxa') { const c = window.Esqueleto.caldeirao(), p = pintura3d(c), luz = brilho(0xb04bff, 1.2); luz.material.opacity = .24; luz.position.set(-.12, .72, .78); const o = new T.Mesh(c.geo, p); o.position.set(-.12, 0, .78); a.pinturaArma.push(p); a.bolhas = [0, 1, 2, 3].map(() => new T.Mesh(new T.SphereGeometry(.055, 8, 6), new T.MeshBasicMaterial({ color: 0xd08aff }))); a.m.add(o, luz, ...a.bolhas); }
      if (id === 'thorek') { a.faisca = brilho(0xffb03a, 1.1); a.faisca.position.set(-.04, 1, .98); a.faisca.material.opacity = 0; a.m.add(a.faisca); } return;
    } catch (e) { console.error(e); }
    ator(await retrato2d(id), x, z, { id: nome, ...o });
  }
  // de perto, o morador olha para a pessoa e acena uma vez; na conversa, gesticula
  function viverMorador(a, dt) {
    const d = Math.hypot(heroi.x - a.x, heroi.z - a.z), fala = falando === a;
    if (a.bolhas) a.bolhas.forEach((b, i) => { const f = calmo ? .5 : ((a.fase || 0) * .55 + i / 4) % 1, g = i * 2.4; b.scale.setScalar(Math.sin(f * Math.PI)); b.position.set(-.12 + Math.sin(g) * .2, .62 + f * .1, .78 + Math.cos(g) * .2); });
    if (OFICIO[a.id]) { a.fase = (a.fase || 0) + dt; a.olha = 0; a.faz = calmo ? null : a.golpe > 0 || (!fala && a.fase % 14 < 10.5) ? OFICIO[a.id] : fala ? 'conversar' : null; return; } // trabalha e descansa um pouco
    if (d > 7) a.viu = false; else if (d < 3.4 && !a.viu) { a.viu = true; a.acena = calmo ? 0 : 1.8; }
    if (!a.rota) a.olha = fala || d < 3.4 ? Math.atan2(heroi.x - a.x, heroi.z - a.z) : 0; if (a.acena > 0) a.acena -= dt; a.faz = fala ? 'conversar' : a.acena > 0 && !a.anda ? 'acenar' : null;
  }
  function desenhar3d(a, dt) {
    a.m.visible = a.pe.visible = a.lugar === lugar; if (!a.m.visible) { if (a.emVisuais) visuais.esconder(a); return; }
    const longe = a.morador ? Math.hypot(heroi.x - a.x, heroi.z - a.z) : 0; if (a.morador) { a.boneco.contorno.visible = !leve && longe < 8; if (a.morador.geoLonge) a.boneco.corpo.geometry = simples() && longe > (a.boneco.corpo.geometry === a.morador.geo ? 7 : 6) ? a.morador.geoLonge : a.morador.geo; }
    const r = a.olha - a.giro; a.giro += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * (a.morador ? 6 : 14)); const y = a.lugar === 'cidade' ? window.Rio.altura(a.x, a.z) : 0; a.m.position.set(a.x, .04 + (a.piso || 0) + y, a.z); a.m.rotation.y = a.giro; a.pe.position.y = .06 + y * 1.06; a.pe.position.x = a.x; a.pe.position.z = a.z; const gesto = longe < 18 && a.boneco.mover(a.faz ? a.faz : a.golpe > 0 ? 'atacar' : a.anda ? (a.morador ? 'andar' : 'correr') : 'parado', dt); if (a.faisca) a.faisca.material.opacity = ((gesto && gesto.bate) || 0) ** 2 * .9; if (a.golpe > 0) a.golpe -= dt; corDoAtor(a, a.material); (a.pinturaArma || []).forEach(p => p.color.copy(a.material.color)); for (const n in a.traje) a.traje[n]?.color.copy(a.material.color); if (visuais && (a.visuais || a.emVisuais)) a.faz === 'caido' || heroi.cama && a === heroi.corpo ? visuais.esconder(a) : visuais.mover(a);
  }
  function desenharAtor(a, dt, giro) {
    if (a.boneco) return desenhar3d(a, dt);
    a.m.visible = a.s.visible = a.pe.visible = a.lugar === lugar; if (!a.m.visible) return;
    a.fase += dt * 9; const col = a.anda ? [0, 1, 2, 1][Math.floor(a.fase) % 4] : 1;
    let r = a.olha - giro; r = Math.atan2(Math.sin(r), Math.cos(r)); // direção vista pela câmera: 0 = de frente
    const lin = Math.abs(r) < .8 ? LINHA.baixo : Math.abs(r) > 2.35 ? LINHA.cima : r > 0 ? LINHA.dir : LINHA.esq;
    if (!a.pose) a.t.offset.set(col / 3, 1 - (lin + 1) / 4); a.m.position.set(a.x, .04 + (a.piso || 0), a.z); a.m.rotation.y = giro; a.m.scale.y = 1.12; if (a.lugar === 'cidade') { const y = window.Rio.altura(a.x, a.z); a.m.position.y += y; a.s.position.y = .065 + y; a.pe.position.y = .06 + y; } if (a.id || a.pose) dobrar(a, dt);
    const h = Math.hypot(luz.dir.x, luz.dir.z); a.s.position.x = a.pe.position.x = a.x; a.s.position.z = a.pe.position.z = a.z;
    a.s.rotation.y = Math.atan2(luz.dir.x, luz.dir.z); a.s.scale.z = Math.min(1.5, h / luz.dir.y); a.s.material.opacity = .2 + .25 * Math.min(1, luz.fs / 2);
    corDoAtor(a, a.m.material);
  }
  function corDoAtor(a, material) {
    let calor = 0; for (const l of perto) calor = Math.max(calor, 1 - Math.hypot(l.x - a.x, l.z - a.z) / 5.5);
    material.color.copy(luz.ator).lerp(QUENTE, Math.max(0, calor) * luz.noite * .8);
  }
  const QUENTE = new T.Color(0xffd9a6);
  // Movimento 2D a partir de um desenho só: a imagem é uma malha e cada parte do corpo se mexe sozinha.
  // ACENO: [ombro x, ombro y, altura de baixo, altura de cima, força] em fração do quadro; o lado vem do sinal de x.
  const ACENO = { lyria: [.1, .6, .53, 2, .3], mercadora: [-.1, .55, .4, .66, .2], costureira: [-.12, .52, .45, .8, .14], refinador: [.12, .52, .32, .62, .16], selene: [.15, .44, .38, .6, .12], paracelso: [.183, .4, .27, .72, .15], flora: [-.138, .47, .38, .56, .12], intendente: [-.15, .51, .34, .6, .1] };
  // uma batida: ergue o martelo devagar, segura e desce rápido. Devolve o ângulo do braço e a força do impacto.
  const batida = t => t < .5 ? [.4 + 1.4 * (1 - Math.cos(t * 6.283)) / 2, 0] : t < .62 ? [1.8, 0] : t < .72 ? [1.8 - 1.4 * Math.pow((t - .62) / .1, 2), 0] : [.4 + .12 * Math.sin((t - .72) * 11.2), 1 - (t - .72) / .28];
  // a dobra é calculada na placa de vídeo: refazer a malha no processador a cada quadro travava o desenho todo
  function dobravel(material, a) {
    const D = { uSopro: { value: new T.Vector3() }, uPasso: { value: new T.Vector2() }, uAceno: { value: new T.Vector4(...(a.aceno || [0, 0, 9, 9])) }, uAlt: { value: a.alt } };
    material.onBeforeCompile = s => {
      Object.assign(s.uniforms, D);
      s.vertexShader = 'uniform vec3 uSopro; uniform vec2 uPasso; uniform vec4 uAceno; uniform float uAlt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 q=position.xy/uAlt; float y0=max(0.,q.y), f=uSopro.x, g=uSopro.z, lado=sign(uAceno.x);
        float w=clamp((q.x*lado-uAceno.x*lado)/.1,0.,1.)*(q.y>uAceno.z&&q.y<uAceno.w?1.:0.), c=cos(uSopro.y*w), n=sin(uSopro.y*w); vec2 d=q-uAceno.xy; q=uAceno.xy+vec2(d.x*c-d.y*n,d.x*n+d.y*c);
        q.x*=1.+.016*sin(f)*sin(min(1.,y0)*3.14); q.y+=.012*sin(f)*y0; q.x+=.011*sin(f*.6)*y0*y0;
        float perna=max(0.,1.-y0/.3), p=sin(uPasso.y); q.y+=uPasso.x*(max(0.,q.x>0.?p:-p)*.075*perna+abs(cos(uPasso.y))*.022*(1.-perna)); q.x+=uPasso.x*p*.035*y0;
        q+=vec2(.05,-.13)*g*y0; transformed.xy=q*uAlt;`);
    };
    material.customProgramCacheKey = () => 'dobra'; return D;
  }
  function dobrar(a, dt) {
    if (calmo) return; const f = a.fase * .24, passo = a.pose && a.anda ? a.fase * .95 : null, lado = a.anda && a.pose ? (Math.sin(a.olha - giro) < 0 ? -1 : 1) : 1;
    a.m.scale.x = lado; a.golpe = Math.max(0, (a.golpe || 0) - dt); let g = 0;
    if (a.braco) { // bate por conta própria; quando alguém conversa, só bate se houver um pedido
      const forja = a.golpe > 0 || (falando !== a && Math.sin(f * .35) > -.3); a.bate = forja ? (a.bate + dt / 1.15) % 1 : 0; const [ang, imp] = forja ? batida(a.bate) : [0, 0]; g = imp * .3;
      a.braco.rotation.z += (ang - a.braco.rotation.z) * Math.min(1, dt * (a.bate > .62 ? 40 : 14)); a.braco.position.y = a.cotovelo[1] + (.012 * Math.sin(f) - .13 * g) * a.cotovelo[1]; a.braco.position.x = a.cotovelo[0] + .05 * g * a.cotovelo[1]; a.faisca.material.opacity = imp * imp * .9;
    }
    const ac = a.aceno && (falando === a || Math.sin(f * .5) > .55) ? a.aceno[4] * Math.sin(f * 5) : 0;
    const D = a.dobra; D.uSopro.value.set(f, ac, g); D.uPasso.value.set(passo === null ? 0 : 1, passo || 0);
  }

  // ---------- estátua do criador: o cristal some, o cavaleiro ergue o teclado e a mensagem abre (mapa_interativo.js) ----------
  const TROCA = .22, QUADRO = .18, estatua = { t: 0, alvo: 0, fim: TROCA + QUADRO * 4 };
  function criarEstatua(img) {
    const t = new T.Texture(img); t.encoding = T.sRGBEncoding; t.repeat.set(.25, 1); t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true;
    estatua.m = new T.Mesh(new T.PlaneGeometry(4.2, 5.6).translate(0, 2.8, 0), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); estatua.m.position.y = 1.55; estatua.m.visible = false; cidade.add(estatua.m);
  }
  function moverEstatua(dt, giro) {
    const e = estatua; e.t = e.alvo ? Math.min(e.fim, e.t + dt) : Math.max(0, e.t - dt); const k = Math.min(1, e.t / TROCA);
    if (!e.m) return; e.m.visible = k > 0; e.m.rotation.y = giro; e.m.material.opacity = k; e.m.material.color.copy(luz.ator).lerp(BRANCO, .5); e.m.material.map.offset.x = Math.min(3, Math.max(0, Math.floor((e.t - TROCA) / QUADRO))) / 4;
    for (const c of cristais) { c.o.visible = k < 1; c.o.scale.set(1 - k, (c.alt = c.alt || c.o.scale.y) * (1 - k), 1 - k); }
    
  }
  const BRANCO = new T.Color(0xffffff);

  // ---------- colisão ----------
  const RUA = { solidos: C.SOLIDOS, redondos: C.REDONDOS, limites: W.limites };
  const livre = (x, z, r = .38) => {
    const L = sala || RUA, [x0, z0, x1, z1] = L.limites;
    if (x < x0 || x > x1 || z < z0 || z > z1) return false;
    if (L === RUA && window.Rio.molhado(x, z, r)) return false;
    for (const s of L.solidos) if (x > s[0] - r && x < s[2] + r && z > s[1] - r && z < s[3] + r) return false;
    for (const c of L.redondos) if ((x - c[0]) ** 2 + (z - c[1]) ** 2 < (c[2] + r) ** 2) return false;
    return true;
  };

  let falando = null; // morador com quem a pessoa está conversando; só muda o gesto dele
  // ---------- entrar e sair dos prédios ----------
  const camera = { cidade: { i: .56, z: 1.12 } }, sprites = {};
  const acertarLuzes = () => pontos.forEach((p, i) => { p.visible = sala ? i < 3 : !leve; });
  function montarSala(k) {
    const d = SALAS[k], g = new T.Group(), s = d.construir(); O.fechar(g); d.grupo = g; cena.add(g); sala = Object.assign(d, s);
    if (d.fogo.length) particulas(d.fogo, 34, 2, 0xff7a22, g); for (const l of d.velas) { const b = brilho(0xffa64a, .75); b.position.copy(l); b.material.opacity = .8; g.add(b); }
    if (d.fogo.length) { const c = brilho(0xff7a22, 5); c.position.copy(d.fogo[0]); c.position.y = 1; c.material.opacity = .35; g.add(c); }
    for (const [id, x, z, rota] of d.gente) { morador(id, x, z, { pose: true, braco: id === 'thorek' && sprites.thorek_braco && [sprites.thorek_braco, -.291, .445], alt: 2.2, piso: ['thorek', 'barda', 'anselmo'].includes(id) || !NOMES[id] ? 0 : .42, lugar: k, rota, // quem atende no balcão fica num degrau
      aceno: ACENO[id] }); if (!rota) d.redondos.push([x, z, .3]); }
    if (k === 'quarto') { d.paredes = d.redondos; decorar(decoracao.uso, decoracao.trofeus); }
    if (simples()) baratear(g); if (!d.luzes || d.luzes.length < 3) console.error('Sala com menos de 3 luzes: ' + k);
  }
  // o quarto do jogador: só as peças da decoração e os troféus são refeitos (quarto.js)
  let decoracao = { uso: {}, trofeus: {} }, mira = null;
  function decorar(uso, trofeus) {
    decoracao = { uso, trofeus }; const d = SALAS.quarto; if (!d.grupo) return;
    if (d.enfeites) { d.grupo.remove(d.enfeites); d.enfeites.traverse(o => { if (o.isMesh) o.geometry.dispose(); else if (o.isSprite) o.material.dispose(); }); }
    const q = window.Quarto.montar(uso, trofeus); for (const [p, cor, tam] of q.luzes) { const b = brilho(cor, tam); b.position.copy(p); b.material.opacity = .8; q.grupo.add(b); }
    d.redondos = [...d.paredes, ...q.redondos]; d.grupo.add(d.enfeites = q.grupo); if (simples()) baratear(q.grupo); sombraNova = true;
    if (lugar === 'quarto' && !heroi.cama && !livre(heroi.x, heroi.z)) [heroi.x, heroi.z] = maisPerto(heroi.x, heroi.z); // a peça nova nasceu em cima do herói
  }
  // enquanto escolhe a decoração, a câmera olha a peça e não o herói
  function mirar(m) { if (m && !mira) mirar.antes = [zoom, inclina]; else if (!m && mira) [zoom, inclina] = mirar.antes; mira = m; if (m) { zoom = m.zoom; inclina = .5; giroAlvo = 0; } }
  function ir(para) {
    if (viajando || para === lugar) return; viajando = true; el('veu').classList.add('fechado');
    setTimeout(() => { trocar(para); setTimeout(() => { el('veu').classList.remove('fechado'); viajando = false; }, 120); }, 260);
  }
  // jogador novo acorda na cama do quarto em cima da taverna, com Anselmo ao lado; levantar() o põe de pé
  let visita = null;
  function deitar(sozinho) {
    if (lugar !== 'quarto') trocar('quarto'); const B = window.Interior.CAMA; heroi.cama = true; heroi.x = B.x; heroi.z = B.z; heroi.olha = 0; focar(1);
    if (!SALAS.quarto.coberta) { const f = new T.SphereGeometry(1, 24, 16), p = f.attributes.position, q = v => Math.sign(v) * Math.abs(v) ** .55; for (let i = 0; i < p.count; i++) p.setXYZ(i, q(p.getX(i)) * .84, q(p.getY(i)) * .5, q(p.getZ(i)) * .92); f.computeVertexNormals(); const c = new T.Mesh(f, new T.MeshStandardMaterial({ color: new T.Color(0x3f6f8f).convertSRGBToLinear(), roughness: .9 })); c.position.set(B.x, B.topo - .12, B.z + .36); c.receiveShadow = true; SALAS.quarto.grupo.add(SALAS.quarto.coberta = c); if (simples()) baratear(SALAS.quarto.grupo); }
    SALAS.quarto.coberta.visible = true; SALAS.quarto.coberta.material.color.setHex({ aconchego: 0xa3423a, bosque: 0x5f8f47, real: 0x5b2f80 }[decoracao.uso.cama] || 0x3f6f8f).convertSRGBToLinear();
    if (sozinho) return; return morador('anselmo', -.55, -2.1, { pose: true, alt: 2.2, lugar: 'quarto' }).then(() => { visita = atores[atores.length - 1]; if (lugar !== 'quarto') trocar(lugar); });
  }
  function levantar() { const B = window.Interior.CAMA; heroi.cama = false; if (SALAS.quarto.coberta) SALAS.quarto.coberta.visible = false; [heroi.x, heroi.z] = B.pe; heroi.olha = 0; if (visita) { visita.x = .9; visita.z = -1.5; } }
  function trocar(para) {
      camera[lugar] = { i: inclina, z: zoom }; const de = sala; if (de) de.grupo.visible = false; const veio = lugar; lugar = para; sala = null; heroi.cama = false; if (visita) { visita.m.visible = visita.pe.visible = false; atores.splice(atores.indexOf(visita), 1); visita = null; }
      if (para !== 'cidade') { if (!SALAS[para].grupo) montarSala(para); sala = SALAS[para]; sala.grupo.visible = true; } const d = !!sala, c = camera[para] || { i: .6, z: 1 }; cidade.visible = !d;
      caminho = null; heroi.x = d ? 0 : de.porta.x; heroi.z = d ? 4.2 : de.porta.z + .9; heroi.olha = d ? Math.PI : 0; const volta = d && sala.escadas?.find(e => e.para === veio); if (volta) { heroi.x = volta.x; heroi.z = volta.z; heroi.olha = 0; } giro = giroAlvo = 0; inclina = c.i; zoom = c.z; focar(1);
      acertarLuzes(); mudando = 0; misturarLuz(1); ancora.set(1e9, 0);
      if (leve && fraca) escala = d ? 1 : .7; medir(); inicio = performance.now(); baixos = 0;
  }
  // ---------- montagem ----------
  const NOMES = { varek: 'Capitão Varek', selene: 'Arquimaga Selene', thorek: 'Mestre-Artesão Thorek', paracelso: 'Alquimista Paracelso', merlin: 'Merlin', flora: 'Lojista Flora', lyria: 'Lyria', barda: 'Barda', anselmo: 'Anselmo', refinador: 'Refinador', mercadora: 'Mercadora', intendente: 'Intendente', costureira: 'Costureira', ...W.nomes };
  let viajando = false, sombraNova = true, perto = [], heroi = { x: W.inicio[0], z: W.inicio[1], olha: Math.PI, giro: Math.PI, anda: false }, fumaca, ar, portas = [], aves = [], borboletas = [];
  const carregar = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('imagem não abriu')); i.src = src; });
  const respiro = t => { window.Motor.passo(t); return new Promise(r => setTimeout(r, 30)); };
  async function montar() {
    await respiro('Talhando pedra, telha e madeira'); O.criarMateriais();
    await respiro('Erguendo as casas'); C.construir(); window.Marcos.construir(); if (CAPITAL) criarPraca(); window.Rio.criar(cidade); criarPortal(); W.montar?.(cidade, brilho);
    await respiro('Plantando o gramado'); const ocupado = W.chao ? W.chao(cidade) : criarChao();
    const v = W.tufos, [cx0, cz0, cx1, cz1] = W.campo, cap = W.capim || [0x7da23f, 0x6b8f36, 0x93b04e, 0x587d2d];
    let mx = 0, mz = 0; // o capim nasce em moitas de seis
    for (let i = 0; i < v; i++) {
      let x = rnd(cx0, cx1), z = rnd(cz0, cz1); if (i % 6) { const a = x * 9, f = .25 + 1.1 * O.hash(i, 3, 5); x = mx + Math.sin(a) * f; z = mz + Math.cos(a) * f; } else { mx = x; mz = z; } if (ocupado(x, z) || (CAPITAL && Math.hypot(x, z) < 7.4)) continue; const s = rnd(.3, .62), r = rnd(0, 3.14);
      O.por('capim', O.malha([-s, 0, 0, s, 0, 0, s, s * 1.3, 0, -s, s * 1.3, 0], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [.6, .6, .6, .6, .6, .6, 1.12, 1.12, 1.12, 1.12, 1.12, 1.12], [0, 1, 2, 0, 2, 3]), O.TR(x, CAPITAL ? 0 : window.Rio.altura(x, z), z, r), cap[i % 4]);
      if (i % 14 === 0 && W.flores) W.flores(x, z, i / 14); else if (i % 14 === 0) for (let k = 0; k < 4; k++) O.caixa('liso', x + rnd(-.5, .5), rnd(.22, .4), z + rnd(-.5, .5), .1, .06, .1, [0xf4f0e8, 0xf6c945, 0xd96bd0][i % 3], { ry: k, encostada: true });
    }
    // a porta de cada sala é a mais perto do ponto marcado em salas.js
    for (const d of Object.values(SALAS)) { const p = C.PORTAS.reduce((m, q) => Math.hypot(q.centro.x - d.perto[0], q.centro.z - d.perto[1]) < Math.hypot(m.centro.x - d.perto[0], m.centro.z - d.perto[1]) ? q : m); d.porta = { x: p.centro.x, z: p.centro.z }; }
    if (window.Placas) { window.Placas.postes(SALAS); for (const k in SALAS) if (!SALAS[k].dentroDe) window.Placas.letreiro(k, SALAS[k], cidade); }
    window.Terreno?.beiras(); O.fechar(cidade);
    for (const p of C.PORTAS) {
      if (p.solta) continue;
      const g = new T.BoxGeometry(p.w, p.h, .09).translate(p.w / 2, p.h / 2, 0), n = g.attributes.position.count, c = O.corLin(p.cor), a = []; for (let i = 0; i < n; i++) a.push(c.r, c.g, c.b);
      g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); const m = new T.Mesh(g, MAT.tabua), gr = new T.Group(); m.receiveShadow = true;
      const mac = new T.Mesh(new T.SphereGeometry(.06, 8, 6), new T.MeshStandardMaterial({ color: 0xd9ab4a, roughness: .35, metalness: .6 })); mac.position.set(p.w - .14, p.h * .47, .09); m.add(mac);
      gr.position.copy(p.p); gr.quaternion.copy(p.q); gr.add(m); cidade.add(gr); portas.push({ m, c: p.centro, a: 0 });
    }
    for (const l of C.LAMPADAS) { const b = brilho(l.cor || 0xff9a3c, 3); if (l.cor) b.material.color.convertSRGBToLinear(); b.position.copy(l); cidade.add(b); brilhos.push(b); }
    fumaca = particulas(C.FUMACA, 7, 0, 0xb9b4ae); const soltos = []; for (let i = 0; i < 120; i++) soltos.push(new T.Vector3(rnd(cx0 + 8, cx1 - 8), rnd(.4, 2), rnd(cz0 + 5, cz1 - 1))); if (W.avesAlto) for (const p of soltos) p.y += window.Rio.altura(p.x, p.z); ar = particulas(soltos, 1, 1, 0xffd98a);
    const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.18, 0, 0, .18, .75, 0, -.05], 3)); const ma = new T.MeshBasicMaterial({ color: 0x2a2a33, side: T.DoubleSide });
    for (let i = 0; W.aves !== null && i < 6; i++) { const g = new T.Group(), a = new T.Mesh(ga, ma), b = new T.Mesh(ga, ma); b.scale.x = -1; g.add(a, b); cidade.add(g); aves.push({ g, a, b, f: rnd(0, 6), r: rnd(9, 17), h: rnd(10, 12.5) + (W.avesAlto || 0), v: rnd(.16, .26) }); }
    const gb = new T.PlaneGeometry(.17, .22).rotateX(-Math.PI / 2).translate(.085, 0, 0); // borboletas: ficam sempre por perto do herói, no gramado
    for (let i = 0; !calmo && W.borboletas && i < 7; i++) { const g = new T.Group(), mb = new T.MeshBasicMaterial({ color: W.borboletas[i % W.borboletas.length], side: T.DoubleSide }), a = new T.Mesh(gb, mb), b = new T.Mesh(gb, mb); b.scale.x = -1; g.add(a, b); cidade.add(g); borboletas.push({ g, a, b, f: i * 1.7, x: 1e9, z: 0, ocupado }); }

    await respiro('Chamando os moradores'); const S = window.SPRITES, im = {};
    if (CAPITAL) await moradoresDaCapital(S, im); else for (const [id, x, z, o] of W.gente) morador(id, x, z, o);
    luz.dir.set(...HORAS.tarde.dir).normalize(); misturarLuz(1); qualidade(escolhida ? escolhida === 'leve' : fraca || toque); // no celular o alto fica perto de 14 FPS e o leve, de 52
  }
  async function moradoresDaCapital(S, im) {
    await Promise.all(['estatua'].map(async k => { im[k] = sprites[k] = await carregar(S[k]); }));
    criarEstatua(im.estatua);
    // lugares tirados de static/js/mapa.js; quem vende atende dentro da própria loja (salas.js)
    morador('varek', -5.6, 14.4, { pose: true, alt: 2.1 }); morador('selene', -2.6, -37, { pose: true, alt: 2.05, aceno: ACENO.selene });
  }

  // ---------- câmera ----------
  let giro = 0, inclina = W.inclina || .56, zoom = 1.12, giroAlvo = 0;
  const girar = (dx, dy) => { giroAlvo -= dx * .006; inclina = Math.min(1.05, Math.max(.3, inclina + dy * .004)); };
  const aproximar = k => { zoom = Math.min(1.7, Math.max(.45, zoom * k)); };

  // ---------- caminho até um ponto: o herói contorna casas, muros e o rio ----------
  const CEL = W.casa || .8, grades = {}; let caminho = null, destino = null, refez = false;
  function grade() {
    if (grades[lugar]) return grades[lugar];
    const [x0, z0, x1, z1] = (sala || RUA).limites, w = Math.ceil((x1 - x0) / CEL), h = Math.ceil((z1 - z0) / CEL), ok = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ok[j * w + i] = livre(x0 + (i + .5) * CEL, z0 + (j + .5) * CEL, .43) ? 1 : 0;
    return grades[lugar] = { x0, z0, w, h, ok };
  }
  const reta = (a, b) => { // com folga, para não raspar nas quinas
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .25); for (let i = 1; i <= n; i++) if (!livre(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, .48)) return false; return true; };
  // busca em largura a partir do herói; sem chegar ao ponto, vai ao lugar alcançável mais perto dele
  function irAte(x, z, denovo = false) { destino = [x, z]; refez = denovo; caminho = rota([heroi.x, heroi.z], x, z); }
  // pontos a seguir de um lugar a outro, ou null; alcance: até quantos metros da saída vale procurar
  function rota(de, x, z, alcance = Infinity) {
    if (livre(x, z) && reta(de, [x, z])) return [[x, z]];
    const g = grade(), cel = (a, b) => Math.min(g.h - 1, Math.max(0, Math.floor((b - g.z0) / CEL))) * g.w + Math.min(g.w - 1, Math.max(0, Math.floor((a - g.x0) / CEL))), meio = c => [g.x0 + (c % g.w + .5) * CEL, g.z0 + (Math.floor(c / g.w) + .5) * CEL];
    const ini = cel(...de), fim = cel(x, z), veio = new Int32Array(g.w * g.h).fill(-1), fila = [ini]; veio[ini] = ini; let melhor = ini, perto = Infinity;
    for (let q = 0; q < fila.length; q++) {
      const c = fila[q], [mx, mz] = meio(c), d = Math.hypot(mx - x, mz - z); if (d < perto) { perto = d; melhor = c; } if (c === fim) break;
      const cx = c % g.w, cz = (c - cx) / g.w;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = cx + i, b = cz + j, n = b * g.w + a; if (a < 0 || b < 0 || a >= g.w || b >= g.h || !g.ok[n] || veio[n] >= 0 || Math.hypot(mx - de[0], mz - de[1]) > alcance || (i && j && !(g.ok[cz * g.w + a] && g.ok[b * g.w + cx])) || !livre(mx + i * CEL / 2, mz + j * CEL / 2, .43)) continue;
        veio[n] = c; fila.push(n);
      }
    }
    const pts = livre(x, z) && perto < CEL ? [[x, z]] : []; for (let c = melhor; c !== ini; c = veio[c]) pts.unshift(meio(c));
    const curto = []; let a = de; for (let i = 0; i < pts.length;) { let k = pts.length - 1; while (k > i && !reta(a, pts[k])) k--; curto.push(a = pts[k]); i = k + 1; }
    return curto.length ? curto : null;
  }
  // ponto livre mais perto: quem nasce ou aparece dentro de uma parede é posto ao lado dela
  function maisPerto(x, z) {
    if (livre(x, z)) return [x, z];
    for (let r = .5; r < 40; r += .5) for (let k = 0, n = Math.ceil(r * 8); k < n; k++) { const a = k / n * 6.2832, p = [x + Math.sin(a) * r, z + Math.cos(a) * r]; if (livre(p[0], p[1])) return p; }
    return W.inicio;
  }

  // ---------- outros jogadores, criaturas e portais: o desenho do Phaser em pé no mundo 3D ----------
  // Monstros que já têm modelo (modelos/mob_<id>): o desenho do Phaser vale até o modelo chegar, e continua valendo se ele falhar.
  const MOBS_3D = ['pequeno_slime', 'slime_verde', 'slime_terra', 'slime_escuridao', 'goblin_batedor', 'slime_azul', 'slime_brilhante', 'slime_venenoso', 'slime_eletrico', 'slime_magma', 'rei_slime', 'lobo_magro', 'lobo_alfa', 'xama_goblin', 'cogumelo_gigante', 'ent_jovem', 'espectro_do_bosque', 'javali_com_presas', 'kobold_escavador', 'gargula_de_vigia', 'golem_de_pedra_pequeno', 'tatu_de_rocha', 'salamandra_de_pedra', 'basilisco_jovem', 'espantalho_vivo', 'gnomo_de_jardim_travesso', 'lobisomem_campones', 'banshee_dos_campos', 'passaro_roc_gigante', 'verme_de_seda', 'corvo_carniceiro_gigante'], BRILHO = { slime_terra: .08, slime_azul: .2, slime_eletrico: .2, slime_venenoso: .28, slime_magma: .12, slime_brilhante: .2, rei_slime: .15 }, PORTE = { rei_slime: 1.7, javali_com_presas: 1.1, lobo_alfa: 1.3, cogumelo_gigante: 1.35, ent_jovem: 1.35, gargula_de_vigia: 1.25, golem_de_pedra_pequeno: 1.35, tatu_de_rocha: .8, salamandra_de_pedra: .75, basilisco_jovem: 1.15, lobisomem_campones: 1.15, passaro_roc_gigante: 1.35, verme_de_seda: .7, corvo_carniceiro_gigante: 1.25 }, TRACO = { slime_eletrico: 'faisca', slime_magma: 'brasa', slime_venenoso: 'bolha', slime_brilhante: 'cintila' }, ARMA_MOB = { goblin_batedor: 'faca_goblin', xama_goblin: 'cajado_xama', kobold_escavador: 'picareta_kobold', gnomo_de_jardim_travesso: 'pa_gnomo' }, ESCUDO_MOB = { gnomo_de_jardim_travesso: 'escudo_gnomo' }, modelosMob = {}, morrendo = new Set(), agora = () => performance.now() / 1000;
  const mobDe = nome => /^ss_mob_/.test(nome || '') && MOBS_3D.find(id => nome.endsWith('_' + id));
  function pedirMob(id) { const p = modelosMob[id] = modelosMob[id] || { m: null }; if (!p.pedido) p.pedido = Promise.all([window.Esqueleto.carregar('mob_' + id), ...[ARMA_MOB, ESCUDO_MOB].map(l => l[id] && window.Esqueleto.carregar(l[id]))]).then(([m, arma, escudo]) => { m.id = id; if (TRACO[id]) m.traco = TRACO[id]; if (arma) m.arma = { ...arma, material: pintura3d(arma), escudo: escudo && { ...escudo, material: pintura3d(escudo) } }; if (m.ossos) { m.geo.computeBoundingSphere(); m.geo.boundingSphere.radius *= 1.4; if (m.geoLonge) m.geoLonge.boundingSphere = m.geo.boundingSphere; } p.m = m; }).catch(e => { console.error(e); }); return p; }
  // o traço de cada slime: um punhado de pontos que sai da pele, num desenho só por monstro, calculado na placa de vídeo
  const TRACOS = { // quantos, tamanho, soma luz?, movimento (p = ponto na pele, k = vida de 0 a 1, a = força), desenho (q de -1 a 1)
    faisca: [9, .28, true, 'float n=floor(t*5.+s.x*9.); k=fract(t*5.+s.x*9.); p*=1.06+.1*fract(n*.37+s.y); a=step(.62,fract(sin(n*12.9+s.y*78.)*43758.5))*(1.-k*.7); giro=n*2.1+s.y*6.;', 'float z=abs(q.x-(abs(fract(q.y*1.5+.25)-.5)*1.1-.28)); c=mix(vec3(1.,.78,.12),vec3(1.,1.,.85),smoothstep(.16,.03,z)); f=smoothstep(.24,.05,z)*smoothstep(1.,.7,abs(q.y));'],
    brasa: [12, .13, true, 'k=fract(t*(.35+s.y*.25)+s.x); p+=vec3(sin(t*2.+s.x*30.)*.09,k*.75,cos(t*1.7+s.y*30.)*.09); a=smoothstep(0.,.12,k)*(1.-k); giro=0.;', 'float d=length(q); c=mix(vec3(1.,.3,.04),vec3(1.,.85,.4),smoothstep(.5,.0,d)); f=smoothstep(1.,.1,d);'],
    bolha: [9, .2, false, 'k=fract(t*(.28+s.y*.2)+s.x); p+=vec3(sin(t*1.6+s.x*30.)*.06,k*.55,cos(t*1.3+s.y*30.)*.06); a=smoothstep(0.,.1,k)*smoothstep(1.,.93,k); giro=0.;', 'float d=length(q); c=mix(vec3(.45,.85,.12),vec3(.93,1.,.7),smoothstep(.34,.1,length(q-vec2(-.34,-.36)))); f=smoothstep(1.,.88,d)*max(.42,max(smoothstep(.6,.9,d),smoothstep(.34,.1,length(q-vec2(-.34,-.36)))));'],
    cintila: [8, .34, true, 'float n=floor(t*.55+s.x*7.); k=fract(t*.55+s.x*7.); p*=1.04; a=pow(sin(k*3.1416),3.); giro=0.;', 'float d=sqrt(abs(q.x))+sqrt(abs(q.y)); c=mix(vec3(1.,.86,.5),vec3(1.),smoothstep(.9,.4,d)); f=smoothstep(1.,.7,d)+.35*smoothstep(.6,.0,length(q));']
  }, tintaTraco = {};
  function traco(modelo) {
    const tipo = modelo.traco, [quantos, tam, soma, anda, pinta] = TRACOS[tipo];
    if (!modelo.geoTraco) {
      const pele = modelo.geo.attributes.position, p = [], s = []; for (let n = 0; n < 400 && p.length < quantos * 3; n++) { const i = Math.floor(rnd(0, pele.count)); if (pele.getY(i) < .25 || Math.hypot(pele.getX(i), pele.getZ(i)) < .15 || (pele.getZ(i) > .12 && Math.abs(pele.getX(i)) < .4 && pele.getY(i) < .7)) continue; // nada na frente do rosto
        p.push(pele.getX(i), pele.getY(i), pele.getZ(i)); s.push(rnd(), rnd()); }
      const g = modelo.geoTraco = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 2));
    }
    const mat = tintaTraco[tipo] = tintaTraco[tipo] || new T.ShaderMaterial({
      uniforms: { t: U.tempo, esc: escTraco }, transparent: true, depthWrite: false, blending: soma ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `attribute vec2 s; uniform float t,esc; varying float a,giro; void main(){ vec3 p=position; float k; ${anda} vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=${tam}*(.7+.6*s.y)*length(modelMatrix[1].xyz)*esc/-q.z*step(.01,a); }`,
      fragmentShader: `varying float a,giro; void main(){ vec2 q=gl_PointCoord*2.-1.; float g=sin(giro),h=cos(giro),f; vec3 c; q=mat2(h,g,-g,h)*q; ${pinta} gl_FragColor=vec4(c,f*a); }`
    });
    const o = new T.Points(modelo.geoTraco, mat); o.frustumCulled = false; o.renderOrder = 3; return o;
  }
  const escTraco = { value: 1 };
  // um pulo de gelatina: agacha, salta esticada, bate no chão e treme. t de 0 a 1 → [altura, quanto estica]
  const pulo = t => t < .25 ? [0, 1 - .2 * Math.sin(t / .25 * 1.57)] : t < .6 ? [Math.sin((t - .25) / .35 * Math.PI), .8 + .36 * Math.sin((t - .25) / .35 * Math.PI)] : [0, 1 - .26 * Math.exp(-(t - .6) * 9) * Math.cos((t - .6) * 34)];
  // rosto do slime: a pálpebra é desenhada por cima do olho pintado. cara.x = quanto fechou (piscar), cara.y = 1 na cara de dor (> <)
  const PALPEBRA = `uniform vec2 cara; uniform vec4 olhoA, olhoB; uniform vec3 peleA, peleB; varying vec3 vCara;
    void palpebra( inout vec3 c, vec4 o, vec3 pele, float lado ) {
      vec2 q = ( vCara.xy - o.xy ) / ( o.zw * 1.2 ); float d = length( q ), x = q.x * lado, cobre, linha; if ( d > 1. ) return;
      if ( cara.y > .5 ) { cobre = 1.; linha = ( 1. - smoothstep( .09, .16, abs( abs( q.y ) - ( .55 - x ) * .5 ) ) ) * step( x, .62 ) * step( -.7, x ); }
      else { float y = mix( 1.1, -.25 + .4 * q.x * q.x, cara.x ); linha = ( 1. - smoothstep( .07, .14, abs( q.y - y ) ) ) * step( abs( q.x ), .8 ); cobre = max( cara.x > .9 ? 1. : smoothstep( -.05, .05, q.y - y ), linha ); }
      c = mix( c, mix( pele, pele * vec3( .1, .1, .16 ), linha ), cobre * ( 1. - smoothstep( .93, 1., d ) ) );
    }
    `;
  function gelatina(modelo, brilho = .5) {
    const material = pintura3d(modelo), pintar = material.onBeforeCompile, mola = { value: new T.Vector2() }, cara = { value: new T.Vector2() }, olhos = modelo.olhos; material.transparent = true;
    material.onBeforeCompile = s => { pintar(s); s.uniforms.mola = mola; s.vertexShader = 'uniform vec2 mola;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += mola * position.y * position.y;');
      // gelatina: mais clara em cima e na beirada, com um ponto de luz do sol
      s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nvec3 paraCam = normalize( vViewPosition ), paraSol = normalize( ( viewMatrix * vec4( sol, 0. ) ).xyz ); float beira = pow( 1. - abs( dot( normal, paraCam ) ), 2.4 );\nreflectedLight.directDiffuse *= mix( .62, 1.22, dot( normal, ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ) * .5 + .5 );\nreflectedLight.directDiffuse += ( reflectedLight.directDiffuse * 1.3 + diffuse * .05 ) * beira + diffuse * ' + brilho.toFixed(2) + ' * smoothstep( ' + (brilho < .5 ? '.93, 1.' : '.965, .99') + ', dot( normal, normalize( paraSol + paraCam ) ) );'); };
    const semRosto = material.onBeforeCompile; if (olhos) material.onBeforeCompile = s => {
      semRosto(s); const [a, b] = olhos, pele = o => new T.Color(o[4], o[5], o[6]).convertSRGBToLinear(); Object.assign(s.uniforms, { cara, olhoA: { value: new T.Vector4(...a) }, olhoB: { value: new T.Vector4(...b) }, peleA: { value: pele(a) }, peleB: { value: pele(b) } });
      s.vertexShader = 'varying vec3 vCara;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCara = position;');
      s.fragmentShader = PALPEBRA + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif ( vCara.z > 0. && cara.x + cara.y > .01 ) { palpebra( diffuseColor.rgb, olhoA, peleA, 1. ); palpebra( diffuseColor.rgb, olhoB, peleB, -1. ); }');
    };
    let pisca = agora() + rnd(1, 5); const rosto = (t, dor) => { if (t > pisca + .2) pisca = t + (Math.random() < .2 ? .12 : rnd(2, 5)); cara.value.set(calmo || t < pisca ? 0 : Math.min(1, 1.6 * Math.sin((t - pisca) / .2 * Math.PI)), dor ? 1 : 0); };
    material.customProgramCacheKey = () => 'gelatina' + brilho + !!olhos;
    const m = new T.Mesh(modelo.geo, material); m.name = 'monstro'; cena.add(m); const sai = modelo.traco && !calmo && traco(modelo); if (sai) m.add(sai); let olha = rnd(-.7, .7), gira = olha, ritmo = rnd(2.6, 4), t0 = agora() - rnd(0, 3), antes = agora(), base = [0, 0, 0, 1];
    const por = (y, estica, tam) => { const l = tam / Math.sqrt(estica); m.position.set(base[0], base[1] + y, base[2]); m.scale.set(l, tam * estica, l); m.rotation.set(-.12, gira, 0, 'YXZ'); };
    return {
      m, material, id: modelo.id,
      viver(x, y, z, tam) { // devolve a altura do pulo, para a sombra encolher
        const t = agora(), dt = Math.min(.1, t - antes), dx = heroi.x - x, dz = heroi.z - z, longe = Math.hypot(dx, dz), perto = lugar === 'cidade' && longe < 5; antes = t; base = [x, y, z, tam]; if (sai) sai.visible = longe < (leve ? 7 : 12); rosto(t, false);
        if (modelo.geoLonge) m.geometry = simples() && longe > (m.geometry === modelo.geo ? 7 : 6) ? modelo.geoLonge : modelo.geo;
        if (t - t0 > ritmo) { t0 = t; ritmo = perto ? rnd(1, 1.5) : rnd(2.4, 4.6); if (!perto) olha = rnd(-.9, .9); }
        const d = (perto ? Math.atan2(dx, dz) : olha) - giro, r = giro + Math.max(-.75, Math.min(.75, Math.atan2(Math.sin(d), Math.cos(d)))) - gira; // nunca dá as costas para a câmera: o rosto é a graça dele
         gira += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 6);
        if (calmo) { por(0, 1, tam); return 0; }
        const k = (t - t0) / .95, [alto, estica] = k < 1 ? pulo(k) : [0, 1 + .035 * Math.sin(t * 3.4 + ritmo)]; mola.value.set(.07 * Math.sin(t * 2.6 + ritmo), k < 1 ? -.16 * Math.cos(k * 6.28) * alto : 0);
        por(alto * tam * .42, estica, tam); return alto;
      },
      posar(x, y, z, tam, ang, p, dt) { // na luta, quem manda na pose é luta.js
        const t = agora(), d = ang - gira; antes = t; base = [x, y, z, tam]; olha = ang; if (sai) sai.visible = true; m.geometry = modelo.geo; rosto(t, p.dor > t); gira += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 10);
        mola.value.set(calmo ? 0 : .06 * Math.sin(t * 3), 0); por(p.alto, p.acao || calmo ? p.estica : 1 + .05 * Math.sin(t * 4), tam); m.rotation.x = -.12 + p.inclina; m.rotation.y += p.gira;
      },
      morrer() { // derrete no lugar
        if (sai) m.remove(sai); cara.value.set(0, 1); const t1 = agora(); morrendo.add(function passo() {
          const k = (agora() - t1) / (calmo ? .01 : .6); if (k >= 1) { cena.remove(m); material.dispose(); morrendo.delete(passo); return; }
          const e = 1 - k * k; m.position.set(base[0], base[1], base[2]); m.scale.set(base[3] * (1 + k * .7), base[3] * Math.max(.03, e), base[3] * (1 + k * .7)); material.opacity = Math.min(1, (1 - k) * 2);
        });
      }
    };
  }
  // monstro com corpo de gente: anda para onde vai, encara o jogador que chega perto e de vez em quando ameaça com um golpe
  const UIVA = ['lobo_magro', 'lobo_alfa', 'lobisomem_campones', 'xama_goblin', 'espectro_do_bosque', 'banshee_dos_campos']; // de vez em quando uiva, grita ou ergue o cajado, mesmo sem ninguém por perto
  function gente(modelo) {
    const material = pintura3d(modelo), b = (modelo.patas ? window.Bicho : window.Esqueleto).criar({ ...modelo, material }), m = b.grupo; b.contorno.visible = false; b.corpo.frustumCulled = true; m.name = 'monstro'; cena.add(m);
    if (modelo.arma) { b.segurar(modelo.arma); for (const s of modelo.arma.escudo ? 'DE' : 'D') b.ossos['mao' + s].children[b.ossos['mao' + s].children.length - 1].children[1].visible = false; }
    const uiva = UIVA.includes(modelo.id), gestos = modelo.arma ? ['atacar'] : ['atacar', 'socar']; if (uiva) gestos.push('conjurar');
    let olha = rnd(-.7, .7), gira = olha, antes = agora(), troca = antes + rnd(2, 5), golpe = 0, gesto = 'atacar', andou = 0, ux = null, uz = null, ligeiro = 0;
    return {
      m, material, gente: true, id: modelo.id, deNovo() { b.recomecar(); },
      posar(x, y, z, tam, ang, p, dt) {
        const d = ang - gira; antes = agora(); olha = ang; ux = uz = null; gira += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 10);
        b.corpo.geometry = modelo.geo; m.position.set(x, y + p.alto, z); m.rotation.set(0, gira, 0, 'YXZ'); m.scale.setScalar(tam / 2); if (p.rola) { const c = tam * .42, s = Math.sin(p.rola) * c; m.rotation.x = p.rola; m.position.x -= s * Math.sin(gira); m.position.z -= s * Math.cos(gira); m.position.y += c * (1 - Math.cos(p.rola)); } material.transparent = false; b.mover(p.agora ? 'correr' : p.faz, calmo && !p.acao ? 0 : dt);
      },
      viver(x, y, z, tam) {
        const t = agora(), dt = Math.min(.1, t - antes), dx = heroi.x - x, dz = heroi.z - z, longe = Math.hypot(dx, dz), perto = lugar === 'cidade' && longe < 5; antes = t;
        if (ux !== null && Math.hypot(x - ux, z - uz) > .002) { ligeiro += (Math.hypot(x - ux, z - uz) / Math.max(.008, dt) - ligeiro) * .2; andou = t; olha = Math.atan2(x - ux, z - uz); } ux = x; uz = z; const anda = t - andou < .15;
        if (!anda && perto) olha = Math.atan2(dx, dz); if (t > troca) { troca = t + (perto ? rnd(2.5, 4.5) : rnd(3, 6)); if (perto && !anda && !calmo) golpe = t + window.Esqueleto.DURA[gesto = gestos[Math.random() * gestos.length | 0]]; else if (uiva && !anda && !calmo && Math.random() < .3) golpe = t + window.Esqueleto.DURA[gesto = 'conjurar']; else if (!anda) olha = giro + rnd(-.9, .9); }
        const r = olha - gira; gira += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 7); m.position.set(x, y, z); m.rotation.y = gira; m.scale.setScalar(tam / 2); material.transparent = material.opacity < 1;
        if (modelo.geoLonge) b.corpo.geometry = simples() && longe > (b.corpo.geometry === modelo.geo ? 7 : 6) ? modelo.geoLonge : modelo.geo;
        if (longe < 16) b.mover(anda ? (modelo.patas && ligeiro > 2.4 ? 'correr' : 'andar') : t < golpe ? gesto : 'parado', calmo && !anda ? 0 : dt); return 0;
      },
      morrer() { // cai de costas (ou de lado, se tem quatro patas) e some
        const t1 = agora(); material.transparent = true; morrendo.add(function passo() {
          const k = (agora() - t1) / (calmo ? .01 : .9); if (k >= 1) { cena.remove(m); b.soltar(); material.dispose(); morrendo.delete(passo); return; }
          const cai = 1.5 * Math.min(1, k * 2) ** 2; if (modelo.patas) { b.mover('caido', 1 / 60); m.rotation.set(0, gira, cai, 'YXZ'); } else m.rotation.set(-cai, gira, 0, 'YXZ'); m.scale.setScalar(m.scale.y * (k > .7 ? .9 : 1)); material.opacity = Math.min(1, (1 - k) * 3);
        });
      }
    };
  }
  const texturas = new Map();
  function figura(nome) {
    const id = mobDe(nome), modelo = id && pedirMob(id); let gel = null, lugarDele = null;
    const g = new T.PlaneGeometry(1, 1).translate(0, .5, 0), m = new T.Mesh(g, new T.MeshBasicMaterial({ alphaTest: .35, transparent: true, toneMapped: false, side: T.DoubleSide }));
    const pe = new T.Mesh(new T.PlaneGeometry(1, .62).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tBrilho, color: 0x05060c, transparent: true, opacity: .6, depthWrite: false })); m.name = nome || 'figura'; cena.add(m, pe); let uv = '';
    return {
      m, pe,
      por(img, [u0, v0, u1, v1], x, z, larg, alt, alfa, cor, onde = 'cidade') {
        const ve = onde === lugar && !viajando; m.visible = pe.visible = ve; if (gel) gel.m.visible = ve; if (!ve) return;
        if (modelo && modelo.m) {
          gel = gel || (modelo.m.ossos ? gente(modelo.m) : gelatina(modelo.m, BRILHO[id])); m.visible = false; const y = window.Rio.altura(x, z), alto = gel.viver(x, .03 + y, z, alt * .8);
          lugarDele = { x, z, alt: alt * .8, larg }; pe.position.set(x, .06 + y, z); pe.scale.setScalar(larg * (.72 - .2 * alto)); gel.material.opacity = alfa; pe.material.opacity = .6 * alfa; corDoAtor({ x, z }, gel.material); if (cor !== undefined && cor !== 0xffffff) gel.material.color.multiply(TINTA.setHex(cor)); return;
        }
        let t = texturas.get(img); if (!t) { t = new T.Texture(img); t.encoding = T.sRGBEncoding; const suaviza = render.capabilities.isWebGL2; t.generateMipmaps = suaviza; t.minFilter = suaviza ? T.LinearMipmapLinearFilter : T.LinearFilter; t.needsUpdate = true; texturas.set(img, t); } // sem isso, criatura com desenho grande fica chiada
        if (m.material.map !== t) { const novo = !m.material.map; m.material.map = t; if (novo) m.material.needsUpdate = true; }
        const k = u0 + ',' + v0 + ',' + u1 + ',' + v1; if (k !== uv) { uv = k; g.attributes.uv.array.set([u0, v1, u1, v1, u0, v0, u1, v0]); g.attributes.uv.needsUpdate = true; }
        const y = lugar === 'cidade' ? window.Rio.altura(x, z) : 0; m.position.set(x, .02 + y - alt * .06, z); m.rotation.y = giro; m.scale.set(larg, alt * 1.12, 1); pe.position.set(x, .06 + y, z); pe.scale.setScalar(larg * .62);
        m.material.opacity = alfa; pe.material.opacity = .6 * alfa; corDoAtor({ x, z }, m.material); if (cor !== undefined && cor !== 0xffffff) m.material.color.multiply(TINTA.setHex(cor));
      },
      esconder() { m.visible = pe.visible = false; if (gel) gel.m.visible = false; },
      lutador: () => gel && lugarDele && { corpo: gel, pe, ...lugarDele }, // só quem já tem corpo 3D na rua
      tirar() { if (gel && !gel.morto) gel.morrer(); cena.remove(m, pe); g.dispose(); m.material.dispose(); pe.geometry.dispose(); pe.material.dispose(); }
    };
  }
  const TINTA = new T.Color();

  // ---------- luta em grupo (Invasão): corpos próprios, soltos no fim ----------
  const sombraPe = () => { const pe = new T.Mesh(new T.PlaneGeometry(1, .62).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tBrilho, color: 0x05060c, transparent: true, opacity: .6, depthWrite: false })); cena.add(pe); return pe; };
  async function lutadorHeroi({ corpo, arma, roupas }) {
    const c = ator3d(await modelo3d(corpo + '_leve').catch(() => modelo3d('aventureiro_leve')), 0, 0); atores.splice(atores.indexOf(c), 1); c.longe = true; if (simples()) baratear(c.m); c.boneco.contorno.visible = !leve; armar(c, arma); trajar(c, roupas);
    c.soltar = () => { cena.remove(c.m, c.pe); c.arma = null; trajar(c); c.boneco.soltar(); c.material.dispose(); (c.pinturaArma || []).forEach(p => p.dispose()); c.pe.geometry.dispose(); c.pe.material.dispose(); }; return c;
  }
  // monstro: corpo 3D quando já existe; senão o desenho de combate em pé, virado para a câmera
  async function lutadorMob(nome, imagem, reserva) {
    const id = MOBS_3D.find(k => nome.endsWith('_' + k)), p = id && pedirMob(id); if (p) await p.pedido; let c;
    if (p?.m) { c = p.m.ossos ? gente(p.m) : gelatina(p.m, BRILHO[id]); c.soltar = () => { cena.remove(c.m, c.pe); c.pe.material.dispose(); if (!c.morto) c.material.dispose(); }; } else c = desenho(await carregarImagem(imagem).catch(() => carregarImagem(reserva)));
    c.pe = sombraPe(); c.larg = c.larg || 1.3; return c;
  }
  const carregarImagem = url => new Promise((ok, erro) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => erro(new Error('sem imagem ' + url)); i.src = url; });
  function desenho(img) {
    const n = 96, g = document.createElement('canvas').getContext('2d'); g.canvas.width = g.canvas.height = n; g.drawImage(img, 0, 0, n, n); const px = g.getImageData(0, 0, n, n).data; let x0 = n, x1 = 0, y0 = n, y1 = 0; // só a parte pintada, para o pé encostar no chão
    for (let i = 3; i < px.length; i += 4) if (px[i] > 60) { const k = i >> 2, x = k % n, y = k / n | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } if (x1 <= x0) { x0 = y0 = 0; x1 = y1 = n; }
    const t = new T.Texture(img), prop = (x1 - x0) * (img.width || 1) / ((y1 - y0) * (img.height || 1)), geo = new T.PlaneGeometry(1, 1).translate(0, .5, 0); t.encoding = T.sRGBEncoding; if (!render.capabilities.isWebGL2) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.needsUpdate = true;
    geo.attributes.uv.array.set([x0 / n, 1 - y0 / n, x1 / n, 1 - y0 / n, x0 / n, 1 - y1 / n, x1 / n, 1 - y1 / n]); const material = new T.MeshBasicMaterial({ map: t, alphaTest: .35, transparent: true, toneMapped: false, side: T.DoubleSide }), m = new T.Mesh(geo, material); cena.add(m); const fase = rnd(0, 6);
    return {
      m, material, larg: 1.3 * prop,
      posar(x, y, z, tam, ang, p) { const vira = luta.grupo()?.vira ?? giro, lado = Math.sin(ang - vira) < 0 ? -1 : 1, e = (p.acao || calmo ? p.estica : 1 + .02 * Math.sin(agora() * 2.6 + fase)), w = tam * prop / Math.sqrt(e); this.larg = tam * prop; m.position.set(x, y + p.alto, z); m.rotation.set(0, vira, lado * p.inclina, 'YXZ'); m.scale.set(w * lado, tam * e, 1); },
      morrer() { const t1 = agora(), sx = m.scale.x, sy = m.scale.y; morrendo.add(function passo() { const k = (agora() - t1) / (calmo ? .01 : .7); if (k >= 1) { m.visible = false; morrendo.delete(passo); return; } m.scale.set(sx * (1 + k * .15), sy * (1 - k * .8), 1); material.opacity = 1 - k; }); },
      soltar() { cena.remove(m, this.pe); geo.dispose(); t.dispose(); material.dispose(); this.pe.material.dispose(); }
    };
  }
  function abrirGrupo(herois, mobs, x, z, vira) { // cada corpo entra em cena quando chega
    luta.abrirGrupo(herois, mobs, x, z, vira); const dela = luta.grupo(), chegar = (d, pedido) => pedido.then(c => { if (luta.grupo() !== dela) return c.soltar(); dela.corpos.push(c); luta.vestirAtor(luta.achar(d.id), c); }).catch(e => { console.error(e); }); dela.corpos = []; ancora.set(1e9, 0);
    return Promise.all([...herois.map(d => chegar(d, lutadorHeroi(d))), ...mobs.map(d => chegar(d, lutadorMob(d.nome, d.imagem, d.reserva)))]);
  }
  function fecharGrupo() { const g = luta.grupo(); if (!g) return; luta.fechar(); g.corpos.forEach(c => c.soltar()); ancora.set(1e9, 0); }

  // corpo 3D do herói: cada classe pronta tem o seu, baixado só quando alguém usa; as outras aparências usam o desenho do jogo
  const corpos = {}, modelos = {};
  const modelo3d = nome => modelos[nome] = modelos[nome] || window.Esqueleto.carregar(nome);
  function armar(c, nome) { // a arma equipada aparece na mão; sem modelo 3D ainda, a mão fica livre
    if (c.arma === nome) return; c.arma = nome; (c.pinturaArma || []).forEach(p => p.dispose()); c.pinturaArma = null; c.boneco.segurar(null); if (!nome) return;
    modelo3d(nome).then(async m => [m, m.aljava && await modelo3d(m.aljava)]).then(([m, bolsa]) => { if (c.arma !== nome) return; c.pinturaArma = [m, bolsa].filter(Boolean).map(pintura3d); c.boneco.segurar({ ...m, material: c.pinturaArma[0], aljava: bolsa && { ...bolsa, material: c.pinturaArma[1] } }); if (simples()) baratear(c.m); }).catch(e => { console.error(e); });
  }
  function trajar(c, nomes = []) { // as peças de roupa equipadas aparecem no corpo; null = ainda carregando
    const t = c.traje = c.traje || {};
    for (const n in t) if (!nomes.includes(n)) { c.boneco.vestir(n, null); t[n]?.dispose(); delete t[n]; }
    for (const n of nomes) if (!(n in t)) { t[n] = null; modelo3d(n).then(m => { if (t[n] !== null) return; t[n] = pintura3d(m); c.boneco.vestir(n, { ...m, material: t[n], semContorno: c.longe && leve }); }).catch(e => { console.error(e); }); }
  }
  function corpo3d(nome, arma, roupas, enfeites) { // enfeites = { aura, arma, rastro }, de visuais.js
    if (nome && !(nome in corpos)) { corpos[nome] = null; modelo3d(nome).then(m => { const c = corpos[nome] = ator3d(m, heroi.x, heroi.z, { olha: heroi.olha }); atores.splice(atores.indexOf(c), 1); if (simples()) baratear(c.m); }).catch(e => { console.error(e); }); }
    for (const n in corpos) if (n !== nome && corpos[n]) { corpos[n].m.visible = corpos[n].pe.visible = false; if (corpos[n].emVisuais) visuais.tirar(corpos[n]); }
    heroi.corpo = nome && corpos[nome] || null; if (heroi.corpo) { armar(heroi.corpo, arma); trajar(heroi.corpo, roupas); heroi.corpo.visuais = enfeites || null; } return !!heroi.corpo;
  }

  // corpo 3D de outro jogador: anda para onde o servidor manda. por() devolve false enquanto o modelo não chegou
  function vizinho(nome) {
    let c = null, saiu = false, antes = agora(), andou = 0;
    modelo3d(nome + '_leve').then(m => { if (saiu) return; c = ator3d(m, 0, 0, { x: null }); c.longe = true; atores.splice(atores.indexOf(c), 1); c.boneco.corpo.frustumCulled = true; if (simples()) baratear(c.m); }).catch(e => { console.error(e); });
    return {
      nome,
      por(x, z, arma, alfa, roupas, enfeites) {
        if (!c) return false; const t = agora(), dt = Math.min(.1, t - antes); antes = t;
        if (c.x !== null && Math.hypot(x - c.x, z - c.z) > .002) { andou = t; c.olha = Math.atan2(x - c.x, z - c.z); }
        c.x = x; c.z = z; c.anda = t - andou < .15; c.lugar = viajando ? null : 'cidade'; c.material.transparent = alfa < 1; c.material.opacity = alfa; c.boneco.contorno.visible = !leve; armar(c, arma); trajar(c, roupas); c.visuais = enfeites || null; desenhar3d(c, dt); return true;
      },
      esconder() { if (!c) return; c.m.visible = c.pe.visible = false; if (c.emVisuais) visuais.esconder(c); },
      tirar() { saiu = true; if (!c) return; if (c.emVisuais) visuais.tirar(c); cena.remove(c.m, c.pe); c.arma = null; trajar(c); c.boneco.soltar(); c.material.dispose(); (c.pinturaArma || []).forEach(p => p.dispose()); c.pe.geometry.dispose(); c.pe.material.dispose(); }
    };
  }

  // ---------- qualidade ----------
  // celular no alto: mesma paisagem, grama e distância do PC, mas com os materiais e a sombra baratos (a placa dele paga por ponto de tela)
  const simples = () => leve || toque;
  const baratear = g => g.traverse(o => {
    if (!o.isMesh) return; if (o.name === 'capim') o.visible = !leve; const puro = o.varios || o.material.caro || o.material;
    if (Array.isArray(puro)) { o.varios = puro; o.material = leve ? O.barato(MAT.liso) : toque ? puro.map(m => O.barato(m)) : puro; } else o.material = simples() && puro.isMeshStandardMaterial ? O.barato(puro) : puro;
  });
  function qualidade(l) {
    leve = l; sol.shadow.mapSize.setScalar(l ? 1024 : 2048); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
    baratear(cena);
    render.shadowMap.type = simples() ? T.BasicShadowMap : T.PCFSoftShadowMap; // no leve, uma leitura de sombra por ponto em vez de 17
    cena.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    escala = l && fraca && lugar === 'cidade' ? .7 : 1; misturarLuz(1); acertarLuzes();
    medir();
  }
  // no leve, as miudezas de quarteirões longe do herói somem: a essa distância a névoa já as cobre
  const LONGE = 14, LONGE_ALTO = 26, PERTO_GALHO = 4; let miudezas = null, galhos = null;
  function esconderMiudezas() {
    galhos = galhos || cidade.children.filter(o => o.userData.longe);
    for (const o of galhos) { const e = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), q = simples() && Math.hypot(e.center.x - ancora.x, e.center.z - ancora.y) - e.radius > PERTO_GALHO ? o.userData.longe : o.userData.perto; if (o.geometry.index !== q) o.geometry.setIndex(q); }
    miudezas = miudezas || cidade.children.filter(o => o.userData.miudo);
    for (const o of miudezas) { const e = o.geometry.boundingSphere; o.visible = !simples() || Math.hypot(e.center.x - ancora.x, e.center.z - ancora.y) - e.radius < (leve ? LONGE : LONGE_ALTO); }
  }
  function medir() {
    const w = innerWidth, h = innerHeight; render.setPixelRatio(Math.min(devicePixelRatio, leve ? (lutando ? 1.4 : 1) : toque ? 1.35 : 1.75) * escala); render.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    escTraco.value = h * render.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)); sistemas.forEach(m => { m.uniforms.esc.value = escTraco.value; }); sombraNova = true;
  }
  addEventListener('resize', medir);

  const visuais = window.Visuais?.({ cena, tempo: U.tempo, escala: escTraco, calmo }); // só a página que carrega visuais.js tem
  const luta = window.Luta({ T, cena, cam, heroi, livre, tBrilho, calmo, altura: (x, z) => window.Rio.altura(x, z), desenharCorpo: desenhar3d, pintar: corDoAtor });
  // a câmera desliza do passeio para a luta e de volta
  function camaraDaLuta(dt) {
    const c = luta.camera(dt); if (!c) { if (cam.view?.enabled) cam.clearViewOffset(); return; }
    cam.position.lerp(c.olho, c.m); alvoDaLuta.copy(alvo).lerp(c.mira, c.m); cam.lookAt(alvoDaLuta); const s = luta.tremor(dt); if (s) { cam.position.x += rnd(-s, s); cam.position.y += rnd(-s, s); }
    cam.setViewOffset(innerWidth, innerHeight, ...c.desvio, innerWidth, innerHeight);
  }

  // ---------- laço ----------
  let aqui = null, altura = 0, inicio = 0, proximo = null, acao = null, quadros = 0, marca = 0, baixos = 0, fps = 0; const alvoDaLuta = new T.Vector3(), alvo = new T.Vector3(W.inicio[0], 1.4, W.inicio[1]), ancora = new T.Vector2(1e9, 0), v3 = new T.Vector3();
  // na rua a câmera segue o herói; na taverna ela fica mais presa à sala, que não tem a parede da frente
  function focar(k) { const d = !!sala; if (mira) { alvo.lerp(v3.set(mira.x, mira.y, mira.z), k); return; } alvo.lerp(v3.set(heroi.x * (d ? (cam.aspect < 1 ? .78 : .65) : 1), d ? 1.2 : 1.5 + window.Rio.altura(heroi.x, heroi.z) + Math.min(1, estatua.t) * 1.7 + (aqui && aqui[5] || 0), d ? heroi.z * (renasce?.ativo() ? .95 : .5) - .3 : heroi.z), k); }
  function moverMorador(a, dt) {
    if (a.morador && a.lugar === lugar) viverMorador(a, dt);
    if (!a.rota || a.lugar !== lugar) return; if (falando === a || Math.hypot(heroi.x - a.x, heroi.z - a.z) < 1.9) { a.anda = false; a.olha = Math.atan2(heroi.x - a.x, heroi.z - a.z); return; }
    if ((a.pausa = (a.pausa || 0) - dt) > 0) { a.anda = false; a.olha = 0; return; }
    a.i = a.i || 0; const [x, z] = a.rota[a.i], dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < .1) { a.i = (a.i + 1) % a.rota.length; a.pausa = 1.6; return; }
    a.anda = true; a.olha = Math.atan2(dx, dz); a.x += dx / d * 1.5 * dt; a.z += dz / d * 1.5 * dt;
  }
  // entrada: x e y de -1 a 1, na direção da tela. ritmo(x, z, dx, dz) devolve quanto do passo o servidor aceita (0 a 1).
  function quadro(ms, dt, entrada, ritmo) {
    const dtPasso = Math.min(.1, dt); dt = Math.min(.05, dt); U.tempo.value += dt; const t = U.tempo.value, la = !!sala; let vx = 0, vz = 0;
    const f = Math.hypot(entrada.x, entrada.y), preso = entrada.preso || viajando || !!falando || estatua.alvo > 0 || !!renasce?.ativo() || !!heroi.cama;
    if (la) { giroAlvo = Math.min(.55, Math.max(-.55, giroAlvo)); inclina = Math.min(.95, Math.max(.42, inclina)); }
    if (preso) caminho = null;
    else if (f > .04) { caminho = null; const k = Math.min(1, f) / f, c = Math.cos(giro), s = Math.sin(giro); vx = (entrada.x * c + entrada.y * s) * k; vz = (entrada.y * c - entrada.x * s) * k; }
    else if (caminho) { const [x, z] = caminho[0], dx = x - heroi.x, dz = z - heroi.z, d = Math.hypot(dx, dz); if (d < .12) { caminho.shift(); if (!caminho.length) caminho = null; } else { const k = Math.min(1, d / (W.passo * dtPasso)); vx = dx / d * k; vz = dz / d * k; } }
    heroi.anda = Math.hypot(vx, vz) > .04;
    if (heroi.anda) {
      heroi.olha = Math.atan2(vx, vz); const p = W.passo * dtPasso * (la ? 1 : ritmo(heroi.x, heroi.z, vx * W.passo, vz * W.passo)), ox = heroi.x, oz = heroi.z;
      if (livre(heroi.x + vx * p, heroi.z)) heroi.x += vx * p; if (livre(heroi.x, heroi.z + vz * p)) heroi.z += vz * p;
      if (caminho && Math.hypot(heroi.x - ox, heroi.z - oz) < p * .1) { if (refez) caminho = null; else irAte(...destino, true); } // travou numa quina: procura outro caminho uma vez
    }
    atores.forEach(a => moverMorador(a, dt)); giro += (giroAlvo - giro) * Math.min(1, dt * 12);
    aqui = la ? null : window.Marcos.LUGARES.find(p => Math.hypot(heroi.x - p[0], heroi.z - p[1]) < p[2]); altura += ((aqui && aqui[4] || 0) - altura) * Math.min(1, dt * 2); const ang = Math.min(1.1, inclina + altura);
    const dist = (la ? 16 : 20) * zoom * (cam.aspect < 1 ? 1.25 : 1); focar(Math.min(1, dt * 7));
    cam.position.set(alvo.x + Math.sin(giro) * Math.cos(ang) * dist, alvo.y + Math.sin(ang) * dist, alvo.z + Math.cos(giro) * Math.cos(ang) * dist); if (!la && window.Rio.chaoEm) cam.position.y = Math.max(cam.position.y, window.Rio.chaoEm(cam.position.x, cam.position.z) + 2.5); cam.lookAt(alvo); camaraDaLuta(dt); cam.updateMatrixWorld();
    cena.fog.near = dist + (leve ? 6 : 12); cena.fog.far = dist + (leve ? 32 : W.longe || 78); if (cam.far !== cena.fog.far + 6) { cam.far = cena.fog.far + 6; cam.updateProjectionMatrix(); }
    const palco = luta.grupo()?.centro, fx = palco ? palco[0] : heroi.x, fz = palco ? palco[1] : heroi.z; // na luta em grupo, luz, sombra e transparência acompanham o palco
    v3.set(fx, 1.2 + (la ? 0 : window.Rio.altura(fx, fz)), fz).applyMatrix4(cam.matrixWorldInverse); const prof = -v3.z; v3.applyMatrix4(cam.projectionMatrix); const pr = render.getPixelRatio();
    U.heroi.value.set((v3.x * .5 + .5) * innerWidth * pr, (v3.y * .5 + .5) * innerHeight * pr, prof); if (W.muroPerto) { const g = luta.grupo()?.vira ?? giro; U.frente.value.set(fx, fz, Math.sin(g), Math.cos(g)); } U.raio.value = innerHeight * pr * 3.4 / (prof * .65);

    if (la) perto = sala.luzes; else perto = C.LAMPADAS.map(l => [l, (l.x - fx) ** 2 + (l.z - fz) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(a => a[0]);
    pontos.slice(0, 3).forEach((p, i) => { const l = perto[i]; if (!l) { p.intensity = 0; return; } p.position.copy(l); p.color.setHex(l.cor || 0xffa050).convertSRGBToLinear(); p.distance = la ? 14 : 11; p.intensity = (la ? (i ? .75 : 1.7) : luz.noite * 1.7 * Math.max(0, 1 - Math.hypot(l.x - fx, l.z - fz) / 13)) * (calmo ? 1 : .94 + .06 * Math.sin(t * 9 + i * 2)); });
    if (mudando > 0) { mudando -= dt * .55; misturarLuz(Math.min(1, dt * 3.4)); if (mudando <= 0) misturarLuz(1); }
    renasce?.quadro(dt); morrendo.forEach(f => f()); atores.forEach(a => desenharAtor(a, dt, giro)); if (luta.grupo()) { if (heroi.corpo) { heroi.corpo.lugar = null; desenhar3d(heroi.corpo, dt); } luta.grupoEmCena(dt); } else if (luta.ativa()) { luta.mobEmCena(dt); if (heroi.corpo) luta.heroiEmCena(heroi.corpo, dt); } else if (heroi.corpo) { heroi.corpo.m.rotation.x = 0; Object.assign(heroi.corpo, { x: heroi.x, z: heroi.z, olha: heroi.olha, anda: heroi.anda, lugar: heroi.sumido ? null : lugar }); desenhar3d(heroi.corpo, dt); if (heroi.cama) { const B = window.Interior.CAMA; heroi.corpo.m.rotation.set(-Math.PI / 2, 0, 0); heroi.corpo.m.position.set(B.x, B.topo + .02, B.z + .72); heroi.corpo.pe.visible = false; } }
    for (const c of cristais) { c.o.rotation.y = t * c.v; const a = (c.a || 0) + t * .5; c.o.position.set(Math.cos(a) * c.r, c.y + Math.sin(t * 1.3 + (c.a || 0)) * .13, Math.sin(a) * c.r); }
    if (espiral) espiral.rotation.z = -t * .9; moverEstatua(dt, giro); if (!la) { window.Rio.mover(dt, t, heroi); window.Marcos.mover?.(dt, t); }
    for (const p of portas) { const d = Math.hypot(heroi.x - p.c.x, heroi.z - p.c.z) < 2.9 ? -1.75 : 0; p.a += (d - p.a) * Math.min(1, dt * 5); p.m.rotation.y = p.a; }
    for (const a of aves) { const k = a.f + t * a.v; a.g.position.set(Math.cos(k) * a.r, a.h + Math.sin(t + a.f), W.aves + Math.sin(k) * a.r); a.g.rotation.y = -k; const b = Math.sin(t * 9 + a.f * 5) * .6; a.a.rotation.z = b; a.b.rotation.z = -b; a.g.visible = luz.noite < .8; }
    for (const a of borboletas) {
      a.g.visible = !la && luz.noite < .6; if (!a.g.visible) continue;
      if (Math.hypot(a.x - heroi.x, a.z - heroi.z) > 12) { const q = t * 3 + a.f * 5, r = 4 + a.f * .6, x = heroi.x + Math.sin(q) * r, z = heroi.z + Math.cos(q) * r; if (a.ocupado(x, z)) { a.g.visible = false; continue; } a.x = x; a.z = z; }
      const k = t * .5 + a.f, x = a.x + Math.sin(k) * 1.3 + Math.sin(k * 2.7) * .4, z = a.z + Math.cos(k * 1.2) * 1.1, bate = Math.sin(t * 13 + a.f * 4) * 1.05; a.g.position.set(x, window.Rio.altura(x, z) + .75 + .3 * Math.sin(k * 2.1), z); a.g.rotation.y = k * 1.4; a.a.rotation.z = bate; a.b.rotation.z = -bate;
    }
    fumaca.uniforms.forca.value = .34 - .16 * luz.noite; ar.uniforms.forca.value = .35 + .6 * luz.noite;
    if (Math.max(Math.abs(fx - ancora.x), Math.abs(fz - ancora.y)) > (leve ? 6 : 3)) { ancora.set(fx, fz); sombraNova = true; }
    if (sombraNova) { if (!la) esconderMiudezas(); sol.target.position.set(ancora.x, W.avesAlto && !la ? window.Rio.altura(ancora.x, ancora.y) : 0, ancora.y); sol.position.copy(sol.target.position).addScaledVector(luz.dir, 65); render.shadowMap.needsUpdate = true; sombraNova = false; }

    proximo = null; let menor = 2.6; for (const a of atores) if (a.id && a.lugar === lugar) { const d = Math.hypot(a.x - heroi.x, a.z - heroi.z); if (d < menor) { menor = d; proximo = a; } }
    const dist2 = d => Math.hypot(heroi.x - d.porta.x, heroi.z - d.porta.z), porta = la ? null : Object.keys(SALAS).find(k => dist2(SALAS[k]) < 1.7); acao = null;
    if (!la) for (const d of Object.values(SALAS)) if (d.letreiro) { const q = dist2(d); d.letreiro.visible = q < 15; d.letreiro.material.opacity = Math.min(1, (15 - q) / 4); }
    if (preso) acao = null;
    else if (la && sala.escadas?.some(e => Math.hypot(heroi.x - e.x, heroi.z - e.z) < e.r && (acao = { tipo: 'entrar', sala: e.para, texto: e.texto }))) ;
    else if (la && (acao = sala.pontos?.find(p => Math.hypot(heroi.x - p.x, heroi.z - p.z) < p.r) || null)) ;
    else if (proximo) acao = { tipo: 'npc', id: proximo.id, texto: 'Falar com ' + NOMES[proximo.id] };
    else if (CAPITAL && !la && !estatua.t && Math.hypot(heroi.x, heroi.z) < 4.6) acao = { tipo: 'cristal', texto: 'Tocar no Cristal de Mana' };
    else if (!la && C.PORTAL && Math.hypot(heroi.x - C.PORTAL.x, heroi.z - C.PORTAL.z) < 3) acao = { tipo: 'portal', texto: 'Usar o portal' };
    else if (!la && (W.acoes || []).some(a => Math.hypot(heroi.x - a.x, heroi.z - a.z) < a.r && (acao = a.ac))) ;
    else if (CAPITAL && !la && Math.hypot(heroi.x - 55.4, heroi.z - 30.6) < 3.3) acao = { tipo: 'torre', texto: 'Entrar na Torre' };
    else if (CAPITAL && !la && Math.hypot(heroi.x + 46, heroi.z - 32.6) < 3) acao = { tipo: 'coliseu', texto: 'Entrar no Coliseu' };
    else if (la && lugar === 'quarto') acao = { tipo: 'decorar', texto: 'Decorar o quarto' };
    else if (la ? !sala.dentroDe && Math.hypot(heroi.x, heroi.z - 5) < 1.7 : porta) acao = la ? { tipo: 'sair', texto: 'Sair para a rua' } : { tipo: 'entrar', sala: porta, texto: 'Entrar: ' + SALAS[porta].placa };
    quadros++; if (ms - marca > 1000) { fps = Math.round(quadros * 1000 / (ms - marca)); marca = ms; quadros = 0; if (ms - inicio > 2500) { baixos = fps < 25 ? baixos + 1 : 0; if (baixos > 1 && !leve && !escolheu) { qualidade(true); baixos = -2; } else if (baixos > 1 && (leve || escolheu || escolhida) && escala > .7) { escala -= .2; baixos = -1; medir(); } } }
  }
  // quem morreu volta no altar da catedral (catedral.js); só a Capital tem uma
  const renasce = window.Catedral?.renascimento({ cena, heroi, tBrilho, calmo });
  const renascer = renasce && { preparar() { if (lugar !== 'igreja') trocar('igreja'); renasce.preparar(); focar(1); }, comecar: fim => renasce.comecar(fim), ativo: renasce.ativo };
  function pintar() {
    if (luta.ativa() !== lutando) { lutando = !lutando; medir(); }
    const r = luta.recorte(); render.setScissorTest(!!r); if (r) render.setScissor(r.x, innerHeight - r.y - r.h, r.w, r.h); // o que fica atrás dos botões não é pintado
    render.render(cena, cam);
  }

  // ---------- da tela para o mundo e do mundo para a tela ----------
  const pt = new T.Vector3(), raio = new T.Raycaster(), PISO = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function paraTela(x, y, z) { if (!sala) y += window.Rio.altura(x, z); pt.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const frente = -pt.z; pt.applyMatrix4(cam.projectionMatrix); return { x: (pt.x * .5 + .5) * innerWidth, y: (.5 - pt.y * .5) * innerHeight, ve: frente > 1 && frente < cam.far && Math.abs(pt.x) < 1.15 && Math.abs(pt.y) < 1.15, frente }; }
  function doDedo(px, py) { raio.setFromCamera({ x: px / innerWidth * 2 - 1, y: 1 - py / innerHeight * 2 }, cam); PISO.constant = 0; for (let i = 0; i < 4; i++) { if (!raio.ray.intersectPlane(PISO, pt)) return null; if (!sala) PISO.constant = -window.Rio.altura(pt.x, pt.z); } return [pt.x, pt.z]; }
  // tabela de casas fechadas (1) para o servidor conferir os passos: só conta a casa em que nenhum ponto é livre
  function colisoes(para3d, lado, cel = 16) {
    const linhas = []; for (let j = 0; j < lado; j++) { let l = ''; for (let i = 0; i < lado; i++) { let aberto = false; for (const a of [1, 5, 8, 11, 15]) for (const b of [1, 5, 8, 11, 15]) if (!aberto) aberto = livre(...para3d(i * cel + a, j * cel + b), .3); l += aberto ? '0' : '1'; } linhas.push(l); } return { celula: cel, linhas };
  }

  if (calmo) U.vento.value = 0;
  const escolhida = new URLSearchParams(location.search).get('qualidade'); escolheu = !!escolhida;
  const M = window.Motor = {
    passo: () => {}, luta, abrirGrupo, fecharGrupo, heroi, atores, estatua, livre, irAte, rota, velocidade: W.passo, maisPerto, figura, porte: nome => PORTE[mobDe(nome)] || 1, corpo3d, vizinho, quadro, pintar, paraTela, doDedo, girar, aproximar, colisoes, ir, medir, NOMES, SALAS, renascer, deitar: CAPITAL && deitar, levantar, decorar, mirar, MARCAS: window.Quarto?.MARCAS,
    lugar: () => lugar, acao: () => acao, giro: () => giro, fps: () => fps, leve: () => leve, indo: () => !!caminho, parar: () => { caminho = null; }, viajando: () => viajando,
    falar: id => { falando = id ? atores.find(a => a.id === id && a.lugar === lugar) || null : null; }, golpear: s => { if (falando) falando.golpe = s; },
    por: (x, z) => { const p = maisPerto(x, z); heroi.x = p[0]; heroi.z = p[1]; caminho = null; focar(1); ancora.set(1e9, 0); },
    hora: h => { if (h !== hora) { hora = h; mudando = 1; } }, qualidade: l => { escolheu = true; qualidade(l); }
  };
  M.pronto = new Promise(r => setTimeout(r)).then(montar).then(() => {
    // conferência rápida: toda porta precisa ser alcançável
    C.PORTAS.forEach(p => { if (!livre(p.centro.x, p.centro.z + 1.6)) console.error('Porta bloqueada em', p.centro.x.toFixed(1), p.centro.z.toFixed(1)); }); inicio = performance.now();
  });
})();
