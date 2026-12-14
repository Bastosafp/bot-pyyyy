'use strict';
(() => {
  const overlay = document.getElementById('asset-loader');
  const shell = document.getElementById('site-shell');
  const progress = document.getElementById('asset-progress');
  const status = document.getElementById('loader-status');
  const retry = document.getElementById('loader-retry');
  overlay.tabIndex = -1;
  overlay.focus({ preventScroll: true });
  shell.inert = true;
  shell.setAttribute('aria-busy', 'true');
  const classIds = ['guerreiro','mago','assassino','cacador','curandeiro','berserker','samurai','monge','bardo'];
  const urls = [...new Set([
    'assets/eldora-keyart.webp',
    'assets/classes/official/guerreiro_m.webp','assets/class-scenes/guerreiro.webp',
    'assets/classes/official/mago_f.webp',
    ...Array.from(document.images, img => img.getAttribute('src')).filter(Boolean),
    'assets/eldora-world-chibi.webp','assets/eldora-ruins.webp','assets/eldora-creatures.webp',
    ...classIds.flatMap(id => ['m','f'].map(g => `assets/classes/official/${id}_${g}.webp`))
  ])];
  const prepared = new Map();
  // Retain decoded images so tabs reuse prepared assets during this visit.
  window.eldoraPreparedImages = prepared;
  let running = false;
  let released = false;
  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      let finished = false;
      const end = (error) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        img.onload = img.onerror = null;
        if (error) reject(error);
        else { prepared.set(url, img); resolve(); }
      };
      const timer = setTimeout(() => end(new Error('timeout')), 20000);
      img.decoding = 'async';
      img.onload = async () => {
        try {
          if (img.decode) await img.decode();
          if (!img.naturalWidth) throw new Error('empty image');
          end();
        } catch (error) { end(error); }
      };
      img.onerror = () => end(new Error('image unavailable'));
      img.src = url;
    });
  }
  async function prepare() {
    if (running || released) return;
    running = true;
    retry.hidden = true;
    const pending = urls.filter(url => !prepared.has(url));
    let position = 0;
    const showProgress = () => {
      const percent = Math.floor(prepared.size / urls.length * 100);
      progress.value = percent;
      status.textContent = `Preparando imagens: ${percent}% · ${prepared.size} de ${urls.length}`;
    };
    showProgress();
    async function worker() {
      while (position < pending.length) {
        const url = pending[position++];
        try { await loadImage(url); } catch { /* Retry failed assets without losing successful work. */ }
        showProgress();
      }
    }
    await Promise.all(Array.from({ length: Math.min(6, pending.length) }, worker));
    running = false;
    if (prepared.size !== urls.length) {
      status.textContent = `A conexão não concluiu ${urls.length - prepared.size} imagem(ns). Tente novamente para entrar com todas as artes prontas.`;
      retry.hidden = false;
      retry.focus();
      return;
    }
    progress.value = 100;
    status.textContent = 'Tudo pronto. Bem-vindo a Eldora!';
    // Two frames allow eager page images to pick up their decoded, cached resources.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    released = true;
    overlay.hidden = true;
    shell.inert = false;
    shell.removeAttribute('aria-busy');
    document.body.classList.remove('is-loading');
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
    if (overlay.contains(document.activeElement)) document.querySelector('.wordmark').focus({ preventScroll: true });
    window.dispatchEvent(new Event('eldora:assets-ready'));
  }
  retry.addEventListener('click', prepare);
  window.addEventListener('online', () => { if (!released) prepare(); });
  prepare().catch(() => {
    running = false;
    status.textContent = 'Não foi possível preparar as imagens. Verifique sua conexão e tente novamente.';
    retry.hidden = false;
  });
})();
