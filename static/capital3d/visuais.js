// Visuais do personagem: aura em volta do corpo, brilho na arma e rastro nos passos. Só aparência: nada aqui muda a luta.
// Cada tipo tem um material só, dividido por todos que o usam; por pessoa são poucas malhas pequenas.
(function () {
  'use strict';
  const T = window.THREE, TAU = Math.PI * 2;
  const AURAS = {
    chama_mana: { nome: 'Chama de Mana', fora: 0x1550ff, dentro: 0x8fe4ff, chama: .9, disco: 'runas', grao: 'ponto', cores: [0x6fc8ff, 0xffffff], modo: 0, n: 22, tam: .15, cobre: .3 },
    luz_real: { nome: 'Luz do Reino', fora: 0xffa51e, dentro: 0xfff3b8, chama: .8, disco: 'sol', grao: 'estrela', cores: [0xffe08a, 0xffffff], modo: 0, n: 20, tam: .24, cobre: .3 },
    veu_almas: { nome: 'Véu das Almas', fora: 0x5a12c8, dentro: 0xe08cff, chama: 1, disco: 'almas', grao: 'alma', cores: [0xc06bff, 0x7dffe0], modo: 1, n: 12, tam: .36, cobre: .62 },
    danca_petalas: { nome: 'Dança das Pétalas', chama: 0, disco: 'flores', cor: 0xffffff, grao: 'petala', cores: [0xff8fbe, 0xfff0f6], modo: 1, n: 34, tam: .2, cobre: 1 }
  };
  const ARMAS = {
    fogo: { nome: 'Lâmina de Fogo', fora: 0xff3a08, dentro: 0xffe27a, grao: 'ponto', cores: [0xff8a2a, 0xffe08a], sobe: .5, raio: 0, cobre: .35 },
    gelo: { nome: 'Lâmina de Gelo', fora: 0x2f9dff, dentro: 0xe8fbff, grao: 'floco', cores: [0xbfeaff, 0xffffff], sobe: -.35, raio: 0, cobre: .4 },
    raio: { nome: 'Lâmina do Trovão', fora: 0x6a4bff, dentro: 0xf4f0ff, grao: 'estrela', cores: [0xb9a8ff, 0xffffff], sobe: .12, raio: 1, cobre: .25 },
    sagrada: { nome: 'Lâmina Sagrada', fora: 0xffb52a, dentro: 0xfffbe0, grao: 'estrela', cores: [0xffe08a, 0xffffff], sobe: .28, raio: 0, cobre: .35 }
  };
  const RASTROS = {
    brasas: { nome: 'Passos de Brasa', vida: 2.1, cobre: .6, chao: .5, pe: .5 },
    flores: { nome: 'Passos da Primavera', vida: 3.2, cobre: 1, chao: .62, pe: .52 },
    gelo: { nome: 'Passos de Gelo', vida: 2.8, cobre: .75, chao: .78, pe: .42 },
    estrelas: { nome: 'Passos de Estrela', vida: 2.4, cobre: .5, chao: .7, pe: .34 }
  };
  const cor = h => new T.Color(h), css = (h, a = 1) => `rgba(${h >> 16},${h >> 8 & 255},${h & 255},${a})`;
  const tela = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new T.CanvasTexture(c); t.generateMipmaps = w === h; if (w !== h) t.minFilter = T.LinearFilter; return t; };
  const bolha = (g, x, y, r, c, a = 1) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, css(c, a)); d.addColorStop(.35, css(c, a * .6)); d.addColorStop(1, css(c, 0)); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const estrela = (g, x, y, r, fino, pontas = 4, giro = 0) => { g.beginPath(); for (let i = 0; i < pontas * 2; i++) { const a = giro + i * Math.PI / pontas, q = i % 2 ? r * fino : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.closePath(); g.fill(); };
  const petala = (g, x, y, c, a, giro) => { g.save(); g.translate(x, y); g.rotate(giro); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-a * .75, -a * .4, -a * .5, -a * 1.1, 0, -a * .92); g.bezierCurveTo(a * .5, -a * 1.1, a * .75, -a * .4, 0, 0); g.fillStyle = c; g.fill(); g.restore(); };
  const flor = (g, x, y, r, c, miolo) => { for (let i = 0; i < 5; i++) petala(g, x, y, c, r, i * TAU / 5); g.fillStyle = miolo; g.beginPath(); g.arc(x, y, r * .24, 0, 7); g.fill(); };
  const cristal = (g, x, y, h, l, giro = 0) => { g.save(); g.translate(x, y); g.rotate(giro); const d = g.createLinearGradient(-l, 0, l, 0); d.addColorStop(0, '#5fb4ff'); d.addColorStop(.48, '#e9fbff'); d.addColorStop(.52, '#a9dcff'); d.addColorStop(1, '#3c86e0'); g.fillStyle = d; g.beginPath(); g.moveTo(-l, 0); g.lineTo(-l * .8, -h * .7); g.lineTo(0, -h); g.lineTo(l * .8, -h * .7); g.lineTo(l, 0); g.closePath(); g.fill(); g.restore(); };
  const sola = (g, x, y, k, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y - 13 * k, 11 * k, 17 * k, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 17 * k, 8.5 * k, 10 * k, 0, 0, 7); g.fill(); };

  // desenho de cada grão que voa (a cor entra depois)
  const GRAOS = {
    ponto: g => bolha(g, 32, 32, 30, 0xffffff), estrela: g => { bolha(g, 32, 32, 22, 0xffffff, .5); g.fillStyle = '#fff'; estrela(g, 32, 32, 30, .13); },
    petala: g => { petala(g, 32, 60, '#fff', 56, 0); g.strokeStyle = 'rgba(190,120,150,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 56); g.lineTo(32, 24); g.stroke(); },
    alma: g => { bolha(g, 32, 22, 20, 0xffffff); for (let i = 0; i < 9; i++) bolha(g, 32 + Math.sin(i * .9) * 5, 26 + i * 4, 15 - i * 1.5, 0xffffff, .5); },
    floco: g => { g.strokeStyle = '#fff'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(32 - Math.cos(a) * 26, 32 - Math.sin(a) * 26); g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); g.stroke(); } bolha(g, 32, 32, 28, 0xffffff, .5); }
  };
  // línguas de fogo em volta do corpo: mais altas dos lados, porque o meio fica atrás da pessoa
  const LABAREDA = g => { for (const [x, h, r, c] of [[38, 92, 20, -1], [64, 158, 26, 1], [90, 212, 26, -1], [118, 176, 24, 1], [142, 232, 24, -1], [168, 196, 27, 1], [194, 150, 25, -1], [220, 84, 19, 1]]) for (let i = 0; i < 34; i++) { const k = i / 34; bolha(g, x + Math.sin(k * 4.2) * 11 * c * k, 250 - h * k, r * (1 - k) ** .8 + 1.5, 0xffffff, .2 + .25 * (1 - k)); } };
  // círculo no chão, debaixo da aura
  const anel = (g, r, l, c, a = 1) => { g.strokeStyle = css(c, a); g.lineWidth = l; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); };
  const DISCOS = {
    runas(g) {
      bolha(g, 128, 128, 126, 0x2f8cff, .45); anel(g, 118, 4, 0xaee6ff); anel(g, 92, 3, 0x6cc4ff); g.strokeStyle = '#e4f8ff'; g.lineWidth = 3.5; g.lineCap = 'round';
      const R = [[[0, -9, 0, 9], [0, -9, 7, -3], [0, -1, 7, 5]], [[-6, -9, -6, 9], [6, -9, 6, 9], [-6, -3, 6, 3]], [[0, -9, 0, 9], [-7, -4, 7, 4]], [[-6, 9, 0, -9], [0, -9, 6, 9], [-4, 2, 4, 2]]];
      for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * TAU / 12); g.translate(0, -105); g.scale(.9, .9); for (const [a, b, c, d] of R[i % 4]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.restore(); }
      g.strokeStyle = css(0x9adcff, .9); g.lineWidth = 2.5; for (const q of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 4; i++) g.lineTo(128 + Math.sin(q + i * TAU / 3) * 90, 128 - Math.cos(q + i * TAU / 3) * 90); g.stroke(); }
    },
    sol(g) { bolha(g, 128, 128, 126, 0xffc040, .5); g.fillStyle = css(0xfff0b0, .95); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? 104 : 122, l = i % 2 ? .05 : .075; g.beginPath(); g.moveTo(128 + Math.sin(a) * r, 128 - Math.cos(a) * r); g.lineTo(128 + Math.sin(a - l) * 84, 128 - Math.cos(a - l) * 84); g.lineTo(128 + Math.sin(a + l) * 84, 128 - Math.cos(a + l) * 84); g.fill(); } anel(g, 78, 5, 0xffe08a); anel(g, 68, 2, 0xfff6cf); },
    almas(g) { bolha(g, 128, 128, 126, 0x3c0a7a, .85); for (let b = 0; b < 3; b++) for (let i = 0; i < 46; i++) { const a = b * TAU / 3 + i * .075, r = 112 - i * 1.5; bolha(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 15 - i * .25, i < 8 ? 0xf0b8ff : 0xa44bff, .5); } },
    flores(g) { bolha(g, 128, 128, 120, 0xff9cc8, .35); const C = ['#ff86b8', '#fff3f8', '#ffb3d2', '#ffd6e6']; for (let i = 0; i < 18; i++) { const a = i * TAU / 18, r = i % 2 ? 98 : 108; if (i % 3) { petala(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, i % 2 ? '#6fa845' : '#86bf55', 15, a * 2.3); flor(g, 128 + Math.cos(a) * (r - 4), 128 + Math.sin(a) * (r - 4), 10 + i % 3 * 2, C[i % 4], '#ffd35c'); } else flor(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 17, C[i % 4], '#ffd35c'); } }
  };
  // rastro: metade esquerda = marca no chão, metade direita = o que fica em pé em cima dela
  const MARCAS = {
    brasas(g) { bolha(g, 64, 64, 60, 0xff5a10, .55); sola(g, 64, 64, 1.5, '#ff6a12'); sola(g, 64, 64, 1.05, '#ffe58a'); for (const [x, h, c] of [[-16, 62, 0xff5a10], [15, 74, 0xff5a10], [0, 100, 0xff8a1e], [0, 58, 0xfff0a0]]) for (let i = 0; i < 14; i++) bolha(g, 192 + x * (1 - i / 16) + Math.sin(i * .7) * 3, 112 - h * i / 14, 20 - i * 1.25, c, .5); },
    flores(g) { for (let i = 0; i < 9; i++) petala(g, 64 + Math.cos(i * 2.4) * 22, 64 + Math.sin(i * 2.4) * 22, i % 2 ? '#5f9a3a' : '#7dba4c', 26, i * 2.4 + 1.6); flor(g, 42, 76, 15, '#fff6fa', '#ffd35c'); flor(g, 88, 52, 13, '#ffb3d2', '#ffd35c'); for (const [x, y, r, c] of [[-26, 44, 20, '#ff86b8'], [24, 58, 18, '#8fb4ff'], [0, 30, 25, '#fff3f8']]) { g.strokeStyle = '#4f8a30'; g.lineWidth = 5; g.beginPath(); g.moveTo(192, 126); g.quadraticCurveTo(192, 90, 192 + x, y); g.stroke(); flor(g, 192 + x, y, r, c, '#ffd35c'); } },
    gelo(g) { bolha(g, 64, 64, 62, 0x8fd4ff, .7); g.strokeStyle = '#f2fcff'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.save(); g.translate(64, 64); g.rotate(i * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); for (const q of [-20, -36]) { g.moveTo(-11, q - 10); g.lineTo(0, q); g.lineTo(11, q - 10); } g.stroke(); g.restore(); } bolha(g, 192, 108, 40, 0x9fdcff, .5); cristal(g, 172, 122, 58, 11, -.34); cristal(g, 214, 122, 50, 10, .36); cristal(g, 192, 124, 98, 15); },
    estrelas(g) { bolha(g, 64, 64, 60, 0xffd24a, .6); g.fillStyle = '#fff6c8'; estrela(g, 64, 64, 46, .42, 5); g.fillStyle = '#ffc93a'; estrela(g, 64, 64, 30, .42, 5); for (const [x, y, r] of [[192, 46, 34], [168, 92, 18], [218, 86, 22]]) { bolha(g, x, y, r, 0xffe08a, .7); g.fillStyle = '#fffbe6'; estrela(g, x, y, r, .14); } }
  };

  const RUIDO = `float al(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float ru(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+vec2(1,1)),f.x),f.y); }\n`;
  const VOO = { transparent: true, depthWrite: false, premultipliedAlpha: true };

  window.Visuais = function ({ cena, tempo: relogio, escala, calmo }) {
    const tempo = calmo ? { value: 2 } : relogio; // quem pede menos movimento vê a aura e o brilho parados
    const guarda = {}, umaVez = (k, fn) => guarda[k] || (guarda[k] = fn());
    const grao = k => umaVez('g' + k, () => tela(64, 64, GRAOS[k]));
    const sementes = n => umaVez('s' + n, () => { const g = new T.BufferGeometry(), s = []; for (let i = 0; i < n; i++) s.push((i + Math.random()) / n, Math.random()); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 2)); return g; });
    const PINTA_GRAO = 'uniform sampler2D mapa; uniform vec3 c1,c2; uniform float cobre; varying float a,gira,tom; void main(){ vec2 q=gl_PointCoord-.5; float c=cos(gira),s=sin(gira); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) discard; vec4 m=texture2D(mapa,vec2(q.x,1.-q.y)); float f=m.a*a; gl_FragColor=vec4(m.rgb*mix(c1,c2,tom)*f,f*cobre); }';

    const pecasAura = {
      // labareda atrás do corpo, sempre virada para a câmera
      chama: d => new T.ShaderMaterial({ ...VOO, uniforms: { t: tempo, mapa: { value: umaVez('labareda', () => tela(256, 256, LABAREDA)) }, fora: { value: cor(d.fora) }, dentro: { value: cor(d.dentro) }, forca: { value: d.chama } },
        vertexShader: 'varying vec2 v; void main(){ v=uv; vec3 p=(modelMatrix*vec4(0.,0.,0.,1.)).xyz, l=p-cameraPosition; l.y=0.; l=normalize(l); p+=l*.42+vec3(-l.z,0.,l.x)*position.x+vec3(0.,position.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
        fragmentShader: RUIDO + `uniform float t,forca; uniform sampler2D mapa; uniform vec3 fora,dentro; varying vec2 v; void main(){ float y=v.y, n=ru(vec2(v.x*5.,y*3.-t*2.3))-.5, m=ru(vec2(v.x*7.+9.,y*4.-t*3.1))-.5;
          float a=texture2D(mapa,vec2(v.x+n*.16*y,y*(1.+.16*sin(t*5.+v.x*9.))+n*.05)).a, b=texture2D(mapa,vec2(1.-v.x+m*.2*y,y*(1.25+.2*sin(t*6.3+v.x*13.)))).a; a=max(a,b*.8); if(a<.02) discard;
          vec3 c=mix(fora,dentro,smoothstep(.45,1.,a)); a=smoothstep(.02,.6,a)*forca*smoothstep(.03,.3,y-.1*(1.-pow(abs(v.x-.5)*2.,2.))); gl_FragColor=vec4(c*a,a*.75); }` }),
      disco: d => new T.MeshBasicMaterial({ map: (() => { const m = tela(256, 256, DISCOS[d.disco]); m.encoding = T.sRGBEncoding; return m; })(), transparent: true, depthWrite: false, toneMapped: false, fog: false }),
      graos: d => new T.ShaderMaterial({ ...VOO, uniforms: { t: tempo, esc: escala, mapa: { value: grao(d.grao) }, c1: { value: cor(d.cores[0]) }, c2: { value: cor(d.cores[1]) }, cobre: { value: d.cobre }, tam: { value: d.tam } },
        vertexShader: `attribute vec2 s; uniform float t,esc,tam; varying float a,gira,tom; void main(){ float k=fract(t*${d.modo ? '.2' : '.42'}*(.75+s.y*.5)+s.x), b=s.y*39., r; vec3 p; tom=fract(s.y*17.);
          ${d.modo ? 'b+=t*.9+k*4.; r=.98-.28*k+.12*sin(s.x*50.); p=vec3(cos(b)*r,.12+k*1.95+.07*sin(t*2.+s.x*30.),sin(b)*r);' : 'r=.34+.42*fract(s.x*13.); p=vec3(cos(b)*r+sin(t*2.+s.x*20.)*.06,k*2.2,sin(b)*r);'}
          a=smoothstep(0.,.12,k)*smoothstep(1.,.62,k); gira=${d.grao === 'petala' ? 't*(1.+s.y*2.)+s.x*40.' : '0.'}; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=tam*(.65+.7*fract(s.x*31.))${d.modo ? '' : '*(1.-k*.5)'}*esc/-q.z; }`, fragmentShader: PINTA_GRAO })
    };
    const quadro = umaVez('quadro', () => new T.PlaneGeometry(2.7, 2.75).translate(0, 1.24, 0)), chao = umaVez('chao', () => new T.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2));
    function fazerAura(id) {
      const d = AURAS[id], g = new T.Group(), disco = new T.Mesh(chao, umaVez('d' + id, () => pecasAura.disco(d))), p = new T.Points(sementes(d.n), umaVez('p' + id, () => pecasAura.graos(d)));
      disco.position.y = .02; disco.renderOrder = 3; p.renderOrder = 5; g.add(disco, p); if (d.chama) { const c = new T.Mesh(quadro, umaVez('c' + id, () => pecasAura.chama(d))); c.renderOrder = 4; g.add(c); }
      g.children.forEach(o => { o.frustumCulled = false; }); g.disco = disco; cena.add(g); return g;
    }

    // ---------- arma ----------
    const graosArma = id => umaVez('ga' + id, () => {
      const d = ARMAS[id]; return new T.ShaderMaterial({ ...VOO, uniforms: { t: tempo, esc: escala, mapa: { value: grao(d.grao) }, c1: { value: cor(d.cores[0]) }, c2: { value: cor(d.cores[1]) }, cobre: { value: d.cobre } },
        vertexShader: `attribute vec2 s; uniform float t,esc; varying float a,gira,tom; void main(){ float k=fract(t*(.8+s.y*.5)+s.x); vec4 p=modelMatrix*vec4(position,1.); p.xyz+=vec3(sin(t*3.+s.x*40.)*.05,k*${d.sobe.toFixed(2)},cos(t*3.+s.y*40.)*.05); a=smoothstep(0.,.15,k)*(1.-k); gira=s.x*6.; tom=s.y; vec4 q=viewMatrix*p; gl_Position=projectionMatrix*q; gl_PointSize=${d.grao === 'ponto' ? '.15' : '.19'}*(.6+.7*s.y)*esc/-q.z; }`, fragmentShader: PINTA_GRAO });
    });
    const pinturaArma = (id, geo, o) => umaVez('a' + id + geo.uuid, () => {
      const d = ARMAS[id], P = geo.attributes.position; let a = 0, b = 0; for (let i = 0; i < P.count; i++) { a = Math.min(a, P.getZ(i)); b = Math.max(b, P.getZ(i)); }
      const lado = o.corda || o.toca ? 0 : b > -a ? 1 : -1, L = Math.max(b, -a), de = o.toca ? -1 : o.emPe ? L * .5 : .1, ate = o.toca ? -.5 : o.emPe ? L * .72 : .24, ao = z => lado ? z * lado : Math.abs(z); // espada: a lâmina toda, menos o cabo; cajado: só a ponta; arco: as duas pontas; alaúde: inteiro
      const u = { t: tempo, fora: { value: cor(d.fora) }, dentro: { value: cor(d.dentro) }, cobre: { value: d.cobre }, lado: { value: lado }, faixa: { value: new T.Vector2(de, ate) } };
      const casca = (esp, lados, fundo) => new T.ShaderMaterial({ ...VOO, uniforms: u, side: lados,
        vertexShader: RUIDO + `uniform float t,lado; uniform vec2 faixa; varying vec3 v; varying float f; void main(){ v=position; f=smoothstep(faixa.x,faixa.y,lado==0.?abs(position.z):position.z*lado); float n=ru(vec2(position.z*9.-t*4.,position.x*11.+position.y*7.+t)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*${esp}*f*(${fundo ? '.35+1.1*n' : '1.'}),1.); }`,
        fragmentShader: RUIDO + `uniform float t,cobre,lado; uniform vec3 fora,dentro; varying vec3 v; varying float f; void main(){ float sentido=lado<0.?-1.:1., n=ru(vec2(v.z*8.*sentido-t*3.5,v.x*14.+v.y*14.)), m=ru(vec2(v.z*19.*sentido-t*6.,v.y*23.-v.x*23.)), a;
          ${fundo ? 'a=.5+.35*n;' : d.raio ? 'a=.16+smoothstep(.1,.0,abs(n+m*.35-.62))*step(.3,ru(vec2(t*9.,2.)))*1.2;' : 'a=.12+.85*smoothstep(.5,.85,n*.6+m*.5);'}
          vec3 c=mix(fora,dentro,${fundo ? 'n*.45' : 'a'}); a*=f; if(a<.01) discard; gl_FragColor=vec4(c*a,a*cobre); }` });
      const n = o.emPe ? 10 : 16, pos = [], s = [], boas = []; for (let i = 0; i < P.count; i++) if (ao(P.getZ(i)) > ate) boas.push(i); for (let i = 0; i < n && boas.length; i++) { const k = boas[Math.random() * boas.length | 0]; pos.push(P.getX(k), P.getY(k), P.getZ(k)); s.push((i + Math.random()) / n, Math.random()); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 2));
      return { fundo: casca('.05', T.BackSide, true), frente: casca('.004', T.FrontSide, false), g, graos: graosArma(id) };
    });
    function acenderArma(objeto, id) {
      const malha = objeto.children[0], p = pinturaArma(id, malha.geometry, objeto), luz = objeto.luz = [new T.Mesh(malha.geometry, p.fundo), new T.Mesh(malha.geometry, p.frente), new T.Points(p.g, p.graos)];
      luz.forEach((o, i) => { o.frustumCulled = false; o.renderOrder = 4 + i; objeto.add(o); }); objeto.luzDe = id;
    }
    // sem arma em 3D na mão (Monge, ou arma que ainda não tem molde): o brilho fica nas mãos
    const punho = () => umaVez('punho', () => { const g = new T.BufferGeometry(), p = [], s = []; for (let i = 0; i < 13; i++) { const a = i * 2.4, y = 1 - 2 * (i + .5) / 13, r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * .11, y * .11 - .08, Math.sin(a) * r * .11); s.push(i / 13, (i * 7 % 13) / 13); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 2)); return g; });
    const halo = id => umaVez('h' + id, () => new T.SpriteMaterial({ map: grao('ponto'), color: ARMAS[id].fora, transparent: true, depthWrite: false, opacity: .8, toneMapped: false, fog: false }));
    function acenderMaos(a, id) { const v = a.emVisuais; (v.maos || []).forEach(o => o.parent.remove(o)); v.maosDe = id; v.maos = !id ? null : ['maoD', 'maoE'].map(m => { const g = new T.Group(), h = new T.Sprite(halo(id)), p = new T.Points(punho(), graosArma(id)); h.scale.setScalar(.5); h.position.y = -.08; h.renderOrder = 4; p.renderOrder = 6; p.frustumCulled = false; g.add(h, p); a.boneco.ossos[m].add(g); return g; }); }
    function apagarArma(objeto) { if (objeto.luz) objeto.remove(...objeto.luz); objeto.luz = objeto.luzDe = null; }

    // ---------- rastro: um anel de passos reaproveitados numa malha só ----------
    const PASSOS = 14, PASSADA = .5;
    const pinturaRastro = id => umaVez('r' + id, () => { const d = RASTROS[id]; return new T.ShaderMaterial({ ...VOO, side: T.DoubleSide, uniforms: { t: relogio, mapa: { value: tela(256, 128, MARCAS[id]) }, cobre: { value: d.cobre } },
      vertexShader: `attribute vec4 q; attribute vec2 nasce; uniform float t; varying vec2 v; varying float a; void main(){ float i=(t-nasce.x)/${d.vida.toFixed(1)}, k=smoothstep(0.,.1,i); a=i<0.||i>1.?0.:smoothstep(1.,.6,i); v=uv; vec3 p=position;
        if(q.w<.5){ float c=cos(nasce.y),s=sin(nasce.y); vec2 e=q.xy*${(d.chao / 2).toFixed(3)}*(.6+.4*k); p+=vec3(e.x*c-e.y*s,.03,-e.x*s-e.y*c); }
        else { vec3 l=p-cameraPosition; l.y=0.; l=normalize(l); p+=vec3(-l.z,0.,l.x)*q.x*${(d.pe / 2).toFixed(3)}*k+vec3(0.,(q.y+1.)*${(d.pe / 2).toFixed(3)}*k*(1.${id === 'brasas' ? '+.14*sin(t*13.+nasce.x*9.)' : ''})+${id === 'estrelas' ? '.1+.35*i' : '.02'},0.); }
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'uniform sampler2D mapa; uniform float cobre; varying vec2 v; varying float a; void main(){ vec4 m=texture2D(mapa,v); float f=m.a*a; if(f<.01) discard; gl_FragColor=vec4(m.rgb*f,f*cobre); }' }); });
    function fazerRastro(id) {
      const n = PASSOS * 8, g = new T.BufferGeometry(), q = [], uv = [], ix = []; for (let i = 0; i < PASSOS * 2; i++) { const pe = i % 2, b = i * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.push(x, y, 0, pe); uv.push((pe + (x + 1) / 2) / 2, (y + 1) / 2); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('nasce', new T.Float32BufferAttribute(new Float32Array(n * 2).fill(-99), 2)); g.setIndex(ix);
      const m = new T.Mesh(g, pinturaRastro(id)); m.frustumCulled = false; m.renderOrder = 3; cena.add(m); return { m, i: 0, x: null, z: null, pe: 1 };
    }
    function pisar(r, x, y, z, giro) {
      const d = Math.hypot(x - r.x, z - r.z); if (r.x === null || d > 3) { r.x = x; r.z = z; r.m.geometry.attributes.nasce.array.fill(-99); r.m.geometry.attributes.nasce.needsUpdate = true; return; } if (d < PASSADA) return; // longe demais = trocou de lugar: o rastro antigo some
      r.x = x; r.z = z; r.pe = -r.pe; const P = r.m.geometry.attributes.position, N = r.m.geometry.attributes.nasce, px = x + Math.cos(giro) * .15 * r.pe, pz = z - Math.sin(giro) * .15 * r.pe;
      for (let k = r.i * 8; k < r.i * 8 + 8; k++) { P.setXYZ(k, px, y, pz); N.setXY(k, relogio.value, giro + Math.PI); } P.needsUpdate = N.needsUpdate = true; r.i = (r.i + 1) % PASSOS;
    }

    const nome = id => id && String(id).replace(/^(aura|arma|rastro)_/, ''); // o servidor chama de 'aura_luz_real'

    // ---------- em quem usa: a.visuais = { aura, arma, rastro } ----------
    function mover(a) {
      const c = a.visuais || {}, quer = { aura: nome(c.aura), arma: nome(c.arma), rastro: nome(c.rastro) }, v = a.emVisuais = a.emVisuais || {}, y = a.pe.position.y;
      if (v.aura !== quer.aura) { if (v.gAura) cena.remove(v.gAura); v.gAura = AURAS[quer.aura] ? fazerAura(quer.aura) : null; v.aura = quer.aura; }
      if (v.rastro !== quer.rastro) { soltarRastro(v); v.r = RASTROS[quer.rastro] ? fazerRastro(quer.rastro) : null; v.rastro = quer.rastro; }
      if (v.gAura) { v.gAura.visible = true; v.gAura.position.set(a.x, y, a.z); v.gAura.disco.rotation.y = tempo.value * .35; }
      if (v.r) { v.r.m.visible = true; pisar(v.r, a.x, y, a.z, a.giro); }
      const id = ARMAS[quer.arma] ? quer.arma : null; let tem = false;
      for (const l of 'DE') { const o = a.boneco.preso[l]; if (!o || o.escudo || o.oficio) continue; tem = true; if ((o.luzDe || null) !== id) { apagarArma(o); if (id) acenderArma(o, id); } }
      const nasMaos = tem ? null : id; if ((v.maosDe || null) !== nasMaos) acenderMaos(a, nasMaos);
    }
    function esconder(a) { const v = a.emVisuais; if (!v) return; if (v.gAura) v.gAura.visible = false; if (v.r) v.r.m.visible = false; }
    function soltarRastro(v) { if (v.r) { cena.remove(v.r.m); v.r.m.geometry.dispose(); v.r = null; } }
    function tirar(a) { const v = a.emVisuais; if (!v) return; if (v.gAura) cena.remove(v.gAura); soltarRastro(v); if (v.maos) acenderMaos(a, null); a.emVisuais = a.visuais = null; }
    return { mover, esconder, tirar };
  };
  Object.assign(window.Visuais, { AURAS, ARMAS, RASTROS });
})();
