// A cidade: como se constrói uma casa e onde cada uma fica.
// Disposição tirada de static/regions/capital_eldora.tmj (1 unidade = 1 bloco de 32 px, praça em 0,0), com ruas mais largas.
(function () {
  'use strict';
  const O = window.Oficina, { T, rnd, TR, dentro, mundo, caixa, cilindro, bola, viga, por, malha, folhagem, corLin } = O;
  const SOLIDOS = [], REDONDOS = [], PORTAS = [], FUMACA = [], LAMPADAS = [];
  const VERDES = [0x5f8a35, 0x4c7a2c, 0x76993d, 0x3f6b2a], LILAS = [0xa98ae0, 0x9474d4, 0xc3a6ee, 0x8560c4], FLORES = [0xe85d75, 0xf6c945, 0xf4f0e8, 0xd96bd0];
  const PEDRA = 0xc9bda6;

  // ---------- telhado de duas águas: fiadas de telha em degrau, cumeeira cedida pelo tempo ----------
  function telhado(cx, y, cz, w, d, eixo, sobe, cor, o = {}) {
    const mat = o.telha || 'telha', beira = o.beira ?? .55, L = (eixo === 'x' ? w : d), S = (eixo === 'x' ? d : w), LT = L + beira * 1.5, meia = S / 2 + beira;
    dentro(TR(cx, y, cz, eixo === 'x' ? 0 : Math.PI / 2), () => {
      const R = sobe * meia / (S / 2), comp = Math.hypot(meia, R), ang = Math.atan2(R, meia), fi = Math.max(3, Math.round(comp / .36)), nx = Math.max(2, Math.ceil(LT / 1.1));
      const cede = (u, t) => -Math.sin(Math.PI * u) * Math.min(.22, LT * .014) * (1 - .4 * t) + (O.hash(Math.round(u * nx), cx + cz) - .5) * .05;
      for (const lado of [1, -1]) {
        const p = [], n = [], uv = [], c = [], ix = [], ny = Math.cos(ang), nz = Math.sin(ang) * lado;
        const pt = (u, t, h) => p.push((u - .5) * LT, sobe - R * t + .14 + cede(u, t) + ny * h, lado * meia * t + nz * h);
        for (let f = 0; f < fi; f++) for (let i = 0; i < nx; i++) {
          const u0 = i / nx, u1 = (i + 1) / nx, t0 = f / fi, t1 = (f + 1) / fi, b = p.length / 3, l = rnd(.84, 1.1), musgo = rnd() < .05 + .1 * t1 ? .8 : 1;
          pt(u0, t0, 0); pt(u1, t0, 0); pt(u1, t1, .075); pt(u0, t1, .075); pt(u0, t1, .075); pt(u1, t1, .075); pt(u1, t1, -.03); pt(u0, t1, -.03);
          for (let k = 0; k < 4; k++) n.push(0, ny, nz); for (let k = 0; k < 4; k++) n.push(0, -.35, lado);
          const a0 = u0 * LT / 1.9, a1 = u1 * LT / 1.9; uv.push(a0, f / 6, a1, f / 6, a1, (f + 1) / 6, a0, (f + 1) / 6, a0, 0, a1, 0, a1, .05, a0, .05);
          for (let k = 0; k < 8; k++) { const s = l * (k > 3 ? .5 : 1); c.push(s * musgo, s, s * musgo * .98); }
          const Q = lado > 0 ? [0, 3, 2, 0, 2, 1, 4, 7, 6, 4, 6, 5] : [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]; Q.forEach(q => ix.push(b + q));
        }
        por(mat, malha(p, n, uv, c, ix), null, cor);
        caixa('madeira', 0, sobe - R / 2 - .12, lado * meia / 2, LT - .1, .1, comp - .06, 0x6b4a30, { rx: lado * ang });
        for (let x = -LT / 2 + .3; x < LT / 2; x += 1.25) caixa('madeira', x, sobe - R + .06, lado * (meia - .2), .12, .16, .5, 0x5a3d27, { rx: lado * ang });
        for (const e of [1, -1]) caixa('madeira', e * (LT / 2 + .02), sobe - R / 2 + .08, lado * meia / 2, .1, .3, comp + .08, o.viga ?? 0x5a3d27, { rx: lado * ang });
      }
      for (let x = -LT / 2 + .2; x < LT / 2; x += .42) caixa(mat, x, sobe + .2 + cede(x / LT + .5, 0), 0, .4, .2, .3, cor, { rz: .07 });
      // empenas
      for (const e of [1, -1]) dentro(TR(e * L / 2, 0, 0, e * Math.PI / 2), () => {
        const h = sobe - .05, s = S / 2 - .02;
        por(o.parede || 'reboco', malha([-s, 0, 0, s, 0, 0, 0, h, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, S * .28, 0, S * .14, h * .28], null, [0, 1, 2]), null, o.corParede ?? 0xe9dcc0);
        if (o.viga && !o.parede && S > 2.5) {
          viga(-s, .08, s, .08, .05, .18, o.viga); viga(0, 0, 0, h - .2, .05, .16, o.viga);
          viga(-s * .55, .1, 0, h * .55, .04, .13, o.viga); viga(s * .55, .1, 0, h * .55, .04, .13, o.viga);
          if (sobe > 2.4) janela(0, h * .2, .7, .8, {});
        }
      });
    });
  }

  function janela(x, y, w, h, o) {
    const m = o.viga ?? 0x5a3d27, acesa = rnd() < .8;
    dentro(TR(x, y, 0), () => {
      caixa(acesa ? 'vidro' : 'vidroEscuro', 0, h / 2, .03, w, h, .05, acesa ? 0x6f7f86 : 0x39464f, { vista: true });
      for (const s of [1, -1]) { caixa('madeira', s * (w / 2 + .05), h / 2, .08, .13, h + .24, .17, m, { encostada: true }); caixa('madeira', 0, h / 2 + s * (h / 2 + .05), .08, w + .14, .13, .17, m, { encostada: true }); }
      caixa('madeira', 0, h / 2, .075, .05, h, .05, m, { vista: true }); for (const k of [.34, .67]) caixa('madeira', 0, h * k, .075, w, .04, .05, m, { vista: true });
      caixa('pedra', 0, -.13, .14, w + .42, .11, .32, PEDRA);
      if (o.folhas) for (const s of [1, -1]) {
        const a = rnd(.05, .4);
        dentro(TR(s * (w / 2 + .12), h / 2, .14, -s * a), () => {
          caixa('tabua', s * w * .26, 0, 0, w * .5, h + .12, .06, o.folhas); for (const k of [-.3, .3]) caixa('madeira', s * w * .26, h * k, .045, w * .44, .09, .04, o.folhas, { vista: true });
        });
      }
      if (o.flores && rnd() < .7) {
        caixa('madeira', 0, -.2, .34, w + .1, .22, .26, 0x6b4a30);
        folhagem(9, .4, v => v.set(rnd(-w / 2, w / 2), rnd(-.06, .16), .36 + rnd(-.1, .12)), [0, -.3, .2, .4], VERDES);
        const f = FLORES[Math.floor(rnd(0, 4))]; for (let i = 0; i < 9; i++) bola('liso', rnd(-w / 2, w / 2), rnd(0, .2), .42 + rnd(-.08, .12), .055, f);
      }
    });
  }

  // fundo de um vão aberto: aceso no meio e escuro nas beiras, para parecer fundo
  function vao(x, y, z, w, h, cor) {
    const p = [], n = [], u = [], c = [], ix = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = i / 3 * 2 - 1, b = j / 3 * 2 - 1, l = (Math.abs(a) > .9 || j === 3) ? .13 : j ? 1 : .5; p.push(a * w / 2, b * h / 2, 0); n.push(0, 0, 1); u.push(0, 0); c.push(l, l, l); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const k = j * 4 + i; ix.push(k, k + 1, k + 5, k, k + 5, k + 4); }
    por('interior', malha(p, n, u, c, ix), TR(x, y, z), cor);
  }
  // estandarte de duas pontas com barra dourada e o emblema da casa
  function estandarte(x, y, z, w, h, cor, k) {
    const pano = (q, d, m, c) => { const a = w / 2 + q, t = h / 2, b = -h / 2 - q; por(m, malha([-a, t, 0, a, t, 0, a, b, 0, 0, b + w * .42, 0, -a, b, 0], Array(5).fill([0, 0, 1]).flat(), [0, 1, 1, 1, 1, 0, .5, .2, 0, 0], null, [0, 3, 1, 1, 3, 2, 0, 4, 3]), TR(x, y, z + d), c); };
    caixa('metal', x, y + h / 2, z, w + .34, .08, .08, 0xd9ab4a); for (const s of [1, -1]) bola('metal', x + s * (w / 2 + .19), y + h / 2, z, .09, 0xd9ab4a);
    pano(.05, 0, 'liso', 0xe0b24e); pano(-.03, .025, 'liso', cor); /* liso, e não pano: some na frente do herói */ if (k) por(window.Placas.brasao(k), new T.CircleGeometry(w * .36, 20), TR(x, y + h * .12, z + .06));
  }
  function porta(x, o) {
    const w = o.larg ?? 1.15, h = o.altp ?? 2.15;
    dentro(TR(x, 0, 0), () => {
      vao(0, h / 2, .05, w, h, 0x9a6634);
      for (const s of [1, -1]) caixa('pedra', s * (w / 2 + .14), h / 2, .1, .3, h, .34, PEDRA);
      caixa('pedra', 0, h + .14, .1, w + .72, .32, .4, PEDRA); caixa('pedra', 0, h + .2, .16, .3, .46, .42, 0xb3a68d);
      for (let i = 0; i < 3; i++) caixa('pedra', 0, -.1 - i * .2, .3 + i * .3, w + .7 + i * .3, .2, .6 + i * .3 - .2, PEDRA);
      const p = mundo(-w / 2 + .02, 0, .1), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(matrizAtual()));
      PORTAS.push({ p, q, w: w - .04, h, cor: o.corPorta ?? 0x7d4f2c, centro: mundo(0, 0, 1) });
      if (o.toldo) toldo(0, h + 1.05, w + 2, 1.5, o.toldo); else telhado(0, h + .45, .5, w + .7, 1, 'z', .62, o.corTelha, { beira: .22, viga: 0x5a3d27, parede: 'madeira', corParede: 0x8a6442, telha: o.telha });
      lanterna(w / 2 + .62, h - .25, .32);
    });
  }
  const matrizAtual = () => { const a = mundo(0, 0, 0), x = mundo(1, 0, 0).sub(a), y = mundo(0, 1, 0).sub(a), z = mundo(0, 0, 1).sub(a); return new T.Matrix4().makeBasis(x, y, z); };
  function lanterna(x, y, z) {
    caixa('metal', x, y + .3, z - .16, .05, .05, .34, 0x2b2724); caixa('lanterna', x, y, z, .2, .28, .2, 0xffd9a0);
    caixa('metal', x, y + .18, z, .28, .07, .28, 0x2b2724); caixa('metal', x, y - .17, z, .25, .06, .25, 0x2b2724);
    LAMPADAS.push(mundo(x, y, z + .2));
  }
  function toldo(x, y, w, prof, [a, b]) {
    const n = Math.round(w / .38);
    for (let i = 0; i < n; i++) { const px = x - w / 2 + (i + .5) * w / n; caixa('pano', px, y - .32, prof / 2, w / n, .04, prof, i % 2 ? a : b, { rx: .42 }); caixa('pano', px, y - .74, prof * .955, w / n, .24, .03, i % 2 ? a : b); }
  }

  // uma parede: vigas, vãos, janelas e porta; desenhada de frente e encaixada em qualquer lado
  function fachada(L, h, o, terreo, porAqui) {
    const n = Math.max(1, Math.round(L / 2.25)), vao = L / n, vp = porAqui ? Math.max(0, Math.min(n - 1, Math.floor((o.porta + L / 2) / vao))) : -1;
    if (o.viga) {
      viga(-L / 2 - .06, .1, L / 2 + .06, .1, .05, .22, o.viga); viga(-L / 2 - .06, h - .1, L / 2 + .06, h - .1, .05, .22, o.viga);
      for (let i = 0; i <= n; i++) caixa('madeira', -L / 2 + i * vao, h / 2, .05, i % n ? .17 : .26, h, i % n ? .13 : .18, o.viga, { encostada: true });
    } else for (const s of [1, -1]) for (let y = .2, k = 0; y < h; y += .42, k++) caixa('pedra', s * (L / 2 - (k % 2 ? .12 : .2)), y, .03, k % 2 ? .34 : .5, .38, .14, PEDRA);
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + (i + .5) * vao;
      if (i === vp) { porta(x, o); continue; }
      if (o.oficina && terreo && porAqui) { o.oficina(x, vao, h); continue; }
      const jw = Math.min(1, vao * .42), jh = h * .46;
      if (rnd() < .86) janela(x, h * .34, jw, jh, { folhas: o.folhas, viga: o.viga, flores: terreo || rnd() < .5 });
      if (o.viga) { const e = vao / 2 - .1; if ((i + (terreo ? 0 : 1)) % 2) viga(x - e, h * .5, x - e * .35, .15, .035, .13, o.viga); else viga(x + e, h * .5, x + e * .35, .15, .035, .13, o.viga); }
    }
  }

  function volume(o) {
    const { cx = 0, cz = 0, w, d, andares = 2 } = o; let y = .6;
    caixa('pedra', cx, .3, cz, w + .34, .6, d + .34, 0xb5a88f, { ao: .55 });
    for (let a = 0; a < andares; a++) {
      const b = a && o.balanco !== 0 ? .24 : 0, fw = w + b * 2, fd = d + b * 2, h = a ? 2.45 : 2.8, tp = a ? (o.alta || 'reboco') : (o.baixa || 'reboco'), cor = a ? o.corAlta ?? o.cor : o.cor;
      caixa(tp, cx, y + h / 2, cz, fw, h, fd, cor, { ao: a ? .86 : .62 });
      if (b) for (let x = -fw / 2 + .25; x < fw / 2; x += .8) for (const s of [1, -1]) caixa('madeira', cx + x, y - .02, cz + s * (d / 2 + .16), .18, .2, .5, o.viga ?? 0x5a3d27);
      const F = Object.assign({}, o, { viga: tp === 'reboco' ? o.viga : 0 });
      [[cx, cz + fd / 2, 0, fw], [cx + fw / 2, cz, Math.PI / 2, fd], [cx, cz - fd / 2, Math.PI, fw], [cx - fw / 2, cz, -Math.PI / 2, fd]].forEach(([x, z, r, L], i) =>
        dentro(TR(x, y, z, r), () => fachada(L, h, F, !a, !a && !i && o.porta != null)));
      y += h;
    }
    const b = andares > 1 && o.balanco !== 0 ? .48 : 0;
    telhado(cx, y, cz, w + b, d + b, o.eixo || 'x', o.sobe ?? 3, o.corTelha, { viga: o.viga || 0x5a3d27, corParede: o.corAlta ?? o.cor, beira: o.beira, parede: o.empena, telha: o.telha });
    return y;
  }

  function agua(o, x, z) { const S = (o.eixo || 'x') === 'x' ? o.d : o.w, k = (o.eixo || 'x') === 'x' ? z : x; return (o.sobe ?? 3) * (1 - Math.abs(k) / (S / 2)); } // altura do telhado num ponto
  function trapeira(o, y, x) {
    const z = o.d * .27, base = y + agua(o, 0, z);
    dentro(TR((o.cx || 0) + x, base - .35, (o.cz || 0) + z), () => {
      caixa('reboco', 0, .75, -.3, 1.35, 1.5, 1.9, o.corAlta ?? o.cor); dentro(TR(0, .45, .65), () => janela(0, .02, .7, .85, { viga: o.viga }));
      telhado(0, 1.5, -.55, 1.35, 2.4, 'z', .8, o.corTelha, { beira: .2, viga: o.viga || 0x5a3d27, corParede: o.corAlta ?? o.cor });
    });
  }
  function chamine(x, y, z, h, cor = 0xa8947c) {
    caixa('tijolo', x, y + h / 2, z, .95, h, .8, cor); caixa('pedra', x, y + h, z, 1.2, .2, 1.05, PEDRA); caixa('pedra', x, y + h - .5, z, 1.06, .12, .92, PEDRA);
    for (const s of [.24, -.24]) cilindro('tijolo', x + s, y + h + .3, z, .13, .17, .5, 0xa65a3c); FUMACA.push(mundo(x, y + h + .6, z));
  }
  function torre(x, z, r, h, cor, corT, o = {}) {
    dentro(TR(x, 0, z), () => {
      const cil = (m, y, a, b, hh, c, ao) => { const g = new T.CylinderGeometry(a, b, hh, 16, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 2.6, uv.getY(i) * hh * .42); por(m, g, TR(0, y, 0), c, ao); };
      cil('pedra', .5, r + .2, r + .3, 1, 0xb5a88f, .6); cil('pedra', h / 2, r, r + .06, h, cor); cil('pedra', h - .1, r + .3, r, .5, cor); cil('pedra', h + .3, r + .3, r + .3, .4, cor);
      const H = o.cone ?? r * 2.6, ff = Math.round(H / .5);
      for (let i = 0; i < ff; i++) { const t0 = i / ff, t1 = (i + 1) / ff, R = r + .42, g = new T.CylinderGeometry(R * t0 + .02, R * t1 + .07, H / ff + .04, 16, 1, true), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 3, (1 - uv.getY(k)) / 6 + i / 6); por('telha', g, TR(0, h + .5 + H - (i + .5) * H / ff, 0), corT); }
      cilindro('metal', 0, h + .9 + H, 0, .03, .06, 1, 0xd9ab4a); bola('metal', 0, h + .6 + H, 0, .17, 0xd9ab4a);
      for (let y = 2; y < h - 1; y += 2.6) dentro(TR(0, y, r - .02), () => janela(0, 0, .5, 1, {}));
    });
  }

  function casa(x, frente, o) {
    dentro(TR(x, 0, frente - o.d / 2, rnd(-.018, .018)), () => {
      const y = volume(o); (o.alas || []).forEach(a => volume(Object.assign({}, o, { porta: null, oficina: null, toldo: null }, a)));
      (o.trapeiras || []).forEach(t => trapeira(o, y, t));
      (o.chamines || []).forEach(([a, b]) => { const s = agua(o, a, b); chamine(a, y + s - .7, b, (o.sobe ?? 3) - s + 1.9); });
      if (o.hera) for (const s of o.hera) folhagem(46, .62, v => v.set(s * (o.w / 2 - Math.abs(rnd(0, 1) * rnd(0, 1.7))), .2 + Math.pow(rnd(), 1.5) * 4.6, o.d / 2 + .3 + rnd(0, .1)), [s * o.w / 2, 1, o.d / 2 - 1.4, 1.8], VERDES);
      if (o.extra) o.extra(o, y);
      SOLIDOS.push([x - o.w / 2 - .35, frente - o.d - .35, x + o.w / 2 + .35, frente + .35]);
      (o.alas || []).forEach(a => SOLIDOS.push([x + a.cx - a.w / 2 - .3, frente - o.d / 2 + a.cz - a.d / 2 - .3, x + a.cx + a.w / 2 + .3, frente - o.d / 2 + a.cz + a.d / 2 + .3]));
    });
  }
  function placa(x, y, z, cor, desenho) {
    caixa('metal', x, y + .55, z, .06, .06, 1.1, 0x2b2724); caixa('madeira', x, y, z + .2, .1, .75, .85, cor); caixa('metal', x, y + .43, z + .2, .04, .15, .5, 0x2b2724);
    if (desenho) for (const s of [.07, -.07]) desenho(x + s, y, z + .2);
  }

  // ---------- mobília da rua ----------
  function arvore(x, z, s = 1, cores = VERDES) {
    dentro(TR(x, 0, z, rnd(0, 6)), () => {
      cilindro('madeira', 0, 1.3 * s, 0, .2 * s, .42 * s, 2.7 * s, 0x7a5a40, 9, { ao: .6 });
      for (let i = 0; i < 5; i++) { const a = i * 1.26; caixa('madeira', Math.sin(a) * .35 * s, .12, Math.cos(a) * .35 * s, .16 * s, .2, .8 * s, 0x6d503a, { ry: a, rx: .28 }); }
      const nos = [[0, 4.1, 0, 1.5]]; for (let i = 0; i < 6; i++) { const a = i * 1.047 + rnd(-.3, .3), r = rnd(1.1, 1.55); nos.push([Math.sin(a) * r, rnd(3, 4), Math.cos(a) * r, rnd(.9, 1.25)]); viga3(0, 2.1 * s, 0, Math.sin(a) * r * s, 3.4 * s, Math.cos(a) * r * s, .11 * s); }
      folhagem(210, 1.15 * s, v => { const n = nos[Math.floor(rnd(0, nos.length))], a = rnd(0, 6.283), b = Math.acos(rnd(-1, 1)), r = n[3] * Math.pow(rnd(), .33); v.set((n[0] + Math.sin(b) * Math.cos(a) * r) * s, (n[1] + Math.cos(b) * r * .85) * s, (n[2] + Math.sin(b) * Math.sin(a) * r) * s); }, [0, 3.2 * s, 0, 2.5 * s], cores);
    });
    REDONDOS.push([x, z, .55 * s]);
  }
  function viga3(x1, y1, z1, x2, y2, z2, r) {
    const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), d = b.clone().sub(a), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
    por('madeira', new T.CylinderGeometry(r * .6, r, d.length(), 6), new T.Matrix4().compose(a.add(b).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)), 0x7a5a40);
  }
  const arbusto = (x, z, s = 1, cores = VERDES) => dentro(TR(x, 0, z), () => folhagem(26, .7 * s, v => { const a = rnd(0, 6.283), r = Math.sqrt(rnd()) * .6 * s; v.set(Math.cos(a) * r, rnd(.1, .8) * s, Math.sin(a) * r); }, [0, 0, 0, .9 * s], cores));
  function poste(x, z) {
    cilindro('pedra', x, .2, z, .22, .3, .4, PEDRA, 8); cilindro('metal', x, 1.8, z, .055, .085, 3, 0x2b2b30, 8); caixa('metal', x, 3.3, z, .5, .06, .06, 0x2b2b30);
    caixa('lanterna', x, 3.62, z, .3, .44, .3, 0xffd9a0); por('metal', new T.ConeGeometry(.34, .3, 4), TR(x, 4, z, .785), 0x2b2b30); bola('metal', x, 4.2, z, .06, 0xd9ab4a);
    LAMPADAS.push(new T.Vector3(x, 3.6, z)); REDONDOS.push([x, z, .3]);
    por('poca', new T.PlaneGeometry(8, 8), TR(x, .07, z, 0, -Math.PI / 2));
  }
  const bloquear = (x, z, r) => { const p = mundo(x, 0, z); REDONDOS.push([p.x, p.z, r]); }; // na frente de uma loja, x e z são medidos a partir dela
  const barril = (x, z, y = 0) => { cilindro('tabua', x, y + .25, z, .36, .29, .5, 0x9a6b3f, 12); cilindro('tabua', x, y + .75, z, .29, .36, .5, 0x9a6b3f, 12); for (const h of [.2, .5, .82]) cilindro('metal', x, y + h, z, h === .5 ? .375 : .345, h === .5 ? .375 : .345, .06, 0x3a3633, 12); if (!y) bloquear(x, z, .4); };
  const caixote = (x, z, s = .7, y = 0) => { const r = rnd(-.3, .3); caixa('tabua', x, y + s / 2, z, s, s, s, 0xa87a4a, { ry: r }); for (const k of [.06, s - .06]) caixa('madeira', x, y + k, z, s + .06, .1, s + .06, 0x80572f, { ry: r }); if (!y) bloquear(x, z, s * .6); };
  const banco = (x, z, r = 0) => dentro(TR(x, 0, z, r), () => { for (const s of [1, -1]) { caixa('pedra', s * .75, .22, 0, .2, .44, .5, PEDRA); } caixa('madeira', 0, .5, 0, 1.9, .1, .55, 0x8a6038); caixa('madeira', 0, .92, -.26, 1.9, .36, .08, 0x8a6038, { rx: -.15 }); REDONDOS.push([x, z, .7]); });
  function canteiro(x, z) { cilindro('pedra', x, .25, z, .95, 1, .5, PEDRA, 14, { ao: .6 }); arbusto(x, z, 1.05); for (let i = 0; i < 16; i++) { const a = rnd(0, 6.283); bola('liso', x + Math.cos(a) * .7, rnd(.6, .8), z + Math.sin(a) * .7, .07, FLORES[i % 4]); } REDONDOS.push([x, z, 1.1]); }
  function barraca(x, z, cores, frutas) {
    dentro(TR(x, 0, z), () => {
      for (const a of [1.3, -1.3]) for (const b of [.8, -.8]) caixa('madeira', a, 1.3, b, .12, b > 0 ? 2.4 : 2.9, .12, 0x7a5434);
      dentro(TR(0, 3.15, -1), () => toldo(0, 0, 3.1, 2.3, cores)); caixa('tabua', 0, .5, .5, 2.6, 1, .8, 0x9a6b3f);
      for (let c = 0; c < 3; c++) { caixa('madeira', -.85 + c * .85, 1.08, .55, .78, .16, .7, 0x6b4a30); for (let i = 0; i < 11; i++) bola('liso', -.85 + c * .85 + rnd(-.28, .28), 1.2 + rnd(0, .1), .55 + rnd(-.25, .25), .1, frutas[c]); }
    });
    SOLIDOS.push([x - 1.5, z - 1, x + 1.5, z + 1]);
  }
  // canteiro baixo, encostado na parede da loja
  const canteiro2 = (x, z) => { caixa('madeira', x, .24, z, 1.9, .48, .6, 0x7a5434); arbusto(x - .45, z, .62); arbusto(x + .45, z, .62); for (let i = 0; i < 12; i++) bola('liso', x + rnd(-.85, .85), rnd(.6, .95), z + rnd(-.1, .34), .075, FLORES[i % 4]); bloquear(x - .5, z, .5); bloquear(x + .5, z, .5); };
  function tenda(x, z) { // a tenda redonda do Merlin, com a entrada virada para a rua
    const R = 2.7, N = 16, ROXO = 0x5a35a0, CREME = 0xf2e4c0, OURO = 0xd9ab4a, P = (r, y, a) => [Math.sin(a) * r, y, Math.cos(a) * r];
    const gomo = (r0, y0, r1, y1, i, cor, a = (i - .5) * 2 * Math.PI / N, b = a + 2 * Math.PI / N) => { const m = (a + b) / 2, d = Math.hypot(r0 - r1, y1 - y0), n = [Math.sin(m) * (y1 - y0) / d, (r0 - r1) / d, Math.cos(m) * (y1 - y0) / d]; por('liso', malha([...P(r0, y0, a), ...P(r0, y0, b), ...P(r1, y1, b), ...P(r1, y1, a)], [...n, ...n, ...n, ...n], Array(8).fill(0), null, [0, 1, 2, 0, 2, 3]), null, cor); };
    dentro(TR(x, 0, z), () => {
      for (let i = 0; i < N; i++) { const c = i % 2 ? CREME : ROXO, d = i % 2 ? ROXO : CREME; if (i > 1 && i < N - 1) gomo(R + .12, 0, R, 2.4, i, c); gomo(R + .42, 2.3, 1.55, 3.7, i, d); gomo(1.55, 3.7, .1, 5.5, i, d); gomo(R + .34, 1.95, R + .42, 2.3, i, c); const a = i * 2 * Math.PI / N; bola('metal', ...P(R + .4, 1.92, a), .07, OURO); }
      for (const s of [1, -1]) gomo(R + .12, 0, R, 2.4, 0, CREME, s > 0 ? .42 : -.6, s > 0 ? .6 : -.42);
      por('metal', new T.TorusGeometry(R + .42, .05, 5, 32), TR(0, 2.32, 0, 0, Math.PI / 2), OURO); cilindro('metal', 0, 5.8, 0, .04, .05, .9, OURO, 6); for (const a of [0, .785]) caixa('metal', 0, 6.35, 0, .36, .36, .08, 0xffd35c, { rz: a }); por('pano', malha([.05, 6, 0, .05, 5.55, 0, 1, 5.78, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], Array(6).fill(0), null, [0, 1, 2]), null, 0x4aa8ff);
      // entrada: fundo aceso, cortinas abertas e um arco de madeira
      dentro(TR(0, 0, R - .05), () => { caixa('interior', 0, 1.1, -.25, 1.9, 2.2, .05, 0x6a3f8f); for (const s of [1, -1]) { for (let i = 0; i < 3; i++) por('liso', new T.CylinderGeometry(.1, .2 - i * .03, 2.2, 8), TR(s * (1.05 - i * .2), 1.1, .02 + i * .04, 0, 0, s * (.06 + i * .07)), i % 2 ? CREME : ROXO); caixa('metal', s * .82, .95, .16, .5, .07, .1, OURO, { rz: s * .2 }); caixa('madeira', s * 1.22, 1.15, .16, .13, 2.3, .13, 0x7a5434); caixa('lanterna', s * 1.22, 1.75, .34, .18, .26, .18, 0xffd9a0); caixa('metal', s * 1.22, 1.92, .34, .25, .06, .25, 0x2b2724); LAMPADAS.push(mundo(s * 1.22, 1.75, .6)); } caixa('madeira', 0, 2.3, .16, 2.7, .15, .15, 0x7a5434); PORTAS.push({ solta: true, centro: mundo(0, 0, 1) }); }); // solta: abertura de pano, sem folha de madeira
      for (const s of [1, -1]) dentro(TR(Math.sin(s * .95) * (R + .1), 1.35, Math.cos(.95) * (R + .1), s * .95), () => { for (const a of [0, .785]) caixa('metal', 0, 0, .05, .5, .5, .03, 0xffd35c, { rz: a }); });
      caixote(3.3, 1.9, .75); caixote(3.3, 1.9, .5, .75); barril(-3.35, 1.9);
    });
    SOLIDOS.push([x - R, z - R, x + R, z + R - .1]);
  }
  // ---------- o que dá vida aos gramados ----------
  const solido = (x, z, a, b) => SOLIDOS.push([x - a, z - b, x + a, z + b]);
  function poco(x, z) {
    dentro(TR(x, 0, z), () => {
      cilindro('pedra', 0, .45, 0, 1, 1.1, .9, 0xb5a88f, 14, { ao: .6 }); cilindro('pedra', 0, .95, 0, 1.15, 1.1, .16, PEDRA, 14); cilindro('liso', 0, 1.035, 0, .82, .82, .02, 0x16324a, 14);
      for (const s of [1, -1]) caixa('madeira', s * .98, 1.7, 0, .16, 1.9, .16, 0x7a5434); cilindro('madeira', 0, 2.2, 0, .1, .1, 2, 0x8a6038, 8, { rz: Math.PI / 2 }); cilindro('madeira', 1.25, 2.2, 0, .04, .04, .4, 0x5b3a22, 6, { rz: Math.PI / 2 }); caixa('madeira', 1.45, 2.05, 0, .06, .4, .06, 0x5b3a22);
      telhado(0, 2.5, 0, 2.2, 1.7, 'x', .8, 0x9c4d5c, { beira: .25, parede: 'madeira', corParede: 0x8a6442 }); cilindro('liso', .1, 1.75, 0, .02, .02, .8, 0xc9b48a, 5); cilindro('tabua', .1, 1.25, 0, .2, .15, .3, 0x9a6b3f, 10);
      cilindro('tabua', 1.5, .18, .5, .22, .16, .36, 0x9a6b3f, 10);
    }); REDONDOS.push([x, z, 1.3]);
  }
  function carroca(x, z, r, carga) {
    dentro(TR(x, 0, z, r), () => {
      caixa('tabua', 0, .78, 0, 2.6, .12, 1.3, 0x9a6b3f); for (const s of [1, -1]) { caixa('tabua', 0, 1.06, s * .64, 2.6, .46, .07, 0x8a5c36); caixa('tabua', s * 1.28, 1.06, 0, .07, .46, 1.3, 0x8a5c36); caixa('madeira', 2.05, .62, s * .42, 1.7, .09, .09, 0x6b4a30, { rz: -.2 }); }
      for (const s of [1, -1]) dentro(TR(-.35, .58, s * .78), () => { por('madeira', new T.TorusGeometry(.52, .06, 6, 18), null, 0x5b3a22); cilindro('metal', 0, 0, 0, .11, .11, .16, 0x3a3633, 8, { rx: Math.PI / 2 }); for (let i = 0; i < 4; i++) caixa('madeira', 0, 0, 0, .05, 1, .05, 0x6b4a30, { rz: i * .785 }); });
      if (carga === 'feno') { por('liso', new T.SphereGeometry(.5, 12, 8).applyMatrix4(new T.Matrix4().makeScale(2.3, 1.5, 1.15)), TR(0, 1.1, 0), 0xc9a24a); folhagem(60, .5, v => { const a = rnd(0, 6.28), b = rnd(.1, 1); v.set(Math.cos(a) * 1.15 * Math.sqrt(1 - b * b), 1.1 + b * .78, Math.sin(a) * .6 * Math.sqrt(1 - b * b)); }, [0, .8, 0, 1], [0xe0bd62, 0xc9a24a, 0xf0d68a]); }
      else if (carga === 'flores') { folhagem(40, .5, v => v.set(rnd(-1.1, 1.1), rnd(1.15, 1.5), rnd(-.5, .5)), [0, .9, 0, .8], VERDES); for (let i = 0; i < 34; i++) bola('liso', rnd(-1.15, 1.15), rnd(1.4, 1.72), rnd(-.52, .52), .085, FLORES[i % 4]); }
      else for (let i = 0; i < 9; i++) por('liso', new T.SphereGeometry(.24, 9, 6).applyMatrix4(new T.Matrix4().makeScale(1, .78, 1)), TR(-.95 + (i % 5) * .46, i > 4 ? 1.36 : 1.02, i > 4 ? 0 : i % 2 ? .28 : -.28), i % 3 ? 0xd9782c : 0xe8963c);
    }); solido(x, z, 2, 1);
  }
  function varal(x, z, L) { // roupa secando ao vento
    for (const s of [1, -1]) { cilindro('madeira', x + s * L / 2, 1.05, z, .06, .08, 2.1, 0x7a5434, 7); caixa('madeira', x + s * L / 2, 2.05, z, .08, .08, .6, 0x7a5434); REDONDOS.push([x + s * L / 2, z, .25]); }
    viga3(x - L / 2, 2.02, z, x + L / 2, 1.99, z, .018); const C = [0xf0e6d0, 0x6f9ac0, 0xc25a4a, 0xe0c070, 0xf0e6d0, 0x7fa05a];
    for (let i = 0, a = -L / 2 + .5; a < L / 2 - .5; i++) { const w = rnd(.5, .8), h = rnd(.75, 1.15); por('liso', new T.PlaneGeometry(w, h), TR(x + a + w / 2, 1.98 - h / 2, z, rnd(-.05, .05)), C[(i + Math.round(Math.abs(x))) % 6]); a += w + rnd(.12, .28); }
  }
  function horta(x, z) {
    dentro(TR(x, 0, z), () => {
      for (const s of [1, -1]) { for (const y of [.35, .68]) { caixa('madeira', 0, y, s * 1.5, 5, .08, .06, 0x9a7448); caixa('madeira', s * 2.5, y, 0, .06, .08, 3, 0x9a7448); } for (let i = 0; i < 6; i++) caixa('madeira', -2.5 + i, .42, s * 1.5, .12, .9, .12, 0x80572f); }
      for (let f = 0; f < 3; f++) { caixa('liso', 0, .1, -.9 + f * .9, 4.5, .2, .55, 0x5a3c22); for (let i = 0; i < 8; i++) { const a = -2 + i * .57, b = -.9 + f * .9; if (f === 1) { por('liso', new T.SphereGeometry(.2, 8, 6).applyMatrix4(new T.Matrix4().makeScale(1, .8, 1)), TR(a, .3, b), i % 2 ? 0x8fc060 : 0x7fb050); folhagem(5, .36, v => v.set(a + rnd(-.16, .16), rnd(.22, .34), b + rnd(-.16, .16)), [a, .1, b, .3], [0x8fc060, 0x6fa045]); } else { folhagem(6, .32, v => v.set(a + rnd(-.1, .1), rnd(.24, .62), b + rnd(-.1, .1)), [a, .1, b, .4], VERDES); if (f) bola('liso', a + .08, .42, b + .12, .08, 0xd8402c); } } }
    }); solido(x, z, 2.6, 1.6);
  }
  function lenha(x, z) {
    dentro(TR(x, 0, z), () => { for (let l = 0; l < 4; l++) for (let i = 0; i < 6 - l; i++) { const a = -.75 + l * .15 + i * .3, y = .16 + l * .26; cilindro('madeira', a, y, 0, .145, .145, 1, [0x8a6038, 0x7a5434, 0x9a7044][(i + l) % 3], 8, { rx: Math.PI / 2 }); por('liso', new T.CircleGeometry(.12, 8), TR(a, y, .505), 0xd9b27a); } cilindro('madeira', 1.5, .25, .1, .32, .36, .5, 0x8a6038, 10); dentro(TR(1.5, .62, .1, .4, 0, .5), () => { caixa('madeira', 0, .2, 0, .06, .8, .06, 0xa87a4a); caixa('metal', .1, -.14, 0, .3, .2, .05, 0xb9c0c8); }); });
    solido(x + .3, z, 1.5, .6);
  }
  function jardim(x, z, s = 1) { // ilha de flores com pedras na borda
    dentro(TR(x, 0, z), () => {
      for (let i = 0; i < 16; i++) { const a = i * .3927; por('pedra', new T.DodecahedronGeometry(.24 * rnd(.8, 1.15)), TR(Math.cos(a) * 1.9 * s, .1, Math.sin(a) * 1.15 * s, a), 0xb5a88f); }
      por('liso', new T.CircleGeometry(1, 20), new T.Matrix4().makeScale(1.85 * s, 1, 1.1 * s).multiply(TR(0, .09, 0, 0, -Math.PI / 2)), 0x5a3c22);
      arbusto(0, -.2 * s, 1.1 * s); arbusto(-1 * s, 0, .8 * s); arbusto(1 * s, .1, .8 * s, rnd() < .5 ? LILAS : VERDES);
      for (let i = 0; i < 42; i++) { const a = rnd(0, 6.283), r = Math.sqrt(rnd(.2, 1)); bola('liso', Math.cos(a) * 1.65 * r * s, rnd(.28, .55), Math.sin(a) * .95 * r * s, .085, FLORES[Math.floor(a * 1.27) % 4]); }
    }); solido(x, z, 1.9 * s, 1.1 * s);
  }
  function bandeirolas(x1, y1, z1, x2, y2, z2) {
    const n = 15, C = [0x2f5fb3, 0xd9ab4a, 0xb8383a, 0xf0e6d0], P = t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - Math.sin(Math.PI * t) * 1.1, z1 + (z2 - z1) * t];
    for (let i = 0; i < n; i++) {
      const a = P(i / n), b = P((i + 1) / n); viga3(...a, ...b, .025);
      const m = P((i + .5) / n); por('pano', malha([-.2, 0, 0, .2, 0, 0, 0, -.5, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, .5, 1], null, [0, 2, 1]), TR(m[0], m[1], m[2], -Math.atan2(z2 - z1, x2 - x1)), C[i % 4]);
    }
  }

  // ---------- modelos de casa (cores do mapa atual) ----------
  const mansao = { w: 9.5, d: 6.5, andares: 2, eixo: 'x', sobe: 3.2, cor: 0xefe3cb, corTelha: 0x9c4d5c, viga: 0x45322a, folhas: 0x3f4654, porta: 0, trapeiras: [-2.9, 2.9], chamines: [[-3.8, -.8], [3.8, -.8]], alas: [{ cx: -3.6, cz: 2.2, w: 3.4, d: 5, eixo: 'z', sobe: 2.3 }, { cx: 3.6, cz: 2.2, w: 3.4, d: 5, eixo: 'z', sobe: 2.3 }] };
  const turquesa = { w: 9, d: 6.2, andares: 2, eixo: 'x', sobe: 3.1, cor: 0xe3a489, baixa: 'tijolo', alta: 'reboco', corAlta: 0xf0c9ae, corTelha: 0x3ba99c, viga: 0x6b4a34, folhas: 0x3f7a4c, porta: 0, trapeiras: [-2.4, 2.4], chamines: [[3.4, -.9]], hera: [1], extra: o => torre(-o.w / 2 - .3, -.6, 1.35, 8.2, 0xe8c3a8, 0x3ba99c) };
  const enxaimel = { w: 7.6, d: 6, andares: 2, eixo: 'z', sobe: 4.3, cor: 0xeadfc6, corTelha: 0x99485a, viga: 0x5b4128, folhas: 0x6d5433, porta: -1.2, chamines: [[-2, -1.2]], alas: [{ cx: 4.4, cz: -.5, w: 3.2, d: 4, andares: 1, eixo: 'x', sobe: 1.9 }] };
  const escura = { w: 6.6, d: 5.6, andares: 1, eixo: 'x', sobe: 3, cor: 0xeadcd3, corTelha: 0x4c5266, viga: 0x5b3d27, folhas: 0x7a5434, porta: 1.4, chamines: [[2.2, -.7]], alas: [{ cx: -2.6, cz: .7, w: 3.4, d: 6, andares: 2, eixo: 'z', sobe: 2.8 }], hera: [1] };
  const laranja = { w: 8.4, d: 6.2, andares: 2, eixo: 'x', sobe: 3.3, cor: 0xdcae8b, baixa: 'tijolo', corAlta: 0xf0e0c4, corTelha: 0xd2582c, viga: 0x5b3a22, folhas: 0x44607a, porta: 0, trapeiras: [0], chamines: [[3.3, -.8]], hera: [-1] };
  const geminada = { w: 4.4, d: 5.6, andares: 2, eixo: 'x', sobe: 2.9, cor: 0xe0ac55, corTelha: 0x5f7490, viga: 0x6b4526, folhas: 0x3d6b70, corPorta: 0x4f7f86, porta: 1, chamines: [[1.2, -.8]], alas: [{ cx: 1, cz: 1.2, w: 2, d: 4, eixo: 'z', sobe: 1.7 }] };
  const amarela = Object.assign({}, mansao, { corTelha: 0xe0a02c, cor: 0xb9c2d3, corAlta: 0xe9e2d2, folhas: 0xc2553c });
  const verde = Object.assign({}, laranja, { corTelha: 0x64805a, cor: 0xe9d6cd, baixa: 'reboco', viga: 0x6d2f3a, folhas: 0x6d2f3a });

  function construir() {
    // fileira da praça
    casa(-14.5, -3.6, Object.assign({}, mansao, { // Taverna de Eldora: no jogo é o chat dos jogadores; aqui ganha uma casa ao lado da praça
      extra: o => { dentro(TR(0, 3.9, o.d / 2 + .12), () => { caixa('madeira', 0, 0, 0, 2.6, .8, .14, 0x8a5a30); cilindro('tabua', -.1, 0, .14, .24, .22, .5, 0xe0a848, 10); cilindro('liso', -.1, .28, .14, .25, .22, .12, 0xf6edd8, 10); caixa('metal', .22, 0, .14, .1, .3, .08, 0xe0a848); }); barril(-1.5, 3.9); barril(1.6, 3.9); }
    })); casa(-30, -3.6, turquesa); casa(27, -3.6, mansao); casa(42, -3.6, Object.assign({}, turquesa, { hera: null }));
    casa(55, -3.6, verde);
    casa(13, -3.6, { // Mercado do Aventureiro
      w: 9, d: 6.4, andares: 2, eixo: 'x', sobe: 3.4, cor: 0xd9984f, corAlta: 0xf0dfbd, corTelha: 0x2f5fb3, viga: 0x6b4222, folhas: 0x2f5fb3, porta: 0, trapeiras: [-2.6, 2.6], chamines: [[-3.6, -.9]],
      toldo: null, extra: o => {
        for (const s of [-3.1, 3.1]) dentro(TR(s, 3.05, o.d / 2), () => toldo(0, .4, 2.6, 1.5, [0xf08a2c, 0xf7e3bb]));
        barril(-4, 4); barril(-3.3, 4.3); barril(-3.7, 4.1, 1); caixote(3.4, 4.2); caixote(4.1, 4, .55); placa(4.8, 4, 3.4, 0x8a5a30, (x, y, z) => cilindro('metal', x, y, z, .2, .2, .04, 0xd9ab4a, 12, { rz: Math.PI / 2 }));
      }
    });
    // fileira do norte
    casa(-14, -21, { // Loja do Reino, da Flora
      w: 8.4, d: 6.2, andares: 2, eixo: 'x', sobe: 3.3, cor: 0xe9d2a6, baixa: 'pedra', corAlta: 0xf3e6c8, corTelha: 0xb8333f, viga: 0x6b3a1e, folhas: 0xa3212f, porta: 0, trapeiras: [0], chamines: [[3.3, -.8]],
      extra: o => { for (const s of [-2.8, 2.8]) dentro(TR(s, 3.05, o.d / 2), () => toldo(0, .4, 2.3, 1.3, [0xa3212f, 0xf3d68a])); for (const s of [1, -1]) estandarte(s * 1.35, 4.9, o.d / 2 + .44, .8, 1.7, 0x2c4fae, 'reino'); canteiro2(-3.2, 3.9); canteiro2(3.2, 3.9); }
    }); casa(-29, -21, Object.assign({}, escura, { w: 8, corTelha: 0x3c4152, cor: 0xe3c779 })); casa(14, -21, { // Casa de alquimia do Paracelso
      w: 9, d: 6.2, andares: 2, eixo: 'x', sobe: 3.6, cor: 0xe5d8c0, baixa: 'pedra', corAlta: 0xe6ecd2, corTelha: 0x3d7a5c, viga: 0x4d3a24, folhas: 0x6b4f9a, porta: -2.6, chamines: [[3.4, -.9]], hera: [-1], alas: [{ cx: 1.6, cz: 1.2, w: 3.6, d: 5, eixo: 'z', sobe: 2.5 }],
      extra: o => { dentro(TR(3.9, 0, o.d / 2 + 1.5), () => { cilindro('metal', 0, .55, 0, .62, .42, .8, 0x34363b, 14); cilindro('alquimia', 0, .96, 0, .56, .56, .05, 0x7dffb0, 14); for (let i = 0; i < 6; i++) caixa('madeira', Math.cos(i) * .4, .08, Math.sin(i * 1.7) * .4, .5, .12, .12, 0x4d3322, { ry: i }); LAMPADAS.push(mundo(0, 1.4, 0)); }); REDONDOS.push([17.9, -19.5, .8]); }
    }); casa(30, -21, turquesa); casa(-43, -21, amarela); casa(43, -21, amarela);
    // fileira da rua de baixo
    casa(-10.6, 12.6, geminada); casa(-15.8, 12.6, geminada); casa(-25, 12.6, escura); casa(-36, 12.6, laranja);
    casa(12, 12.6, enxaimel); casa(23.5, 12.6, escura); casa(34, 12.6, laranja); casa(44.5, 12.6, escura); casa(54, 12.6, enxaimel);
    casa(-12.5, 29, { // Forja do Thorek
      w: 10, d: 7, andares: 1, eixo: 'x', sobe: 3.8, cor: 0xb9aa94, baixa: 'pedra', corTelha: 0x474b5c, viga: 0x4d3322, porta: -3.8, corPorta: 0x54402f, trapeiras: [-2.8, 2.8], chamines: [[3.4, -.8]],
      oficina(x, v, h) { // vãos abertos: boca do forno e ferramentas
        vao(x, h * .42, .07, v - .3, h * .8, 0x5a3820); caixa('madeira', x, h * .86, .12, v, .24, .3, 0x4d3322);
        if (Math.abs(x) < 1.5) { caixa('pedra', x, .5, .5, 1.7, 1, 1, 0x8f8372); caixa('brasa', x, 1.03, .5, 1.2, .1, .7, 0xff7a2c); caixa('brasa', x, 1.1, .1, 1.2, 1, .06, 0xff9a4c); LAMPADAS.push(mundo(x, 1.6, 1.6)); }
        else for (let i = 0; i < 4; i++) { caixa('madeira', x - .6 + i * .4, 1.5, .2, .06, 1, .06, 0x7a5434); caixa('metal', x - .6 + i * .4, 2, .22, .26, .2, .1, 0x8f959c); }
      },
      extra: o => {
        dentro(TR(0, 0, o.d / 2 + 1.7), () => { cilindro('madeira', 1.6, .3, 0, .34, .4, .6, 0x7a5434, 10); caixa('metal', 1.6, .74, 0, .9, .24, .36, 0x4a4e55); caixa('metal', 2.15, .78, 0, .4, .14, .24, 0x4a4e55); REDONDOS.push([-10.9, 30.7, .6]); });
        barril(4.4, 4.4); caixote(-4.9, 4.6, .8); for (const s of [-1, 4.8]) estandarte(s, 2.1, o.d / 2 + .42, .9, 1.5, 0xb8383a, 'forja');
      }
    });
    casa(12.5, 29, { // Casa de Refino
      w: 9, d: 6.6, andares: 2, eixo: 'x', sobe: 3.6, cor: 0xe5d8c0, baixa: 'pedra', corAlta: 0xefe2ca, corTelha: 0xb52f45, viga: 0x5a3224, folhas: 0x4d6b4a, porta: -2.6, chamines: [[3.4, -.9]], hera: [-1], alas: [{ cx: 1.6, cz: 1.2, w: 3.6, d: 5.4, eixo: 'z', sobe: 2.5 }],
      extra: o => { dentro(TR(3.9, 0, o.d / 2 + 1.5), () => { // cadinho de metal derretido e lingotes prontos
        cilindro('pedra', 0, .25, 0, .72, .8, .5, 0x8f8372, 12); cilindro('metal', 0, .8, 0, .58, .4, .66, 0x34363b, 14); cilindro('brasa', 0, 1.12, 0, .5, .5, .04, 0xffb03a, 14); LAMPADAS.push(mundo(0, 1.6, 0));
        for (const [x, c] of [[-1.5, 0xb9c0c8], [-2.3, 0xb87333]]) for (let i = 0; i < 5; i++) caixa('metal', x + (i % 3 - 1) * .24 + (i > 2 ? .12 : 0), .1 + (i > 2 ? .17 : 0), .1, .2, .16, .6, c); }); REDONDOS.push([16.4, 30.5, .85], [14.7, 30.6, .5]); }
    });
    castelo(); muralha(); rua();
  }

  function castelo() {
    dentro(TR(0, 0, -47), () => {
      const c = 0xe6dcc6, azul = 0x2c5cc0, base = { empena: 'pedra', cor: c, corAlta: c, baixa: 'pedra', alta: 'pedra', corTelha: azul, viga: 0, balanco: 0 };
      volume(Object.assign({}, base, { w: 9, d: 9, andares: 4, eixo: 'z', sobe: 5.5, porta: 0, larg: 2.2, altp: 2.5, cz: 1 }));
      for (const s of [1, -1]) { volume(Object.assign({}, base, { cx: s * 9.5, w: 10, d: 6.5, andares: 3, eixo: 'x', sobe: 3.4 })); torre(s * 5.2, 5.2, 1.5, 13, c, azul, { cone: 5 }); torre(s * 15, 3, 2.1, 11, c, azul, { cone: 5.5 }); torre(s * 6, -4.5, 1.7, 17, c, azul, { cone: 6 }); }
      for (let i = 0; i < 4; i++) caixa('pedra', 0, .15 * (4 - i) - .05, 7 + i * .55, 6 + i, .3, 1.4, PEDRA);
      for (const s of [1, -1]) estandarte(s * 2.7, 6, 5.64, 1.3, 4.4, azul, 'reino');
    });
    SOLIDOS.push([-18, -53, 18, -40.5]);
    for (const s of [1, -1]) { arvore(s * 9, -36.5, 1.05); arvore(s * 16, -37, 1.2); for (let i = 0; i < 5; i++) arbusto(s * (3.6 + i * 1.3), -37.5, .9); }
  }
  function muralha() {
    const c = 0xdccfb4, z = 43;
    for (const s of [1, -1]) {
      caixa('pedra', s * 30, 2.4, z, 50, 4.8, 1.6, c, { ao: .6 }); caixa('pedra', s * 30, 4.9, z, 50, .3, 2, PEDRA);
      for (let x = 6; x < 54; x += 1.5) caixa('pedra', s * x, 5.4, z - .75, .8, .8, .35, c);
      for (const x of [4.6, 24, 53]) torre(x > 50 && s > 0 ? 61 : s * x, z, x < 5 ? 1.9 : 1.6, x < 5 ? 8 : 6.4, c, 0x2c5cc0);
    }
    caixa('pedra', 0, 5.6, z, 7, 2, 1.8, c); for (const s of [1, -1]) dentro(TR(0, 5.3, z, s > 0 ? 0 : Math.PI), () => estandarte(0, 0, 1, 1.5, 2.2, 0x2c5cc0, 'reino')); for (let x = -2.4; x < 2.6; x += .6) caixa('metal', x, 4.3, z, .1, .9, .1, 0x35322f); // grade erguida: dá para sair
    for (const s of [1, -1]) caixa('pedra', s * 58, 2.4, z, 8, 4.8, 1.6, c);
    // contrafortes, estandartes e a hera que desce do alto, dos dois lados do muro
    for (const s of [1, -1]) for (let x = 9; x < 52; x += 7.2) {
      for (const l of [1, -1]) { caixa('pedra', s * x, 1.7, z + l * .95, 1.1, 3.4, .5, 0xc9bb9c, { ao: .6 }); caixa('pedra', s * x, 3.5, z + l * .9, 1.3, .22, .6, PEDRA); }
      const h = s * (x + 3.6), e = rnd() < .5; if (e) estandarte(h, 2.9, z + .86, 1, 2.2, 0x2c5cc0, 'reino');
      for (const l of e ? [-1] : [1, -1]) folhagem(34, .6, v => { const a = rnd(); v.set(h + rnd(-1.5, 1.5) * (1 - a * .6), 5.2 - a * a * 4.2, z + l * (.9 + rnd(0, .14))); }, [h, 3.4, z + l * .1, 1.8], VERDES);
    }
    SOLIDOS.push([-64, z - 1.6, -2.7, z + 2], [2.7, z - 1.6, 64, z + 2]);
  }
  function rua() {
    for (const [x, z] of [[-7.2, -2.9], [7.2, -2.9], [-7.2, 5.4], [7.2, 5.4], [-3.6, 13], [3.6, 17.5], [-3.6, 25], [3.6, 33], [-3.6, 38], [-3.6, -12], [3.6, -15], [-3.6, -26], [3.6, -31], [-21.5, 3], [20, 3], [-36, 3], [35, 3], [-20, 17.8], [18, 17.8], [30, 17.8], [-31, 17.8], [45, 3], [-48, 3], [28, 30]]) poste(x, z);
    for (const [x, z, s, l] of [[-7.4, -9, 1.15, 1], [7.4, -13, 1, 1], [20.2, -6, 1.1, 1], [-22.5, -7, 1, 0], [35.3, -6, 1, 1], [-37, -8, 1.2, 0], [-6.2, 24, 1, 0], [6.2, 24.5, 1.1, 1], [20, 25, 1.25, 0], [-20.5, 32, 1.2, 0], [26, 31, 1.1, 1], [22, 38, 1.2, 0], [-32, 37.5, 1.3, 0], [-54, 36, 1.2, 0], [-7, -23, 1.1, 0], [6.6, -24, 1.1, 1], [22, -24, 1, 0], [-21.5, -25, 1.1, 1], [37, -26, 1.1, 0], [-36, -24, 1.1, 0], [-48, 8, 1.2, 0], [49, 2, 1.2, 1], [-27, -35, 1.4, 0], [30, -36, 1.4, 0], [37, -34, 1.3, 1], [8, 38, 1.1, 0], [-9, 38.5, 1.1, 1], [-29.5, 8, 1, 1], [28.7, 8, .95, 0]]) arvore(x, z, s, l ? LILAS : VERDES);
    // feira, no gramado onde hoje só há uma barraca
    barraca(-24, 24.5, [0xb8383a, 0xf5ead2], [0xc9302c, 0xe8a22c, 0x7fa83a]); barraca(-29.5, 24.5, [0xe8dcc0, 0xf5ead2], [0x8a4fd0, 0x3f9fe0, 0xe0483f]); tenda(-27, 28.9);
    for (const [x, z] of [[-21.4, 25.4], [-32, 25.6]]) { caixote(x, z); caixote(x + .1, z, .5, .7); barril(x + .1, z + 1.1); }
    for (const [x, z] of [[-24, 21], [-30, 21], [22, 22], [25, 24]]) canteiro(x, z);
    banco(-5.2, -4.7, .5); banco(8, 3.6, -1.2); banco(-27, 21.2); banco(23.5, 27);
    bandeirolas(-3.6, 4.2, 13, 3.6, 4.2, 17.5); bandeirolas(-7.2, 4.2, 5.4, -3.6, 4.2, 13); bandeirolas(7.2, 4.2, 5.4, 3.6, 4.2, 17.5); bandeirolas(-3.6, 4.2, -12, 3.6, 4.2, -15); bandeirolas(-7.2, 4.2, -2.9, -3.6, 4.2, -12); bandeirolas(7.2, 4.2, -2.9, 3.6, 4.2, -15);
    // a vida da rua, toda nos gramados: nada no caminho de quem anda
    poco(-12, 20); carroca(12.5, 19.9, .1, 'feno'); carroca(-44.5, 4.6, .12, 'abobora'); carroca(25.2, 20.1, Math.PI - .08, 'flores');
    horta(-15.5, -13); horta(-52, 9.5); horta(50, 21.6); varal(40.5, 21, 5.4); varal(-54, 5, 5); lenha(-44, 9.4); lenha(35.4, 20.3);
    for (const s of [1, -1]) { jardim(s * 5.3, 9.6, .75); jardim(s * 5, -28.6, .75); jardim(s * 5, 20.6, .7); banco(s * 4.6, -20.9 - s * .6, -s * .5); }
    jardim(-30, -13); banco(-27.5, -14.7); banco(17.3, -14.7); banco(45.4, 20.4); banco(-49, 5);
    // canteiros de casa: arbustos e flores junto às paredes
    for (const s of SOLIDOS.slice(0, 40)) if (s[2] - s[0] < 14) for (let i = 0; i < 3; i++) { const e = rnd() < .5; arbusto(e ? s[0] - .3 : s[2] + .3, rnd(s[1] + .5, s[3] - .8), rnd(.6, .95), rnd() < .25 ? FLORES : VERDES); }
  }

  // ruas pavimentadas: [x, z, largura, comprimento]
  const RUAS = [[49.5, 38.4, 13, 3], [55.4, 33.4, 5.6, 11.5], [0, 5, 5, 94], [0, 0, 116, 4.6], [0, -17.6, 112, 4.2], [0, 15.6, 116, 4.2], [-42, -32.2, 4, 4], [-46.5, -30.2, 13, 3], [-52, -24, 3, 15], [53, -24.5, 3.4, 15], [-24, 33.4, 46, 3.4], [-46, 32.4, 3.4, 3], [30.8, 27.5, 3.2, 24], [37, 38.4, 15.6, 3], [43, 36, 3.2, 4], [6.2, -4.6, 3, 5], [-13, 32, 24, 4], [13, 32, 24, 4], [-27, 25.5, 14, 13], [-20, 24, 3, 14], [0, -37, 12, 8]];
  O.telhado = telhado; window.Cidade = { construir, volume, torre, casa, toldo, placa, arvore, arbusto, poste, banco, barril, caixote, barraca, estandarte, vao, LILAS, SOLIDOS, REDONDOS, PORTAS, FUMACA, LAMPADAS, RUAS };
})();
