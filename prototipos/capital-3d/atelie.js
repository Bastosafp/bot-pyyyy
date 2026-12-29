// Página de prova do primeiro personagem no esqueleto universal: move, gira, veste a armadura, mostra os ossos e gera a cartela.
(function () {
  'use strict';
  const $ = id => document.getElementById(id), T = window.THREE, PI = Math.PI, falhou = () => { $('falha').hidden = false; $('info').textContent = ''; };
  if (!T || !window.Esqueleto) return falhou();
  let tinta; try { tinta = new T.WebGLRenderer({ canvas: $('tela'), antialias: true, alpha: true }); } catch (e) { return falhou(); }
  const MOVS = { parado: 'Parado', andar: 'Andar', atacar: 'Atacar', acenar: 'Acenar', conversar: 'Conversar', trabalhar: 'Trabalhar' };
  let mov = 'andar', giro = .45, vira = false, boneco = null, linhas = null, modelo = null; if (matchMedia('(prefers-reduced-motion: reduce)').matches) mov = 'parado';

  tinta.outputEncoding = T.sRGBEncoding; tinta.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60), luzes = () => { const s = new T.DirectionalLight(0xfff2dc, .62); s.position.set(2, 4, 5); return [new T.HemisphereLight(0xffffff, 0x8a7a90, .5), s]; }; cena.add(...luzes());
  const pedra = (r, h, y, cor) => { const m = new T.Mesh(new T.CylinderGeometry(r, r + .04, h, 56), new T.MeshLambertMaterial({ color: cor })); m.position.y = y; return m; }; cena.add(pedra(.9, .12, -.06, 0xa08a7c), pedra(1.02, .14, -.19, 0x7c6a68));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(30,14,20,.6)'); g.addColorStop(1, 'rgba(30,14,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const mancha = new T.Mesh(new T.PlaneGeometry(1.1, .9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); mancha.rotation.x = -PI / 2; mancha.position.y = .004; cena.add(mancha);

  function medir() {
    const p = $('palco'), w = p.clientWidth, h = p.clientHeight; tinta.setSize(w, h, false); cam.aspect = w / h; const tg = Math.tan(cam.fov * PI / 360), d = Math.max(1.5 / tg, 1.0 / tg / cam.aspect); cam.position.set(0, 1.1 + d * .13, d); cam.lookAt(0, 1.12, 0); cam.updateProjectionMatrix();
  }

  // cartela: 3 colunas (passo, parado, passo) × 4 linhas (baixo, esquerda, direita, cima)
  function cartela(modelo) {
    const N = 128, Z = 2, L = N * Z, alvo = new T.WebGLRenderTarget(L, L), camF = new T.OrthographicCamera(-1.08, 1.08, 1.12, -1.04, .1, 20), f = new T.Scene(), b = window.Esqueleto.criar(modelo), px = new Uint8Array(4 * L * L), q = document.createElement('canvas'), antes = window.Esqueleto.espessura.value;
    alvo.texture.encoding = T.sRGBEncoding; f.add(...luzes(), b.grupo); camF.position.set(0, 2.2, 8); camF.lookAt(0, 1, 0); q.width = q.height = L; const qc = q.getContext('2d'), fc = $('cartela').getContext('2d'), im = qc.createImageData(L, L); fc.imageSmoothingQuality = 'high';
    for (const id in PECAS) if (usando[id]) equipar(b, id, modelos[id]); $('cartela').getContext('2d').clearRect(0, 0, N * 3, N * 4); window.Esqueleto.espessura.value = .014; tinta.setRenderTarget(alvo);
    [0, -PI / 2, PI / 2, PI].forEach((ang, l) => [['andar', .218], ['parado', 0], ['andar', .654]].forEach(([m, t], col) => {
      b.grupo.rotation.y = ang; b.mover(m, 0, t); tinta.clear(); tinta.render(f, camF); tinta.readRenderTargetPixels(alvo, 0, 0, L, L, px);
      for (let y = 0; y < L; y++) im.data.set(px.subarray((L - 1 - y) * 4 * L, (L - y) * 4 * L), y * 4 * L); qc.putImageData(im, 0, 0); fc.drawImage(q, col * N, l * N, N, N);
    }));
    tinta.setRenderTarget(null); alvo.dispose(); window.Esqueleto.espessura.value = antes; b.soltar();
  }

  for (const [k, v] of Object.entries(MOVS)) { const b = document.createElement('button'); b.textContent = v; b.dataset.k = k; b.onclick = () => { mov = k; if (k === 'acenar' || k === 'conversar') vira = true; marcar(); }; $('movs').append(b); }
  const marcar = () => { for (const b of $('movs').children) b.setAttribute('aria-pressed', b.dataset.k === mov); }; marcar();
  // equipamento: a cartela também sai com o que estiver em uso
  const PECAS = { elmo: ['elmo_ferro', 'Elmo de Ferro', 'cabeca'], peitoral: ['peitoral_ferro', 'Peitoral de Ferro', 'peito'], calcas: ['calcas_ferro', 'Calças de Ferro', 'pernas'], botas: ['botas_ferro', 'Botas de Ferro', 'pes'], luvas: ['luvas_ferro', 'Luvas de Ferro', 'maos'], colar: ['colar_ferro', 'Colar de Ferro', 'pescoco'], anel: ['anel_ferro', 'Anel de Ferro', 'dedo'], brinco: ['brinco_ferro', 'Brinco de Ferro', 'orelha'], espada: ['espada_ferro', 'Espada de Ferro', 'mao'] }, modelos = {}, usando = {};
  const equipar = (b, id, m) => PECAS[id][2] === 'mao' ? b.segurar(m) : b.vestir(PECAS[id][2], m), textoDe = id => (PECAS[id][2] === 'mao' ? ['Pegar ', 'Guardar '] : ['Vestir ', 'Tirar '])[+!!usando[id]] + PECAS[id][1];
  for (const id in PECAS) {
    const b = document.createElement('button'); b.id = id; b.disabled = true; b.textContent = textoDe(id); b.setAttribute('aria-pressed', false); $('pecas').append(b);
    b.onclick = () => { usando[id] = !usando[id]; equipar(boneco, id, usando[id] ? modelos[id] : null); b.textContent = textoDe(id); b.setAttribute('aria-pressed', usando[id]); if (linhas) $('ossos').onclick(); cartela(modelo); };
  }
  $('ossos').onclick = () => {
    if (!boneco) return; const on = !linhas; $('ossos').setAttribute('aria-pressed', on); boneco.contorno.visible = !on;
    if (on) { boneco.corpo.material = Object.assign(boneco.corpo.material.clone(), { transparent: true, opacity: .35, depthWrite: false }); linhas = new T.SkeletonHelper(boneco.grupo); linhas.material.depthTest = false; cena.add(linhas); }
    else { boneco.corpo.material.dispose(); boneco.corpo.material = boneco.pintura; cena.remove(linhas); linhas.geometry.dispose(); linhas.material.dispose(); linhas = null; }
  };
  let px = null; const tela = $('tela');
  tela.addEventListener('pointerdown', e => { vira = false; px = e.clientX; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', e => { if (px === null) return; giro += (e.clientX - px) * .011; px = e.clientX; });
  for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, () => { px = null; });
  tela.addEventListener('keydown', e => { const d = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (d) { vira = false; giro += d; e.preventDefault(); } });
  const olho = new ResizeObserver(medir); olho.observe($('palco')); medir();

  let antes = 0, quadros = 0, desde = 0;
  function passo(agora) {
    requestAnimationFrame(passo); const dt = Math.min(.05, (agora - antes) / 1000 || 0); antes = agora; if (vira) giro += (Math.round(giro / 2 / PI) * 2 * PI - giro) * Math.min(1, dt * 8); if (boneco) { boneco.mover(mov, dt); boneco.grupo.rotation.y = giro; } tinta.render(cena, cam);
    quadros++; if (boneco && agora - desde > 1000) { $('info').textContent = 'Arraste para girar · ' + Math.round(quadros * 1000 / (agora - desde)) + ' quadros por segundo'; quadros = 0; desde = agora; }
  }
  requestAnimationFrame(passo);
  window.Esqueleto.carregar('aventureiro').then(m => { modelo = m; boneco = window.Esqueleto.criar(m); boneco.pintura = m.material; cena.add(boneco.grupo); cartela(m);
    return Promise.all(Object.keys(PECAS).map(id => window.Esqueleto.carregar(PECAS[id][0]).then(p => { modelos[id] = p; $(id).disabled = false; }, e => { console.error(e); $(id).textContent = PECAS[id][1] + ' não abriu. Recarregue a página'; }))); }).catch(e => { console.error(e); falhou(); });
})();
