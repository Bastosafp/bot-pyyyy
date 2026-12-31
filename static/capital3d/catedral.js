// A Catedral de Eldora por dentro e o renascimento: quem morre volta em cima do altar, descendo numa coluna de luz.
(function () {
  'use strict';
  const O = window.Oficina, I = window.Interior, { T, TR, dentro, caixa, cilindro, bola, por } = O, { sala, vela, lustre, bater, luz, Z, X } = I;
  const OURO = 0xd9ab4a, CLARA = 0xe6dcc6, PEDRA = 0xc9bda6, VERDE = 0x2f7a48, MADEIRA = 0x6b4226, ALTAR = { x: 0, z: -3.75, topo: 1.36 }, CHAO = { x: 0, z: -1.5 };

  function vitral(x, y, w, h, cores) { // janela alta de vidros coloridos
    dentro(TR(x, y, .06), () => {
      caixa('pedra', 0, h / 2, 0, w + .34, h + .3, .1, PEDRA); const n = Math.round(h / .42);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) caixa('vitral', (k - 1) * w / 3, (i + .5) * h / n, .07, w / 3 - .05, h / n - .05, .02, cores[(i * 2 + k) % cores.length]);
    });
  }
  function rosacea(y, r) { // a grande janela redonda atrás do altar
    dentro(TR(0, y, .1), () => {
      cilindro('pedra', 0, 0, 0, r + .2, r + .2, .14, PEDRA, 32, { rx: Math.PI / 2 }); cilindro('liso', 0, 0, .08, r, r, .03, 0x2a2430, 32, { rx: Math.PI / 2 }); cilindro('vitral', 0, 0, .11, r * .24, r * .24, .03, 0xffe9a8, 20, { rx: Math.PI / 2 });
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; cilindro('vitral', Math.cos(a) * r * .74, Math.sin(a) * r * .74, .11, r * .16, r * .16, .03, [0x1f6fd0, 0xc8281f, 0x1f9a50][i % 3], 12, { rx: Math.PI / 2 }); if (i % 2) cilindro('vitral', Math.cos(a) * r * .43, Math.sin(a) * r * .43, .11, r * .13, r * .13, .03, 0xf0b84a, 12, { rx: Math.PI / 2 }); }
      por('metal', new T.TorusGeometry(r, .07, 6, 40), TR(0, 0, .12), OURO);
    });
  }
  const coluna = (x, z) => { caixa('pedra', x, .14, z, .8, .28, .8, PEDRA); cilindro('pedra', x, 2.2, z, .27, .31, 3.9, CLARA, 14); caixa('pedra', x, 4.2, z, .78, .3, .78, PEDRA); cilindro('metal', x, .44, z, .35, .35, .08, OURO, 14); bater([], [[x, z, .42]]); };
  function banco(x, z) {
    caixa('madeira', x, .48, z, 3.2, .1, .5, 0x8a5a34); caixa('madeira', x, .82, z + .27, 3.2, .62, .08, MADEIRA); for (const s of [1, -1]) caixa('madeira', x + s * 1.6, .55, z + .03, .1, 1.1, .66, MADEIRA); bater([[x - 1.65, z - .28, x + 1.65, z + .34]]);
  }
  function candelabro(x, z) { cilindro('metal', x, .05, z, .24, .28, .1, OURO, 12); cilindro('metal', x, .8, z, .035, .045, 1.5, OURO, 6); for (const k of [-.26, 0, .26]) { cilindro('metal', x + k, 1.55 + (k ? 0 : .14), z, .07, .04, .06, OURO, 8); vela(x + k, 1.58 + (k ? 0 : .14), z, .24); } caixa('metal', x, 1.5, z, .56, .04, .04, OURO); bater([], [[x, z, .26]]); }

  O.MAT.vitral = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }); // brilha sozinho, sem perder a cor
  const montarSala = () => sala({ piso: 'pedra', corPiso: 0xeceaf0, baixo: ['pedra', 0xd6d4dc], alto: ['reboco', 0xf1ecdf], viga: 0xa9a397, lados: false, trave: false }, () => {
    dentro(TR(0, 0, -Z), () => { rosacea(3.05, 1.12); for (const s of [1, -1]) { vitral(s * 2.75, 1.1, .95, 2.7, [0x1f6fd0, 0xe89a1c, 0x5a34c0]); vitral(s * 6.3, 1.1, 1.1, 2.7, [0x1f9a50, 0x1f6fd0, 0xe8b020]); } });
    for (const s of [1, -1]) dentro(TR(s * X, 0, 0, -s * Math.PI / 2), () => { for (const x of [-1.7, 1.7]) vitral(x, 1.3, 1.1, 2.4, [0xc8281f, 0xe89a1c, 0x1f6fd0]); });
    // presbitério: dois degraus, o altar de pedra com a toalha branca e o selo dourado
    caixa('pedra', 0, .09, -4, 7, .18, 3, PEDRA); caixa('pedra', 0, .27, -4.2, 5.6, .18, 2.6, CLARA); caixa('pedra', 0, .82, ALTAR.z, 2.3, .92, 1.15, 0xd8ccb4); caixa('pedra', 0, 1.3, ALTAR.z, 2.6, .12, 1.4, 0xf0e8d6);
    caixa('pano', 0, 1.0, ALTAR.z + .71, 1.1, .66, .03, 0xf7f3ea); caixa('metal', 0, .68, ALTAR.z + .73, 1.1, .05, .02, OURO); cilindro('metal', 0, 1.04, ALTAR.z + .73, .17, .17, .03, OURO, 20, { rx: Math.PI / 2 }); por('metal', new T.TorusGeometry(.48, .03, 5, 32), TR(0, 1.375, ALTAR.z, 0, -Math.PI / 2), OURO);
    bater([[-3.5, -Z, 3.5, -2.4]]); for (const s of [1, -1]) { candelabro(s * 1.95, -3.5); coluna(s * 4.3, -4.5); coluna(s * 4.6, 3.6); }
    // asas de pedra abraçando a rosácea
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) caixa('metal', s * (1.42 + i * .1), 2.5 + i * .3, -Z + .42, .16, .95 - i * .12, .1, OURO, { rz: -s * (.55 + i * .12) });
    caixa('pano', 0, .012, 1.45, 2, .024, 7.6, 0x8f2f35); for (const s of [1, -1]) caixa('liso', s * .92, .03, 1.45, .08, .012, 7.6, OURO);
    for (const z of [-.5, 1.1, 2.7]) for (const s of [1, -1]) banco(s * 3.1, z);
    for (const s of [1, -1]) { caixa('metal', s * 5.6, 3.75, -1.8, .07, .07, .9, OURO); caixa('pano', s * 5.6, 2.8, -1.8, .05, 1.9, .8, VERDE); }
    cilindro('pedra', -6.3, .45, -2.7, .3, .42, .9, PEDRA, 14); cilindro('pedra', -6.3, 1, -2.7, .62, .4, .3, CLARA, 18); cilindro('vidroEscuro', -6.3, 1.14, -2.7, .52, .52, .03, 0x4f9bc0, 18); bater([], [[-6.3, -2.7, .65]]); // pia de água benta
    luz(0, 3.4, -1.6); lustre(-3.4, 1.6); lustre(3.4, 1.6);
  });
  const construir = () => { const s = montarSala(); s.luzes.forEach(l => { l.cor = 0xffe6c4; }); return s; }; // luz de vitral, mais branca que a das outras salas
  window.Salas.igreja = { nome: 'Catedral de Eldora', placa: 'Catedral', perto: [53, -32], construir, gente: [] };

  // ---------- renascimento ----------
  const suave = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  const APARECE = .9, POUSA = 2.7, SALTA = 3.25, FIM = 3.85, LUZ = new T.Color(0xffd98a);
  window.Catedral = { renascimento({ cena, heroi, tBrilho, calmo }) {
    let t = -1, grupo = null, feixes, aneis, faiscas, avisar;
    const sprite = (cor, w, h) => { const s = new T.Sprite(new T.SpriteMaterial({ map: tBrilho, color: cor, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0, toneMapped: false })); s.scale.set(w, h, 1); grupo.add(s); return s; };
    function montar() {
      grupo = new T.Group(); grupo.position.set(ALTAR.x, ALTAR.topo, ALTAR.z + .1); cena.add(grupo); feixes = [sprite(0xffc860, 2.6, 9), sprite(0xfff2c8, 1, 8)]; feixes.forEach(f => { f.position.y = 1.6; });
      aneis = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd070, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0, toneMapped: false })); m.position.y = .05; grupo.add(m); return m; });
      faiscas = Array.from({ length: calmo ? 0 : 22 }, (_, i) => ({ s: sprite(i % 3 ? 0xffd070 : 0xffffff, .16, .16), a: i * 2.4, r: .35 + (i % 5) * .13, f: i / 22 }));
    }
    function limpar() { cena.remove(grupo); grupo.traverse(o => { if (o.material) o.material.dispose(); if (o.geometry && !o.isSprite) o.geometry.dispose(); }); grupo = null; }
    function acabar() { const c = heroi.corpo; if (c) { c.piso = 0; c.faz = null; c.material.emissive.setHex(0); } heroi.sumido = false; heroi.x = CHAO.x; heroi.z = CHAO.z; heroi.olha = 0; t = -1; if (grupo) limpar(); const f = avisar; avisar = null; f?.(); }
    return {
      ativo: () => t >= 0,
      preparar() { t = 0; heroi.sumido = true; heroi.x = ALTAR.x; heroi.z = ALTAR.z; heroi.olha = 0; this.parado = true; montar(); },
      comecar(fim) { this.parado = false; avisar = fim; },
      quadro(dt) {
        if (t < 0 || this.parado) return; t += calmo ? dt * 2.2 : dt; if (t >= FIM) return acabar();
        const some = 1 - suave(t, POUSA, FIM), k = suave(t, 0, .7) * some, c = heroi.corpo;
        feixes[0].material.opacity = .42 * k; feixes[1].material.opacity = .5 * k; feixes[0].scale.x = 2.6 * k + .2; feixes[1].scale.x = .5 + .6 * k;
        aneis.forEach((m, i) => { const q = (t * .75 + i / 3) % 1; m.scale.setScalar(.3 + 1.5 * q); m.material.opacity = .8 * (1 - q) * k; });
        for (const p of faiscas) { const q = (t * .55 + p.f) % 1, a = p.a + t * 1.6; p.s.position.set(Math.cos(a) * p.r, q * 3.2, Math.sin(a) * p.r); p.s.material.opacity = Math.sin(q * Math.PI) * k; }
        heroi.sumido = t < APARECE; if (!c || heroi.sumido) return;
        const salto = suave(t, SALTA, FIM - .12); heroi.x = ALTAR.x + (CHAO.x - ALTAR.x) * salto; heroi.z = ALTAR.z + (CHAO.z - ALTAR.z) * salto; heroi.olha = 0;
        c.piso = (ALTAR.topo + 1.25 * (1 - suave(t, APARECE, POUSA))) * (1 - salto) + .55 * Math.sin(Math.PI * salto); c.faz = t < POUSA - .15 ? 'caido' : null;
        c.material.emissive.copy(LUZ).multiplyScalar(.8 * (1 - suave(t, APARECE + .3, POUSA + .3))); // surge como luz e ganha cor
      }
    };
  } };
})();
