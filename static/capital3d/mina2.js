// Mina de Ferro, andar 2 (Galerias Fundas): dois elevadores, trilho sobre o rio, pontes de pedra, acampamento kobold, forno e galeria desabada.
// Lugares de static/regions/mina_ferro_2.tmj, em blocos.
(function () {
  'use strict';
  const { caixa, cilindro, por, rnd, T, TR, dentro } = window.Oficina, PANO = 0x9a7460;
  const M = window.criarMina({
    cinzas: [0x716e80, 0x5f5c6e, 0x7f7b8e, 0x504d5e], inicio: [30, 43], norte: 7.4, corre: .8,
    pecas: [[1, 31, 24, 50], [21, 46, 39, 58], [24, 0, 36, 9], [39, 2, 60, 10], [38, 39, 58, 50.6], [6, 2, 23, 15], [35, 21, 42, 30], [18, 21, 25, 30]],
    brasas: [[46.6, 33.6, 4], [40.8, 39.2, 3.4], [48.8, 38.8], [57, 33.6, 4], [50.8, 52, 4]], montar
  });
  const { m, alto, em, pau, corda, lampiao, barril, caixote, pedra, trilho, vagonete, escora, cerca, escombros, telheiro, tenda, toldo, jaula, elevador, fogueira, PEDRA, PAU, ESCURO, FERRO, sorte } = M;

  function ponteDePedra(x) { // arco baixo com parapeito e quatro pilares
    const z0 = m(22.6), z1 = m(29), n = 11, X = m(x), base = Math.max(alto(X, z0), alto(X, z1), .3), y = t => base + 1.1 * Math.sin(t * Math.PI);
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, z = z0 + (z1 - z0) * t, inc = -Math.atan2(1.1 * Math.PI * Math.cos(t * Math.PI), z1 - z0), p = (z1 - z0) / n; caixa('pedra', X, y(t) - .15, z, 3.9, .36, p * 1.12, PEDRA, { rx: inc }); for (const s of [1, -1]) caixa('pedra', X + s * 2, y(t) + .3, z, .5, .75, p * 1.12, i % 2 ? 0x837f92 : PEDRA, { rx: inc }); if (i < 2 || i > n - 3) caixa('pedra', X, y(t) - 1.5, z, 3.7, 2.6, p * 1.05, 0x5c596a); }
    for (const s of [1, -1]) for (const z of [z0 - .2, z1 + .2]) { caixa('pedra', X + s * 2.05, base - .3, z, 1, 3, 1, 0x6b687a); caixa('pedra', X + s * 2.05, base + 1.35, z, 1.2, .4, 1.2, 0x8a8698); }
  }
  function guindaste(x, z) { // poste com braço, corrente e balde de brasas
    em(x, z, 0, () => { pau([0, -.3, 0], [0, 5.4, 0], .5); pau([-4.4, 5.5, .2], [1.8, 4.9, 0], .42); for (const s of [1, -1]) pau([s * 1.3, -.3, .4], [0, 2.6, 0], .3); pau([-1.9, 5.2, .1], [0, 3.1, 0], .26); pau([1.5, 4.9, .1], [1.5, 2.9, .1], .06, FERRO, 'metal'); lampiao(1.5, 2.6, .1);
      for (const s of [1, -1]) pau([-3.6, 5.3, .2], [-3.6 + s * .5, 2.5, .2], .06, 0xb08a4a, 'metal'); cilindro('tabua', -3.6, 2.1, .2, .72, .5, .8, 0x6e4a2e, 10); cilindro('metal', -3.6, 2.42, .2, .75, .73, .1, FERRO, 12); M.tocha(-3.6, 2.4, .2, 'quente'); });
  }
  function montar() {
    trilho([[30.2, 8.8], [30.3, 20], [30.3, 34], [30.2, 45.4]]); for (const s of [1, -1]) caixa('madeira', m(30.25) + s * .75, alto(m(30.25), m(26.4)) - .12, m(26.4), .3, .3, 5.4, ESCURO); for (let i = 0; i < 12; i++) { const z = m(24.3 + i * .38); caixa('madeira', m(30.25), alto(m(30.25), z) + .03, z, 4.8, .1, .44, sorte(PAU)); }
    elevador(30, 51.6, 7, 6.6, 48.6); barril(23, 51); barril(38.4, 51);
    // poço do elevador que desce para o andar 3
    em(30, 5.6, 0, () => { for (let i = 0; i < 9; i++) caixa('madeira', 0, .16, 1.8 - i * .5, 4.4, .12, .46, sorte(PAU)); for (const s of [1, -1]) { pau([s * 3.4, -.2, .2], [s * 3.4, 5.6, .2], .5); pau([s * 3.4, 3.9, .2], [s * 2.2, 5.3, .2], .3); corda([s * 2.2, 5.2, .5], [s * 2.2, .4, 2], -.15, .07); cilindro('madeira', s * 2.2, 5.4, .3, .6, .6, .2, 0x64482c, 14, { rz: Math.PI / 2 }); lampiao(s * 3.4, 1.9, .55); pau([s * 3.8, -.2, 2.9], [s * 3.8, 1.3, 2.9], .4); } pau([-4, 5.6, .2], [4, 5.6, .2], .42); cilindro('liso', 0, 5.4, .3, .26, .26, 2, 0x8d8a94, 12, { rz: Math.PI / 2 }); caixa('liso', 0, 2.2, -2.6, 6.2, 5, .1, 0x07060a); pau([-3.6, .3, 3.2], [3.6, .3, 3.2], .4); });
    ponteDePedra(21.8); ponteDePedra(38);
    // acampamento dos kobolds
    fogueira(10.5, 38, 1.15); toldo(9.4, 32.6, 6.2, 2.8, 2.5, PANO); caixote(8.4, 33.6, .9); caixote(10, 33.4, 1); caixote(12, 33.4, .9); toldo(3.6, 35.4, 3.6, 2.6, 2.4, 0x7d4e42); jaula(5, 37, 3.6, 2, 2, .06); jaula(14.7, 35, 2.6, 2, 2.2, -.12); tenda(5.2, 43.6, 5.6, 4.4, 4, PANO, .15); jaula(11.4, 45, 4, 2.6, 2.4, .05); caixote(8.4, 41, 1.05); caixote(8.4, 40.8, .8, 1.05); pedra(11.7, 41.8, .9); caixote(15.6, 38, 1); caixote(17.6, 37.4, 1); caixote(19.4, 37.4, .9);
    toldo(19, 40.4, 4.8, 3.4, 2.3, PANO, -.1); escombros(18.8, 41.4, 1.4, .8, 4); caixote(21.8, 41.4, 1); em(16.2, 41.6, 0, () => { caixa('basalto', 0, .2, 0, .7, .4, .6, 0x8a8698); lampiao(0, .75, 0); });
    for (let i = 0; i < 9; i++) { const x = .9 + i * .62; em(x, 32 - i * .12, 0, () => { const h = rnd(1.8, 2.7); pau([0, -.2, 0], [rnd(-.1, .1), h, 0], .3); por('madeira', new T.ConeGeometry(.21, .5, 5), TR(0, h + .2, 0), 0xa08a68); }); } cerca([[16.4, 35], [20.8, 36.2]], 1.3); cerca([[8, 48.4], [15.6, 48.4], [19.4, 49.4]]);
    // galeria desabada
    escora(9, 5.8, 0, 4, 3, { tipo: 'quente', boca: true }); escora(14, 5, .06, 5, 3.4, { boca: true }); escora(20, 7, .3, 3.4, 2.6); escora(6, 10.6, 0, 4, 2.6, { tipo: 'quente', boca: true }); escora(18.4, 11.6, .2, 5, 2.8); escombros(16.6, 9.4, 2.8, 2, 12); escombros(17.6, 13, 2.4, 1, 7); cerca([[12.8, 12.6], [15.4, 14.2]]);
    // depósito do nordeste
    telheiro(50.4, 6.4, 7.6, 4, 3, 0); em(45, 6.2, 0, () => lampiao(0, 1.6, .4)); em(50, 7.8, 0, () => lampiao(0, 1.6, .4)); caixote(48, 7, .9); caixote(52.8, 8.2, 1.5); vagonete(41, 8, .3, 'pedra'); vagonete(44, 9.6, .3, 'carvao'); trilho([[45.4, 10.4], [49, 11], [52.4, 13], [56.6, 14.6]]); vagonete(45, 14.6, 0, 'carvao'); cerca([[47.6, 15.2], [58, 15.4]]); for (let i = 0; i < 26; i++) pedra(rnd(53, 59), rnd(9, 11), rnd(.3, .6)); cerca([[54.4, 11.2], [57.6, 12.6]]); cerca([[36.4, 12.6], [41, 12.8]]); caixote(37.6, 11.4, 1.1);
    // forno e carga do sudeste
    guindaste(54.6, 41.8); em(54.4, 41.4, 0, () => { for (const y of [.3, 1.1, 1.9]) for (const s of [1, -1]) { pau([-1.1, y, s], [1.1, y, s], .22); pau([s, y + .1, -1.1], [s, y + .1, 1.1], .22); } }); caixote(54.8, 43.6, 1.3); telheiro(41.4, 43, 4.6, 2.6, 1.9); trilho([[46.4, 43.4], [48.6, 41.8], [51, 40.8], [53, 39.4]]); trilho([[42, 49.6], [45.6, 48], [48.6, 46.6]]); vagonete(45.4, 45.6, 0, 'carvao'); vagonete(52, 45.6, .15, 'pedra'); em(42, 50.4, 0, () => { jaulaBaixa(); }); em(55.2, 46.6, 0, () => M.tocha(0, .1, 0, 'quente')); em(42.8, 46.6, .2, () => cilindro('metal', 0, .3, 0, .28, .28, 2.8, FERRO, 12, { rz: Math.PI / 2 }));
  }
  function jaulaBaixa() { for (const s of [1, -1]) { pau([-1.7, .5, s * .6], [1.7, .5, s * .6], .16); pau([-1.7, 1, s * .6], [1.7, 1, s * .6], .16); for (const x of [-1.6, 0, 1.6]) pau([x, -.1, s * .6], [x, 1.2, s * .6], .22); } }
})();
