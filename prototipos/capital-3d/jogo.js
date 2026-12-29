// Cena jogável do protótipo: chão, luz, herói, moradores, câmera e controles.
(function () {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, U, MAT } = O;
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
  catch (e) { el('carga').textContent = 'Este aparelho não conseguiu abrir gráficos 3D (WebGL). Tente em outro navegador.'; return; }
  render.outputEncoding = T.sRGBEncoding; render.toneMapping = T.ACESFilmicToneMapping;
  render.shadowMap.enabled = true; render.shadowMap.type = T.PCFSoftShadowMap; render.shadowMap.autoUpdate = false;
  let leve = false, escolheu = false, escala = 1, auto = true;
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
    acender(MAT.vidro, .08 + luz.noite * 1.05); acender(MAT.lanterna, .1 + luz.noite * 1.6); acender(MAT.interior, .3 + luz.noite * .5); MAT.poca.opacity = luz.noite * luz.noite * .85;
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
      Object.assign(s.uniforms, { tCal: { value: ca.map }, tMas: { value: mask } });
      s.fragmentShader = 'uniform sampler2D tCal,tMas; float misto;\n' + window.Rio.GLSL + s.fragmentShader.replace('#include <map_fragment>', `
        float grama=gramaRio(vUv); if(grama<0.) discard;
        vec4 g1=mapTexelToLinear(texture2D(map,vUv*.21)), g2=mapTexelToLinear(texture2D(map,vUv*.043)), ca=mapTexelToLinear(texture2D(tCal,vUv*.36));
        vec2 mu=(vUv+${(TAM / 2).toFixed(1)})/${TAM.toFixed(1)}; mu+=vec2(sin(vUv.y*1.9)+sin(vUv.y*4.3),sin(vUv.x*1.7)+sin(vUv.x*4.9))*.0011; float borda=texture2D(tCal,vUv*.36).g-.42;
        vec3 mk=texture2D(tMas,mu).rgb; misto=smoothstep(.44,.56,mk.r+borda*1.1);
        vec3 gm=g1.rgb*(.5+g2.g*3.4); gm=mix(gm,vec3(.16,.11,.065)*(.6+g1.g*3.),smoothstep(.02,.5,mk.r+borda*.4)*.75);
        diffuseColor.rgb*=mix(gm,ca.rgb*(.75+g2.g*1.8),misto)*(1.-.62*mk.g)*(.45+.55*smoothstep(0.,.3,grama));`)
        .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vUv \)/g, 'texture2D( normalMap, vUv*.36 )').replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*misto;'));
    };
    m.customProgramCacheKey = () => 'chao';
    // no leve o chão ocupa quase a tela toda: menos leituras de pintura, e a conta da margem só perto do rio
    const l = O.barato(m); l.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tCal: { value: ca.map }, tMas: { value: mask } });
      s.fragmentShader = 'uniform sampler2D tCal,tMas;\n' + window.Rio.GLSL + s.fragmentShader.replace('#include <map_fragment>', `
        float grama=vUv.y>50.?gramaRio(vUv):1.; if(grama<0.) discard;
        vec4 g1=mapTexelToLinear(texture2D(map,vUv*.21)), tc=texture2D(tCal,vUv*.36), ca=mapTexelToLinear(tc);
        vec3 mk=texture2D(tMas,(vUv+${(TAM / 2).toFixed(1)})/${TAM.toFixed(1)}).rgb; float borda=tc.g-.42, onda=mk.b*.5;
        vec3 gm=g1.rgb*(.5+onda*3.4); gm=mix(gm,vec3(.16,.11,.065)*(.6+g1.g*3.),smoothstep(.02,.5,mk.r+borda*.4)*.75);
        diffuseColor.rgb*=mix(gm,ca.rgb*(.75+onda*1.8),smoothstep(.44,.56,mk.r+borda*1.1))*(1.-.62*mk.g)*(.45+.55*smoothstep(0.,.3,grama));`);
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
    const m = O.ajustar(new T.MeshStandardMaterial(Object.assign({ roughness: .85 }, t)), { recorte: false }); MAT.praca = m;
    const p = new T.Mesh(new T.CircleGeometry(7, 64).rotateX(-Math.PI / 2), m); p.position.y = .035; p.receiveShadow = true; cidade.add(p);
    // pedestal de oito lados da arte original
    const P = 0xcfc4ae, oito = (y, a, b, h, cor = P) => O.cilindro('liso', 0, y, 0, a, b, h, cor, 8, { ry: Math.PI / 8, ao: .8 });
    oito(.12, 3, 3.1, .24, 0xb9ad97); oito(.5, 2.1, 2.3, .55); oito(1.1, 1.75, 1.8, .75, 0xb3a791); oito(1.58, 2.15, 1.8, .24); oito(1.8, 1.8, 2.1, .2); oito(1.93, 1.5, 1.55, .08, 0xdcd2bd);
    const mc = new T.MeshStandardMaterial({ color: 0x1565d0, emissive: 0x0336a0, emissiveIntensity: .8, roughness: .12, metalness: .15, flatShading: true });
    mc.color.convertSRGBToLinear();
    const cr = (r, h, x, y, z) => { const g = new T.OctahedronGeometry(r), o = new T.Mesh(g, mc); o.scale.set(1, h, 1); o.position.set(x, y, z); o.castShadow = r > .4; cidade.add(o); return o; };
    cristais.push({ o: cr(.8, 2, 0, 3.9, 0), v: .9, r: 0, y: 3.9 }); for (let i = 0; i < 4; i++) cristais.push({ o: cr(.17, 2, 0, 3, 0), v: 1.2, r: 1.55, a: i * 1.57, y: 3.3 + (i % 2) * 1.1 });
    const aro = new T.Mesh(new T.TorusGeometry(1.4, .035, 6, 48).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false, fog: false })); cidade.add(aro); cristais.push({ o: aro, v: 1, r: 0, y: 3.9 });
    const b = brilho(0x4ab8ff, 6); b.position.set(0, 3.6, 0); b.material.opacity = .5; cidade.add(b);
    const l = new T.PointLight(0x4ab8ff, 1.1, 13, 1.5); l.position.set(0, 3, 0); cidade.add(l); pontos.push(l); C.REDONDOS.push([0, 0, 3.1]);
    window.Rio.criar(cidade);
    // redemoinho do portal
    const q = document.createElement('canvas'); q.width = q.height = 128; const d = q.getContext('2d'), gd = d.createRadialGradient(64, 64, 4, 64, 64, 64); gd.addColorStop(0, '#dff6ff'); gd.addColorStop(.3, '#3fb4ff'); gd.addColorStop(1, '#0a3fae'); d.fillStyle = gd; d.fillRect(0, 0, 128, 128);
    d.strokeStyle = 'rgba(214,244,255,.75)'; d.lineCap = 'round'; for (let k = 0; k < 5; k++) { d.beginPath(); for (let i = 0; i < 40; i++) { const r = 4 + i * 1.5, a = k * 1.257 + i * .11; d.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } d.lineWidth = 5 - k * .6; d.stroke(); }
    const tp = new T.CanvasTexture(q); tp.encoding = T.sRGBEncoding; const eixoP = new T.Group(); espiral = new T.Mesh(new T.CircleGeometry(1.1, 32), new T.MeshBasicMaterial({ map: tp, fog: false, side: T.DoubleSide })); eixoP.scale.set(1, 1.35, 1); eixoP.position.set(C.PORTAL.x, 2, C.PORTAL.z); eixoP.add(espiral); cidade.add(eixoP); const bp = brilho(0x3fa8ff, 5); bp.position.set(C.PORTAL.x, 2, C.PORTAL.z + .4); bp.material.opacity = .45; cidade.add(bp);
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
  function desenhar3d(a, dt) {
    a.m.visible = a.pe.visible = a.lugar === lugar; if (!a.m.visible) return;
    const r = a.olha - a.giro; a.giro += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 14); const y = a.lugar === 'cidade' ? window.Rio.altura(a.x, a.z) : 0; a.m.position.set(a.x, .04 + (a.piso || 0) + y, a.z); a.m.rotation.y = a.giro; a.pe.position.y = .06 + y * 1.06; a.pe.position.x = a.x; a.pe.position.z = a.z; a.boneco.mover(a.golpe > 0 ? 'atacar' : a.anda ? 'correr' : 'parado', dt); if (a.golpe > 0) a.golpe -= dt; corDoAtor(a, a.material);
  }
  function desenharAtor(a, dt, giro) {
    if (a.boneco) return desenhar3d(a, dt);
    a.m.visible = a.s.visible = a.pe.visible = a.lugar === lugar; if (!a.m.visible) return;
    a.fase += dt * 9; const col = a.anda ? [0, 1, 2, 1][Math.floor(a.fase) % 4] : 1;
    let r = a.olha - giro; r = Math.atan2(Math.sin(r), Math.cos(r)); // direção vista pela câmera: 0 = de frente
    const lin = Math.abs(r) < .8 ? LINHA.baixo : Math.abs(r) > 2.35 ? LINHA.cima : r > 0 ? LINHA.dir : LINHA.esq;
    if (!a.pose) a.t.offset.set(col / 3, 1 - (lin + 1) / 4); a.m.position.set(a.x, .04 + (a.piso || 0), a.z); a.m.rotation.y = giro; a.m.scale.y = 1.12; if (a.id || a.pose) dobrar(a, dt);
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
    const e = estatua, antes = e.t; e.t = e.alvo ? Math.min(e.fim, e.t + dt) : Math.max(0, e.t - dt); const k = Math.min(1, e.t / TROCA);
    e.m.visible = k > 0; e.m.rotation.y = giro; e.m.material.opacity = k; e.m.material.color.copy(luz.ator).lerp(BRANCO, .5); e.m.material.map.offset.x = Math.min(3, Math.max(0, Math.floor((e.t - TROCA) / QUADRO))) / 4;
    for (const c of cristais) { c.o.visible = k < 1; c.o.scale.set(1 - k, (c.alt = c.alt || c.o.scale.y) * (1 - k), 1 - k); }
    if (e.alvo && antes < e.fim && e.t === e.fim) abrirFala({ id: 'estatua', x: 0, z: 0 });
  }
  const BRANCO = new T.Color(0xffffff);

  // ---------- colisão ----------
  const RUA = { solidos: C.SOLIDOS, redondos: C.REDONDOS, limites: [-58, -40, 58, 71] };
  const livre = (x, z, r = .38) => {
    const L = sala || RUA, [x0, z0, x1, z1] = L.limites;
    if (x < x0 || x > x1 || z < z0 || z > z1) return false;
    if (L === RUA && window.Rio.molhado(x, z, r)) return false;
    for (const s of L.solidos) if (x > s[0] - r && x < s[2] + r && z > s[1] - r && z < s[3] + r) return false;
    for (const c of L.redondos) if ((x - c[0]) ** 2 + (z - c[1]) ** 2 < (c[2] + r) ** 2) return false;
    return true;
  };

  // ---------- falas ----------
  const FALAS = {
    varek: { nome: 'Capitão Varek', tag: 'Missão: O Primeiro Dever', texto: 'Conquiste experiência nos arredores, alcance o Nível 2 e volte ao Capitão Varek. Como você vai cumprir seu primeiro dever?', op: ['Proteger os moradores', 'Observar as criaturas', 'Ir direto ao combate'], fim: 'Varek anotou sua decisão. Entre o ruído da pradaria e o som distante das criaturas, você ouve um sussurro: ‘Ainda há alguém…’. Quando olha ao redor, não há ninguém ali.' },
    selene: { nome: 'Arquimaga Selene', texto: 'O Cristal de Mana está inquieto esta noite. Chegue perto dele e escute.' },
    thorek: { nome: 'Mestre-Artesão Thorek', texto: 'O forno está quente e a bigorna não descansa. Me diga a sua classe e escolha a peça.', menu: ['Abrir a forja', 'forja'] },
    paracelso: { nome: 'Alquimista Paracelso', texto: 'Não toque no caldeirão. A última pessoa curiosa ficou verde por três dias.' },
    merlin: { nome: 'Merlin', texto: 'Vai viajar? Passe na minha tenda antes. Poção não faz falta até o dia em que faz.' },
    flora: { nome: 'Lojista Flora', texto: 'Estou arrumando o estoque do reino, mas pode olhar à vontade!' },
    lyria: { nome: 'Lyria', tag: 'Guilda dos Aventureiros', texto: 'Boas-vindas à Guilda! As missões ficam no quadro. Quando terminar uma, volte e fale comigo para registrar.', menu: ['Ver missões e loja', 'guilda'] },
    estatua: { nome: 'Memória do criador', texto: 'Foi daqui que tudo começou. Aqui nasceu o sonho de Eldora.' },
    barda: { nome: 'Barda', texto: 'Puxe uma cadeira! O fogo está bom e a noite ainda tem muita história.', op: [
      ['Ouvir os rumores', 'Os viajantes juram que a estrada sussurra à noite. Desde que a caravana parou de chegar, ninguém quer passar por lá sem companhia.'],
      ['Pedir uma música', 'Esta fala de um cristal, de uma praça e de alguém que chegou sem nome. Não sei como termina. Você sabe?']] }
  };
  const AQUI = 'Este é o balcão da demonstração: você vê tudo o que o jogo tem, sem gastar nada.';
  Object.assign(FALAS, {
    refinador: { nome: 'Atendente do Refino', texto: 'Minério, couro, tecido ou osso: traga bruto que eu devolvo pronto para a forja. ' + AQUI, menu: ['Ver os refinos', 'refino'] },
    mercadora: { nome: 'Atendente do Mercado', texto: 'Aqui um aventureiro vende e o outro compra. O mercado fica com 10% de cada venda. ' + AQUI, menu: ['Abrir o mercado', 'mercado'] },
    intendente: { nome: 'Atendente da Sede', texto: 'Clã forte se faz com gente e com organização. Quer ver como funciona? ' + AQUI, menu: ['Ver o clã', 'cla'] },
    costureira: { nome: 'Atendente da Loja', texto: 'Traga seus fragmentos de skin e saia daqui com cara de lenda. ' + AQUI, menu: ['Ver as skins', 'skins'] }
  });
  let falando = null;
  function abrirFala(a) {
    const f = FALAS[a.id]; falando = a; el('fnome').textContent = f.nome; el('ftag').textContent = f.tag || ''; el('ftexto').textContent = f.texto; const ops = el('fops'); ops.textContent = '';
    const bt = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; ops.append(b); return b; };
    el('rosto').src = window.SPRITES['rosto_' + a.id]; el('rosto').alt = f.nome;
    if (f.menu) bt(f.menu[0], () => { el('fala').hidden = true; window.Menus.abrir(f.menu[1], { fechou: fecharFala, agir: t => agir(a, t) }); });
    if (f.op) f.op.forEach(o => bt(f.fim ? o : o[0], () => { el('ftexto').textContent = f.fim || o[1]; ops.textContent = ''; bt('Continuar', fecharFala).focus(); })); else bt(a.id === 'estatua' ? 'Fechar' : 'Até logo', fecharFala);
    el('fala').hidden = false; ops.firstChild.focus({ preventScroll: true });
  }
  // pedido feito no balcão: quem atende trabalha um pouco e depois responde
  function agir(a, texto) {
    el('tela').focus({ preventScroll: true }); if (a.id === 'thorek') a.golpe = 2.4;
    setTimeout(() => { if (falando !== a) return; el('ftexto').textContent = texto; const ops = el('fops'); ops.textContent = ''; [['Voltar ao balcão', () => abrirFala(a)], ['Até logo', fecharFala]].forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; ops.append(b); }); el('fala').hidden = false; ops.firstChild.focus({ preventScroll: true }); }, a.golpe ? 2500 : 0);
  }
  function fecharFala() { falando = null; estatua.alvo = 0; el('fala').hidden = true; el('tela').focus({ preventScroll: true }); }

  // ---------- entrar e sair dos prédios ----------
  const camera = { cidade: { i: .56, z: 1.12 } }, sprites = {};
  const acertarLuzes = () => pontos.forEach((p, i) => { p.visible = sala ? i < 3 : !leve; });
  function montarSala(k) {
    const d = SALAS[k], g = new T.Group(), s = d.construir(); O.fechar(g); d.grupo = g; cena.add(g); sala = Object.assign(d, s);
    if (d.fogo.length) particulas(d.fogo, 34, 2, 0xff7a22, g); for (const l of d.velas) { const b = brilho(0xffa64a, .75); b.position.copy(l); b.material.opacity = .8; g.add(b); }
    if (d.fogo.length) { const c = brilho(0xff7a22, 5); c.position.copy(d.fogo[0]); c.position.y = 1; c.material.opacity = .35; g.add(c); }
    for (const [id, x, z, rota] of d.gente) { ator(sprites[id], x, z, { id: FALAS[id] ? id : undefined, pose: true, braco: id === 'thorek' && [sprites.thorek_braco, -.291, .445], alt: 2.2, piso: ['thorek', 'barda'].includes(id) || !FALAS[id] ? 0 : .42, lugar: k, rota, // quem atende no balcão fica num degrau
      aceno: ACENO[id] }); if (!rota) d.redondos.push([x, z, .3]); }
    if (leve) baratear(g, true); if (!d.luzes || d.luzes.length < 3) console.error('Sala com menos de 3 luzes: ' + k);
  }
  function ir(para) {
    if (viajando) return; viajando = true; el('veu').classList.add('fechado');
    setTimeout(() => {
      camera[lugar] = { i: inclina, z: zoom }; const de = sala; if (de) de.grupo.visible = false; lugar = para; sala = null;
      if (para !== 'cidade') { if (!SALAS[para].grupo) montarSala(para); sala = SALAS[para]; sala.grupo.visible = true; } const d = !!sala, c = camera[para] || { i: .6, z: 1 }; cidade.visible = !d;
      heroi.x = d ? 0 : de.porta.x; heroi.z = d ? 4.2 : de.porta.z + .9; heroi.olha = d ? Math.PI : 0; giro = giroAlvo = 0; inclina = c.i; zoom = c.z; focar(1);
      el('nome').textContent = d ? sala.nome : 'Capital de Eldora'; el('hoje').hidden = d; acertarLuzes(); mudando = 0; misturarLuz(1); ancora.set(1e9, 0);
      if (leve && fraca) escala = d ? 1 : .7; medir(); inicio = performance.now(); baixos = 0;
      setTimeout(() => { el('veu').classList.remove('fechado'); viajando = false; }, 120);
    }, 260);
  }
  // plaquinha com o nome em cima da porta, como no mapa atual
  function plaquinha(d) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 44px Alegreya, Georgia, serif'; g.font = F; c.width = Math.ceil(g.measureText(d.placa).width) + 56; c.height = 76; g.font = F;
    g.fillStyle = '#2b1a10'; g.fillRect(0, 0, c.width, 76); g.strokeStyle = '#e9b957'; g.lineWidth = 5; g.strokeRect(5, 5, c.width - 10, 66); g.fillStyle = '#f7eedb'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.placa, c.width / 2, 40);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false; const s = new T.Sprite(new T.SpriteMaterial({ map: t, fog: false, toneMapped: false, depthTest: false })); s.scale.set(c.width / 76 * .62, .62, 1); s.position.set(d.porta.x, 3.5, d.porta.z + .5); s.renderOrder = 5; cidade.add(s); d.letreiro = s;
  }

  // ---------- montagem ----------
  let viajando = false, sombraNova = true, perto = [], heroi, fumaca, ar, portas = [], aves = [];
  const carregar = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('imagem não abriu')); i.src = src; });
  const respiro = t => { el('passo').textContent = t; return new Promise(r => setTimeout(r, 30)); };
  async function montar() {
    await respiro('Talhando pedra, telha e madeira'); O.criarMateriais();
    await respiro('Erguendo as casas'); C.construir(); window.Marcos.construir(); criarPraca();
    await respiro('Plantando o gramado'); const ocupado = criarChao();
    const v = 9000, cap = [0x7da23f, 0x6b8f36, 0x93b04e, 0x587d2d];
    for (let i = 0; i < v; i++) {
      const x = rnd(-58, 58), z = rnd(-41, 56); if (ocupado(x, z)) continue; const s = rnd(.3, .62), r = rnd(0, 3.14);
      O.por('capim', O.malha([-s, 0, 0, s, 0, 0, s, s * 1.3, 0, -s, s * 1.3, 0], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [.45, .45, .45, .45, .45, .45, 1, 1, 1, 1, 1, 1], [0, 1, 2, 0, 2, 3]), O.TR(x, 0, z, r), cap[i % 4]);
      if (i % 14 === 0) for (let k = 0; k < 4; k++) O.caixa('liso', x + rnd(-.5, .5), rnd(.22, .4), z + rnd(-.5, .5), .1, .06, .1, [0xf4f0e8, 0xf6c945, 0xd96bd0][i % 3], { ry: k, encostada: true });
    }
    O.fechar(cidade);
    // a porta de cada sala é a mais perto do ponto marcado em salas.js
    for (const d of Object.values(SALAS)) { const p = C.PORTAS.reduce((m, q) => Math.hypot(q.centro.x - d.perto[0], q.centro.z - d.perto[1]) < Math.hypot(m.centro.x - d.perto[0], m.centro.z - d.perto[1]) ? q : m); d.porta = { x: p.centro.x, z: p.centro.z }; plaquinha(d); }
    for (const p of C.PORTAS) {
      const g = new T.BoxGeometry(p.w, p.h, .09).translate(p.w / 2, p.h / 2, 0), n = g.attributes.position.count, c = O.corLin(p.cor), a = []; for (let i = 0; i < n; i++) a.push(c.r, c.g, c.b);
      g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); const m = new T.Mesh(g, MAT.tabua), gr = new T.Group(); m.receiveShadow = true;
      const mac = new T.Mesh(new T.SphereGeometry(.06, 8, 6), new T.MeshStandardMaterial({ color: 0xd9ab4a, roughness: .35, metalness: .6 })); mac.position.set(p.w - .14, p.h * .47, .09); m.add(mac);
      gr.position.copy(p.p); gr.quaternion.copy(p.q); gr.add(m); cidade.add(gr); portas.push({ m, c: p.centro, a: 0 });
    }
    for (const l of C.LAMPADAS) { const b = brilho(0xff9a3c, 3); b.position.copy(l); cidade.add(b); brilhos.push(b); }
    fumaca = particulas(C.FUMACA, 7, 0, 0xb9b4ae); const soltos = []; for (let i = 0; i < 120; i++) soltos.push(new T.Vector3(rnd(-50, 50), rnd(.4, 2), rnd(-36, 55))); ar = particulas(soltos, 1, 1, 0xffd98a);
    const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.18, 0, 0, .18, .75, 0, -.05], 3)); const ma = new T.MeshBasicMaterial({ color: 0x2a2a33, side: T.DoubleSide });
    for (let i = 0; i < 6; i++) { const g = new T.Group(), a = new T.Mesh(ga, ma), b = new T.Mesh(ga, ma); b.scale.x = -1; g.add(a, b); cidade.add(g); aves.push({ g, a, b, f: rnd(0, 6), r: rnd(9, 17), h: rnd(10, 12.5), v: rnd(.16, .26) }); }

    await respiro('Chamando os moradores'); const S = window.SPRITES, im = {}; await Promise.all(['heroi', 'varek', 'selene', 'thorek', 'thorek_braco', 'paracelso', 'merlin', 'flora', 'lyria', 'barda', 'cliente1', 'cliente2', 'cliente3', 'estatua', 'refinador', 'mercadora', 'intendente', 'costureira'].map(async k => { im[k] = sprites[k] = await carregar(S[k]); }));
    criarEstatua(im.estatua); const corpo = window.Esqueleto ? await window.Esqueleto.carregar('aventureiro').catch(e => { console.error(e); return null; }) : null;
    heroi = corpo ? ator3d(corpo, 0, 10.5, { olha: Math.PI }) : ator(im.heroi, 0, 10.5, { olha: Math.PI }); // sem o modelo, fica o desenho antigo
    el('equipar').hidden = !corpo;
    // lugares tirados de static/js/mapa.js
    ator(im.varek, -5.6, 14.4, { id: 'varek', pose: true, alt: 2.1 }); ator(im.selene, -2.6, -37, { id: 'selene', pose: true, alt: 2.05, aceno: ACENO.selene }); ator(im.merlin, -27.3, 25.6, { id: 'merlin', pose: true, alt: 2.25 }); ator(im.flora, -8.3, -19.2, { id: 'flora', pose: true, alt: 2.05, aceno: ACENO.flora });
    ator(im.paracelso, 1.5, -8.4, { id: 'paracelso', pose: true, alt: 2.05, aceno: ACENO.paracelso, rota: [[1.5, -8.4], [-5, -8.4]] });
    luz.dir.set(...HORAS.tarde.dir).normalize(); misturarLuz(1); if (fraca || toque) qualidade(true); else medir(); // no celular o alto fica perto de 14 FPS e o leve, de 52
  }

  // ---------- controles ----------
  const tecla = {}, eixo = { x: 0, y: 0 }; let giro = 0, inclina = .56, zoom = 1.12, giroAlvo = 0;
  addEventListener('keydown', e => { if (window.Menus.aberto()) { if (e.code === 'Escape') window.Menus.fechar(); return; } if (e.target.closest && e.target.closest('button, summary') && (e.code === 'Space' || e.code === 'Enter')) return; tecla[e.code] = true; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'KeyE' && !e.repeat && acao && !falando) acao.fn(); if (e.code === 'KeyF' && !e.repeat) atacar(); if (e.code === 'Escape' && falando) fecharFala(); });
  addEventListener('keyup', e => { tecla[e.code] = false; }); addEventListener('blur', () => { for (const k in tecla) tecla[k] = false; });
  const dedos = {}; let pinca = 0;
  const solta = e => { const d = dedos[e.pointerId]; if (d && d.joy) { eixo.x = eixo.y = 0; el('joy').hidden = true; } delete dedos[e.pointerId]; pinca = 0; };
  el('tela').addEventListener('pointerdown', e => {
    el('tela').setPointerCapture(e.pointerId); const joy = e.pointerType !== 'mouse' && e.clientX < innerWidth * .5 && !Object.values(dedos).some(d => d.joy);
    dedos[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, joy }; if (joy) { el('joy').hidden = false; el('joy').style.transform = `translate(${e.clientX - 56}px,${e.clientY - 56}px)`; el('pino').style.transform = ''; }
  });
  el('tela').addEventListener('pointermove', e => {
    const d = dedos[e.pointerId]; if (!d) return;
    if (d.joy) { let x = e.clientX - d.x0, y = e.clientY - d.y0; const r = Math.hypot(x, y), k = r > 44 ? 44 / r : 1; x *= k; y *= k; el('pino').style.transform = `translate(${x}px,${y}px)`; eixo.x = r > 8 ? x / 44 : 0; eixo.y = r > 8 ? y / 44 : 0; }
    else {
      const o = Object.values(dedos).filter(q => !q.joy); d.nx = e.clientX; d.ny = e.clientY;
      if (o.length > 1) { const s = Math.hypot(o[0].x - o[1].x, o[0].y - o[1].y); if (pinca) zoom = Math.min(1.7, Math.max(.45, zoom * pinca / s)); pinca = s; }
      else { giroAlvo -= (e.clientX - d.x) * .006; inclina = Math.min(1.05, Math.max(.3, inclina + (e.clientY - d.y) * .004)); }
    }
    d.x = e.clientX; d.y = e.clientY;
  });
  el('tela').addEventListener('pointerup', solta); el('tela').addEventListener('pointercancel', solta);
  el('tela').addEventListener('wheel', e => { e.preventDefault(); zoom = Math.min(1.7, Math.max(.45, zoom * (1 + Math.sign(e.deltaY) * .09))); }, { passive: false });
  document.querySelectorAll('[data-hora]').forEach(b => { b.onclick = () => { hora = b.dataset.hora; mudando = 1; document.querySelectorAll('[data-hora]').forEach(o => o.setAttribute('aria-pressed', o === b)); }; });
  el('falar').onclick = () => acao && acao.fn();
  el('hoje').onclick = () => { const v = el('antes'); v.hidden = !v.hidden; if (!v.src) v.src = window.SPRITES.hoje; el('hoje').textContent = v.hidden ? 'Ver como é hoje' : 'Voltar para o teste'; el('hoje').setAttribute('aria-pressed', !v.hidden); };

  // ---------- equipamento: só aparência; a peça é baixada no primeiro toque ----------
  function equipamento(id, arquivo, nome, por, tirar, aplicar) {
    const b = el(id); let peca = null, usando = false;
    b.onclick = async () => {
      b.disabled = true;
      try {
        if (!peca) { b.textContent = 'Buscando: ' + nome; const m = await window.Esqueleto.carregar(arquivo), material = pintura3d(m); material.color = heroi.material.color; peca = { ...m, material }; } // mesma cor: escurece junto à noite
        usando = !usando; aplicar(usando ? peca : null); b.textContent = (usando ? tirar : por) + ' ' + nome; b.setAttribute('aria-pressed', usando);
      } catch (e) { console.error(e); b.textContent = nome + ' não abriu. Tentar de novo'; }
      b.disabled = false;
    };
  }
  equipamento('vestir', 'peitoral_ferro', 'Peitoral de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('peito', p));
  equipamento('calcas', 'calcas_ferro', 'Calças de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('pernas', p));
  equipamento('botas', 'botas_ferro', 'Botas de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('pes', p));
  equipamento('luvas', 'luvas_ferro', 'Luvas de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('maos', p));
  equipamento('colar', 'colar_ferro', 'Colar de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('pescoco', p));
  equipamento('anel', 'anel_ferro', 'Anel de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('dedo', p));
  equipamento('brinco', 'brinco_ferro', 'Brinco de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('orelha', p));
  equipamento('elmo', 'elmo_ferro', 'Elmo de Ferro', 'Vestir', 'Tirar', p => heroi.boneco.vestir('cabeca', p));
  equipamento('empunhar', 'espada_ferro', 'Espada de Ferro', 'Pegar', 'Guardar', p => { heroi.boneco.segurar(p); heroi.armado = !!p; });
  function atacar() { if (heroi && heroi.armado && !(heroi.golpe > 0) && !falando && !viajando) heroi.golpe = window.Esqueleto.GOLPE; }
  el('golpe').onclick = atacar; if (!toque) el('golpe').textContent = 'Atacar (F)';

  // ---------- qualidade ----------
  const baratear = (g, l) => g.traverse(o => { if (!o.isMesh) return; if (o.name === 'capim') o.visible = !l; const m = o.material; if (Array.isArray(m)) { o.varios = m; if (l) o.material = O.barato(MAT.liso); } else if (!l && o.varios) o.material = o.varios; else if (l && m.isMeshStandardMaterial) o.material = O.barato(m); else if (!l && m.caro) o.material = m.caro; });
  function qualidade(l) {
    leve = l; sol.shadow.mapSize.setScalar(l ? 1024 : 2048); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
    baratear(cena, l);
    render.shadowMap.type = l ? T.BasicShadowMap : T.PCFSoftShadowMap; // no leve, uma leitura de sombra por ponto em vez de 17
    cena.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    escala = l && fraca && lugar === 'cidade' ? .7 : 1; misturarLuz(1); acertarLuzes();
    el('quali').textContent = l ? 'Qualidade: leve' : 'Qualidade: alta'; medir();
  }
  // no leve, as miudezas de quarteirões longe do herói somem: a essa distância a névoa já as cobre
  const LONGE = 14; let miudezas = null;
  function esconderMiudezas() {
    miudezas = miudezas || cidade.children.filter(o => o.userData.miudo);
    for (const o of miudezas) { const e = o.geometry.boundingSphere; o.visible = !leve || Math.hypot(e.center.x - heroi.x, e.center.z - heroi.z) - e.radius < LONGE; }
  }
  el('quali').onclick = () => { escolheu = true; qualidade(!leve); };
  function medir() {
    const w = innerWidth, h = innerHeight; render.setPixelRatio(Math.min(devicePixelRatio, leve ? 1 : toque ? 1.6 : 1.75) * escala); render.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    sistemas.forEach(m => { m.uniforms.esc.value = h * render.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)); }); sombraNova = true;
  }
  addEventListener('resize', medir);

  // ---------- laço ----------
  let aqui = null, altura = 0, antes = 0, inicio = 0, proximo = null, acao = null, quadros = 0, marca = 0, baixos = 0; const alvo = new T.Vector3(0, 1.4, 10.5), ancora = new T.Vector2(1e9, 0), v3 = new T.Vector3();
  // na rua a câmera segue o herói; na taverna ela fica mais presa à sala, que não tem a parede da frente
  function focar(k) { const d = !!sala; alvo.lerp(v3.set(heroi.x * (d ? .65 : 1), d ? 1.2 : 1.5 + window.Rio.altura(heroi.x, heroi.z) + Math.min(1, estatua.t) * 1.7, d ? heroi.z * .5 - .3 : heroi.z), k); }
  function moverMorador(a, dt) {
    if (!a.rota || a.lugar !== lugar) return; if (falando === a || Math.hypot(heroi.x - a.x, heroi.z - a.z) < 1.9) { a.anda = false; a.olha = Math.atan2(heroi.x - a.x, heroi.z - a.z); return; }
    if ((a.pausa = (a.pausa || 0) - dt) > 0) { a.anda = false; a.olha = 0; return; }
    a.i = a.i || 0; const [x, z] = a.rota[a.i], dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < .1) { a.i = (a.i + 1) % a.rota.length; a.pausa = 1.6; return; }
    a.anda = true; a.olha = Math.atan2(dx, dz); a.x += dx / d * 1.5 * dt; a.z += dz / d * 1.5 * dt;
  }
  function quadro(ms) {
    requestAnimationFrame(quadro); const dt = Math.min(.05, (ms - antes) / 1000 || 0); antes = ms; U.tempo.value += dt; const t = U.tempo.value;
    let mx = eixo.x + (tecla.KeyD || tecla.ArrowRight ? 1 : 0) - (tecla.KeyA || tecla.ArrowLeft ? 1 : 0), my = eixo.y + (tecla.KeyS || tecla.ArrowDown ? 1 : 0) - (tecla.KeyW || tecla.ArrowUp ? 1 : 0);
    const f = Math.hypot(mx, my); heroi.anda = f > .1 && !(heroi.golpe > 0) && !falando && !viajando && !estatua.alvo; heroi.lugar = lugar; const la = !!sala;
    if (la) { giroAlvo = Math.min(.55, Math.max(-.55, giroAlvo)); inclina = Math.min(.95, Math.max(.42, inclina)); }
    if (heroi.anda) {
      const k = Math.min(1, f) / f, c = Math.cos(giro), s = Math.sin(giro), vx = (mx * c + my * s) * k, vz = (my * c - mx * s) * k, p = 4.9 * dt; heroi.olha = Math.atan2(vx, vz);
      if (livre(heroi.x + vx * p, heroi.z)) heroi.x += vx * p; if (livre(heroi.x, heroi.z + vz * p)) heroi.z += vz * p;
    }
    atores.forEach(a => moverMorador(a, dt)); giro += (giroAlvo - giro) * Math.min(1, dt * 12);
    aqui = la ? null : window.Marcos.LUGARES.find(p => Math.hypot(heroi.x - p[0], heroi.z - p[1]) < p[2]); altura += ((aqui && aqui[4] || 0) - altura) * Math.min(1, dt * 2); const ang = Math.min(1.1, inclina + altura);
    const dist = (la ? 16 : 20) * zoom * (cam.aspect < 1 ? 1.25 : 1); focar(Math.min(1, dt * 7));
    cam.position.set(alvo.x + Math.sin(giro) * Math.cos(ang) * dist, alvo.y + Math.sin(ang) * dist, alvo.z + Math.cos(giro) * Math.cos(ang) * dist); cam.lookAt(alvo); cam.updateMatrixWorld();
    cena.fog.near = dist + (leve ? 6 : 12); cena.fog.far = dist + (leve ? 32 : 78); if (cam.far !== cena.fog.far + 6) { cam.far = cena.fog.far + 6; cam.updateProjectionMatrix(); }
    v3.set(heroi.x, 1.2, heroi.z).applyMatrix4(cam.matrixWorldInverse); const prof = -v3.z; v3.applyMatrix4(cam.projectionMatrix); const pr = render.getPixelRatio();
    U.heroi.value.set((v3.x * .5 + .5) * innerWidth * pr, (v3.y * .5 + .5) * innerHeight * pr, prof); U.raio.value = innerHeight * pr * 3.4 / (prof * .65);

    if (la) perto = sala.luzes; else perto = C.LAMPADAS.map(l => [l, (l.x - heroi.x) ** 2 + (l.z - heroi.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(a => a[0]);
    pontos.slice(0, 3).forEach((p, i) => { const l = perto[i]; p.position.copy(l); p.distance = la ? 14 : 11; p.intensity = (la ? (i ? .75 : 1.7) : luz.noite * 1.7 * Math.max(0, 1 - Math.hypot(l.x - heroi.x, l.z - heroi.z) / 13)) * (calmo ? 1 : .94 + .06 * Math.sin(t * 9 + i * 2)); });
    if (mudando > 0) { mudando -= dt * .55; misturarLuz(Math.min(1, dt * 3.4)); if (mudando <= 0) misturarLuz(1); }
    atores.forEach(a => desenharAtor(a, dt, giro));
    for (const c of cristais) { c.o.rotation.y = t * c.v; const a = (c.a || 0) + t * .5; c.o.position.set(Math.cos(a) * c.r, c.y + Math.sin(t * 1.3 + (c.a || 0)) * .13, Math.sin(a) * c.r); }
    espiral.rotation.z = -t * .9; moverEstatua(dt, giro); if (!la) window.Rio.mover(dt, t, heroi);
    for (const p of portas) { const d = Math.hypot(heroi.x - p.c.x, heroi.z - p.c.z) < 2.9 ? -1.75 : 0; p.a += (d - p.a) * Math.min(1, dt * 5); p.m.rotation.y = p.a; }
    for (const a of aves) { const k = a.f + t * a.v; a.g.position.set(Math.cos(k) * a.r, a.h + Math.sin(t + a.f), -6 + Math.sin(k) * a.r); a.g.rotation.y = -k; const b = Math.sin(t * 9 + a.f * 5) * .6; a.a.rotation.z = b; a.b.rotation.z = -b; a.g.visible = luz.noite < .8; }
    fumaca.uniforms.forca.value = .34 - .16 * luz.noite; ar.uniforms.forca.value = .35 + .6 * luz.noite;
    if (Math.max(Math.abs(heroi.x - ancora.x), Math.abs(heroi.z - ancora.y)) > (leve ? 6 : 3)) { ancora.set(heroi.x, heroi.z); sombraNova = true; }
    if (sombraNova) { if (!la) esconderMiudezas(); sol.target.position.set(ancora.x, 0, ancora.y); sol.position.copy(sol.target.position).addScaledVector(luz.dir, 65); render.shadowMap.needsUpdate = true; sombraNova = false; }

    proximo = null; let menor = 2.6; for (const a of atores) if (a.id && a.lugar === lugar) { const d = Math.hypot(a.x - heroi.x, a.z - heroi.z); if (d < menor) { menor = d; proximo = a; } }
    const dist2 = d => Math.hypot(heroi.x - d.porta.x, heroi.z - d.porta.z), porta = la ? null : Object.keys(SALAS).find(k => dist2(SALAS[k]) < 1.7); acao = null;
    if (!la) for (const d of Object.values(SALAS)) { const q = dist2(d); d.letreiro.visible = q < 15; d.letreiro.material.opacity = Math.min(1, (15 - q) / 4); }
    if (proximo) { const a = proximo; acao = { texto: 'Falar com ' + FALAS[a.id].nome, fn: () => abrirFala(a) }; }
    else if (!la && !estatua.t && Math.hypot(heroi.x, heroi.z) < 4.6) acao = { texto: 'Tocar no Cristal de Mana', fn: () => { estatua.alvo = 1; } };
    else if (la ? Math.hypot(heroi.x, heroi.z - 5) < 1.7 : porta) acao = la ? { texto: 'Sair para a rua', fn: () => ir('cidade') } : { texto: 'Entrar: ' + SALAS[porta].placa, fn: () => ir(porta) };
    el('golpe').hidden = !heroi.armado || !!falando || viajando; el('falar').hidden = !acao || !!falando || viajando; if (acao) el('falar').textContent = acao.texto;
    render.render(cena, cam);
    quadros++; if (ms - marca > 1000) { const q = Math.round(quadros * 1000 / (ms - marca)); el('fps').textContent = q + ' FPS'; if (!la) el('nome').textContent = aqui ? aqui[3] : 'Capital de Eldora'; marca = ms; quadros = 0; if (auto && !document.hidden && ms - inicio > 2500) { baixos = q < 25 ? baixos + 1 : 0; if (baixos > 1 && !leve && !escolheu) { qualidade(true); baixos = -2; } else if (baixos > 1 && leve && escala > .6) { escala -= .2; baixos = -1; medir(); } } }
  }

  if (calmo) U.vento.value = 0;
  montar().then(() => {
    // conferência rápida: ninguém pode nascer preso, e toda porta precisa ser alcançável.
    if (!livre(heroi.x, heroi.z)) console.error('Herói nasceu dentro de um obstáculo');
    C.PORTAS.forEach(p => { if (!livre(p.centro.x, p.centro.z + 1.6)) console.error('Porta bloqueada em', p.centro.x.toFixed(1), p.centro.z.toFixed(1)); });
    window.TESTE = { cena, cam, desenhar: () => render.render(cena, cam), estatua, ir, atores, lugar: () => lugar, heroi, livre, info: render.info, camera: (g, i, z) => { giro = giroAlvo = g; inclina = i; zoom = z; }, hora: h => { hora = h; misturarLuz(1); }, qualidade, travar: v => { auto = false; escala = v; medir(); } };
    el('carga').hidden = true; el('hud').hidden = false; el('tela').focus({ preventScroll: true }); inicio = performance.now(); requestAnimationFrame(quadro); window.Menus.carregar().catch(() => {}); // se falhar, o balcão tenta de novo
  }).catch(e => { console.error(e); el('passo').textContent = 'O teste não abriu neste aparelho. Me mande uma captura desta tela: ' + e.message; });
})();
