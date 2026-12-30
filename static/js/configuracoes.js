// Tela de Configurações: só mostra e muda preferências guardadas neste aparelho.
(() => {
    const el = id => document.getElementById(id);
    const tela = el('config-eldora');
    const abas = [...tela.querySelectorAll('[role="tab"]')];

    function mostrarNumeros() {
        tela.querySelectorAll('output').forEach(saida => { saida.textContent = el(saida.htmlFor.value).value + '%'; });
    }

    function sincronizar() {
        const som = window.AudioManager;
        el('config-som-ligado').checked = !som.isMuted;
        el('config-volumes').disabled = som.isMuted;
        tela.querySelectorAll('[data-volume]').forEach(barra => { barra.value = som.volumes[barra.dataset.volume]; });
        el('check-capital3d-leve').checked = window.Capital3D.estado().leve;
        el('config-fps').value = window.LimiteFps.estado().limite;
        el('config-fps-mostrar').checked = window.LimiteFps.estado().mostrar;
        const vibra = window.Vibracao;
        el('config-vibracao').disabled = !vibra.disponivel();
        el('config-vibracao').checked = vibra.ligada && vibra.disponivel();
        if (!vibra.disponivel()) el('config-vibracao-nota').textContent = 'Este aparelho não deixa o jogo vibrar';
        el('config-idioma').value = window.obterIdiomaChat();
        mostrarNumeros();
    }

    function escolherAba(aba) {
        abas.forEach(outra => {
            const ativa = outra === aba;
            outra.setAttribute('aria-selected', String(ativa));
            outra.tabIndex = ativa ? 0 : -1;
            el(outra.getAttribute('aria-controls')).hidden = !ativa;
        });
    }

    window.abrirConfiguracoes = () => {
        sincronizar();
        tela.classList.add('aberta');
        el('config-fechar').focus({ preventScroll: true });
    };
    window.fecharConfiguracoes = () => {
        tela.classList.remove('aberta');
        el('btn-abrir-menu')?.focus({ preventScroll: true });
    };

    abas.forEach((aba, i) => {
        aba.addEventListener('click', () => escolherAba(aba));
        aba.addEventListener('keydown', e => {
            const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!passo) return;
            const proxima = abas[(i + passo + abas.length) % abas.length];
            escolherAba(proxima);
            proxima.focus();
        });
    });
    escolherAba(abas[0]);

    tela.addEventListener('input', e => {
        if (e.target.dataset.volume) window.AudioManager.mudarVolume(e.target.dataset.volume, e.target.value);
        mostrarNumeros();
    });
    tela.addEventListener('change', e => {
        // ao soltar a barra, toca uma amostra; a música já muda enquanto arrasta
        if (e.target.dataset.volume && e.target.dataset.volume !== 'musica') window.AudioManager.tocarSFX('som_moeda');
    });
    el('config-som-ligado').addEventListener('change', () => { window.AudioManager.toggleMute(); sincronizar(); });
    el('config-som-padrao').addEventListener('click', () => { window.AudioManager.volumesPadrao(); sincronizar(); });
    el('config-vibracao').addEventListener('change', e => window.Vibracao.ligar(e.target.checked));
    el('config-idioma').addEventListener('change', e => {
        localStorage.setItem('eldoraIdiomaChat', e.target.value);
        window.sincronizarIdiomaChat();
    });

    // nada do que se toca aqui pode chegar ao mapa (andar, atacar, teclas de atalho)
    ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend'].forEach(tipo => tela.addEventListener(tipo, e => e.stopPropagation(), { passive: true }));
    tela.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Escape') return window.fecharConfiguracoes();
        if (e.key !== 'Tab') return;
        const focos = [...tela.querySelectorAll('button, input, select')].filter(x => !x.matches(':disabled') && x.tabIndex >= 0 && x.getClientRects().length);
        const ponta = e.shiftKey ? focos[0] : focos[focos.length - 1];
        if (document.activeElement === ponta) { e.preventDefault(); (e.shiftKey ? focos[focos.length - 1] : focos[0]).focus(); }
    });
})();
