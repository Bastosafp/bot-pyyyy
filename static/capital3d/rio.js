// O rio na frente da muralha e a ponte de pedra que leva à Pradaria Inicial. Desenho tirado do mapa atual da Capital.
(() => {
  'use strict';
  const O = window.Oficina, C = window.Cidade, { T, rnd, TR, caixa, cilindro, por, malha, corLin } = O;
  const S = Math.sin, PI = Math.PI, NIVEL = -.42, LARGO = 108, VEL = matchMedia('(prefers-reduced-motion: reduce)').matches ? .15 : .95;
  // o traçado do rio existe duas vezes, aqui e na placa de vídeo: mudou um, mude o outro
  const eixo = x => 61 + 2.6 * (1 - Math.cos(x * .085)) + .9 * S(x * .21), meia = x => 5.1 + .55 * S(x * .31 + 1) + .3 * S(x * .83);
  const GLSL = `float eixoRio(float x){return 61.+2.6*(1.-cos(x*.085))+.9*sin(x*.21);} float meiaRio(float x){return 5.1+.55*sin(x*.31+1.)+.3*sin(x*.83);}
    float gramaRio(vec2 p){return abs(p.y-eixoRio(p.x))-meiaRio(p.x)-.95-.24*sin(p.x*.93+p.y*.5)-.17*sin(p.x*2.3+1.)-.08*sin(p.x*5.9+p.y*3.);}\n`; // menor que zero: a grama acabou e começa a margem

  // ---------- ponte ----------
  const Z0 = 51.5, Z1 = 70.5, LADO = 1.95, PILARES = [58.85, 63.15], CLARA = 0xe4dbc8, OURO = 0xd9ab4a, AZUL = 0x2c5cc0;
  const alturaPonte = z => z < Z0 || z > Z1 ? 0 : .08 + 1.1 * (1 - Math.cos((z - Z0) / (Z1 - Z0) * 2 * PI)) / 2, queda = z => -Math.atan((alturaPonte(Math.min(Z1, z + .1)) - alturaPonte(Math.max(Z0, z - .1))) / .2);
  const altura = (x, z) => Math.abs(x) < LADO + .3 ? alturaPonte(z) : 0;
  const molhado = (x, z, folga = 0) => Math.abs(z - eixo(x)) < meia(x) + folga && !(Math.abs(x) < LADO && z > Z0 && z < Z1);

  function ponte() {
    const vaos = [[56.7, .95], [61, 1.35], [65.3, .95]], R = 1.65, PE = -.7, f = new T.Shape(); f.moveTo(Z0, -1.6);
    for (const [c, r] of vaos) { f.lineTo(c - R, -1.6); f.lineTo(c - R, PE); f.absellipse(c, PE, R, r, PI, 0, true); f.lineTo(c + R, -1.6); }
    f.lineTo(Z1, -1.6); for (let i = 0; i <= 24; i++) { const z = Z1 - (Z1 - Z0) * i / 24; f.lineTo(z, Math.max(-.05, alturaPonte(z) - .12)); }
    const g = new T.ExtrudeGeometry(f, { depth: LADO * 2 + .3, bevelEnabled: false, curveSegments: 9 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .42, uv.getY(i) * .42);
    por('arco', g, TR(LADO + .15, 0, 0, -PI / 2), 0xd8cdb8);
    for (const s of [1, -1]) {
      const X = s * (LADO + .17);
      for (const [c, r] of vaos) for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * PI; caixa('ponte', X, PE + S(a) * (r + .13), c + Math.cos(a) * (R + .13), .12, .3, .54, i === 4 ? 0xf3ecdc : i % 2 ? CLARA : 0xd3c8b3, { rx: Math.atan2(Math.cos(a) / R, S(a) / r) }); }
      for (const z of PILARES) { cilindro('arco', s * (LADO + .3), -.5, z, .46, .6, 1.7, 0xd8cdb8, 8); cilindro('ponte', s * (LADO + .3), .43, z, .08, .54, .2, CLARA, 8); }
    }
    // piso de lajes largas, em fiadas desencontradas
    for (let i = 0, z = Z0 - .3; z < Z1 + .3; i++, z += .8) { const y = alturaPonte(Math.min(Z1, Math.max(Z0, z + .4))), cortes = i % 2 ? [-1.8, -.62, .58, 1.8] : [-1.8, -1.1, .02, 1.12, 1.8]; for (let k = 1; k < cortes.length; k++) { const a = cortes[k - 1], b = cortes[k], t = .84 + rnd(0, .16), c = new T.Color(CLARA).multiplyScalar(t); caixa('ponte', (a + b) / 2, y - .08 + rnd(-.008, .008), z + .4, b - a - .035, .16, .772, c.getHex(), { rx: queda(z + .4) }); } }
    // guarda-corpo: pilares com joia azul no engaste dourado, como na arte do jogo
    const N = 6, passo = (Z1 - Z0) / N;
    for (const s of [1, -1]) for (let i = 0; i <= N; i++) {
      const x = s * LADO, z = Z0 + passo * i, y = alturaPonte(z), p = i % N ? 1 : 1.35, w = .4 * p, h = 1.02 * p;
      caixa('ponte', x, y + h / 2 - .1, z, w, h + .2, w, CLARA); caixa('ponte', x, y + .1, z, w + .14, .2, w + .14, 0xd3c8b3); caixa('ponte', x, y + h + .05, z, w + .16, .12, w + .16, 0xf3ecdc); caixa('joia', x, y + h - .12, z, w + .05, .07, w + .05, OURO);
      cilindro('joia', x, y + h + .15, z, .1 * p, .16 * p, .1, OURO, 8); por('joia', new T.OctahedronGeometry(.17 * p), TR(x, y + h + .32 * p, z), AZUL);
      if (i === N) continue;
      for (let k = 0; k < 2; k++) { const m = z + passo * (k + .5) / 2, a = alturaPonte(m), rx = queda(m); caixa('ponte', x, a + .8, m, .26, .13, passo / 2 + .03, 0xf3ecdc, { rx }); caixa('ponte', x, a + .07, m, .28, .16, passo / 2 + .03, 0xd3c8b3, { rx }); }
      for (let k = 1; k < 7; k++) { const b = z + passo * k / 7; cilindro('ponte', x, alturaPonte(b) + .44, b, .055, .085, .62, CLARA, 6); }
    }
    C.SOLIDOS.push([LADO - .2, Z0 - .3, LADO + .25, Z1 + .3], [-LADO - .25, Z0 - .3, -LADO + .2, Z1 + .3]);
    margens();
    for (let z = Z1 + .7; z < 79; z += .8) for (let x = -1.6; x < 1.7; x += .8) if (rnd() < 1.25 - (z - Z1) * .08) caixa('ponte', x + rnd(-.06, .06), .02, z, rnd(.6, .76), .07, rnd(.6, .76), 0xc4b99f, { ry: rnd(-.08, .08) });
    const { arvore, arbusto } = C; arvore(-7, 49.3, 1.15, C.LILAS); arvore(7, 49.3, 1.15, C.LILAS); arvore(-28, 50.6, 1.4); arvore(26, 49.8, 1.4); arvore(-11, 74, 1.1); arvore(12, 74.5, 1.2, C.LILAS);
    for (let x = -56; x < 58; x += 3.2) if (Math.abs(x) > 5) arbusto(x, eixo(x) + meia(x) + rnd(3, 4.6), rnd(1, 1.4));
  }

  // leito e areia: uma fita que acompanha o rio e desce da grama até o fundo
  function margens() {
    const perfil = [[1.75, -.03, 0xd8b878], [1.1, -.09, 0xecd09a], [.45, -.24, 0xe6c88e], [-.05, NIVEL - .03, 0xb08f5c], [-1.3, -.95, 0x6f9a86], [null, -1.25, 0x2f6f80]], corte = [...perfil.map(p => [-1, ...p]), ...perfil.slice(0, 5).reverse().map(p => [1, ...p])];
    const p = [], n = [], u = [], c = [], ix = [], M = corte.length; let l = 0;
    for (let x = -LARGO; x <= LARGO; x += 1.2, l++) corte.forEach(([s, d, y, cor], k) => {
      const z = eixo(x) + (d === null ? 0 : s * (meia(x) + d)), q = corLin(cor), t = .92 + .12 * O.hash(l, k, 5); p.push(x, y, z); n.push(0, 1, 0); u.push(x * .3, z * .3); c.push(q.r * t, q.g * t, q.b * t);
      if (l && k) { const a = l * M + k, b = a - M; ix.push(b - 1, a, a - 1, b - 1, b, a); }
    });
    const g = malha(p, n, u, c, ix); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) throw new Error('Margem do rio virada para baixo'); por('ponte', g);
    const perto = (x, d, s) => [x, eixo(x) + s * (meia(x) + d)];
    for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, [x, z] = perto(rnd(-50, 50), rnd(-.5, .7), s); if (Math.abs(x) < 3.1) continue; const r = rnd(.14, .5); por('ponte', new T.DodecahedronGeometry(r), TR(x, NIVEL + r * .25, z, rnd(0, 6), rnd(-.3, .3)).multiply(new T.Matrix4().makeScale(1.25, .72, 1)), [0x9b958a, 0x857f78, 0xaea697][i % 3]); }
    for (const [x, d, s, r] of [[-3, .1, -1, .62], [3.1, .3, -1, .5], [-3.2, .2, 1, .55], [3.3, 0, 1, .7]]) { const [a, b] = perto(x, d, s); por('ponte', new T.DodecahedronGeometry(r), TR(a, NIVEL + .1, b, x), 0x958e83); }
    // taboas em tufos na beira
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x0 = i < 8 ? (i % 4 < 2 ? 1 : -1) * rnd(4, 10) : rnd(-46, 46); if (Math.abs(x0) < 3.6) continue; for (let k = 0; k < 9; k++) { const [x, z] = perto(x0 + rnd(-.45, .45), rnd(-.35, .2), s), h = rnd(.8, 1.5), a = rnd(-.16, .16); por('liso', new T.ConeGeometry(.045, h, 4), TR(x, NIVEL + h / 2, z, rnd(0, 6), a), [0x5f8a35, 0x7ba043, 0x4c7a34][k % 3]); if (k % 3 === 0) cilindro('liso', x, NIVEL + h * .95, z, .055, .055, .26, 0x7a4a28, 6); } }
  }

  // ---------- água ----------
  // R: rede de luz como a do fundo de uma piscina; G: manchas suaves. Emenda dos quatro lados.
  function texAgua() {
    const n = 256, d = new Uint8Array(n * n * 4), pts = Array.from({ length: 34 }, () => [rnd(), rnd()]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let a = 9, b = 9; const u = i / n, v = j / n; for (const [x, y] of pts) { const dx = Math.abs(x - u), dy = Math.abs(y - v), q = Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy)); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
      const k = (j * n + i) * 4, U = u * 2 * PI, V = v * 2 * PI; d[k] = 255 * Math.pow(Math.max(0, 1 - (b - a) * 13), 1.6); d[k + 1] = 255 * (.5 + .2 * S(U * 2 + 1.7 * S(V)) + .17 * S(V * 3 + 1.3 * S(U * 2)) + .13 * S(U * 5 + V * 4)); d[k + 3] = 255;
    }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function criarAgua() {
    const p = [], n = [], u = [], ix = []; let l = 0; for (let x = -LARGO; x <= LARGO; x += 1.2, l++) for (const s of [-1, 1]) { p.push(x, NIVEL, eixo(x) + s * (meia(x) + .12)); n.push(0, 1, 0); u.push(0, 0); if (l && s > 0) { const a = l * 2; ix.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); } }
    const m = new T.MeshLambertMaterial({ transparent: true, depthWrite: false }), tA = texAgua();
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tAgua: { value: tA } });
      s.vertexShader = 'varying vec2 vRio; varying vec3 vOlho;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRio=position.xz; vOlho=-mvPosition.xyz;');
      s.fragmentShader = 'uniform float uTempo; uniform sampler2D tAgua; varying vec2 vRio; varying vec3 vOlho;\n' + GLSL + s.fragmentShader.replace('#include <map_fragment>', `
        float t=uTempo*${(VEL / .95).toFixed(3)}, d=vRio.y-eixoRio(vRio.x), beira=meiaRio(vRio.x)-abs(d);
        vec2 f=vec2(vRio.x-t*.95,d); float mole=texture2D(tAgua,f*.045+vec2(0.,t*.012)).g-.5;
        vec2 q=f+vec2(mole*1.6,sin(f.x*.7+t*.8)*.18+mole*1.1);
        float r1=texture2D(tAgua,q*vec2(.15,.22)+vec2(-t*.016,t*.022)).r, r2=texture2D(tAgua,q.yx*vec2(.24,.17)+vec2(t*.026,.37-t*.018)).r;
        float rede=min(r1,r2)*1.7+r1*.2, fundura=smoothstep(.1,3.4,beira+mole*1.6);
        vec3 cor=mix(vec3(.12,.55,.5),vec3(.012,.31,.44),smoothstep(0.,.55,fundura)); cor=mix(cor,vec3(.005,.16,.33),smoothstep(.5,1.,fundura));
        cor+=vec3(.06,.3,.29)*rede*(1.-.3*fundura);
        // riscos claros compridos, no sentido da correnteza
        float risco=texture2D(tAgua,vec2(q.x*.04-t*.02,q.y*.27+mole*.3)).r*smoothstep(.45,.75,texture2D(tAgua,f*vec2(.021,.05)+.31).g); cor=mix(cor,vec3(.5,.82,.84),smoothstep(.4,.85,risco)*.38);
        // espuma que lambe a margem
        float vai=.42+.2*sin(t*1.25+vRio.x*.55)+mole*.9, esp=(1.-smoothstep(.03,.15,abs(beira-vai)))*smoothstep(.25,.6,r1+mole+.45); esp=max(esp,1.-smoothstep(.02,.2+mole*.2,beira));
        // a correnteza bate nos pilares da ponte e deixa um rastro
        for(int i=0;i<2;i++){ vec2 b=vRio-vec2(0.,i==0?${PILARES[0].toFixed(2)}:${PILARES[1].toFixed(2)}); float bate=length(vec2((abs(b.x)-2.25)*1.,b.y))-.66-.07*sin(t*3.+b.y*5.); esp=max(esp,(1.-smoothstep(.02,.17,abs(bate)))*.95);
          float atras=b.x-2.5, leque=.42+atras*.13; if(atras>0.&&atras<8.){ float beiras=1.-smoothstep(.05,.3,abs(abs(b.y+sin(atras*1.5-t*2.4)*.1)-leque)); esp=max(esp,beiras*smoothstep(8.,1.,atras)*smoothstep(.2,.7,r1+mole*.8+.35)); } }
        cor=mix(cor,vec3(.8,.87,.87),clamp(esp,0.,1.));
        float cima=max(0.,dot(normalize(vOlho),(viewMatrix*vec4(0.,1.,0.,0.)).xyz)), espelho=pow(1.-cima,2.5);
        #ifdef USE_FOG
          cor=mix(cor,fogColor*1.15,espelho*.38*(1.-esp)); cor*=mix(.5,1.,smoothstep(.02,.2,fogColor.g)); // de noite a água escurece junto
        #endif
        // faíscas de sol: aparecem só onde as duas redes se cruzam
        cor+=vec3(1.1,1.05,.9)*pow(clamp(r1*r2*1.7,0.,1.),3.)*(.3+espelho);
        diffuseColor.rgb=cor; diffuseColor.a=max(clamp(esp,0.,1.)*.95,mix(.5,.94,smoothstep(0.,1.8,beira)));`);
    };
    const a = new T.Mesh(malha(p, n, u, null, ix), m); a.name = 'agua'; a.receiveShadow = true; a.renderOrder = 1; return a;
  }

  // ---------- vida: pétalas descendo, vitórias-régias, peixes ----------
  const PETALAS = 46, peixes = []; let petalas, regias, salto;
  const lamb = (cor, o) => new T.MeshLambertMaterial(Object.assign({ color: new T.Color(cor).convertSRGBToLinear() }, o));
  function geoPeixe() { // corpo e cauda em uma peça só, nadando para +x
    const p = [.42, 0, 0, .12, 0, .12, -.3, 0, .03, -.3, 0, -.03, .12, 0, -.12, .1, .09, 0, .1, -.08, 0, -.52, 0, .15, -.44, 0, 0, -.52, 0, -.15], ix = [0, 5, 1, 1, 5, 2, 2, 5, 3, 3, 5, 4, 4, 5, 0, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 0, 6, 2, 3, 8, 2, 8, 7, 3, 9, 8];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  function criarVida(grupo) {
    petalas = new T.InstancedMesh(new T.CircleGeometry(.1, 5).rotateX(-PI / 2).scale(1.35, 1, .8), lamb(0xffffff, { side: T.DoubleSide }), PETALAS);
    // a descida das pétalas é calculada na placa de vídeo: reenviar as posições a cada quadro travava o desenho
    const solta = new T.InstancedBufferAttribute(new Float32Array(PETALAS * 4), 4), id = new T.Matrix4(); petalas.geometry.setAttribute('solta', solta); petalas.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, NIVEL, 63), 37);
    petalas.material.onBeforeCompile = s => { s.uniforms.uTempo = O.U.tempo; s.vertexShader = 'uniform float uTempo; attribute vec4 solta;\n' + GLSL + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float px=mod(solta.x+34.+uTempo*solta.w*${VEL.toFixed(3)},68.)-34., gi=solta.z+uTempo*.25*(mod(floor(solta.z*50.),2.)*2.-1.), cg=cos(gi), sg=sin(gi);
      transformed.y+=transformed.x*.08*sin(uTempo*1.6+solta.z*2.)-transformed.z*.08*sin(uTempo*1.9+solta.z); transformed.xz=vec2(cg*transformed.x+sg*transformed.z,cg*transformed.z-sg*transformed.x);
      transformed+=vec3(px,${(NIVEL + .045).toFixed(3)},eixoRio(px)+solta.y*meiaRio(px)+.16*sin(uTempo*.7+solta.z));`); };
    for (let i = 0; i < PETALAS; i++) { solta.setXYZW(i, rnd(-34, 34), rnd(-.86, .86), rnd(0, 6), rnd(.8, 1.05)); petalas.setMatrixAt(i, id); petalas.setColorAt(i, new T.Color([0xb58af0, 0xd9a8f5, 0x8f63d6, 0xf2c4e8][i % 4]).convertSRGBToLinear()); }
    regias = new T.Group(); const folha = lamb(0x4f9a45, { side: T.DoubleSide }), flor = lamb(0xf6a6cf), gf = new T.CircleGeometry(1, 16, .35, 5.6).rotateX(-PI / 2), gl = new T.ConeGeometry(.13, .2, 6, 1, true).rotateX(PI);
    for (const [x, d, s, r] of [[-5.2, 1, -1, .46], [-6, .7, -1, .34], [-5.7, 1.6, -1, .3], [5.6, 1.1, 1, .44], [6.5, .8, 1, .36], [-8.4, 1, 1, .42], [-9.1, .7, 1, .3], [9.4, .9, -1, .45], [10.2, 1.2, -1, .32]]) { const o = new T.Mesh(gf, folha); o.scale.set(r, 1, r); o.position.set(x, NIVEL + .035, eixo(x) + s * (meia(x) - d)); o.rotation.y = rnd(0, 6); o.receiveShadow = true; o.userData = { f: rnd(0, 6), x: o.position.x }; regias.add(o); if (r > .41) { const b = new T.Mesh(gl, flor); b.position.y = .1; b.scale.set(1 / r, 1, 1 / r); o.add(b); } }
    const g = geoPeixe(), cores = [lamb(0x0d4a63, { transparent: true, opacity: .7 }), lamb(0xf08a3c, { transparent: true, opacity: .85 })];
    for (let i = 0; i < 9; i++) { const o = new T.Mesh(g, cores[i % 3 ? 0 : 1]); o.renderOrder = 2; o.scale.set(.85, .3, .8); peixes.push({ o, x: rnd(-15, 15), d: rnd(-.65, .65), v: rnd(.35, .8) * (i % 2 ? 1 : -1), f: rnd(0, 6) }); grupo.add(o); }
    const prata = new T.Mesh(g, lamb(0xf2a25c)), anel = () => { const o = new T.Mesh(new T.RingGeometry(.82, 1, 28).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); o.position.y = NIVEL + .03; o.renderOrder = 2; grupo.add(o); return o; };
    prata.scale.setScalar(.85); prata.visible = false; salto = { o: prata, t: -1.5, aneis: [anel(), anel()], x: 4, z: 60, l: 1 }; grupo.add(petalas, regias, prata);
  }
  const DURA = .95;
  function mover(dt, t, perto) {
    petalas.visible = Math.abs(perto.z - 61) < 40; if (!petalas.visible) return; // longe do rio nada disso aparece na tela
    regias.children.forEach(o => { const f = o.userData.f; o.position.y = NIVEL + .035 + .012 * S(t * 1.4 + f); o.position.x = o.userData.x + .06 * S(t * .6 + f); o.rotation.z = .03 * S(t * 1.1 + f); });
    for (const p of peixes) { p.x += p.v * dt * VEL; if (Math.abs(p.x) > 16) { p.x = -Math.sign(p.v) * 16; p.d = rnd(-.65, .65); } const z = x => eixo(x) + p.d * meia(x) + .5 * S(x * .8 + p.f), r = Math.atan2(-(z(p.x + .1) - z(p.x)), .1); p.o.position.set(p.x, NIVEL + .015, z(p.x)); p.o.rotation.y = (p.v > 0 ? r : r + PI) + .22 * S(t * 7 + p.f); }
    // um peixe pula de tempos em tempos, perto da ponte, e abre anéis na água na saída e na queda
    const s = salto; s.t += dt * (VEL < .5 ? 0 : 1); if (s.t > 6.5) { s.t = 0; s.l = rnd() < .5 ? 1 : -1; s.x = s.l * rnd(3.6, 7.5); s.z = eixo(s.x) + rnd(-2.2, 2.2); }
    const k = s.t / DURA, voa = k >= 0 && k <= 1; s.o.visible = voa; if (voa) { s.o.position.set(s.x + s.l * k * 1.7, NIVEL + 1.15 * 4 * k * (1 - k) - .06, s.z); s.o.rotation.set(0, s.l > 0 ? 0 : PI, (1 - 2 * k) * 1.05); }
    s.aneis.forEach((a, i) => { const q = (s.t - i * DURA) / 1.6, v = q >= 0 && q < 1; a.visible = v; if (v) { a.position.x = s.x + s.l * 1.7 * i; a.position.z = s.z; a.scale.setScalar(.15 + q * 1.15); a.material.opacity = .7 * (1 - q); } });
  }
  window.Rio = { GLSL, texAgua, geoPeixe, ponte, criar: grupo => { grupo.add(criarAgua()); criarVida(grupo); }, mover, altura, molhado, agua: () => petalas.parent.children.filter(o => o.name === 'agua')[0], saltar: () => { salto.t = 99; } };
})();
