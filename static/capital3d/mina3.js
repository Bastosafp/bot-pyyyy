// Mina de Ferro, andar 3 (Coração da Mina): templo dos anões com o poço acorrentado, guardiões de pedra, cemitério dos mineiros e covil da fera.
// Lugares de static/regions/mina_ferro_3.tmj, em blocos.
(function () {
  'use strict';
  const { caixa, cilindro, por, rnd, T, TR, dentro } = window.Oficina, S = Math.sin, K = Math.cos;
  const M = window.criarMina({
    cinzas: [0x676780, 0x56566c, 0x76758e, 0x49495c], pedra: 0x72748c, terra: [.7, .62, .56], inicio: [30, 43], norte: 6.2,
    luz: { sol: 0xcfd2f4, ceu: 0x868aac }, aoMontar: c => window.Natureza.placa(c, (34.6 - 30) * 1.3, (6.5 - 30) * 1.3, 'Forja Abandonada'), pecas: [[14, 0, 47, 9], [23, 8, 38, 15.4], [13, 15, 47, 31], [20, 28, 45, 40], [22, 45, 38, 58], [45, 22, 60, 36], [1, 21, 21, 40], [16, 9, 21, 14]], montar
  });
  const { m, alto, em, pau, lampiao, poste, pedra, escora, cerca, escombros, elevador, cristais, costelas, cranio, losango, pilar, portaAna, anao, estandarte, lapide, corrente, PEDRA, sorte } = M, CLARA = 0x82849c, TONS = [PEDRA, CLARA, 0x666880];
  const bloco = (x, z, w, h, p, giro = 0) => em(x, z, giro, () => { caixa('pedra', 0, h / 2, 0, w, h, p, PEDRA, { ao: .6 }); caixa('pedra', 0, h + .12, 0, w * 1.14, .24, p * 1.14, CLARA); });
  const murada = (a, b, h) => { const X = m(a[0]), Z = m(a[1]), dx = m(b[0]) - X, dz = m(b[1]) - Z, l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / 1.1)), y = Math.max(alto(X, Z), alto(X + dx, Z + dz)), g = -Math.atan2(dz, dx); for (let i = 0; i < n; i++) dentro(TR(X + dx * (i + .5) / n, y, Z + dz * (i + .5) / n, g), () => { caixa('pedra', 0, h / 2 - 1.3, 0, l / n - .03, h + 2.6, .8, sorte(TONS)); caixa('pedra', 0, h + .1, 0, l / n + .02, .22, 1, CLARA); }); };

  function poco() { // boca do poço, com anéis de laje e quatro correntes
    const X = m(30), Z = m(11.2), y = alto(m(30), m(16));
    dentro(TR(X, y, Z), () => {
      for (const [r, n, h, e] of [[3.6, 20, .5, .8], [4.7, 26, .26, 1.2], [6, 32, .14, 1.3], [7.3, 38, .07, 1.2]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832; dentro(TR(S(a) * r, 0, K(a) * r * .82, a), () => caixa('pedra', 0, h / 2 - .12, 0, r * 6.2832 / n - .05, h + .24, e, r < 4 ? CLARA : sorte(TONS))); }
      por('luzAzul', new T.TorusGeometry(3.25, .07, 6, 40).rotateX(Math.PI / 2), new T.Matrix4().makeScale(1, 1, .82).setPosition(0, .5, 0), 0x58b8ff); cilindro('luzAzul', 0, -3.4, 0, 2.6, 2.6, .1, 0x2468c8, 24); M.clarao(0, .2, 0, 'azul', 7); M.clarao(0, -1.6, 0, 'azul', 2);
      for (const s of [1, -1]) { corrente([s * 7.6, 1.5, -2.6], [s * 13.6, .9, .4], 1); corrente([s * 7, 1.1, 2.6], [s * 4.4, .5, 5.4], .5); }
    });
    for (const s of [1, -1]) { for (const [x, z] of [[24.2, 8.4], [23.4, 13]]) em(30 + s * (30 - x), z, 0, () => { caixa('pedra', 0, .4, 0, 1.3, .8, 1.1, CLARA); por('metal', new T.TorusGeometry(.42, .15, 8, 16), TR(0, 1.1, .1, .4 * s), 0x5a5d70); }); em(30 + s * 12, 11.4, 0, () => { cilindro('pedra', 0, .3, 0, 1, 1.1, .6, PEDRA, 10); cilindro('pedra', 0, 1, 0, .6, .7, 1, PEDRA, 10); caixa('pedra', 0, 1.7, 0, 1.3, .5, 1.1, CLARA); por('metal', new T.TorusGeometry(.72, .1, 6, 16).rotateX(Math.PI / 2), TR(0, .9, 0), 0x4c4f60); }); }
  }
  function escadaria() { const z0 = m(17.6), z1 = m(21.6), n = 10; for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * (z1 - z0) / n, y = Math.max(...[27.2, 28.4, 29.4, 30.4, 31.4, 32.4, 33.6].flatMap(x => [alto(m(x), z), alto(m(x), z - .28)])); caixa('pedra', m(30.4), y - .27, z, m(33.8) - m(27), .6, (z1 - z0) / n * 1.03, sorte([PEDRA, CLARA])); } for (const x of [26.6, 34.2]) { bloco(x, 18.6, 1.3, 1.1, 1.5); bloco(x, 21.4, 1.4, 1, 1.4); em(x, 20, 0, () => caixa('pedra', 0, .4, 0, .9, 1.4, 3.6, PEDRA)); } }
  function montar() {
    portaAna(30, 4.6, 4.4, true); for (const x of [17, 43]) pilar(x, 6.4, 6, 2.4); for (const x of [23.4, 36.6]) em(x, 4.4, 0, () => { caixa('pedra', 0, .4, 0, 2.4, .8, 1.6, PEDRA); caixa('pedra', 0, 2.6, -.1, 1.5, 4, 1.1, PEDRA); caixa('pedra', 0, 4.8, 0, 2.2, .5, 1.5, CLARA); });
    poco(); escadaria(); cristais(21.4, 8.9, 'azul', 1.1, 5); cristais(39.2, 6.8, 'azul', 1.9, 7); for (const [x, z] of [[13.2, 9.6], [12, 12.6], [46, 12.6]]) bloco(x, z, 1.6, .6, 1.2, rnd(-.3, .3)); pedra(26, 15.4, .7); pedra(33.6, 15.4, .7);
    // terraço: murada, pilares com runa e guardiões
    for (const s of [1, -1]) { const x = q => 30 + s * (q - 30); murada([x(34.6), 17.6], [x(37.4), 17.6], 1); murada([x(37.4), 17.6], [x(40), 16.4], 1.1); murada([x(40), 16.4], [x(46.6), 15.4], .9); bloco(x(37.4), 18, 2.2, 1.6, 1.8, s * .3); pilar(x(42), 18.6, 5.2, 1.9); pilar(x(35.1), 25.4, 4.6, 1.2); anao(x(37.8), 26.4, 4.4); estandarte(x(37.5), 35.2); em(x(34), 34.6, 0, () => { caixa('pedra', 0, .5, 0, 1.7, 1, 1.5, PEDRA); caixa('pedra', 0, 1.4, 0, 1.3, .8, 1.2, CLARA); caixa('pedra', 0, 2, -.1, 1.6, .4, 1.4, PEDRA); lampiao(-s * .95, 1, .5, 'quente'); }); bloco(x(34.2), 38.4, 1.6, .7, 1.3); em(x(40.2), 32.6, 0, () => { pau([0, 0, 0], [0, 3.4, 0], .3, 0x5a5d70, 'metal'); caixa('pedra', 0, .4, 0, 1, .8, 1, PEDRA); }); }
    bloco(43, 36.4, 3, 2.4, 2, .15); bloco(40, 38, 2, .8, 1.2, -.3); pedra(41.6, 38.2, .7);
    // cemitério dos mineiros
    for (const [x, z, f, g] of [[7.3, 25, 0], [10.6, 25.6, 1], [3.8, 29, 0], [12, 30, 1], [6.4, 33.4, 0], [8.3, 35.6, 0], [11.6, 34, 2], [15.5, 33, 0], [12.5, 37.6, 0], [3.4, 31.4, 0]]) lapide(x, z, f, g); bloco(15.8, 34.8, 4, .7, 1); bloco(6.6, 28.6, 3.4, .6, 1.1, .1); poste(6, 23.6, 'verde', 2.3, 1); poste(15.2, 27.9, 'verde', 2, 1); poste(1.8, 33.2, 'verde', 2.4, 1); poste(17, 37.8, 'verde', 2.4, 1); cerca([[4.2, 39.4], [10.6, 39.8]]); cerca([[15.6, 38.8], [19.2, 38.8]]); for (const [x, z] of [[9.4, 27.4], [14.2, 30], [4.6, 36.4]]) em(x, z, rnd(0, 3), () => { pau([-.1, 0, 0], [.35, 1.15, 0], .07); pau([-.05, 1.1, .1], [.7, 1.2, -.1], .07, 0x8a90a4, 'metal'); });
    escombros(7.6, 19.4, 2, 1.2, 7); cerca([[8.6, 20], [11.6, 20.6]]); escora(9.6, 7.4, .12, 3.6, 2.6); escora(3.4, 24.6, 0, 2.2, 1.6);
    // covil da fera
    escora(51.8, 26, 0, 7.6, 4.2, { tipo: 'quente', fundo: 2.2 }); poste(45.6, 29, 'quente', 2.2, -1); cranio(49, 28.6, .1, 1.7); costelas(56, 32.6, -.5, 1.8); for (let i = 0; i < 3; i++) em(49 + i * .85, 33.4 + (i % 2) * .1, 0, () => pau([.75, .02, -1.5], [-.75, .02, 1.3], .15, 0x2a2024, 'liso')); for (let i = 0; i < 16; i++) pedra(rnd(49, 57), rnd(25.6, 28), rnd(.3, .6));
    for (const [x, z] of [[15.6, 52]]) pilar(x, z, 4.4, 1.9); em(43.6, 51.6, 0, () => { for (const [y, w] of [[.5, 2.4], [1.6, 2.1], [2.7, 1.7]]) caixa('pedra', rnd(-.1, .1), y, 0, w, 1, w * .8, sorte(TONS), { ry: rnd(-.12, .12) }); });
    elevador(30, 52.6, 7.4, 6.4, 50);
    em(30.1, 26.4, 0, () => { for (const r of [.7, 1.7, 2.7, 3.7]) { const n = Math.round(r * 5); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832; dentro(TR(S(a) * r, .03, K(a) * r, a), () => caixa('pedra', 0, 0, 0, r * 6.2832 / n - .06, .07, .92, sorte(TONS))); } } });
  }
})();
