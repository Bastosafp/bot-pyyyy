// Mina de Ferro, andar 1: acampamento, trilho, ponte de corda sobre o abismo, lago, cratera do cristal e a porta dos anões.
// Lugares de static/regions/mina_ferro.tmj, em blocos.
(function () {
  'use strict';
  const { caixa, rnd } = window.Oficina, LONA = 0xd9b98a;
  const M = window.criarMina({
    cinzas: [0x716e80, 0x5f5c6e, 0x7f7b8e, 0x504d5e], inicio: [30, 55], norte: 3.1, corre: .25, portal: [34.6, 42.6],
    pecas: [[12, 42, 27, 51], [37, 42, 56, 51.5], [24, 0, 36, 5], [24.5, 50, 29.2, 54.6], [34.6, 46, 38, 52], [24, 10, 36, 15]], brasas: [[56.6, 27.4, 4], [46.6, 29.8], [46.8, 36.4, 3.6]], montar
  });
  const { m, alto, em, pau, corda, lampiao, poste, barril, caixote, pedra, trilho, vagonete, escora, cerca, escombros, telheiro, tenda, cristais, costelas, cranio, portaAna, sorte, PAU } = M;

  function ponte() { // tábuas do planalto até a beira sul, com cordas dos dois lados
    const z0 = m(21.8), z1 = m(29), n = 30, y = z => alto(m(30.5), z); for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * (z1 - z0) / n, larga = i > 23 ? 2.4 + (i - 23) * .28 : 2.05; caixa('madeira', m(30.5), y(z) + .06, z, larga * 2, .1, (z1 - z0) / n - .03, sorte([0x7d5233, 0x8a5c3a, 0x6f482c]), { rx: Math.atan2(y(z - .3) - y(z + .3), .6), ry: rnd(-.02, .02) }); }
    for (const s of [1, -1]) { const x = m(30.5) + s * 2.15, X = m(30.5) + s * 5, p = [[x, z0], [x, m(24.4)], [x + s * .3, m(27)], [X, m(28.9)]]; p.forEach(([a, z], i) => { const h = alto(m(30.5), z); pau([a, h - 1.4, z], [a, h + 1.35, z], i % 3 ? .16 : .34); if (!i) return; const [b, w] = p[i - 1], k = alto(m(30.5), w); corda([b, k + 1.2, w], [a, h + 1.2, z], .32); corda([b, k + .6, w], [a, h + .6, z], .26, .03); for (let t = .2; t < 1; t += .2) pau([b + (a - b) * t, k + (h - k) * t + .1, w + (z - w) * t], [b + (a - b) * t, k + (h - k) * t + 1.05 - 1.28 * t * (1 - t), w + (z - w) * t], .04, 0xb08d58, 'liso'); }); }
  }
  function montar() {
    portaAna(30, 3.3, 4.2); trilho([[30.4, 29.6], [30.6, 36], [31.2, 42], [31, 47], [31.3, 51]]); ponte();
    // acampamento do oeste
    telheiro(17.4, 46.8, 5.2, 3, 2.1); em(18, 48, 0, () => lampiao(0, 1.5, .4)); tenda(22.8, 46.6, 4.6, 3.6, 3.3, LONA); for (const [x, z] of [[14.3, 47.6], [14.6, 49.6], [15.8, 49.4], [22, 49.8]]) barril(x, z); caixote(17.8, 49.6, .9); caixote(20.2, 49.4, 1); caixote(25.6, 43.2, .95); caixote(25.6, 43.2, .7, .95); barril(23.8, 42.6); barril(24.8, 42.2);
    em(23.6, 43.6, 0, () => M.tocha(0, .9, 0, 'quente')); barril(25.9, 45.6); em(25.9, 45.6, 0, () => M.tocha(0, .95, 0, 'quente')); pedra(21.6, 51.8, .7);
    vagonete(26.6, 52.2, 0, 'pedra'); barril(24.2, 53.4); em(28.6, 53.2, 0, () => { caixa('madeira', 0, .2, 0, .3, .4, .3, 0x5c3b24); M.tocha(0, .35, 0, 'quente'); }); cerca([[9.4, 49.6], [13.4, 50.4], [16, 52.2], [19, 53.6], [22.6, 55.2]]); cerca([[24.6, 56.4], [24.8, 57.6]]); cerca([[7.6, 46.4], [9.6, 47]]);
    // acampamento do leste
    tenda(41.2, 46.6, 6, 4.2, 3.8, LONA); barril(37.8, 44); barril(39.4, 44); em(39.4, 44, 0, () => M.tocha(0, .95, 0, 'quente')); for (const [x, z, s, y] of [[43.4, 43.4, 1, 0], [43.4, 43.2, .8, 1], [46.2, 44.6, .95, 0], [45.8, 47, 1.05, 0], [47.6, 47.4, .8, 0], [47.3, 46.2, .7, 0], [42.9, 49.8, 1, 0]]) caixote(x, z, s, y);
    vagonete(37.6, 50.2, -.15, 'pedra'); vagonete(41, 51.4, .1, 'ouro'); escora(50.4, 44.2, .35, 5.4, 3.1, { tipo: 'quente', fundo: 2.4 }); trilho([[45.4, 50.6], [49, 49], [51.6, 47.4], [53.4, 45.2]]); caixote(51.4, 51.4, .9); barril(52.4, 50.2); barril(53.2, 50.6); cerca([[36.4, 53.6], [41, 54.6], [46.6, 53.2]]);
    // recanto das brasas
    for (const [x, z, s] of [[47.4, 31.2, .9], [50.7, 30.2, 1.1], [47.2, 32, .6], [57, 33.6, .9]]) cristais(x, z, 'quente', s, 5, .3); escora(54.6, 32.8, -.3, 4.6, 3.6); pedra(49.4, 33.4, .55);
    // cratera do cristal azul
    cristais(50.2, 11, 'azul', 2.4, 8); cristais(52, 11.8, 'azul', .9, 4, 0, false); cristais(48.2, 11.6, 'azul', .8, 4, 0, false); pedra(47, 12, .9); pedra(53.6, 11.2, 1); M.poca(m(50.2), m(11.2), 6, 0x2f8cff);
    // esqueleto da fera
    costelas(26.2, 12, 0, 1.3); cranio(29.6, 12.4, 0, .95); costelas(34, 12.6, .2, 1.3); for (const [x, z, h] of [[35.2, 15.4, 1.4], [36.4, 14.6, 2.2], [34.4, 15.8, .8]]) em(x, z, 0, () => window.Oficina.por('liso', new window.Oficina.T.ConeGeometry(.24, h, 7), window.Oficina.TR(0, h / 2, 0, 0, 0, .06), 0xcfc0a4));
    // galeria desabada do noroeste
    escora(9.4, 5, 0, 4.6, 2.9, { boca: true }); escora(13.4, 5.2, .1, 3, 2.7); escora(5, 12, 0, 3.4, 2.4, { boca: true }); em(5.8, 6, 0, () => lampiao(0, 1.6, 0, 'verde')); em(5.6, 11.4, 0, () => lampiao(0, 1.5, .2, 'verde')); poste(18.4, 11.4, 'verde', 2.4, -1); em(20.8, 18.1, 0, () => { pau([0, 2, -.7], [0, 2, .15], .12); lampiao(0, 1.6, .1, 'verde'); }); cristais(19.6, 5, 'verde', .5, 4); escombros(13.6, 13.6, 2, 1.6, 11); escombros(19.4, 10.4, 1, 1.4, 5); vagonete(15.6, 11.8, .15, 'pedra'); caixote(8.6, 13.2, 1); cerca([[17, 16.8], [20, 17.4]]);
    // beira do lago
    for (const [x, z, r] of [[6.7, 27.2, .8], [11.6, 26, .6], [16, 26.6, .7], [12.8, 36.6, 1.1], [19.8, 35, 1.1]]) { em(x, z, 0, () => window.Oficina.por('basalto', new window.Oficina.T.DodecahedronGeometry(r), window.Oficina.TR(0, 0, 0), 0x7c7892), -1.05 - alto(m(x), m(z))); }
  }
})();
