// ==========================================
// GERENCIADOR DO HUD DA INVASÃO (VISUAL)
// ==========================================

const CSS_VOTACAO_INVASAO = `
#votacao-invasao{position:fixed;z-index:1000010;left:50%;top:calc(60px + env(safe-area-inset-top,0px));transform:translateX(-50%);box-sizing:border-box;width:min(560px,calc(100vw - 16px));padding:10px;border:1px solid #b8893a;border-radius:12px;background:rgba(20,14,10,.96);color:#f5e6c8;font-family:Cinzel,Georgia,serif;box-shadow:0 8px 28px rgba(0,0,0,.6)}
#votacao-invasao h3{margin:0 0 8px;font-size:15px;text-align:center;color:#f6d37a}
#votacao-invasao h3 b{color:#fff;font-variant-numeric:tabular-nums}
#votacao-invasao div{display:flex;gap:8px;justify-content:center}
#votacao-invasao button{flex:1 1 0;min-width:0;max-width:240px;min-height:96px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;border:1px solid #6b5230;border-radius:9px;background:#2b1e14;color:inherit;font:inherit;cursor:pointer}
#votacao-invasao button[aria-pressed=true]{border-color:#f6d37a;background:#4a3315}
#votacao-invasao button:focus-visible{outline:2px solid #fff}
#votacao-invasao i{font-style:normal;font-size:22px;line-height:1}
#votacao-invasao strong{font-size:13px}
#votacao-invasao span{font:12px/1.25 system-ui,sans-serif;color:#e0cfae}
#votacao-invasao small{margin-top:auto;font:600 12px system-ui,sans-serif;color:#f6d37a}`;

class HudInvasao {
    constructor() {
        this.timerInvasao = null;
        this.tempoRestante = 0; 
        
        // Constrói a interface assim que instanciado
        this.construirInterface();
    }

    construirInterface() {
        if (document.getElementById('hud-invasao')) return;

        const divInvasao = document.createElement('div');
        divInvasao.id = 'hud-invasao';
        
        Object.assign(divInvasao.style, {
            display: 'none'
        });

        divInvasao.innerHTML = `
            <div class="invasao-header">🛡️ DEFESA DO REINO 🛡️</div>
            <div class="invasao-onda" id="invasao-onda-texto">AGUARDANDO...</div>
            <div class="invasao-stats">
                <div class="stat-box">
                    <span class="stat-label">TEMPO RESTANTE</span>
                    <span class="stat-value" id="invasao-tempo">00:00</span>
                </div>
                <div class="stat-box">
                    <span class="stat-label">INIMIGOS VIVOS</span>
                    <span class="stat-value" id="invasao-mobs">0</span>
                </div>
            </div>
        `;

        document.body.appendChild(divInvasao);
    }

    /**
     * Exibe o HUD e inicia o contador com o tempo vindo do servidor
     * @param {number} onda - Número da onda atual (0 para preparação)
     * @param {number} segundos - Segundos restantes calculados pelo Python
     */
    mostrar(onda, segundos) {
        let hud = document.getElementById('hud-invasao');
        if (hud) hud.style.display = 'flex';
        
        const txtOnda = document.getElementById('invasao-onda-texto');
        if (txtOnda) {
            txtOnda.innerText = onda === 0 ? '🔥 PREPARAÇÃO 🔥' : `ONDA ${onda}`;
        }

        this.iniciarRelogio(segundos);
    }

    iniciarRelogio(segundos) {
        if (this.timerInvasao) clearInterval(this.timerInvasao);
    
        // 🛡️ BLINDAGEM ANTI-NaN
        // Se 'segundos' for inválido, tenta usar o que já estava no HUD ou 1800 padrão
        this.tempoRestante = (isNaN(segundos) || segundos === undefined) ? (this.tempoRestante || 1800) : segundos;
    
        const elTempo = document.getElementById('invasao-tempo');
        const formatar = (s) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;

        if (elTempo) elTempo.innerText = formatar(this.tempoRestante);

        this.timerInvasao = setInterval(() => {
            this.tempoRestante--;
            if (this.tempoRestante <= 0) {
                clearInterval(this.timerInvasao);
                this.tempoRestante = 0;
            }
            if (elTempo) elTempo.innerText = formatar(this.tempoRestante);
        }, 1000);
    }

    atualizarContador(quantidade) {
        let elMobs = document.getElementById('invasao-mobs');
        if (elMobs) elMobs.innerText = quantidade;
    }

    // Votação entre as ondas: o servidor manda as opções, os votos e, no fim, a vencedora
    votar(dados, aoVotar) {
        let painel = document.getElementById('votacao-invasao');
        if (!painel) {
            painel = document.createElement('section');
            painel.id = 'votacao-invasao';
            painel.setAttribute('role', 'dialog');
            painel.setAttribute('aria-label', 'Votação de bênção');
            const estilo = document.createElement('style');
            estilo.id = 'estilo-votacao-invasao';
            estilo.textContent = CSS_VOTACAO_INVASAO;
            document.getElementById(estilo.id) || document.head.append(estilo);
            document.body.appendChild(painel);
        }
        clearInterval(this.timerVotacao);
        const fim = Date.now() + dados.segundos * 1000, acabou = Boolean(dados.vencedora);
        const opcoes = acabou ? dados.opcoes.filter(o => o.id === dados.vencedora) : dados.opcoes;
        painel.innerHTML = `<h3>${acabou ? 'Bênção escolhida!' : 'Escolham a bênção do reino <b></b>'}</h3><div>${opcoes.map(o =>
            `<button type="button" data-bencao="${o.id}" aria-pressed="${o.id === dados.meu_voto}" ${acabou ? 'disabled' : ''}><i aria-hidden="true">${o.icone}</i><strong>${o.nome}</strong><span>${o.texto}</span><small>${o.votos} voto${o.votos === 1 ? '' : 's'}</small></button>`).join('')}</div>`;
        painel.querySelectorAll('button').forEach(b => { b.onclick = () => aoVotar(b.dataset.bencao); });
        const relogio = () => {
            const resta = Math.max(0, Math.ceil((fim - Date.now()) / 1000)), el = painel.querySelector('h3 b');
            if (el) el.textContent = `${resta}s`;
            if (!resta) this.fecharVotacao(acabou ? 4000 : 3000);
        };
        clearTimeout(this.sumirVotacao);
        this.sumirVotacao = null;
        relogio();
        if (!acabou) this.timerVotacao = setInterval(relogio, 500);
    }

    fecharVotacao(espera = 0) {
        clearInterval(this.timerVotacao);
        clearTimeout(this.sumirVotacao);
        this.sumirVotacao = setTimeout(() => document.getElementById('votacao-invasao')?.remove(), espera);
    }

    esconder() {
        this.fecharVotacao();
        if (this.timerInvasao) clearInterval(this.timerInvasao);
        
        let hud = document.getElementById('hud-invasao');
        if (hud) {
            // Efeito suave de saída
            hud.style.opacity = '0';
            setTimeout(() => {
                hud.style.display = 'none';
                hud.style.opacity = '1';
            }, 1000);
        }
    }
}