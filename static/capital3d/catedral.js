// A Catedral de Eldora por dentro e o renascimento: quem morre volta em cima do altar, descendo numa coluna de luz.
(function () {
  'use strict';
  const O = window.Oficina, I = window.Interior, { T, TR, dentro, caixa, cilindro, bola, por } = O, { sala, vela, bater, luz, Z, X } = I;
  const OURO = 0xd9ab4a, CLARA = 0xd6cab4, PEDRA = 0xc0b399, VERDE = 0x2f7a48, MADEIRA = 0x6b4226, ALTAR = { x: 0, z: -3.75, topo: 1.36 }, CHAO = { x: 0, z: -1.5 };

  function banco(x, z) {
    caixa('madeira', x, .48, z, 3.2, .1, .5, 0x8a5a34); caixa('madeira', x, .82, z + .27, 3.2, .62, .08, MADEIRA); for (const s of [1, -1]) caixa('madeira', x + s * 1.6, .55, z + .03, .1, 1.1, .66, MADEIRA); bater([[x - 1.65, z - .28, x + 1.65, z + .34]]);
  }
  function candelabro(x, z) { cilindro('metal', x, .05, z, .24, .28, .1, OURO, 12); cilindro('metal', x, .8, z, .035, .045, 1.5, OURO, 6); for (const k of [-.26, 0, .26]) { cilindro('metal', x + k, 1.55 + (k ? 0 : .14), z, .07, .04, .06, OURO, 8); vela(x + k, 1.58 + (k ? 0 : .14), z, .24); } caixa('metal', x, 1.5, z, .56, .04, .04, OURO); bater([], [[x, z, .26]]); }

  const G = window.Gotico;
  function lustreDourado(x, z) { // duas rodas de velas
    for (const [r, y, n] of [[.95, 3.1, 8], [.5, 3.5, 5]]) { por('metal', new T.TorusGeometry(r, .045, 6, 32), TR(x, y, z, 0, Math.PI / 2), OURO); for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; cilindro('metal', x + Math.cos(a) * r, y + .05, z + Math.sin(a) * r, .07, .03, .07, OURO, 8); vela(x + Math.cos(a) * r, y + .08, z + Math.sin(a) * r, .18); } for (const q of [0, 1.571]) caixa('metal', x, y, z, r * 2, .035, .05, OURO, { ry: q }); }
    cilindro('metal', x, 3.9, z, .02, .02, 1.6, OURO, 5); bola('metal', x, 3.02, z, .1, OURO); luz(x, 2.8, z);
  }
  // a cor que o vitral joga no chão
  function facho(x, z, w, L, cor, rz = 0) { dentro(TR(x, .025, z, rz), () => por('raio', O.malha([-w / 2, 0, 0, w / 2, 0, 0, w * .6, 0, L, -w * .6, 0, L, 0, 0, L * .45], Array(5).fill([0, 1, 0]).flat(), Array(10).fill(0), [.35, .35, .35, .35, .35, .35, 0, 0, 0, 0, 0, 0, 1, 1, 1], [0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]), null, cor)); }
  const montarSala = () => { G.preparar(); return sala({ piso: 'pedra', pedra: 'cantaria', corPiso: 0x9a949c, baixo: ['cantaria', 0xa89c88], alto: ['cantaria', 0xc2b7a4], liso: true, viga: 0xb0a48e, lados: false, trave: false }, () => {
    const AZUL = 0x3f7dff, ROSA = 0xff5a6a;
    // parede do fundo: rosácea no meio, dois vitrais de cada lado, tudo debaixo de arcos em ponta
    dentro(TR(0, 0, -Z + .02), () => {
      caixa('cantaria', 0, 4.3, .12, X * 2, .22, .3, PEDRA); G.rosacea(0, 2.85, .08, 1.12, PEDRA); G.moldura('cantaria', 0, .3, 0, 3.2, 1.25, 0, .2, .3, PEDRA); G.moldura('metal', 0, .3, .3, 3.2, 1.25, .05, .1, .03, OURO);
      for (const s of [1, -1]) { [[3.15, 0, AZUL], [6.25, 1, ROSA]].forEach(([x, q, cor]) => { G.vitral(s * x, 1, .04, 1.1, 1.85, q, PEDRA); G.moldura('cantaria', s * x, .3, 0, 2.2, 1.9, 0, .18, .26, PEDRA); facho(s * x, .5, 1.3, 2.9, cor); }); for (const x of [1.82, 4.7, 7.75]) G.feixe(s * x, .14, 2.3, PEDRA, .62); }
    });
    for (const s of [1, -1]) dentro(TR(s * (X - .02), 0, 0, -s * Math.PI / 2), () => { caixa('cantaria', 0, 4.3, .12, Z * 2, .22, .3, PEDRA); [-3.2, 0, 3.2].forEach((x, i) => { G.vitral(x, 1, .04, 1.1, 1.85, i % 2, PEDRA); G.moldura('cantaria', x, .3, 0, 2.5, 1.7, 0, .18, .26, PEDRA); facho(x, .6, 1.2, 2.3, i % 2 ? ROSA : AZUL); }); for (const x of [-1.6, 1.6, 4.9]) G.feixe(x, .14, 2.1, PEDRA, .62); });
    // presbitério: dois degraus com friso dourado, retábulo e o altar
    caixa('cantaria', 0, .09, -4, 7, .18, 3, PEDRA); caixa('cantaria', 0, .27, -4.2, 5.6, .18, 2.6, CLARA); caixa('metal', 0, .17, -2.49, 7, .04, .03, OURO); caixa('metal', 0, .35, -2.89, 5.6, .04, .03, OURO);
    dentro(TR(0, .36, -Z + .3), () => { caixa('metal', 0, .1, .05, 3.5, .2, .3, OURO); for (let i = -3; i < 4; i++) { const h = 1.05 - Math.abs(i) * .1; G.vitral(i * .46, .24, 0, .32, h - .3, (i + 4) % 2, OURO); if (i < 3) G.pinaculo(i * .46 + .23, .2 + h * .8, .1, .34, OURO); } });
    caixa('cantaria', 0, .82, ALTAR.z, 2.3, .92, 1.15, CLARA); caixa('cantaria', 0, .44, ALTAR.z, 2.5, .16, 1.3, PEDRA); caixa('cantaria', 0, 1.3, ALTAR.z, 2.6, .12, 1.4, 0xe9e0cf); caixa('metal', 0, 1.22, ALTAR.z, 2.44, .05, 1.26, OURO);
    for (const x of [-.86, .86]) { G.moldura('metal', x, .56, ALTAR.z + .575, .34, .28, 0, .05, .03, OURO); G.chapa('liso', x, .56, ALTAR.z + .58, .34, .28, 0x2c4f8f); } caixa('pano', 0, 1.0, ALTAR.z + .71, 1.1, .66, .03, 0xfdfaf2); caixa('metal', 0, .68, ALTAR.z + .73, 1.1, .05, .02, OURO); cilindro('metal', 0, 1.04, ALTAR.z + .73, .17, .17, .03, OURO, 20, { rx: Math.PI / 2 }); por('metal', new T.OctahedronGeometry(.1), TR(0, 1.04, ALTAR.z + .76), 0x4ab8ff); por('metal', new T.TorusGeometry(.48, .03, 5, 32), TR(0, 1.375, ALTAR.z, 0, -Math.PI / 2), OURO);
    bater([[-3.5, -Z, 3.5, -2.4]]); for (const s of [1, -1]) { candelabro(s * 1.95, -3.5); for (const [x, z] of [[4.4, -3.9], [4.9, 4.1]]) { G.feixe(s * x, z, 4.3, CLARA); bater([], [[s * x, z, .5]]); } }
    // tapete com barra dourada e losangos
    caixa('pano', 0, .012, 1.45, 2, .024, 7.6, 0x8f2f35); for (const s of [1, -1]) { caixa('liso', s * .92, .03, 1.45, .08, .012, 7.6, OURO); caixa('liso', s * .78, .03, 1.45, .03, .012, 7.6, OURO); } for (let z = -1.6; z < 5; z += 1.3) { caixa('liso', 0, .03, z, .42, .012, .42, OURO, { ry: .785 }); caixa('liso', 0, .034, z, .3, .012, .3, 0x6f1f2a, { ry: .785 }); }
    for (const z of [-.5, 1.1, 2.7]) for (const s of [1, -1]) banco(s * 3.1, z);
    for (const s of [1, -1]) { caixa('metal', s * 5.6, 3.75, -1.8, .07, .07, .9, OURO); caixa('pano', s * 5.6, 2.8, -1.8, .05, 1.9, .8, VERDE); }
    cilindro('cantaria', -6.3, .45, -2.7, .22, .42, .9, PEDRA, 14); cilindro('cantaria', -6.3, 1, -2.7, .62, .3, .3, CLARA, 18); por('metal', new T.TorusGeometry(.6, .035, 6, 28), TR(-6.3, 1.15, -2.7, 0, Math.PI / 2), OURO); cilindro('vidroEscuro', -6.3, 1.14, -2.7, .52, .52, .03, 0x4f9bc0, 18); bater([], [[-6.3, -2.7, .65]]); // pia de água benta
    for (const [x, z] of [[6.1, -2.9], [6.6, -2.5], [6.9, -3]]) { cilindro('metal', x, .5, z, .12, .16, 1, OURO, 10); vela(x, 1, z, .34); } bater([[5.8, -3.4, 7.2, -2.2]]); // velas de promessa
    luz(0, 3.4, -1.6); lustreDourado(-3.3, 1.6); lustreDourado(3.3, 1.6);
  }); };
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
