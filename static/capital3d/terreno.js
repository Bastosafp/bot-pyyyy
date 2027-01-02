// Terreno das regiões fora da Capital: morrinhos, montanhas em volta, estradas de terra, lago, rio e ponte de madeira.
// Cada região passa os seus traçados em blocos do Tiled; 1 bloco de 32 px = 1,3 m e o meio do mapa fica em 0,0.
// d: { estradas: [[meia largura em metros, pontos]], terreiros: [[x, z em metros, a, b]], morros: [[x, z, raio, altura]], planos: [[x, z, a, b]],
//      serra: [alto, quinas], monte(x, z), rio: [[x, z, largura]], lago: [pontos], ponte: { x0, x1, z, l }, corre: [z do lago, z do rio], beira: [x0, x1, z0, z1], aguaDe: x em metros onde a água começa (8),
//      peixes: { x, z, a, b, regias }, grama: [r, g, b], terra: [r, g, b], orla: [r, g, b] do mato ralo em volta da terra, folhas: 0 a 1,
//      nivel(x, z, fora, serra): altura própria da região, malha: divisões do chão, nevasca: chão de neve, areia: chão de areia com mato só na beira da água, piso: textura de granito, ocre e mato, neve: altura da neve, semMato(x, z), coberto: sem céu (sem nuvem e sem pedrinhas na estrada), pedrinhas: cor }
window.criarTerreno = function (d) {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, caixa, cilindro, por, malha, corLin, suave, ruido } = O;
  const BLOCO = 1.3, LADO = 160, m = b => (b - 30) * BLOCO, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pontos = l => l.map(([x, z]) => [m(x), m(z)]), temAgua = !!(d.rio || d.lago), AGUA = d.aguaDe ?? 8, vec = c => 'vec3(' + c.map(v => v.toFixed(3)).join() + ')';

  const ESTRADAS = d.estradas.map(([l, p]) => [l, pontos(p)]);
  const segmento = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
  function dEstrada(x, z) { let d = 1e9; for (const [l, p] of ESTRADAS) for (let i = 1; i < p.length; i++) d = Math.min(d, segmento(x, z, p[i - 1], p[i])[0] - l); return d; }

  // ---------- água: uma tabela com a distância até a margem (positiva dentro d'água) serve ao chão, ao desenho e às paredes ----------
  const RIO = (d.rio || []).map(([x, z, l]) => [m(x), m(z), l * BLOCO * 1.18]), LAGO = pontos(d.lago || []);
  const NA = 320, PASSO = LADO / NA, tabela = new Float32Array((NA + 1) * (NA + 1));
  function dLago(x, z) { let d = 1e9, dentro = false; LAGO.forEach((b, i) => { const a = LAGO[(i + LAGO.length - 1) % LAGO.length]; d = Math.min(d, segmento(x, z, a, b)[0]); if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) dentro = !dentro; }); return dentro ? d : -d; }
  function calcularAgua() {
    if (!temAgua) { tabela.fill(-30); return; }
    const bruta = new Float32Array(tabela.length), n = NA + 1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * PASSO - LADO / 2, z = j * PASSO - LADO / 2; let d = -30;
      if (x > AGUA) { d = dLago(x, z); for (let k = 1; k < RIO.length; k++) { const a = RIO[k - 1], b = RIO[k]; if (z < a[1] - 14 || z > b[1] + 14) continue; const [q, t] = segmento(x, z, a, b); d = Math.max(d, a[2] + (b[2] - a[2]) * t - q); } }
      bruta[j * n + i] = d;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, p = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && i + a < n && j + b >= 0 && j + b < n) { s += bruta[(j + b) * n + i + a]; p++; } tabela[j * n + i] = s / p; } // arredonda as quinas do traçado
  }
  const molhada = (x, z) => { const u = Math.min(NA - .001, Math.max(0, (x + LADO / 2) / PASSO)), v = Math.min(NA - .001, Math.max(0, (z + LADO / 2) / PASSO)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (NA + 1) + i, q = k + NA + 1; return (tabela[k] * (1 - a) + tabela[k + 1] * a) * (1 - b) + (tabela[q] * (1 - a) + tabela[q + 1] * a) * b; };
  const FAIXA = [-4, 5]; // metros guardados na textura
  function texMargem() {
    const n = 512, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = molhada((i + .5) / n * LADO - LADO / 2, (j + .5) / n * LADO - LADO / 2), k = (j * n + i) * 4; d[k] = 255 * Math.min(1, Math.max(0, (v - FAIXA[0]) / (FAIXA[1] - FAIXA[0]))); d[k + 3] = 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  }
  const GLSL = `uniform sampler2D tMargem; float dentroRio(vec2 p){return texture2D(tMargem,p/${LADO.toFixed(1)}+.5).r*${(FAIXA[1] - FAIXA[0]).toFixed(1)}${FAIXA[0].toFixed(1)};}
    float gramaRio(vec2 p){return -dentroRio(p)-.95-.2*sin(p.y*.93+p.x*.5)-.15*sin(p.y*2.3+1.)-.08*sin(p.y*5.9+p.x*3.);}\n`;

  // ---------- ponte de madeira, sobre o rio na estrada da Capital ----------
  const PONTE = d.ponte, sobre = (x, z, f = 0) => !!PONTE && x > PONTE.x0 - f && x < PONTE.x1 + f && Math.abs(z - PONTE.z) < PONTE.l + f;
  const arco = x => .1 + .62 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - PONTE.x0) / (PONTE.x1 - PONTE.x0))));
  function ponte() {
    const { x0, x1, z, l } = PONTE, n = 18, L = x1 - x0, W = 0x8a5a32, E = 0x6b4326;
    for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * L / n, r = Math.atan((arco(x + .1) - arco(x - .1)) / .2); caixa('piso', x, arco(x) - .06 + rnd(-.012, .012), z, L / n - .03, .12, l * 2 + rnd(.1, .3), [W, 0x7d4f2b, 0x966539][i % 3], { rz: r, ry: rnd(-.02, .02) }); }
    for (const s of [1, -1]) {
      const Z = z + s * (l + .02), N = 4;
      for (let i = 0; i <= N; i++) { const x = x0 + L * i / N, y = arco(x), g = i % N ? .13 : .19; cilindro('piso', x, y + .25, Z, g, g * 1.1, i % N ? 1.7 : 1.9, E, 8); cilindro('piso', x, y + (i % N ? 1.12 : 1.22), Z, g * 1.25, g * 1.25, .1, 0x54331c, 8); if (i % N) cilindro('piso', x, -.7, Z, .16, .18, 1.6, 0x54331c, 8); }
      for (let i = 0; i < 12; i++) { const x = x0 + (i + .5) * L / 12, r = Math.atan((arco(x + .1) - arco(x - .1)) / .2); for (const h of [.42, .88]) caixa('piso', x, arco(x) + h, Z, L / 12 + .05, .13, .11, h > .5 ? W : E, { rz: r }); caixa('piso', x, arco(x) - .2, Z, L / 12 + .05, .24, .16, E, { rz: r }); }
      C.SOLIDOS.push([x0 - .1, Z - .12, x1 + .1, Z + .12]);
    }
  }

  // ---------- relevo ----------
  const MORROS = d.morros.map(([x, z, r, h]) => [m(x), m(z), r * BLOCO, h * 1.6]), PLANOS = d.planos.map(([x, z, a, b]) => [m(x), m(z), a * BLOCO, b * BLOCO]), [ALTO, QUINA] = d.serra || [19, 9];
  const N = d.malha || 128, CEL = LADO / N, alturas = new Float32Array((N + 1) * (N + 1));
  function relevo(x, z) {
    let h = 0; for (const [a, b, r, q] of MORROS) { const d = Math.hypot(x - a, z - b) / r; if (d < 1) h += q * (1 - d * d) * (1 - d * d); }
    h += .22 * (ruido((x + 80) / 160, (z + 80) / 160, 18, 18, 4) - .3);
    for (const [a, b, w, d] of PLANOS) h *= suave(.7, 1.25, Math.hypot((x - a) / w, (z - b) / d));
    const estrada = dEstrada(x, z), agua = -molhada(x, z);
    // montanhas: começam fora do mapa e deixam um vale aberto em cada estrada e no rio
    const fora = Math.max(Math.abs(x), z, -z + 3) - 43.5, serra = .55 * ruido((x + 80) / 160, (z + 80) / 160, 9, 9, 7) + .45 * (1 - Math.abs(2 * ruido((x + 80) / 160, (z + 80) / 160, 14, 14, 8) - 1)), quina = 1 - Math.abs(2 * ruido((x + 80) / 160 + .13 * serra, (z + 80) / 160, 34, 34, 11) - 1);
    if (d.nivel) return d.nivel(x, z, fora, ALTO * serra + QUINA * quina * quina, estrada);
    if (fora > 0) h += suave(0, 24, fora) * (2 + ALTO * serra + QUINA * quina * quina) * suave(1.5, 13, estrada) * suave(3, 14, agua) + suave(0, 5, fora) * 1.1 * suave(1, 5, estrada) * suave(2, 6, agua);
    if (d.monte) h = d.monte(x, z, h);
    return h * suave(.1, 3.4, estrada) * suave(1.6, 4.6, agua);
  }
  function calcularRelevo() { for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) alturas[j * (N + 1) + i] = relevo(i * CEL - LADO / 2, j * CEL - LADO / 2); }
  function chaoEm(x, z) { // a mesma divisão em triângulos da malha desenhada
    const u = Math.min(N - .001, Math.max(0, (x + LADO / 2) / CEL)), v = Math.min(N - .001, Math.max(0, (z + LADO / 2) / CEL)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * (N + 1) + i, a = alturas[k], b = alturas[k + 1], c = alturas[k + N + 1], d = alturas[k + N + 2];
    return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
  }
  const altura = (x, z) => sobre(x, z, .3) ? arco(x) : chaoEm(x, z);

  // ---------- pinturas ----------
  const texTerra = () => O.textura(512, (u, v) => {
    const a = ruido(u, v, 7, 7, 1), b = ruido(u, v, 26, 26, 2), c = ruido(u, v, 120, 120, 3); let p = 0; // terra batida com pedrinhas
    const N = 11, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y), h = (q, s) => O.hash((i + q + N) % N, (j + q + N) % N, s); if (h(0, 1) > .55) { const d = Math.hypot(x - i - .3 - .4 * h(0, 2), y - j - .3 - .4 * h(0, 3)), r = .06 + .1 * h(0, 4); p = suave(r, r * .7, d); }
    const w = .62 + .2 * a + .12 * b + .1 * c; return [w * .86 * (1 - p) + p * .72, w * .63 * (1 - p) + p * .64, w * .38 * (1 - p) + p * .52, p * .8 + b * .3 + c * .12];
  }, 3);
  const texLaje = () => O.textura(512, (u, v) => { // piso de granito rachado
    const N = 9, x = u * N + .5 * ruido(u, v, 14, 14, 21), y = v * N + .5 * ruido(u, v, 14, 14, 22), i = Math.floor(x), j = Math.floor(y), a = ruido(u, v, 90, 90, 23), b = ruido(u, v, 12, 12, 24); let p = 9, q = 9, k = 0;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = (i + a + N) % N, J = (j + b + N) % N, r = Math.hypot(i + a + .15 + .7 * O.hash(I, J, 5) - x, j + b + .15 + .7 * O.hash(I, J, 6) - y); if (r < p) { q = p; p = r; k = O.hash(I, J, 7); } else if (r < q) q = r; }
    const f = suave(.0, .07, q - p), w = (.5 + .1 * k + .16 * a + .16 * b) * (.74 + .26 * f); return [w * 1.02, w, w * .97, f * .5 + a * .25];
  }, 3);

  function criarChao(grupo) {
    const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), e = n / LADO, px = v => (v + LADO / 2) * e;
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
    for (const [a, b, x, z] of C.SOLIDOS) if (x - a < 14) for (let k = 0; k < 5; k++) { g.fillStyle = 'rgb(0,26,0)'; g.fillRect(px(a) - k * 1.5, px(b) - k * 1.5, (x - a) * e + k * 3, (z - b) * e + k * 3); }
    for (const [x, z, r] of C.REDONDOS) for (let k = 1; k < 5; k++) { g.fillStyle = 'rgb(0,30,0)'; g.beginPath(); g.arc(px(x), px(z), (r + k * .33) * e, 0, 7); g.fill(); } // sombra no pé das árvores
    g.globalCompositeOperation = 'lighten';
    for (let k = 7; k >= 0; k--) {
      g.strokeStyle = g.fillStyle = `rgb(${255 - k * 34},0,0)`; for (const [l, p] of ESTRADAS) { g.lineWidth = (l * 2 + (k - 3) * .3) * e; g.beginPath(); p.forEach(q => g.lineTo(px(q[0]), px(q[1]))); g.stroke(); }
      for (const [x, z, a, b] of d.terreiros) { g.beginPath(); g.ellipse(px(x), px(z), (a + (k - 3) * .15) * e, (b + (k - 3) * .15) * e, 0, 0, 7); g.fill(); }
    }
    const im = g.getImageData(0, 0, n, n), gr = O.TEX.grama(), tg = gr.map.image, li = v => ((v % tg.width) + tg.width) % tg.width | 0;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const q = v => (v / e - LADO / 2) * .043 * tg.width; im.data[(z * n + x) * 4 + 2] = Math.min(255, 510 * Math.pow(tg.data[(li(q(z)) * tg.width + li(q(x))) * 4 + 1] / 255, 2.2)); } // manchas largas do gramado
    g.globalCompositeOperation = 'copy'; g.putImageData(im, 0, 0); const mascara = new T.CanvasTexture(c); mascara.flipY = false;
    if (matchMedia('(pointer: coarse)').matches) gr.map.anisotropy = 1; // no celular, o filtro caro do gramado custava 1 ms por quadro
    const te = texTerra(), laje = d.piso && texLaje(), margem = Rio.margem, M = O.ajustar(new T.MeshStandardMaterial({ roughness: .95, map: gr.map, normalMap: te.normalMap, vertexColors: true }), { recorte: false });
    // cor do vértice: vermelho = quanto é pedra, verde = quanto é neve, azul = altura (para a pedra não esticar na encosta)
    const LARGO = p => `sin(${p}.x*.13+sin(${p}.y*.09)*2.)*sin(${p}.y*.11+sin(${p}.x*.08+1.)*2.)`;
    const pintura = perto => s => { // no leve, nuvem e manchas largas são contadas só nos cantos da malha, e a pedra só onde há pedra
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tTer: { value: te.map }, tMas: { value: mascara }, tMargem: { value: margem } }); if (d.piso) Object.assign(s.uniforms, { tPiso: { value: d.piso }, tLaje: { value: laje.map } });
      s.fragmentShader = 'uniform sampler2D tTer,tMas,tPiso,tLaje; float misto;\n' + O.NUVEM + GLSL + s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <map_fragment>', `
        float grama=${temAgua ? 'gramaRio(vUv); if(grama<0.) discard' : '3.'};
        vec3 g1=mapTexelToLinear(texture2D(map,vUv*.21)).rgb; ${d.piso ? 'vec4 tc=vec4(0.); vec3 te=vec3(0.);' : 'vec4 tc=texture2D(tTer,vUv*.27); vec3 te=mapTexelToLinear(tc).rgb;'}
        vec3 mk=texture2D(tMas,vUv/${LADO.toFixed(1)}+.5).rgb; float onda=mk.b*.5, borda=g1.g*3.2-.42;
        misto=smoothstep(.4,.62,mk.r+borda*.34);${d.piso ? ` vec3 ps=texture2D(tPiso,(vUv+${(39 + .325).toFixed(3)})/78.65).rgb; misto=1.-smoothstep(.38,.6,ps.b+borda*.3); float lajeado=smoothstep(.36,.62,ps.r+borda*.3), ocre=smoothstep(.2,.55,ps.g+borda*.4)*.8; if(misto>0.){ if(lajeado<1.||ocre>0.){ tc=texture2D(tTer,vUv*.27); te=mapTexelToLinear(tc).rgb; } if(lajeado>0.) te=mix(te,mapTexelToLinear(texture2D(tLaje,vUv*.12)).rgb*vec3(.6,.575,.55),lajeado); te=mix(te,vec3(.62,.27,.035)*(.35+tc.g*1.1),ocre); }` : ''}
        vec3 gm=g1*${vec(d.grama || [1.02, 1.3, .72])}*(.72+onda*3.6);${d.folhas ? ` gm=mix(gm,vec3(.2,.105,.04)*(.3+g1.g*5.),smoothstep(.045,.13,onda+borda*.05)*${d.folhas.toFixed(2)});` : ''} gm=mix(gm,${vec(d.orla || [.23, .17, .06])}*(.5+g1.g*4.),smoothstep(.12,.5,mk.r+borda*.2)*.55);
        ${perto ? `float largo=${LARGO('vUv')};` : 'float largo=vLargo;'} gm*=mix(vec3(.84,.94,.9),vec3(1.2,1.08,.84),largo*.5+.5); te*=1.+.16*largo+(onda-.2)*.35;
        ${d.nevasca ? 'gm=vec3(.86,.9,.96)*(.5+onda*1.5);' : ''}${d.areia ? 'float rug=sin(vUv.y*5.2+vUv.x*1.4+sin(vUv.x*.55+vUv.y*.2)*1.7+sin(vUv.x*1.7)*.5); gm=mix(vec3(.7,.43,.18)*(.72+onda*.9)*(1.+.1*rug),gm,smoothstep(2.3,1.,grama+borda*.6)*.9);' : ''} float duro=smoothstep(.3,.62,vColor.r+borda*.3); vec2 pe=vec2((vUv.x+vUv.y)*.7,vColor.b*30.); ${perto ? '' : 'if(duro>0.){ '}float veio=texture2D(map,pe*vec2(.035,.11)).g, fina=texture2D(map,pe*vec2(.16,.3)).g; vec3 ro=mix(vec3(.065,.06,.06),vec3(.2,.17,.14),smoothstep(.24,.36,veio+.12*sin(vColor.b*42.+vUv.x*.35)))*(.2+fina*2.6)*(.7+onda*1.2);${d.coberto ? ' ro*=vec3(.8,.74,1.2);' : ''}${d.nevasca ? ' ro*=vec3(.8,1.05,1.75);' : ''}${d.areia ? ' ro*=vec3(3.1,2.,1.15);' : ''} gm=mix(gm,ro,duro);${perto ? '' : ' }'} gm=mix(gm,vec3(.86,.9,.96)${d.nevasca ? '*(.5+onda*1.5)' : ''},smoothstep(.35,.65,vColor.g+borda*.25));
        ${d.piso ? 'misto*=1.-duro;' : ''}
        diffuseColor.rgb*=mix(gm,te*${d.terra ? vec(d.terra) + '*' : ''}(.95+onda*.7),misto)*(1.-.5*mk.g)*(.5+.5*smoothstep(0.,.3,grama))${d.coberto ? '' : perto ? '*nuvem(vUv)' : '*(1.-.3*smoothstep(.35,1.35,vNuvem))'};${d.piso ? ' misto*=1.-.9*smoothstep(.36,.62,ps.r+borda*.3);' : ''}`);
      if (!perto) {
        s.fragmentShader = 'varying float vNuvem,vLargo;\n' + s.fragmentShader;
        s.vertexShader = 'uniform float uTempo; varying float vNuvem,vLargo;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vec2 pn=vUv+vec2(.6,.25)*uTempo; vNuvem=sin(pn.x*.1+sin(pn.y*.07)*1.6)+sin(pn.y*.12+sin(pn.x*.06+1.3)*1.7)+.4*sin((pn.x+pn.y)*.31+2.); vLargo=${LARGO('vUv')};`);
      }
      if (perto) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vUv \)/g, 'texture2D( normalMap, vUv*.27 )').replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*max(misto,duro);'));
    };
    M.onBeforeCompile = pintura(true); M.customProgramCacheKey = () => 'chaoRegiao'; const leve = O.barato(M); leve.onBeforeCompile = pintura(false); leve.customProgramCacheKey = () => 'chaoRegiaoLeve';
    // em 64 pedaços, para a placa só desenhar os que a câmera vê
    const PARTES = 8, P = N / PARTES, no = new T.Vector3(), h = (i, j) => alturas[Math.min(N, Math.max(0, j)) * (N + 1) + Math.min(N, Math.max(0, i))];
    // onde o chão é liso, um quadrado grande faz o papel de até 64 pequenos
    const W = N + 1, dir = new Float32Array(W * W * 3), tinta = new Float32Array(W * W * 2), canto = new Uint8Array(W * W), blocos = [], DESVIO = [.04, .09, .09, .09, .06, .06], campo = (c, i, j) => { const k = j * W + i; return c === 0 ? alturas[k] : c < 4 ? dir[k * 3 + c - 1] : tinta[k * 2 + c - 4]; };
    for (let J = 0; J <= N; J++) for (let I = 0; I <= N; I++) { const k = J * W + I, y = h(I, J); no.set(h(I - 1, J) - h(I + 1, J), 2 * CEL, h(I, J - 1) - h(I, J + 1)).normalize(); no.toArray(dir, k * 3); tinta[k * 2] = suave(.8, .62, no.y) * Math.max(suave(d.coberto ? .6 : 2, d.coberto ? 2 : 4.5, y), suave(.6, 2, -y)); tinta[k * 2 + 1] = d.nevasca ? suave(.56, .74, no.y) : suave(d.neve || 15.5, (d.neve || 15.5) + 3.5, y + 2 * no.y); }
    const liso = (i, j, s) => DESVIO.every((e, c) => { const a = campo(c, i, j), b = campo(c, i + s, j), f = campo(c, i, j + s), g = campo(c, i + s, j + s); for (let v = 0; v <= s; v++) for (let t = 0; t <= s; t++) { const x = t / s, z = v / s; if (Math.abs(campo(c, i + t, j + v) - (x + z <= 1 ? a + (b - a) * x + (f - a) * z : g + (f - g) * (1 - x) + (b - g) * (1 - z))) > e) return false; } return true; });
    const repartir = (i, j, s) => { if (s > 1 && !liso(i, j, s)) { s /= 2; repartir(i, j, s); repartir(i + s, j, s); repartir(i, j + s, s); repartir(i + s, j + s, s); return; } blocos.push([i, j, s]); for (const [a, b] of [[0, 0], [s, 0], [0, s], [s, s]]) canto[(j + b) * W + i + a] = 1; };
    const MAIOR = P % 8 ? P % 4 ? 1 : 4 : 8; for (let j = 0; j < N; j += MAIOR) for (let i = 0; i < N; i += MAIOR) repartir(i, j, MAIOR);
    for (let a = 0; a < PARTES; a++) for (let b = 0; b < PARTES; b++) {
      const p = [], q = [], u = [], cor = [], ix = [];
      for (const [I, J, s] of blocos) if (I >= a * P && I < (a + 1) * P && J >= b * P && J < (b + 1) * P) {
        const k = (J - b * P) * (P + 1) + I - a * P, volta = []; // a beirada passa por todo canto de bloco vizinho: sem isso abriria fresta
        for (let t = 0; t < s; t++) if (canto[(J + t) * W + I]) volta.push(k + t * (P + 1)); for (let t = 0; t < s; t++) if (canto[(J + s) * W + I + t]) volta.push(k + s * (P + 1) + t); for (let t = s; t > 0; t--) if (canto[(J + t) * W + I + s]) volta.push(k + t * (P + 1) + s); for (let t = s; t > 0; t--) if (canto[J * W + I + t]) volta.push(k + t);
        if (volta.length === 4) ix.push(k, k + s * (P + 1), k + s, k + s, k + s * (P + 1), k + s * (P + 1) + s); else { const m = k + s / 2 * (P + 1) + s / 2; volta.forEach((v, n) => ix.push(m, v, volta[(n + 1) % volta.length])); }
      }
      for (let j = 0; j <= P; j++) for (let i = 0; i <= P; i++) {
        const I = a * P + i, J = b * P + j, x = I * CEL - LADO / 2, z = J * CEL - LADO / 2, y = h(I, J); no.set(h(I - 1, J) - h(I + 1, J), 2 * CEL, h(I, J - 1) - h(I, J + 1)).normalize();
        p.push(x, y, z); q.push(no.x, no.y, no.z); u.push(x, z); cor.push(suave(.8, .62, no.y) * Math.max(suave(d.coberto ? .6 : 2, d.coberto ? 2 : 4.5, y), suave(.6, 2, -y)), d.nevasca ? suave(.56, .74, no.y) : suave(d.neve || 15.5, (d.neve || 15.5) + 3.5, y + 2 * no.y), y / 30);
      }
      const o = new T.Mesh(malha(p, q, u, cor, ix), M); o.receiveShadow = true; o.renderOrder = 1; o.name = 'chao'; grupo.add(o);
    }
    O.MAT.chao = M; const cor = im.data;
    return (x, z) => { const i = (Math.floor(px(z)) * n + Math.floor(px(x))) * 4; return cor[i] > 70 || cor[i + 1] > 120 || molhada(x, z) > -1.6 || !!(d.semMato && d.semMato(x, z)); };
  }

  // pedrinhas soltas na beira das estradas: só enfeite, não param ninguém
  function beiras() {
    if (d.coberto) return; let k = 0; const h = s => O.hash(k, s, 31), cor = d.pedrinhas || [0x9b958a, 0x857f78, 0xaea697];
    for (const [l, p] of ESTRADAS) for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      for (let q = 0; q < L; q += 1.1) for (const s of [1, -1]) {
        k++; if (h(1) < .45) continue; const f = l + .05 + h(2) * .5, x = a[0] + (b[0] - a[0]) * q / L + nx * s * f, z = a[1] + (b[1] - a[1]) * q / L + nz * s * f;
        if (dEstrada(x, z) < 0 || molhada(x, z) > -1.2 || sobre(x, z, 1) || C.SOLIDOS.some(c => x > c[0] && x < c[2] && z > c[1] && z < c[3])) continue;
        const r = .06 + .13 * h(3) * h(4); por('ponte', new T.IcosahedronGeometry(r), TR(x, altura(x, z) + r * .3, z, h(5) * 6, h(6) - .5).multiply(new T.Matrix4().makeScale(1.3, .75, 1)), cor[k % 3]);
      }
    }
  }

  // ---------- leito, areia e água ----------
  const NIVEL = -.42, PERFIL = [[-1.9, -.02, 0xd8b878], [-1.1, -.09, 0xecd09a], [-.45, -.24, 0xe6c88e], [.05, NIVEL - .03, 0xb08f5c], [1.1, -.95, 0x6f9a86], [3, -1.25, 0x2f6f80]];
  function fundo(d) { let i = 1; while (i < PERFIL.length - 1 && d > PERFIL[i][0]) i++; const [a, ya, ca] = PERFIL[i - 1], [b, yb, cb] = PERFIL[i], t = Math.min(1, Math.max(0, (d - a) / (b - a))); return [ya + (yb - ya) * t, corLin(ca).clone().lerp(corLin(cb), t)]; }
  function placa(cel, cabe, vertice) { // malha só onde há água
    const n = Math.ceil(LADO / cel), id = new Map(), ix = [], v = (i, j) => { const k = j * (n + 1) + i; if (!id.has(k)) { id.set(k, id.size); vertice(i * cel - LADO / 2, j * cel - LADO / 2); } return id.get(k); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * cel - LADO / 2, z = j * cel - LADO / 2; if (x < AGUA || molhada(x + cel / 2, z + cel / 2) < cabe) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); ix.push(a, c, b, b, c, d); }
    return ix;
  }
  function leito(grupo) {
    const p = [], q = [], u = [], c = [], ix = placa(.625, -2.6, (x, z) => { const [y, cor] = fundo(molhada(x, z)), t = .93 + .1 * O.hash(x, z, 5); p.push(x, y, z); q.push(0, 1, 0); u.push(x * .3, z * .3); c.push(cor.r * t, cor.g * t, cor.b * t); });
    const g = malha(p, q, u, c, ix); g.computeVertexNormals(); const o = new T.Mesh(g, O.MAT.ponte); o.receiveShadow = true; o.name = 'leito'; grupo.add(o);
    // pedras e taboas na beira
    for (let i = 0, k = 0; i < 4000 && k < 90; i++) {
      const x = rnd(m(d.beira[0]), m(d.beira[1])), z = rnd(m(d.beira[2]), m(d.beira[3])), q = molhada(x, z); if (q < -.7 || q > .35 || sobre(x, z, .8)) continue; k++;
      if (k % 3) { const r = rnd(.14, .42); por('ponte', new T.DodecahedronGeometry(r), TR(x, fundo(q)[0] + r * .3, z, rnd(0, 6), rnd(-.3, .3)).multiply(new T.Matrix4().makeScale(1.25, .72, 1)), [0x9b958a, 0x857f78, 0xaea697][k % 3]); }
      else for (let t = 0; t < 8; t++) { const a = x + rnd(-.4, .4), b = z + rnd(-.4, .4), h = rnd(.7, 1.35); por('liso', new T.ConeGeometry(.045, h, 4), TR(a, NIVEL + h / 2, b, rnd(0, 6), rnd(-.16, .16)), [0x5f8a35, 0x7ba043, 0x4c7a34][t % 3]); if (t % 4 === 0) cilindro('liso', a, NIVEL + h * .95, b, .055, .055, .26, 0x7a4a28, 6); }
    }
  }
  function criarAgua(margem, tA) {
    const p = [], q = [], u = [], ix = placa(1.25, -1, (x, z) => { p.push(x, NIVEL, z); q.push(0, 1, 0); u.push(0, 0); }), mat = new T.MeshLambertMaterial({ transparent: true, depthWrite: false });
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tAgua: { value: tA }, tMargem: { value: margem } });
      s.vertexShader = 'varying vec2 vRio; varying vec3 vOlho;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRio=position.xz; vOlho=-mvPosition.xyz;');
      s.fragmentShader = 'uniform float uTempo; uniform sampler2D tAgua; varying vec2 vRio; varying vec3 vOlho;\n' + GLSL + s.fragmentShader.replace('#include <map_fragment>', `
        float t=uTempo*${calmo ? '.15' : '1.'}, beira=dentroRio(vRio); if(beira<-.12) discard;
        float corre=smoothstep(${m(d.corre[0]).toFixed(1)},${m(d.corre[1]).toFixed(1)},vRio.y); // o lago é parado; o rio desce para o sul
        vec2 f=vec2(vRio.y-t*mix(.12,.95,corre),vRio.x); float mole=texture2D(tAgua,f*.045+vec2(0.,t*.012)).g-.5;
        vec2 q=vec2(vRio.y-t*.95,vRio.x)+vec2(mole*1.6,sin(vRio.y*.7-t*.6)*.18+mole*1.1), k=vRio+mole*1.4;
        float r1=mix(texture2D(tAgua,k*.17+vec2(t*.013,t*.01)).r,texture2D(tAgua,q*vec2(.15,.22)+vec2(-t*.016,t*.022)).r,corre), r2=mix(texture2D(tAgua,k.yx*.21+vec2(-t*.012,.37+t*.014)).r,texture2D(tAgua,q.yx*vec2(.24,.17)+vec2(t*.026,.37-t*.018)).r,corre);
        float rede=min(r1,r2)*1.7+r1*.2, fundura=smoothstep(.1,4.2,beira+mole*1.6);
        vec3 cor=mix(vec3(.035,.4,.46),vec3(.004,.22,.36),smoothstep(0.,.55,fundura)); cor=mix(cor,vec3(.002,.12,.29),smoothstep(.5,1.,fundura));
        cor+=vec3(.03,.2,.22)*rede*(1.-.3*fundura);
        float risco=texture2D(tAgua,vec2(q.x*.04,q.y*.27+mole*.3)).r*smoothstep(.45,.75,texture2D(tAgua,f*vec2(.021,.05)+.31).g)*corre; cor=mix(cor,vec3(.3,.66,.7),smoothstep(.4,.85,risco)*.35);
        float vai=.3+.15*sin(t*1.25+vRio.y*.55+vRio.x*.3)+mole*.6, esp=(1.-smoothstep(.03,.14,abs(beira-vai)))*smoothstep(.25,.6,r1+mole+.4); esp=max(esp,1.-smoothstep(.02,.18+mole*.2,beira));
        cor=mix(cor,vec3(.8,.87,.87),clamp(esp,0.,1.));
        cor*=vec3(.62,.74,.8); float cima=max(0.,dot(normalize(vOlho),(viewMatrix*vec4(0.,1.,0.,0.)).xyz)), espelho=pow(1.-cima,2.5);
        #ifdef USE_FOG
          cor=mix(cor,fogColor*1.15,espelho*.38*(1.-esp)); cor*=mix(.5,1.,smoothstep(.02,.2,fogColor.g));
        #endif
        cor+=vec3(1.1,1.05,.9)*pow(clamp(r1*r2*1.7,0.,1.),3.)*(.18+espelho);
        diffuseColor.rgb=cor; diffuseColor.a=max(clamp(esp,0.,1.)*.95,mix(.62,.95,smoothstep(0.,1.4,beira)));`);
    };
    const a = new T.Mesh(malha(p, q, u, null, ix), mat); a.name = 'agua'; a.receiveShadow = true; a.renderOrder = 1; return a;
  }

  // ---------- peixes e vitórias-régias no lago ----------
  const peixes = [], P = d.peixes || {}, CX = m(P.x), CZ = m(P.z); let regias;
  const lamb = (cor, o) => new T.MeshLambertMaterial(Object.assign({ color: new T.Color(cor).convertSRGBToLinear() }, o));
  function criarVida(grupo, geo) {
    const cores = [lamb(0x0d4a63, { transparent: true, opacity: .7 }), lamb(0xf08a3c, { transparent: true, opacity: .85 })];
    for (let i = 0; i < 8; i++) { const o = new T.Mesh(geo, cores[i % 3 ? 0 : 1]); o.renderOrder = 2; o.scale.set(.85, .3, .8); peixes.push({ o, a: rnd(0, 6), r: rnd(.35, .95), v: rnd(.08, .16) * (i % 2 ? 1 : -1) }); grupo.add(o); }
    regias = new T.Group(); const folha = lamb(0x4f9a45, { side: T.DoubleSide }), flor = lamb(0xf6a6cf), gf = new T.CircleGeometry(1, 16, .35, 5.6).rotateX(-Math.PI / 2), gl = new T.ConeGeometry(.13, .2, 6, 1, true).rotateX(Math.PI);
    for (const [bx, bz] of P.regias) { const x = m(bx), z = m(bz), r = rnd(.3, .55), o = new T.Mesh(gf, folha); if (molhada(x, z) < .4) continue; o.scale.set(r, 1, r); o.position.set(x, NIVEL + .035, z); o.rotation.y = rnd(0, 6); o.userData.f = rnd(0, 6); regias.add(o); if (r > .42) { const b = new T.Mesh(gl, flor); b.position.y = .1; b.scale.set(1 / r, 1, 1 / r); o.add(b); } }
    grupo.add(regias);
  }
  function mover(dt, t, heroi) {
    if (!regias) return;
    const perto = Math.hypot(heroi.x - CX, heroi.z - CZ) < 45; regias.visible = perto; for (const p of peixes) p.o.visible = perto; if (!perto) return;
    const w = calmo ? .15 : 1; regias.children.forEach(o => { o.position.y = NIVEL + .035 + .012 * w * Math.sin(t * 1.4 + o.userData.f); });
    for (const p of peixes) { p.a += p.v * dt * w; const x = CX + Math.cos(p.a) * P.a * p.r, z = CZ + Math.sin(p.a) * P.b * p.r; p.o.position.set(x, NIVEL + .015, z); p.o.rotation.y = Math.atan2(-Math.cos(p.a) * P.b * p.v, -Math.sin(p.a) * P.a * p.v) + .22 * w * Math.sin(t * 7 + p.a * 9); }
  }

  const { texAgua, geoPeixe } = window.Rio;
  const Rio = window.Rio = {
    altura, chaoEm, molhado: (x, z, folga = 0) => molhada(x, z) > -folga && !sobre(x, z), mover,
    criar(grupo) { if (!temAgua) return; leito(grupo); grupo.add(criarAgua(Rio.margem, texAgua())); if (d.peixes) criarVida(grupo, geoPeixe()); }
  };
  return window.Terreno = { BLOCO, LADO, m, molhada, dEstrada, altura, criarChao, beiras, ponte, calcular() { calcularAgua(); calcularRelevo(); Rio.margem = texMargem(); } };
};
