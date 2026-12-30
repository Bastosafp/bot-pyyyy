// audio_manager.js - Central de Áudio do Mundo de Eldora

// De 0 a 100. No padrão, cada som sai na altura em que sempre saiu; acima dele, sai mais alto.
const VOLUME_PADRAO = { geral: 100, musica: 50, efeitos: 60 };

function lerVolumes() {
    let salvo = null;
    try { salvo = JSON.parse(localStorage.getItem("eldora_volumes")); } catch (_) {}
    return Object.fromEntries(Object.entries(VOLUME_PADRAO).map(([tipo, padrao]) => {
        const valor = salvo?.[tipo];
        return [tipo, Number.isFinite(valor) ? Math.max(0, Math.min(100, valor)) : padrao];
    }));
}

// O iPhone ignora audio.volume: lá o som passa por um controle de ganho.
const VOLUME_TRAVADO = (() => { const a = new Audio(); a.volume = 0.5; return a.volume !== 0.5; })();
let contextoSom = null;

// O iPhone só solta o som depois de um toque, e o prende de novo após uma ligação.
if (VOLUME_TRAVADO) ["touchend", "click"].forEach(tipo => window.addEventListener(tipo, () => contextoSom?.resume(), { capture: true, passive: true }));

// 📳 Vibração: acompanha alguns efeitos, mesmo com o som desligado. Só treme em quem ligou nas Configurações.
const VIBRACOES = { som_monstro: 40, som_critico: 90, som_level_up: [60, 60, 160] };
const Vibracao = {
    ligada: localStorage.getItem("eldora_vibracao") === "1",
    // dentro do Telegram quem vibra é o próprio aplicativo; fora dele, o iPhone não deixa páginas vibrarem
    telegram: ["android", "ios"].includes(window.Telegram?.WebApp?.platform) && window.Telegram.WebApp.isVersionAtLeast("6.1") ? window.Telegram.WebApp.HapticFeedback : null,
    disponivel() { return Boolean(this.telegram || (navigator.vibrate && navigator.maxTouchPoints > 0)); },
    ligar(sim) {
        this.ligada = sim;
        localStorage.setItem("eldora_vibracao", sim ? "1" : "0");
        this.vibrar("som_critico"); // amostra
    },
    vibrar(chave) {
        if (!this.ligada || !VIBRACOES[chave] || !this.disponivel()) return;
        if (!this.telegram) navigator.vibrate(VIBRACOES[chave]);
        else if (chave === "som_level_up") this.telegram.notificationOccurred("success");
        else this.telegram.impactOccurred(chave === "som_critico" ? "heavy" : "medium");
    }
};
window.Vibracao = Vibracao;

function criarSom(link) {
    const som = new Audio();
    if (VOLUME_TRAVADO) {
        som.crossOrigin = "anonymous";
        contextoSom = contextoSom || new (window.AudioContext || window.webkitAudioContext)();
        som.ganho = contextoSom.createGain();
        contextoSom.createMediaElementSource(som).connect(som.ganho).connect(contextoSom.destination);
        contextoSom.resume();
    }
    som.src = link;
    return som;
}

