// Paredões das regiões de pedra: lê o relevo tirado do desenho do mapa (tools/gerar_relevo_*.py) e ergue as colunas de basalto.
window.criarRochedo = function (D) {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, por, malha, corLin, suave, ruido, MAT } = O, N = 120, CASA = .65, S = Math.sin, K = Math.cos, { texAgua } = window.Rio, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, m = b => (b - 30) * 1.3;

  // ---------- dados ----------
  const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), metros = t => { const b = bytes(t), r = new Float32Array(N * N); for (let i = 0; i < r.length; i++) r[i] = (b[i * 2] + b[i * 2 + 1] * 256) / 1000 - 8; return r; };
  const ALTO = metros(D.alto), COLUNA = metros(D.coluna), PISO = bytes(D.piso);
  const casa = (x, z) => Math.min(N - 1, Math.max(0, Math.floor((z + 39) / CASA))) * N + Math.min(N - 1, Math.max(0, Math.floor((x + 39) / CASA))), dentroMapa = (x, z) => Math.abs(x) < 39 && Math.abs(z) < 39;
  const marca = (x, z) => PISO[casa(x, z) * 4 + 3], mato = (x, z) => PISO[casa(x, z) * 4 + 2] / 255;
  const alto = (x, z) => { const u = Math.min(N - 1.001, Math.max(0, (x + 39) / CASA - .5)), v = Math.min(N - 1.001, Math.max(0, (z + 39) / CASA - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (ALTO[k] * (1 - a) + ALTO[k + 1] * a) * (1 - b) + (ALTO[k + N] * (1 - a) + ALTO[k + N + 1] * a) * b; };
  const lisa = PISO.slice(); for (let i = 3; i < lisa.length; i += 4) lisa[i] = 255;
  const piso = new T.DataTexture(lisa, N, N, T.RGBAFormat); piso.magFilter = piso.minFilter = T.LinearFilter; piso.needsUpdate = true;

  function pintura() {
    const b = O.textura(512, (u, v) => { // face de basalto: planos quebrados, lascas e frestas na vertical
      const a = ruido(u, v, 10, 5, 31), c = ruido(u, v, 20, 10, 32), g = ruido(u, v, 110, 70, 33), l = Math.floor((a * .7 + c * .3) * 7) / 7, r = ruido(u, v, 22, 12, 34), f = suave(.2, .36, r), w = (.42 + .62 * l + .14 * c + .16 * g) * (.87 + .13 * f); return [w * 1.01, w, w * 1.02, l * 1.1 + c * .25 + f * .3 + g * .12];
    }, 4);
    MAT.basalto = O.ajustar(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .92 }, b)));
  }

  // ---------- basalto: colunas de seis lados encostadas; cada face só desce até a vizinha ----------
  function basalto({ cinzas = [0x7c7c82, 0x6c6d74, 0x89888c, 0x626369], neve = 99, margem = 0 } = {}) { // neve: altura em que o topo fica branco; margem: metros de rocha para fora do mapa
    const L = 39 + margem;
    const R = .5, PX = R * Math.sqrt(3), PZ = R * 1.5, nx = Math.ceil(2 * L / PX) + 1, nz = Math.ceil(2 * L / PZ) + 1, topo = new Float32Array(nx * nz).fill(-99), pos = (i, j) => [-L + (i + (j & 1) * .5) * PX, -L + j * PZ];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = pos(i, j); if (Math.abs(x) >= L || Math.abs(z) >= L || !(marca(x, z) & 1)) continue; const grupo = O.hash(i >> 1, j >> 1, 41); topo[j * nx + i] = COLUNA[casa(x, z)] + ((marca(x, z) & 4) ? rnd(-.12, .12) : (grupo - .35) * .9 + rnd(-.12, .2)); }
    const tons = cinzas.map(corLin), NEVE = corLin(0xeef4ff), OCRE = corLin(0xc47a1c), LIMO = corLin(0x6f9440), cor = new T.Color(), lotes = {};
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const y = topo[j * nx + i]; if (y < -90) continue; const [x, z] = pos(i, j), k = casa(x, z), lava = MAT.lava && PISO[k * 4 + 1] > 128, lote = (lava ? 'l' : 'p') + (Math.floor((x + L) / 20) + Math.floor((z + L) / 20) * 9), Q = lotes[lote] || (lotes[lote] = { p: [], n: [], u: [], c: [], i: [] });
      const base = tons[Math.floor(rnd(0, 4))], veio = lava ? 0 : suave(.18, .5, PISO[k * 4 + 1] / 255 + rnd(-.08, .08)), verde = y > neve + 1 ? 0 : Math.min(.85, mato(x, z) * 1.6) * (rnd() < .75 ? 1 : 0), r = R * 1.02, q = r * .8, chanfro = .09, uv = rnd(0, 5), b0 = Q.p.length / 3, impar = j & 1;
      const branco = y > neve && rnd() < suave(0, 3, y - neve) * .85 ? 1 : 0, pinta = (l, o, g, topo = 0) => { cor.copy(base).lerp(OCRE, o * .85).lerp(branco ? NEVE : LIMO, branco ? topo : g); Q.c.push(cor.r * l, cor.g * l, cor.b * l); };
      let v = b0; const viz = [[i + impar, j + 1], [i + 1, j], [i + impar, j - 1], [i + impar - 1, j - 1], [i - 1, j], [i + impar - 1, j + 1]]; // na ordem das faces, a partir do sul
      for (let f = 0; f < 6; f++) {
        const a0 = f * 1.0472, a1 = a0 + 1.0472, am = a0 + .5236, [vi, vj] = viz[f], t = vi >= 0 && vj >= 0 && vi < nx && vj < nz ? topo[vj * nx + vi] : -99, fundo = Math.max(t - .25, Math.min(alto(x + S(am) * .9, z + K(am) * .9), ALTO[k]) - .7);
        Q.p.push(x + S(a0) * q, y, z + K(a0) * q, x + S(a1) * q, y, z + K(a1) * q, x + S(a0) * r, y - chanfro, z + K(a0) * r, x + S(a1) * r, y - chanfro, z + K(a1) * r); for (const n of [0, 0, 1, 1]) Q.n.push(S(am) * .7, .72, K(am) * .7); Q.u.push(uv, y, uv + .3, y, uv, y - .2, uv + .3, y - .2); pinta(1.25, veio * .4, verde, 1); pinta(1.25, veio * .4, verde, 1); pinta(1.12, veio, verde * .6, .8); pinta(1.12, veio, verde * .6, .8); Q.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4;
        if (fundo < y - chanfro) { const h = y - fundo, e = .6 - Math.min(.38, h * .1); Q.p.push(x + S(a0) * r, y - chanfro, z + K(a0) * r, x + S(a1) * r, y - chanfro, z + K(a1) * r, x + S(a0) * r, fundo, z + K(a0) * r, x + S(a1) * r, fundo, z + K(a1) * r); for (let n = 0; n < 4; n++) Q.n.push(S(am), 0, K(am)); const U = uv + f * .27; Q.u.push(U, y * .3, U + .24, y * .3, U, fundo * .3, U + .24, fundo * .3); pinta(.72, veio, verde * .25); pinta(.72, veio, verde * .25); pinta(e, veio, 0); pinta(e, veio, 0); Q.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4; }
      }
      Q.p.push(x, y + .02, z); Q.n.push(0, 1, 0); Q.u.push(uv, y); pinta(1.2, veio * .3, verde, 1); const c = v++;
      for (let f = 0; f < 6; f++) { Q.p.push(x + S(f * 1.0472) * q, y, z + K(f * 1.0472) * q); Q.n.push(0, 1, 0); Q.u.push(uv + S(f * 1.0472) * .3, y + K(f * 1.0472) * .3); pinta(1.15, veio * .3, verde, 1); } for (let f = 0; f < 6; f++) Q.i.push(c, c + 1 + f, c + 1 + (f + 1) % 6); v += 6;
    }
    // cada lote fica centrado no próprio quarteirão, para a placa pular o que a câmera não vê
    for (const [nome, L] of Object.entries(lotes)) { let a = 0, b = 0; const n = L.p.length / 3; for (let i = 0; i < n; i++) { a += L.p[i * 3] / n; b += L.p[i * 3 + 2] / n; } for (let i = 0; i < n; i++) { L.p[i * 3] -= a; L.p[i * 3 + 2] -= b; } por(nome[0] === 'l' ? 'lava' : 'basalto', malha(L.p, L.n, L.u, L.c, L.i), TR(a, 0, b)); }
  }

  // ---------- rios: uma fita que desce em degraus; onde cai, vira cachoeira ----------
  // cursos: [x, z, altura, meia largura] em blocos. lava: em vez de água, corre pedra derretida. Devolve o pé de cada cachoeira: [x, y, z, meia largura]
  function rios(grupo, cursos, { corre = 1, tom = [1, 1, 1], lava = false } = {}) {
    const QUEDAS = [], p = [], n = [], u = [], c = [], ix = [], L = 8;
    for (const curso of cursos) {
      const eixo = new T.CatmullRomCurve3(curso.map(([x, z]) => new T.Vector3(m(x), 0, m(z))), false, 'centripetal'), nos = curso.length - 1, q = nos * 8; let anda = 0, antes = null, caindo = 0;
      for (let i = 0; i <= q; i++) {
        const t = i / q, k = Math.min(nos - 1, Math.floor(t * nos)), f = t * nos - k, e = curso[k], g = curso[k + 1], o = eixo.getPoint(t), d = eixo.getTangent(t), y = (e[2] + (g[2] - e[2]) * f) * 1.3, l = (e[3] + (g[3] - e[3]) * f) * 1.3 + .45, passo = antes ? Math.hypot(o.x - antes.x, o.z - antes.z, y - antes.y) : 0;
        const cai = Math.min(1, Math.max(0, ((e[2] - g[2]) / Math.hypot(g[0] - e[0], g[1] - e[1]) - .22) * 4)); anda += passo;
        if (caindo > .5 && cai < .5) QUEDAS.push([o.x, y, o.z, l]); caindo = cai; antes = { x: o.x, y, z: o.z };
        for (let j = 0; j <= L; j++) { const s = j / L * 2 - 1; p.push(o.x - d.z * s * l, y + cai * .12 * (1 - s * s), o.z + d.x * s * l); n.push(0, 1, 0); u.push(s * l, anda); c.push(cai, (1 - Math.abs(s)) * l / 20, 0); if (i && j) { const b = i * (L + 1) + j + (p.base || 0); ix.push(b - L - 2, b - L - 1, b - 1, b - 1, b - L - 1, b); } }
      }
      p.base = p.length / 3;
    }
    const mat = new T[lava ? 'MeshBasicMaterial' : 'MeshLambertMaterial']({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: true }), tA = texAgua();
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo: O.U.tempo, tAgua: { value: tA } }); s.vertexShader = 'varying vec2 vRio;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRio=uv;');
      s.fragmentShader = 'uniform float uTempo; uniform sampler2D tAgua; varying vec2 vRio;\n' + s.fragmentShader.replace('#include <color_fragment>', `
        float t=uTempo*${((calmo ? .15 : 1) * corre).toFixed(2)}, cai=vColor.r, borda=vColor.g*20.; vec2 q=vec2(vRio.x,vRio.y-t*1.1);
        float a=texture2D(tAgua,q*vec2(.2,.15)).r, b=texture2D(tAgua,q.yx*vec2(.21,.17)+vec2(.3,t*.02)).r, fio=texture2D(tAgua,vec2(vRio.x*.42,(vRio.y-t*4.2)*.045)).r, fino=texture2D(tAgua,vec2(vRio.x*.9+.3,(vRio.y-t*5.5)*.07)).r;
${lava ? `
        float f1=texture2D(tAgua,q*vec2(.13,.1)).r, f2=texture2D(tAgua,q.yx*vec2(.31,.27)+.4).r, veia=smoothstep(.3,.62,f1*.75+f2*.45), meio=smoothstep(.1,1.1,borda);
        vec3 cor=mix(vec3(.16,.012,.004),vec3(.95,.13,.008),smoothstep(0.,.55,veia*(.35+meio))); cor=mix(cor,vec3(1.05,.34,.03),smoothstep(.62,1.05,veia*(.4+.6*meio))); cor=mix(cor,mix(vec3(.95,.16,.01),vec3(1.05,.42,.04),smoothstep(.25,.7,fio)),smoothstep(.15,.7,cai));
        diffuseColor=vec4(cor,smoothstep(0.,.06,borda));` : `
        float rede=min(a,b)*1.7+a*.2, beira=1.-smoothstep(.06,.6,borda-(a-.4)*.45);
        vec3 cor=mix(vec3(.004,.2,.42),vec3(.03,.36,.52),rede)+vec3(.05,.2,.22)*rede; cor=mix(cor,vec3(.75,.85,.88),beira*.75);
        vec3 queda=mix(vec3(.12,.42,.62),vec3(.92,.97,1.),smoothstep(.12,.62,fio*.8+fino*.7)); cor=mix(cor,queda,smoothstep(.15,.7,cai));
        diffuseColor.rgb=cor*mix(.42,.7,cai)*vec3(${tom.map(v => v.toFixed(2))}); diffuseColor.a=mix(.93,.96,cai)*smoothstep(0.,.1,borda);`}`);
    };
    const o = new T.Mesh(malha(p, n, u, c, ix), mat); o.name = 'agua'; o.receiveShadow = true; o.renderOrder = 1; grupo.add(o); return QUEDAS;
  }

  return { rios, alto, casa, dentroMapa, marca, mato, piso, pintura, basalto, ALTO, COLUNA };
};
