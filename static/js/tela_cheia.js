// Tela cheia: o jogo ocupa a tela toda do celular.
// No Telegram usa a API do Mini App. No navegador do celular, o navegador só
// permite tela cheia depois de um toque, então ela é pedida no primeiro toque.
(function () {
    var tg = window.Telegram && window.Telegram.WebApp;
    if (tg && tg.initData) {
        try { tg.expand(); } catch (e) { /* versão antiga do Telegram */ }
        try {
            if (typeof tg.requestFullscreen === 'function' && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0')) {
                tg.requestFullscreen();
            }
        } catch (e) { /* Telegram sem suporte a tela cheia */ }
        return;
    }

    // Já aberto como app instalado (APK ou atalho): o manifesto cuida da tela cheia.
    var jaInstalado = window.matchMedia && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    // Só em telas de toque: no computador a tela cheia automática atrapalha.
    var toque = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var raiz = document.documentElement;
    var pedir = raiz.requestFullscreen || raiz.webkitRequestFullscreen;
    if (jaInstalado || !toque || !pedir) return;

    function entrarTelaCheia() {
        if (document.fullscreenElement || document.webkitFullscreenElement) return;
        try {
            var resultado = pedir.call(raiz, { navigationUI: 'hide' });
            if (resultado && typeof resultado.catch === 'function') resultado.catch(function () {});
        } catch (e) { /* navegador recusou; o jogo segue normal */ }
    }

    document.addEventListener('pointerup', entrarTelaCheia, { once: true, passive: true });
})();