const AudioManager = {
    // Configurações Iniciais
    isMuted: localStorage.getItem("eldora_muted") === "true",
    volumes: lerVolumes(),

    musicaAtual: null,
    chaveAtual: null,
    srcAtual: null,
    chaveSilenciada: null,

    listaSfx: [],

    audioDesbloqueado: false,
    audioUnlock: null,

    // 🎵 DICIONÁRIO DE SONS (Centralizado)
    assets: {
        bgm_batalha: [
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/batalha/battle1.mp3",
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/batalha/battle2.mp3",
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/batalha/battle3.mp3",
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/batalha/battle4.mp3",
        ],
        // ⚔️ GUERRA DE CLÃS
        bgm_guerra_clans: [
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/sons_guerra_clan/guerra_batalha1.mp3",
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/sons_guerra_clan/guerra_batalha2.mp3",
            "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/sons_guerra_clan/guerra_batalha3.mp3",
        ],

        bgm_capital: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/regioes/capital.mp3",
        bgm_pradaria: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/regioes/pradaria.mp3",
        bgm_floresta: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/regioes/floresta.mp3",
        som_spawn: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/regioes/som_spawn.mp3",
        som_espada: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/ataque/attack.mp3",
        som_critico: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_critico.mp3",
        som_monstro: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/ataque/monster-bite.mp3",
        som_vitoria: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_vitoria.mp3",
        som_magia: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/ataque/magic.mp3",
        som_fogo: "https://raw.githubusercontent.com/Eldorabotpy/static-img/refs/heads/main/assets/game_sons/ataque/fire.mp3",
        // Efeitos CC0 do Kenney (créditos em static-img/assets/game_sons/efeitos/CREDITOS.md)
        som_level_up: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_level_up.mp3",
        som_missao: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_missao.mp3",
        som_cura: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_cura.mp3",
        som_coleta: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_coleta.mp3",
        som_moeda: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_moeda.mp3",
        som_compra_item: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_compra_item.mp3",
        som_turno: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_turno.mp3",
        som_notificacao: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_notificacao.mp3",
        som_clique: "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/game_sons/efeitos/som_clique.mp3",
    },
    // ========================================================
    // 🔓 DESBLOQUEAR ÁUDIO NO TELEGRAM / WEBVIEW
    // ========================================================

    desbloquearAudio() {

        if (
            this.isMuted
            ||
            this.audioDesbloqueado
        ) {
            return;
        }


        try {

            if (!this.audioUnlock) {

                this.audioUnlock =
                    new Audio(
                        "data:audio/wav;base64,"
                        +
                        "UklGRiwAAABXQVZFZm10IBAAAAABAAEA"
                        +
                        "QB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA=="
                    );


                this.audioUnlock.volume =
                    0.01;
            }


            const tentativa =
                this.audioUnlock.play();


            if (
                tentativa
                &&
                typeof tentativa.then ===
                    "function"
            ) {

                tentativa
                    .then(
                        () => {

                            this.audioDesbloqueado =
                                true;


                            this.audioUnlock.pause();


                            this.audioUnlock.currentTime =
                                0;


                            console.log(
                                "🔊 [ÁUDIO] Desbloqueado."
                            );
                        }
                    )
                    .catch(
                        erro => {

                            console.warn(
                                "⚠️ [ÁUDIO] "
                                + "Ainda bloqueado:",
                                erro
                            );
                        }
                    );


            } else {

                this.audioDesbloqueado =
                    true;
            }


        } catch (
            erro
        ) {

            console.warn(
                "⚠️ [ÁUDIO] "
                + "Falha ao desbloquear:",
                erro
            );
        }
    },
    // 🎚️ VOLUMES (tela de Configurações)
    ajustarVolume(som, tipo, base) {
        const volume = Math.min(1, base * (this.volumes.geral / 100) * (this.volumes[tipo] / VOLUME_PADRAO[tipo]));
        if (som.ganho) som.ganho.gain.value = volume;
        else som.volume = volume;
    },

    definirVolumes(volumes) {
        this.volumes = volumes;
        if (this.musicaAtual) this.ajustarVolume(this.musicaAtual, "musica", 0.3);
        try {
            localStorage.setItem("eldora_volumes", JSON.stringify(volumes));
        } catch (erro) {
            console.warn("Não foi possível salvar o volume:", erro);
        }
    },

    mudarVolume(tipo, valor) {
        this.definirVolumes({ ...this.volumes, [tipo]: Number(valor) });
    },

    volumesPadrao() {
        this.definirVolumes({ ...VOLUME_PADRAO });
    },

    // 🔊 FUNÇÃO PARA TOCAR EFEITOS (SFX)
    tocarSFX(chave) {
        Vibracao.vibrar(chave);
        if (this.isMuted || !this.assets[chave]) return;

        let sfx = criarSom(this.assets[chave]);
        this.ajustarVolume(sfx, "efeitos", ({ som_clique: 0.3, som_coleta: 0.5, som_moeda: 0.5, som_turno: 0.45 })[chave] ?? 0.6);
        sfx.play().catch(e => console.warn("Áudio bloqueado:", e));
        this.listaSfx.push(sfx);

        // Limpa a memória quando o som acabar
        sfx.onended = () => {
            this.listaSfx = this.listaSfx.filter(s => s !== sfx);
        };
    },

    // 🎼 FUNÇÃO PARA MÚSICA DE FUNDO (BGM)
    tocarMusica(chave) {

        // ====================================================
        // 🎵 A MESMA CATEGORIA JÁ ESTÁ TOCANDO
        //
        // Importantíssimo para listas aleatórias:
        // não sorteia outra música se a categoria
        // atual já estiver ativa.
        // ====================================================

        if (
            this.chaveAtual === chave
            &&
            this.musicaAtual
        ) {

            return;
        }


        // Com o som desligado, lembra qual música tocar quando religar.
        if (this.isMuted) {
            this.chaveSilenciada = chave;
            return;
        }


        let linkMusica =
            this.assets[chave];


        if (
            Array.isArray(
                linkMusica
            )
        ) {

            if (
                !linkMusica.length
            ) {

                return;
            }


            const indexAleatorio =
                Math.floor(
                    Math.random()
                    *
                    linkMusica.length
                );


            linkMusica =
                linkMusica[
                    indexAleatorio
                ];
        }


        if (!linkMusica) {

            return;
        }


        this.pararMusica();


        this.chaveAtual =
            chave;


        this.srcAtual =
            linkMusica;


        this.musicaAtual =
            criarSom(
                linkMusica
            );


        this.musicaAtual.loop =
            true;


        this.ajustarVolume(this.musicaAtual, "musica", 0.3);


        this.musicaAtual
            .play()
            .catch(
                e =>
                    console.warn(
                        "BGM bloqueada:",
                        e
                    )
            );
    },

    pararMusica() {
        this.chaveSilenciada = null;
        if (this.musicaAtual) {
            this.musicaAtual.pause();
            this.musicaAtual.currentTime = 0;
            this.musicaAtual.removeAttribute('src'); // Limpeza profunda para evitar vazamentos
            this.musicaAtual.load();
            this.musicaAtual = null;
            this.chaveAtual = null;
            this.srcAtual = null;
        }
    },

    pararTudo() {
        this.pararMusica();
        this.listaSfx.forEach(s => {
            s.pause();
            s.src = "";
        });
        this.listaSfx = [];
    },

    // 🔕 BOTÃO MESTRE: LIGA/DESLIGA
    toggleMute() {
        this.isMuted = !this.isMuted;

        try {
            localStorage.setItem("eldora_muted", this.isMuted);
        } catch (erro) {
            console.warn("Não foi possível salvar a preferência de som:", erro);
        }
        
        if (this.isMuted) {
            const chave = this.chaveAtual;
            this.pararTudo();
            this.chaveSilenciada = chave;
        } else if (this.chaveSilenciada) {
            this.tocarMusica(this.chaveSilenciada);
        }

        return this.isMuted;
    }
};

// Exporta para ser usado em qualquer lugar (combate.js ou mapa.js)
window.AudioManager = AudioManager;

// Clique suave nos botões da interface (respeita o mudo; ignora o loot do mapa, que tem som próprio).
(function () {
    let ultimoClique = 0;
    document.addEventListener('pointerdown', (e) => {
        const alvo = e.target && e.target.closest && e.target.closest('button, .modern-btn, [role="button"]');
        if (!alvo || alvo.disabled || alvo.closest('.loot-mapa-item')) return;
        const agora = performance.now();
        if (agora - ultimoClique < 90) return;
        ultimoClique = agora;
        AudioManager.tocarSFX('som_clique');
    }, { capture: true, passive: true });
})();
