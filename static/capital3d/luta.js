// Luta por turnos em cima do mapa 3D. Um motor só: serve para qualquer monstro que já tenha corpo 3D e para o duelo entre jogadores (coliseu.js).
// doOutro: quem faz a ação é o adversário, que no duelo também é um herói. inclina: altura da câmera.
// abrirGrupo: vários de cada lado (Invasão). Um par por vez age (par) e os outros ficam em guarda no lugar deles.
// Aqui não há regra nenhuma: quem decide dano, esquiva e golpe é o servidor. static/js/luta3d.js manda o que encenar.
(function () {
  'use strict';
  // golpe próprio do monstro (id do servidor) -> [jeito de encenar, cor]. Golpe que não está aqui sai como investida.
  const GOLPES = {
    pulo_na_cabeca: ['salto', 0x9fe8ff], gosma_pegajosa: ['cuspe', 0x6fdc3a], terremoto_local: ['tremor', 0xb98a55], drenar_vida: ['dreno', 0xa64dff], golpe_sujo: ['areia', 0xe2c07a],
    bola_de_fogo_menor: ['cuspe', 0xff7a2a], raio_congelante: ['cuspe', 0x7dd3fc], laminas_de_vento: ['cuspe', 0xd8f5ee], ferrao_toxico: ['cuspe', 0x86efac], toque_frio: ['dreno', 0x9fd4ff], esmagar: ['tremor', 0xb98a55]
  };
  const LONGE = 2.5, ENCOSTA = 1.0, ANGULOS = [40, -40, 25, -25, 60, -60, 85, -85, 10, 120, -120, 150, -150, 180]; // graus em volta da pessoa, a partir da direção em que a câmera olha
  const lim = v => Math.min(1, Math.max(0, v)), suave = (k, a = 0, b = 1) => { k = lim((k - a) / (b - a)); return k * k * (3 - 2 * k); }, rnd = (a, b) => a + Math.random() * (b - a);

  window.Luta = function ({ T, cena, cam, heroi, altura, livre, tBrilho, calmo, desenharCorpo, pintar, inclina = .36 }) {
    const agora = () => performance.now() / 1000, espera = s => new Promise(r => setTimeout(r, s * 1000)), DURA = window.Esqueleto.DURA;
    let L = null, mistura = 0, foto = null, treme = 0, perto = 0; const soltos = new Set(), base = new T.Vector3(), olho = new T.Vector3(), mira = new T.Vector3();

    // ---------- efeitos leves: poucas peças, e cada uma se apaga sozinha ----------
    function solto(o, vida, fn) { const t0 = agora(); cena.add(o); soltos.add(function passo() { const k = (agora() - t0) / vida; if (k >= 1) { cena.remove(o); o.material.dispose(); if (o.geometry && !o.isSprite) o.geometry.dispose(); soltos.delete(passo); } else fn(k); }); }
    const tinta = cor => new T.Color(cor).convertSRGBToLinear();
    const luzinha = (cor, soma, forca = 1) => new T.Sprite(new T.SpriteMaterial({ map: tBrilho, color: tinta(cor), toneMapped: false, transparent: true, opacity: forca, depthWrite: false, fog: false, blending: soma ? T.AdditiveBlending : T.NormalBlending }));
    function estouro(p, cor, n, { forca = 1.6, queda = 3, tam = .28, vida = .55, soma = true, sobe = .8 } = {}) {
      for (let i = 0; i < (calmo ? Math.min(n, 3) : n); i++) { const s = luzinha(cor, soma), a = rnd(0, 6.283), f = forca * rnd(.45, 1), vx = Math.cos(a) * f, vz = Math.sin(a) * f, vy = rnd(.2, 1) * sobe * forca, v = vida * rnd(.7, 1.15), t = tam * rnd(.6, 1.3); solto(s, v, k => { const q = k * v; s.position.set(p.x + vx * q, Math.max(p.y + vy * q - queda * q * q, altura(p.x, p.z) + .05), p.z + vz * q); s.scale.setScalar(t * (1 - k * .6)); s.material.opacity = 1 - k * k; }); }
    }
    function bola(de, para, cor, dura, { arco = .5, tam = .5, soma = true } = {}) { // projétil com rastro
      const s = luzinha(cor, soma), nucleo = luzinha(soma ? 0xffffff : cor, soma, soma ? .55 : 1); let rastro = 0;
      solto(nucleo, dura, k => { nucleo.position.copy(s.position); nucleo.scale.setScalar(tam * .4); });
      solto(s, dura, k => { s.position.lerpVectors(de, para, k); s.position.y += Math.sin(k * Math.PI) * arco; s.scale.setScalar(tam * (1 + .15 * Math.sin(k * 40))); if (!calmo && k - rastro > .12) { rastro = k; const r = luzinha(cor, soma, .7), x = s.position.clone(); solto(r, .3, q => { r.position.copy(x); r.scale.setScalar(tam * .7 * (1 - q)); r.material.opacity = .7 * (1 - q); }); } });
    }
    function anel(p, cor, raio, vida = .5) { const m = new T.Mesh(new T.RingGeometry(.78, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: tinta(cor), toneMapped: false, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); solto(m, vida, k => { m.position.set(p.x, altura(p.x, p.z) + .09, p.z); m.scale.setScalar(.2 + raio * (1 - (1 - k) ** 2)); m.material.opacity = .8 * (1 - k); }); }
    function pedras(p, n = 9) { for (let i = 0; i < (calmo ? 3 : n); i++) { const m = new T.Mesh(new T.IcosahedronGeometry(rnd(.07, .17)), new T.MeshLambertMaterial({ color: tinta([0xb07a42, 0x8f6236, 0xc99a5e][i % 3]), flatShading: true })), a = rnd(0, 6.283), r = rnd(.1, .75), h = rnd(1.8, 3.4), g = rnd(-8, 8), v = rnd(.55, .85); solto(m, v, k => { const q = k * v; m.position.set(p.x + Math.cos(a) * r * (1 + k), altura(p.x, p.z) + Math.max(.04, h * q - 4.6 * q * q), p.z + Math.sin(a) * r * (1 + k)); m.rotation.set(g * q, g * q * .7, 0); }); } }
    const tremer = f => { if (!calmo) treme = Math.max(treme, f); };

    // ---------- lutadores: cada um tem um lugar fixo e faz uma ação por vez; no fim dela volta à guarda ----------
    const ponto = (a, h = .55) => new T.Vector3(a.x, altura(a.x, a.z) + a.alt * h, a.z);
    const novo = (x, z, alt, raio = 0) => ({ x, z, alt, raio, casa: { x, z }, ida: 0, lado: 0, alto: 0, faz: 'guarda', estica: 1, inclina: 0, tomba: 0, branco: 0, acao: null, fim: false });
    function agir(a, dura, fn, faz) { // a ação nova corta a anterior; fn recebe de 0 a 1
      Object.assign(a, { lado: 0, alto: 0, estica: 1, inclina: 0, faz: faz || 'guarda', deNovo: true }); a.acao = { t0: agora(), dura, fn };
    }
    const seguir = a => { const c = a.acao; if (!c) return; const k = lim((agora() - c.t0) / c.dura); c.fn(k); if (k >= 1 && a.acao === c) { a.acao = null; if (!a.fim) Object.assign(a, { ida: 0, lado: 0, alto: 0, estica: 1, inclina: 0, faz: 'guarda' }); } };
    const vaiEVolta = (k, a, b, c, d) => suave(k, a, b) * (1 - suave(k, c, d));

    async function flechada(a, m, cor) { // sai do arco e voa até o monstro; habilidade deixa rastro da cor dela
      const de = ponto(a, .5), para = ponto(m, .5), f = window.Esqueleto.novaFlecha(), voo = .17; de.lerp(para, .3); f.material = { dispose() {} }; f.position.copy(de); f.lookAt(para); solto(f, voo, k => f.position.lerpVectors(de, para, k)); if (cor) bola(de, para, cor, voo, { arco: 0, tam: .5 }); await espera(voo);
    }

    // golpe da pessoa: devolve a promessa do instante em que acerta
    async function golpear(jeito, cor, doOutro) {
      const a = quem(!doOutro), m = quem(doOutro), corpo = doOutro ? L.corpo : a.corpo || heroi.corpo, dele = L; if (!jeito || jeito === 'arma') jeito = !corpo?.arma ? 'socar' : corpo.boneco.ossos.maoD.children.some(o => o.emPe) || corpo.boneco.ossos.tronco.children.some(o => o.toca) ? 'conjurar' : 'atacar'; const arco = corpo?.arma && corpo.boneco.ossos.maoE.children.some(o => o.corda); if (arco) jeito = 'atirar';
      const magia = jeito === 'conjurar', dura = DURA[jeito], bate = { atacar: .42, socar: .37, conjurar: .5, atirar: window.Esqueleto.SOLTA }[jeito];
      agir(a, dura, k => { a.ida = arco ? 0 : magia ? .08 * vaiEVolta(k, .35, .5, .7, 1) : vaiEVolta(k, .02, bate - .06, bate + .25, .98); }, jeito);
      await espera(dura * bate); if (L !== dele) return;
      if (magia) { const de = ponto(a, .72), para = ponto(m); de.x += (m.x - a.x) * .22; de.z += (m.z - a.z) * .22; estouro(de, cor || 0xb072ff, 5, { forca: .8, queda: 0, tam: .3 }); bola(de, para, cor || 0xb072ff, .22, { arco: .1, tam: .55 }); await espera(.22); if (L === dele) { estouro(para, cor || 0xb072ff, 10); anel(m, cor || 0xb072ff, 1); } }
      else if (arco) { await flechada(a, m, cor); if (L === dele) { estouro(ponto(m), cor || 0xfff0c0, cor ? 10 : 7, { forca: 2, tam: .22, vida: .35 }); if (cor) anel(m, cor, 1); tremer(.06); } }
      else { estouro(ponto(m), 0xfff0c0, 7, { forca: 2, tam: .22, vida: .35 }); tremer(.06); }
    }
    // magia de cura ou de proteção: não ataca ninguém
    function amparar(cor = 0x55e08a, doOutro) { if (!L) return; const a = quem(!doOutro); if (a.acao && a.faz === 'conjurar') return; agir(a, DURA.conjurar, () => {}, 'conjurar'); anel(a, cor, 1.1, .7); if (!calmo) for (let i = 0; i < 9; i++) { const s = luzinha(cor, true), g = rnd(0, 6.283), r = rnd(.3, .6), x = a.x + Math.cos(g) * r, z = a.z + Math.sin(g) * r, y = altura(a.x, a.z), v = rnd(.7, 1.1); solto(s, v, k => { s.position.set(x, y + k * 1.9, z); s.scale.setScalar(.26 * (1 - k * .5)); s.material.opacity = 1 - k; }); } }

    // golpe do monstro: ataque comum ou o golpe próprio dele. Também devolve o instante do acerto
    async function golpeDoMob(skill) {
      const a = L.mob, h = L.heroi, dele = L, gente = L.corpo.gente, [jeito, cor] = GOLPES[skill] || ['comum', 0xffffff], vivo = () => L === dele;
      if (jeito === 'salto') { // agacha, salta e cai na cabeça
        agir(a, 1.25, k => { const v = lim((k - .22) / .38); a.ida = 1.32 * suave(k, .22, .58) * (1 - suave(k, .72, 1)); a.alto = k < .6 ? (h.alt * .82 + .15) * Math.sin(lim((k - .22) / .24) * Math.PI * .5) - .15 * suave(k, .48, .6) : h.alt * .82 * (1 - suave(k, .62, .85)); a.estica = k < .22 ? 1 - .45 * suave(k, 0, .2) : k < .58 ? 1.3 : k < .72 ? .62 : 1; });
        await espera(1.25 * .6); if (vivo()) { estouro(ponto(h, .95), cor, 9, { forca: 1.8 }); tremer(.12); } return;
      }
      if (jeito === 'cuspe') { // incha e cospe
        agir(a, 1, k => { a.estica = 1 + .22 * vaiEVolta(k, 0, .3, .34, .44) - .25 * vaiEVolta(k, .36, .46, .5, .8); a.inclina = -.25 * vaiEVolta(k, 0, .3, .34, .42) + .4 * vaiEVolta(k, .36, .46, .55, .85); a.ida = .12 * vaiEVolta(k, .36, .46, .6, 1); }, gente && 'jogar');
        await espera(.42); if (!vivo()) return; const de = ponto(a, .6), para = ponto(h, .6); bola(de, para, cor, .34, { arco: .55, tam: .75, soma: false }); await espera(.34);
        if (vivo()) { estouro(para, cor, 14, { forca: 1.5, queda: 4, tam: .34, vida: .7, soma: false, sobe: .9 }); anel(h, cor, .8); } return;
      }
      if (jeito === 'tremor') { // pula no lugar, bate no chão e as pedras sobem embaixo da pessoa
        agir(a, 1.15, k => { const v = lim((k - .18) / .32); a.alto = k > .18 && k < .5 ? Math.sin(v * Math.PI) * 1.5 : 0; a.estica = k < .18 ? 1 - .35 * suave(k, 0, .16) : k < .5 ? 1.22 : 1 - .45 * vaiEVolta(k, .5, .54, .58, .85); }, gente && 'atacar');
        await espera(1.15 * .5); if (!vivo()) return; anel(a, cor, 3.4, .55); estouro(ponto(a, .1), 0xcbb08a, 8, { forca: 2, queda: 1, tam: .5, soma: false }); tremer(.2); await espera(.16); if (vivo()) { pedras(h); tremer(.24); } return;
      }
      if (jeito === 'dreno') { // puxa a vida da pessoa em bolinhas
        agir(a, 1.35, k => { const s = vaiEVolta(k, .05, .25, .75, 1); a.estica = 1 + .1 * s + (calmo ? 0 : .05 * s * Math.sin(k * 60)); a.alto = .16 * s; }); anel(a, cor, 1.3, .8);
        await espera(.4); if (!vivo()) return; const n = calmo ? 3 : 9; for (let i = 0; i < n; i++) setTimeout(() => { if (!vivo()) return; const de = ponto(h, rnd(.35, .8)); de.x += rnd(-.25, .25); bola(de, ponto(a), cor, .4, { arco: rnd(.1, .7), tam: .34 }); }, i * 55);
        estouro(ponto(h), cor, 7, { forca: 1, queda: 0 }); await espera(.15); return;
      }
      if (jeito === 'areia') { // joga areia nos olhos e entra com a faca
        agir(a, .55, () => {}, gente && 'jogar'); await espera(.34); if (!vivo()) return; const de = ponto(a, .5), para = ponto(h, .8);
        for (let i = 0; i < (calmo ? 3 : 14); i++) { const s = luzinha(cor, false, .8), fim = para.clone().add(new T.Vector3(rnd(-.35, .35), rnd(-.3, .3), rnd(-.35, .35))), v = rnd(.24, .4), tam = rnd(.12, .4); solto(s, v, k => { s.position.lerpVectors(de, fim, k); s.position.y += Math.sin(k * Math.PI) * .25; s.scale.setScalar(tam * (.4 + k)); s.material.opacity = .85 * (1 - k * k); }); }
        await espera(.3); if (!vivo()) return; if (h.faz === 'guarda') agir(h, .4, () => {}, 'defender');
      }
      if (gente) { const dura = DURA.atacar * .92; agir(a, dura, k => { a.ida = vaiEVolta(k, 0, .34, .62, .95); }, 'atacar'); await espera(dura * .4); }
      else { agir(a, .85, k => { a.ida = suave(k, .18, .42) * (1 - suave(k, .5, .95)); a.alto = k > .18 && k < .46 ? Math.sin((k - .18) / .28 * Math.PI) * .55 : k > .5 ? .2 * Math.sin(lim((k - .5) / .4) * Math.PI) : 0; a.estica = k < .18 ? 1 - .3 * suave(k, 0, .16) : k < .4 ? 1.25 : 1 - .3 * vaiEVolta(k, .4, .46, .5, .7); }); await espera(.85 * .42); }
      if (vivo()) { estouro(ponto(h, .6), jeito === 'areia' ? cor : 0xffffff, 6, { tam: .2, vida: .35 }); tremer(.05); }
    }

    // ---------- reações ----------
    const quem = e => L && (typeof e === 'object' ? e : e ? L.heroi : L.mob);
    function reagir(eHeroi, nome, forte) {
      const a = quem(eHeroi); if (!a || a.fim) return; const f = forte ? 1.6 : 1, corpo = L.grupo ? a.heroi || a.corpo.gente : eHeroi || L.corpo.gente;
      if (nome === 'apanhar') { a.branco = agora() + .12; agir(a, corpo ? DURA.apanhar : .45, k => { const s = vaiEVolta(k, 0, .2, .3, 1); a.ida = -.14 * f * s; if (!corpo) { a.estica = 1 - .3 * f * Math.sin(k * 16) * (1 - k); a.inclina = -.35 * s; } }, corpo && 'apanhar'); if (forte) tremer(.2); }
      if (nome === 'esquivar') agir(a, DURA.esquivar, k => { a.lado = .75 * L.fuga * vaiEVolta(k, 0, .3, .5, 1); if (!corpo) a.alto = .4 * Math.sin(lim(k * 1.6) * Math.PI); }, corpo && 'esquivar');
      if (nome === 'defender') { agir(a, DURA.defender, k => { if (!corpo) a.estica = 1 - .3 * vaiEVolta(k, 0, .2, .5, 1); }, corpo && 'defender'); estouro(ponto(a), 0x9fd8ff, 6, { forca: 1.4, tam: .24, vida: .35 }); }
    }
    function cair(doOutro) { const a = quem(!doOutro); if (!a) return; a.fim = true; agir(a, calmo ? .01 : .75, k => { a.ida = .6 * suave(k); a.tomba = 1.45 * suave(k, .1, 1) ** 2; if (k > .3) a.faz = 'caido'; if (k >= 1) a.faz = 'caido'; }, 'apanhar'); }
    function vencer(doOutro) { if (!L) return; const a = quem(!doOutro); perto = 1; L.campeao = a; a.fim = true; agir(a, .1, () => {}, 'vencer'); }
    function matar() { if (!L || L.mob.fim) return; L.mob.fim = true; L.mob.acao = null; L.corpo.morto = true; L.corpo.morrer(); L.pe.visible = false; estouro(ponto(L.mob, .4), 0xfff2c8, 12, { forca: 1.5, vida: .8 }); perto = 1; setTimeout(() => { if (L && !L.heroi.fim && L.mob.fim) { L.heroi.fim = true; agir(L.heroi, .1, () => {}, 'vencer'); } }, 650); }

    // ---------- abrir, seguir a cada quadro e fechar ----------
    // f: figura do mapa (corpo, sombra e tamanho). vira: para que lado a câmera está olhando
    function abrir(f, vira) {
      const { corpo, pe, x, z, alt, larg } = f, hx = heroi.x, hz = heroi.z; let alvo = null, lado = 1;
      for (const g of ANGULOS) { const a = vira + Math.PI - g * Math.PI / 180, q = [hx + Math.sin(a) * LONGE, hz + Math.cos(a) * LONGE]; let ok = true; for (let d = .5; d <= LONGE + .4; d += .4) ok = ok && livre(hx + Math.sin(a) * d, hz + Math.cos(a) * d, .35); if (ok || !alvo) { alvo = q; lado = g > 0 ? 1 : -1; } if (ok) break; }
      L = { corpo, pe, larg, tam: alt, vira, fuga: lado, // para que lado se esquiva sem entrar na frente do outro
        heroi: novo(hx, hz, 2.1), mob: novo(alvo[0], alvo[1], Math.max(.7, alt * (corpo.gente ? 1 : .85))), area: null }; if (Math.hypot(x - hx, z - hz) < 9) L.mob.agora = { x, z }; perto = 0; treme = 0; foto = {};
    }
    function fechar() { if (!L) return; L.alvo && cena.remove(L.alvo); L = null; perto = 0; }

    // ---------- luta em grupo ----------
    const VAO = 1.15, FUNDO = 5, LADO = -.7, FALTA = { material: { color: new T.Color(), opacity: 1 }, posar() {}, morrer() {} }; // FALTA: corpo que ainda está chegando pela internet
    // herois e mobs: [{ id, alt, raio }]; perto deste ponto procura o chão mais livre. vira: para que lado a câmera está olhando
    function abrirGrupo(herois, mobs, x, z, vira) {
      const a = vira + Math.PI - .42, sx = Math.sin(a), sz = Math.cos(a), por = (c, frente, lado) => [c[0] + sx * frente + sz * lado, c[1] + sz * frente - sx * lado]; let centro = [x, z], menor = Infinity; x += Math.sin(vira) * 7; z += Math.cos(vira) * 7; // um pouco para dentro da cidade: o portão fica de fundo
      for (let r = 0; r <= 9; r += 1.5) for (let k = 0, n = r ? 12 : 1; k < n; k++) { const c = [x + Math.sin(k / n * 6.283) * r, z + Math.cos(k / n * 6.283) * r]; let ruim = r * .25; for (let f = -3; f <= 5; f += 1) for (let l = -4; l <= 4; l += 1) if (!livre(...por(c, f, l), .3)) ruim++; for (let d = 4; d < 13; d++) for (let l = -3; l <= 3; l += 1.5) if (!livre(c[0] + Math.sin(vira) * d + Math.cos(vira) * l, c[1] + Math.cos(vira) * d - Math.sin(vira) * l, .3)) ruim += .5; // e nada entre a câmera e a luta
        if (ruim < menor) { menor = ruim; centro = c; } }
      const fila = (n, i) => (i - (n - 1) / 2) * VAO, chefe = mobs.find(m => m.chefe), resto = mobs.filter(m => m !== chefe), ator = (d, lugar) => Object.assign(novo(...lugar, d.alt, d.raio), { id: d.id, corpo: null });
      const H = herois.map((d, i) => Object.assign(ator(d, por(centro, -FUNDO / 2 - Math.abs(fila(herois.length, i)) * .18, fila(herois.length, i) + LADO)), { heroi: true }));
      const M = resto.map((d, i) => { const tras = Math.floor(i / 4), n = Math.min(4, resto.length - tras * 4), j = i % 4, l = (Math.floor(j / 2) + 1) * (j % 2 ? 1 : -1) * 1.35 + (chefe ? (j % 2 ? .35 : -.35) : 0); return ator(d, por(centro, FUNDO / 2 - .5 + tras * 1.5 - Math.floor(j / 2) * .4, n === 1 && !chefe ? 0 : l)); });
      if (chefe) M.unshift(ator(chefe, por(centro, FUNDO / 2 + .7, 0)));
      const alvo = new T.Mesh(new T.RingGeometry(.8, 1, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: tinta(0xffc933), toneMapped: false, transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide, fog: false })); alvo.visible = false; cena.add(alvo);
      const lados = Math.max(herois.length, Math.min(5, resto.length + 1)); L = { grupo: true, H, M, centro, vira, fuga: 1, area: null, alvo, larga: Math.max(6, lados * VAO + 2.3), alta: 6 }; for (const h of H) h.contra = M[0]; for (const m of M) { m.corpo = m.corpo || FALTA; m.contra = H[0]; }
      perto = 0; treme = 0; foto = {}; mistura = 1; par(H[0], M[0]);
    }
    const achar = id => L?.grupo && (L.H.find(a => a.id === id) || L.M.find(a => a.id === id));
    function par(h, m) { // quem age agora; quem trocou de adversário no meio do passo desliza em vez de pular
      h = h || L.heroi; m = m || L.mob; for (const [a, o] of [[h, m], [m, h]]) { if (a.contra !== o && a.acao) a.agora = { x: a.x, z: a.z }; a.contra = o; } L.heroi = h; L.mob = m; L.corpo = m.corpo;
    }
    const vestirAtor = (a, corpo) => { a.corpo = corpo; if (L.mob === a) L.corpo = corpo; if (a.fim && !a.heroi) derrubar(a, true); };
    function derrubar(a, ja) { if (a.fim && !ja) return; a.fim = true; if (a.heroi) { agir(a, calmo ? .01 : .75, k => { a.tomba = 1.45 * suave(k, .1, 1) ** 2; if (k > .3) a.faz = 'caido'; }, 'apanhar'); return; } a.acao = null; a.corpo.morto = true; a.corpo.morrer(); if (a.pe) a.pe.visible = false; if (!ja) estouro(ponto(a, .4), 0xfff2c8, 12, { forca: 1.5, vida: .8 }); }
    const levantar = a => { a.fim = false; agir(a, .6, k => { a.tomba = 1.45 * (1 - suave(k)); }, 'guarda'); a.tomba = 0; };
    function comemorar() { perto = 1; L.campeao = { casa: { x: L.centro[0], z: L.centro[1] } }; for (const a of L.H) if (!a.fim) { a.fim = true; if (a.ida) a.agora = { x: a.x, z: a.z }; a.ida = 0; agir(a, .1, () => {}, 'vencer'); } }
    function marcarAlvo(a) { L.alvo.visible = !!a && !a.fim; if (a) { L.alvo.position.set(a.casa.x, altura(a.casa.x, a.casa.z) + .08, a.casa.z); L.alvo.scale.setScalar(.55 + a.raio); } }
    function grupoEmCena(dt) { for (const a of L.H) if (a.corpo) pessoa(a.corpo, a, a.contra, dt); for (const a of L.M) bicho(a, a.contra, a.corpo, a.corpo.pe, a.corpo.larg, a.alt, dt); }

    const giroDe = (a, b) => Math.atan2(b.casa.x - a.casa.x, b.casa.z - a.casa.z);
    function colocar(a, o, dt) { // posição de agora: entre o próprio lugar e o do outro, mais o passo para o lado
      const dx = o.casa.x - a.casa.x, dz = o.casa.z - a.casa.z, d = Math.hypot(dx, dz), k = a.ida * Math.max(0, d - ENCOSTA - a.raio - o.raio) / d; let x = a.casa.x + dx * k + dz / d * a.lado, z = a.casa.z + dz * k - dx / d * a.lado;
      if (a.agora) { const q = 1 - Math.exp(-dt * 7); a.agora.x += (x - a.agora.x) * q; a.agora.z += (z - a.agora.z) * q; if (Math.hypot(a.agora.x - x, a.agora.z - z) < .05) a.agora = null; else ({ x, z } = a.agora); } // chega andando de onde estava no mapa
      a.x = x; a.z = z;
    }
    function heroiEmCena(c, dt, doOutro) { // desenha a pessoa no lugar da luta; a posição dela no mapa não muda
      pessoa(c, quem(!doOutro), quem(doOutro), dt);
    }
    function pessoa(c, a, o, dt) {
      seguir(a); colocar(a, o, dt); if (a.deNovo) { a.deNovo = false; c.boneco.recomecar(); }
      Object.assign(c, { x: a.x, z: a.z, olha: a.faz === 'vencer' ? L.vira : giroDe(a, o), anda: false, lugar: 'cidade', faz: a.faz }); desenharCorpo(c, dt); c.faz = null; c.m.rotation.order = 'YXZ'; c.m.rotation.x = -a.tomba; c.m.position.y += a.alto + a.tomba * .12; if (agora() < a.branco) c.material.color.setScalar(1.9);
    }
    function mobEmCena(dt) { bicho(L.mob, L.heroi, L.corpo, L.pe, L.larg, L.tam, dt); }
    function bicho(a, o, corpo, pe, larg, tam, dt) {
      if (a.fim) return; seguir(a); colocar(a, o, dt); const y = altura(a.x, a.z); if (a.deNovo) { a.deNovo = false; corpo.deNovo?.(); }
      corpo.posar(a.x, .03 + y, a.z, tam, giroDe(a, o), a, dt); if (pe) { pe.visible = true; pe.position.set(a.x, .06 + y, a.z); pe.scale.setScalar(larg * .72 / (1 + a.alto * .5)); pe.material.opacity = .6 / (1 + a.alto); } corpo.material.opacity = 1; if (agora() < a.branco) corpo.material.color.setScalar(1.9); else pintar(a, corpo.material);
    }
    // câmera: chega perto dos dois e centra a cena no pedaço da tela que sobra acima dos botões
    function camera(dt) {
      soltos.forEach(f => f()); const quer = L ? 1 : 0; if (!L && !mistura) return false; mistura = calmo ? quer : quer ? Math.min(1, mistura + dt / .75) : Math.max(0, mistura - dt / .6);
      if (L?.grupo) base.set(L.centro[0], altura(...L.centro) + 1.15, L.centro[1]); else if (L) { const a = L.heroi.casa, b = L.mob.casa; base.set((a.x + b.x) / 2, (altura(a.x, a.z) + altura(b.x, b.z)) / 2 + .95, (a.z + b.z) / 2); }
      if (L && perto) { L.foco = Math.min(1, (L.foco || 0) + dt); const a = (L.campeao || L.heroi).casa, f = suave(L.foco) * (L.campeao ? .1 : .8); base.x += (a.x - base.x) * f; base.z += (a.z - base.z) * f; } // na vitória, quem ganhou vai para o meio
      const w = innerWidth, h = innerHeight, q = L?.area || foto?.area || { x: 0, y: 0, w, h }, topo = q.topo || 0, r = { x: q.x, y: q.y + topo, w: q.w, h: q.h - topo }, tg = Math.tan(cam.fov * Math.PI / 360); if (L && L.area && foto) foto.area = L.area;
      L && (L.zoom = (L.zoom ?? 1) + ((perto && !L.grupo ? .8 : 1) - (L.zoom ?? 1)) * Math.min(1, dt * 3)); if (L) foto.dist = Math.max((L.larga || 3.9) * h / (2 * tg * r.w), (L.alta || 3.5) * h / (2 * tg * r.h)) * L.zoom, foto.vira = L.vira;
      const m = suave(mistura), ang = L?.grupo ? .5 : inclina, d = foto.dist, g = foto.vira; olho.set(base.x + Math.sin(g) * Math.cos(ang) * d, base.y + Math.sin(ang) * d, base.z + Math.cos(g) * Math.cos(ang) * d); olho.y = Math.max(olho.y, altura(olho.x, olho.z) + .8);
      return { olho, mira: mira.copy(base), m, desvio: [(w / 2 - r.x - r.w / 2) * m, (h / 2 - r.y - r.h / 2) * m] };
    }
    function tremor(dt) { treme *= Math.exp(-dt * 7); return treme > .003 ? treme : 0; }
    // retângulo (em pixels da tela) onde cada um fica parado: o jogo põe ali números de dano e efeitos
    const caixa = (a, paraTela) => { const p = paraTela(a.casa.x, 0, a.casa.z), q = paraTela(a.casa.x, a.alt, a.casa.z), h = Math.max(30, p.y - q.y); return { x: p.x - h * .4, y: q.y, w: h * .8, h }; }, caixas = paraTela => L && { heroi: caixa(L.heroi, paraTela), mob: caixa(L.mob, paraTela) };

    return { abrir, fechar, ativa: () => !!L, golpear, golpeDoMob, amparar, reagir, cair, vencer, matar, tremer, heroiEmCena, mobEmCena, camera, tremor, caixas, area: r => { if (L) L.area = r; }, recorte: () => L && !(L.grupo && innerWidth > 480) && L.area, grupo: () => L?.grupo ? L : null, abrirGrupo, par, achar, vestirAtor, derrubar, levantar, comemorar, marcarAlvo, grupoEmCena, caixa,
      noPalco: (x, z) => !!L && (L.grupo ? Math.hypot(x - L.centro[0], z - L.centro[1]) < 6 : Math.hypot(x - (L.heroi.casa.x + L.mob.casa.x) / 2, z - (L.heroi.casa.z + L.mob.casa.z) / 2) < 3.2) }; // quem está ali some enquanto a luta dura, para não tampar a cena
  };
  window.Luta.GOLPES = GOLPES;
})();
