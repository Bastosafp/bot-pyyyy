// O Coliseu por dentro: arena de areia, arquibancada com público e os dois duelistas. Página própria, só para o duelo.
// Quem abre, comanda e fecha é static/js/coliseu3d.js. Os golpes e a câmera são os mesmos da luta contra monstros (luta.js).
(function () {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, dentro, caixa, cilindro, bola, por, MAT, U } = O, el = id => document.getElementById(id);
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, leve = new URLSearchParams(location.search).get('qualidade') !== 'alta', limite = localStorage.getItem('eldora_fps_limite') === '30' ? 31 : 0;
  const R = 9, N = 32, DEGRAUS = 7, PAREDE = 1.9, ABERTO = .66, // ABERTO: fatia do lado da câmera que não é construída, para nada tampar a luta
    PEDRA = 0xd8c6a2, CLARA = 0xeadcbd, OURO = 0xd9ab4a, CORES = [0x24509c, 0x86201c], ATOR = new T.Color(0xfff0dc), PI = Math.PI;
  const longeDe = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), lado = r => 2 * r * Math.tan(PI / N) + .06, suave = O.suave;

  const render = new T.WebGLRenderer({ canvas: el('tela'), antialias: !leve, powerPreference: 'high-performance' }), cena = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .5, 90);
  render.outputEncoding = T.sRGBEncoding; render.toneMapping = T.ACESFilmicToneMapping; render.toneMappingExposure = .95; render.shadowMap.enabled = true; render.shadowMap.type = leve ? T.BasicShadowMap : T.PCFSoftShadowMap; render.shadowMap.autoUpdate = false;
  const cor = h => new T.Color(h).convertSRGBToLinear(), dirSol = new T.Vector3(-.6, .95, .62).normalize(), sol = new T.DirectionalLight(cor(0xffdfae), 2.3), ceu = new T.HemisphereLight(cor(0xcfe0ff), cor(0x9a7c52), .95);
  sol.position.copy(dirSol).multiplyScalar(45); sol.castShadow = true; Object.assign(sol.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sol.shadow.mapSize.setScalar(leve ? 1024 : 2048); sol.shadow.bias = -.0008; sol.shadow.normalBias = .06; cena.add(sol, ceu);
  const tBrilho = O.texBrilho(), chamas = [], animo = { value: .05 }; let festa = 0;

  // ---------- a arena ----------
  const estandarte = (x, y, z, w, h, c) => { caixa('metal', x, y + h / 2, z, w + .3, .08, .08, OURO); caixa('pano', x, y, z, w, h, .04, c); caixa('metal', x, y, z - .09, w * .42, w * .42, .03, OURO, { rz: .785 }); };
  function areia() {
    const t = O.textura(512, (u, v) => { const g = O.ruido(u, v, 7, 7, 1) * .5 + O.ruido(u, v, 23, 23, 2) * .3 + O.ruido(u, v, 120, 120, 3) * .2, onda = Math.sin((v + O.ruido(u, v, 5, 5, 4) * .16) * 90) * .03, w = .78 + .24 * g + onda; return [w, w * .84, w * .6, g + onda * 4]; }, 3);
    for (const k in t) t[k].repeat.set(9, 9); const m = new T.MeshStandardMaterial(Object.assign({ roughness: 1, color: cor(0xf3dfb8) }, t)), chao = new T.Mesh(new T.CircleGeometry(R + 9, 56).rotateX(-PI / 2), leve ? O.barato(m) : m); chao.receiveShadow = true; cena.add(chao);
    // marcas da luta: o círculo do duelo riscado na areia e manchas pisadas
    const marca = new T.Mesh(new T.PlaneGeometry(16, 16).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: O.tela(512, (g, n) => {
      g.translate(n / 2, n / 2); for (let i = 0; i < 260; i++) { const a = rnd(0, 6.28), r = rnd(0, n * .45), s = rnd(2, 7); g.fillStyle = `rgba(96,62,28,${rnd(.05, .16)})`; g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, s, s * rnd(.3, .7), a, 0, 7); g.fill(); }
      for (const [r, l] of [[.33, 9], [.3, 3]]) { g.strokeStyle = 'rgba(112,70,30,.5)'; g.lineWidth = l; g.beginPath(); g.arc(0, 0, n * r, 0, 7); g.stroke(); } for (let i = 0; i < 8; i++) { g.rotate(PI / 4); g.fillStyle = 'rgba(112,70,30,.45)'; g.beginPath(); g.moveTo(0, -n * .385); g.lineTo(9, -n * .345); g.lineTo(-9, -n * .345); g.fill(); }
    }) })); marca.position.y = .02; marca.renderOrder = 1; cena.add(marca);
  }
  function volta() {
    for (let i = 0; i < N; i++) {
      const a = i / N * 2 * PI, nobre = longeDe(a, PI) < .1, porta = longeDe(a, PI) < .21 || longeDe(a, PI / 2) < .1 || longeDe(a, -PI / 2) < .1, c = CORES[i % 2]; if (longeDe(a, 0) < ABERTO) continue;
      dentro(TR(0, 0, 0, a), () => {
        { caixa('pedra', 0, PAREDE / 2, R + .5, lado(R + 1), PAREDE, 1, PEDRA, { ao: .6 }); caixa('reboco', 0, .18, R + .02, lado(R), .36, .2, 0xb9a47c); if (porta) ; else if (i % 3 === 1) estandarte(0, 1.1, R - .06, .8, 1.2, c); else caixa('reboco', 0, 1.02, R - .02, .3, 1.45, .12, 0xc9b58c); }
        caixa('reboco', 0, PAREDE + .1, R + .45, lado(R + .9), .24, 1.2, CLARA);
        for (let k = 0; k < DEGRAUS; k++) { const r = R + 1.7 + k * 1.2, y = PAREDE + .2 + k * .72; if (nobre && k < 3) continue; caixa('reboco', 0, y - .55, r, lado(r + .6), 1.1, 1.22, k % 2 ? 0xdac9a3 : 0xcdb98f); if (i % 6 === 3) for (let d = 0; d < 2; d++) caixa('reboco', 0, y - .18 + d * .36 - .18, r - .45 + d * .3, 1.1, .36, .34, 0xb5a07a); }
        // galeria de arcos em cima
        const g = R + 1.7 + DEGRAUS * 1.2, y0 = PAREDE + DEGRAUS * .72 - .1; caixa('pedra', 0, y0 + 2, g + .9, lado(g + 1.2), 4, .5, 0x6d5a40); caixa('liso', 0, y0 + 1.5, g + .6, lado(g) * .62, 3, .1, 0x2a1d14);
        for (const s of [1, -1]) caixa('pedra', s * lado(g) * .42, y0 + 1.7, g + .2, lado(g) * .2, 3.4, .8, PEDRA); cilindro('metal', 0, y0 + 2.95, g + .5, lado(g) * .31, lado(g) * .31, .12, 0x2a1d14, 18, { rx: PI / 2 });
        caixa('pedra', 0, y0 + 3.95, g + .2, lado(g + .6), .9, .95, PEDRA); caixa('reboco', 0, y0 + 4.5, g + .15, lado(g + .7), .26, 1.25, CLARA); if (i % 2) caixa('pedra', 0, y0 + 4.95, g + .2, 1, .7, .6, PEDRA); if (i % 3 === 0) estandarte(0, y0 + 2.3, g - .3, 1.05, 2.7, c);
        if (i % 6 === 0) { cilindro('madeira', 0, y0 + 6.6, g + .2, .07, .09, 4, 0x7a5434, 6); caixa('pano', .85, y0 + 7.9, g + .2, 1.6, 1, .04, c); bola('metal', 0, y0 + 8.7, g + .2, .14, OURO); }
      });
    }
    for (const a of [PI / 2, -PI / 2]) dentro(TR(0, 0, 0, a), () => grade(1.3, 1.95));
    dentro(TR(0, 0, 0, PI), camarote);
    for (let i = 1; i < 7; i++) { const a = (i + .5) / 8 * 2 * PI, x = Math.sin(a) * (R + .3), z = Math.cos(a) * (R + .3); cilindro('metal', x, PAREDE + .5, z, .1, .2, .6, 0x4a3a2c, 8); cilindro('metal', x, PAREDE + .9, z, .36, .16, .28, 0x5a4632, 10); bola('brasa', x, PAREDE + 1, z, .24, 0xff9a3c); tocha(x, PAREDE + 1.2, z); }
  }
  function grade(w, h) { // portão de ferro por onde entram os lutadores
    caixa('liso', 0, h / 2, R - .04, w, h, .06, 0x140d0a); for (const s of [1, -1]) caixa('pedra', s * (w / 2 + .25), h / 2 + .1, R + .05, .5, h + .2, .8, 0xbfa982); caixa('reboco', 0, h + .28, R + .05, w + 1.3, .36, .95, CLARA);
    for (let x = -w / 2 + .15; x < w / 2; x += .32) cilindro('metal', x, h / 2, R - .14, .045, .045, h, 0x3b3a40, 6); for (let y = .4; y < h; y += .6) caixa('metal', 0, y, R - .14, w, .07, .07, 0x3b3a40);
  }
  function camarote() { // o lugar do rei, em cima do portão principal
    grade(2, 2.1); const y = PAREDE + 1; caixa('pedra', 0, y / 2 + .9, R + 2.4, 4.7, y - 1.2, 3.8, PEDRA); caixa('reboco', 0, y + .1, R + 2.2, 5.1, .26, 4.2, CLARA);
    caixa('pano', 0, y + .5, R + .1, 4.6, .8, .05, CORES[1]); caixa('metal', 0, y + .92, R + .1, 4.7, .09, .09, OURO); for (const s of [-1, 0, 1]) caixa('metal', s * 1.45, y + .5, R + .05, .32, .32, .04, OURO, { rz: .785 });
    for (const sx of [1, -1]) { for (const z of [R + .5, R + 3.9]) cilindro('reboco', sx * 2.2, y + 1.55, z, .14, .17, 2.7, CLARA, 10); caixa('pano', sx * 2.15, y + 1.9, R + .48, .5, 2, .05, CORES[0]); }
    caixa('pano', 0, y + 3.15, R + 2.2, 5.1, .1, 4.2, CORES[0], { rx: -.12 }); caixa('pano', 0, y + 2.72, R + .12, 5.1, .5, .05, CORES[0]); caixa('metal', 0, y + 2.45, R + .1, 5.1, .07, .07, OURO);
    caixa('tabua', 0, y + 1, R + 2.9, 1.1, 1.7, .22, 0x7a4a22); caixa('pano', 0, y + 1, R + 2.77, .8, 1.5, .05, CORES[1]); caixa('tabua', 0, y + .5, R + 2.4, 1.1, .3, .9, 0x7a4a22); bola('metal', 0, y + 1.95, R + 2.9, .17, OURO);
  }
  function tocha(x, y, z) { for (const [s, c, o] of [[1.5, 0xff7a22, .55], [.62, 0xffd27a, .95]]) { const b = new T.Sprite(new T.SpriteMaterial({ map: tBrilho, color: cor(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, toneMapped: false })); b.position.set(x, y, z); b.scale.set(s, s * 1.35, 1); cena.add(b); chamas.push({ b, s, y, f: rnd(0, 6) }); } }

  // ---------- público: gente do próprio jogo fotografada torcendo; cada lugar da arquibancada mostra uma dessas fotos, virada para a câmera ----------
  const TORCIDA = ['aventureiro_leve', 'aventureira_leve', 'curandeiro_leve', 'mago_f_leve'], POSES = [['parado', .4], ['vencer', 1], ['acenar', .3], ['socar', .36]], QUADRO = 160;
  async function fotografar() {
    const modelos = await Promise.all(TORCIDA.map(window.Esqueleto.carregar)), fotos = new T.WebGLRenderTarget(QUADRO * TORCIDA.length, QUADRO * POSES.length, { encoding: T.sRGBEncoding }), estudio = new T.Scene(), lente = new T.OrthographicCamera(-1.25, 1.25, 2.5, 0, .1, 10); lente.position.set(0, .5, 5); lente.lookAt(0, .5, 0); lente.updateMatrixWorld();
    render.setRenderTarget(fotos); render.setClearColor(0x000000, 0); render.clear(); render.autoClear = false;
    modelos.forEach((modelo, c) => { const material = pintura(modelo), g = window.Esqueleto.criar({ ...modelo, material }); g.grupo.rotation.y = c % 2 ? .25 : -.25; estudio.add(g.grupo); POSES.forEach(([nome, t], l) => { g.mover(nome, 0, t); fotos.viewport.set(c * QUADRO, l * QUADRO, QUADRO, QUADRO); render.setRenderTarget(fotos); render.render(estudio, lente); }); estudio.remove(g.grupo); g.soltar(); material.dispose(); });
    render.setRenderTarget(null); render.autoClear = true; return fotos.texture;
  }
  function publico(fotos) {
    const gente = [];
    for (let k = 0; k < DEGRAUS; k++) { const r = R + 1.6 + k * 1.2, n = Math.floor(2 * PI * r / .95); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + rnd(-.015, .015); if (rnd() < (leve ? .22 : .1) || longeDe(a, 0) < ABERTO + .08 || (longeDe(a, PI) < .27 && k < 4)) continue; gente.push([Math.sin(a) * r, PAREDE + .2 + k * .72, Math.cos(a) * r]); } }
    for (const s of [-1.3, 1.3]) gente.push([s, PAREDE + 1.55, -R - 1.2]);
    const g = new T.PlaneGeometry(2.2, 2.2).translate(0, 1.1, 0), quem = new Float32Array(gente.length * 2), m = new T.MeshBasicMaterial({ map: fotos, alphaTest: .5, toneMapped: false, color: cor(0xf2e6d4) });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: U.tempo, uAnimo: animo }); // parado e, de vez em quando (ou sempre, quando a torcida vibra), um gesto com um pulinho
      s.vertexShader = 'attribute vec2 quem; varying vec3 vRoupa; varying float vAlto; uniform float uTempo,uAnimo;\n' + s.vertexShader.replace('#include <uv_vertex>', `float ritmo=uTempo*(1.5+quem.y)+quem.y*40., vibra=step(1.-.25-uAnimo*2.,fract(ritmo*.37+quem.y*7.)), pose=vibra*(1.+floor(quem.y*2.99));
        vUv=vec2((quem.x+uv.x)/${TORCIDA.length.toFixed(1)},(pose+uv.y)/${POSES.length.toFixed(1)}); vAlto=uv.y; vRoupa=.34+.4*cos(6.283*(quem.y*3.7+vec3(0.,.33,.6)));`)
        .replace('#include <project_vertex>', `vec4 lugar=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); vec2 lado=normalize(cameraPosition.xz-lugar.xz); lugar.xyz+=vec3(lado.y,0.,-lado.x)*transformed.x+vec3(0.,transformed.y+vibra*max(0.,sin(ritmo*6.))*(.03+uAnimo*.5),0.); vec4 mvPosition=viewMatrix*lugar; gl_Position=projectionMatrix*mvPosition;`);
      // a camisa clara da foto ganha a cor de cada pessoa
      s.fragmentShader = 'varying vec3 vRoupa; varying float vAlto;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)), mn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*max(vRoupa,.06)*1.25,smoothstep(.62,.48,(mx-mn)/max(mx,.01))*smoothstep(.1,.25,mx)*step(vAlto,.47));`);
    };
    const i = new T.InstancedMesh(g, m, gente.length), M = new T.Matrix4(); i.frustumCulled = false; g.setAttribute('quem', new T.InstancedBufferAttribute(quem, 2));
    gente.forEach(([x, y, z], n) => { quem[n * 2] = Math.floor(O.hash(n, 3) * (TORCIDA.length - .01)); quem[n * 2 + 1] = O.hash(n, 5); i.setMatrixAt(n, M.setPosition(x, y, z)); i.setColorAt(n, new T.Color().setHSL(O.hash(n, 7), .35, .72 + .2 * O.hash(n, 9))); }); cena.add(i);
  }
  function ceuAberto() { cena.background = O.tela(256, (g, n) => { const d = g.createLinearGradient(0, 0, 0, n); d.addColorStop(0, '#4f8fd0'); d.addColorStop(.6, '#a9d0ea'); d.addColorStop(1, '#f6e2bd'); g.fillStyle = d; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 9; i++) { const x = rnd(0, n), y = rnd(n * .1, n * .5); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * 9, y + rnd(-3, 3), rnd(9, 18), rnd(3, 7), 0, 0, 7); g.fill(); } } }); }

  // ---------- os duelistas: mesmos corpos, roupas e armas do mapa ----------
  function pintura(modelo) { // a mesma luz dos personagens no mapa (motor.js)
    const m = modelo.material.clone(); m.toneMapped = false; m.onBeforeCompile = s => { s.uniforms.sol = { value: dirSol }; s.fragmentShader = 'uniform vec3 sol;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', 'reflectedLight.directDiffuse = diffuseColor.rgb * mix( .74, 1.04, smoothstep( -.35, .45, dot( normal, normalize( ( viewMatrix * vec4( sol, 0. ) ).xyz ) ) ) );').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', ''); }; m.color.copy(ATOR); return m;
  }
  async function duelista({ corpo, arma, roupas }) {
    const abrir = window.Esqueleto.carregar, [modelo, a, ...pecas] = await Promise.all([abrir(corpo), arma && abrir(arma), ...roupas.map(abrir)]), aljava = a && a.aljava && await abrir(a.aljava), material = pintura(modelo), boneco = window.Esqueleto.criar({ ...modelo, material }), tintas = [material];
    const vestida = m => { const material = pintura(m); tintas.push(material); return { ...m, material }; };
    pecas.forEach((m, i) => boneco.vestir(roupas[i], vestida(m))); if (a) boneco.segurar({ ...vestida(a), aljava: aljava && vestida(aljava) });
    const pe = new T.Mesh(new T.PlaneGeometry(1.25, .95).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: tBrilho, color: 0x05060c, transparent: true, opacity: .75, depthWrite: false })); pe.position.y = .06; pe.renderOrder = 2; boneco.grupo.scale.setScalar(1.1); cena.add(boneco.grupo, pe);
    return { gente: true, boneco, material, tintas, m: boneco.grupo, pe, arma: !!a, giro: 0, olha: 0, x: 0, z: 0 };
  }
  function desenhar(c, dt) { const r = c.olha - c.giro; c.giro += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 14); c.m.position.set(c.x, .04, c.z); c.m.rotation.y = c.giro; c.pe.position.x = c.x; c.pe.position.z = c.z; c.boneco.mover(c.faz || 'guarda', dt); c.tintas.forEach(t => t.color.copy(ATOR)); }

  // na guerra de clãs os dois da cena mudam a cada golpe: guarda os últimos prontos e joga fora a memória dos outros
  const ELENCO = leve ? 4 : 6, elenco = new Map();
  function chamar(lado, quem) {
    const chave = lado + JSON.stringify(quem), pronto = elenco.get(chave) || duelista(quem); elenco.delete(chave); elenco.set(chave, pronto); pronto.catch(() => elenco.delete(chave));
    for (const [k, velho] of elenco) { if (elenco.size <= ELENCO) break; elenco.delete(k); velho.then(c => { cena.remove(c.m, c.pe); c.m.traverse(o => o.geometry?.dispose()); c.tintas.forEach(t => { t.map?.dispose(); t.dispose(); }); }, () => {}); }
    return pronto.then(c => { if (c !== heroi.corpo && c !== rival) c.m.visible = c.pe.visible = false; return c; });
  }

  const heroi = { x: -.8, z: .95, corpo: null }, luta = window.Luta({ T, cena, cam, heroi, altura: () => 0, livre: () => true, tBrilho, calmo, desenharCorpo: desenhar, pintar: () => {}, inclina: .12 });
  let rival = null, chegada = 0, antes = 0; const olho = new T.Vector3(), mira = new T.Vector3();
  function medir() { render.setPixelRatio(Math.min(devicePixelRatio, leve ? 1.4 : 1.75)); render.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  addEventListener('resize', medir);
  function quadro(ms) {
    requestAnimationFrame(quadro); if (document.hidden || ms - antes < limite) return; const dt = Math.min(.05, (ms - antes) / 1000); antes = ms; U.tempo.value += dt; const t = U.tempo.value;
    festa = Math.max(0, festa - dt * .45); animo.value = calmo ? 0 : .05 + .3 * Math.min(1, festa); for (const c of chamas) { const k = calmo ? 1 : 1 + .16 * Math.sin(t * 11 + c.f) + .1 * Math.sin(t * 23 + c.f * 2); c.b.scale.y = c.s * 1.35 * k; c.b.position.y = c.y + c.s * .2 * k; }
    luta.heroiEmCena(heroi.corpo, dt); luta.heroiEmCena(rival, dt, true); const c = luta.camera(dt); chegada = calmo ? 1 : Math.min(1, chegada + dt / 2.4); const k = suave(0, 1, chegada), g = (1 - k) * 1.5, q = luta.tremor(dt);
    olho.copy(c.olho); mira.copy(c.mira); if (k < 1) { const d = Math.hypot(olho.x, olho.z) * k + 8 * (1 - k), a = Math.atan2(olho.x, olho.z) + g; olho.set(Math.sin(a) * d, olho.y + 1.6 * (1 - k), Math.cos(a) * d); mira.y += .9 * (1 - k); }
    cam.position.copy(olho); if (q) { cam.position.x += rnd(-q, q); cam.position.y += rnd(-q, q); } cam.lookAt(mira); cam.setViewOffset(innerWidth, innerHeight, ...c.desvio, innerWidth, innerHeight); cam.updateMatrixWorld(); render.render(cena, cam); A.aoDesenhar?.();
  }
  const pt = new T.Vector3(), paraTela = (x, y, z) => { pt.set(x, y, z).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); return { x: (pt.x * .5 + .5) * innerWidth, y: (.5 - pt.y * .5) * innerHeight }; };
  const respiro = () => new Promise(r => setTimeout(r, 20));
  const A = window.Arena = {
    luta, caixas: () => luta.caixas(paraTela), torcer: f => { festa = Math.max(festa, f); },
    async abrir(eu, ele) {
      const corpos = Promise.all([chamar('eu', eu), chamar('ele', ele)]); corpos.catch(() => {}); const fotos = fotografar(); fotos.catch(() => {}); await respiro();
      const t = O.TEX, p = t.pedra(); t.pedra = t.tijolo = t.telha = () => p; O.criarMateriais(); await respiro(); areia(); volta(); O.fechar(cena); if (leve) cena.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.material.isMeshStandardMaterial) o.material = O.barato(o.material); else if (Array.isArray(o.material)) o.material = O.barato(MAT.liso); }); await respiro(); publico(await fotos); ceuAberto();
      [heroi.corpo, rival] = await corpos; for (const c of [heroi.corpo, rival]) c.m.visible = c.pe.visible = true; luta.abrir({ corpo: rival, pe: rival.pe, x: 99, z: 99, alt: 2.1, larg: 1.2 }, 0); medir(); render.shadowMap.needsUpdate = true; festa = 1; antes = performance.now(); requestAnimationFrame(quadro);
    },
    async trocar(eu, ele) {
      const novos = await Promise.all([chamar('eu', eu), chamar('ele', ele)]), area = luta.recorte(); for (const c of [heroi.corpo, rival]) c.m.visible = c.pe.visible = false; [heroi.corpo, rival] = novos; for (const c of novos) c.m.visible = c.pe.visible = true;
      luta.abrir({ corpo: rival, pe: rival.pe, x: 99, z: 99, alt: 2.1, larg: 1.2 }, 0); luta.area(area);
    }
  };
})();
