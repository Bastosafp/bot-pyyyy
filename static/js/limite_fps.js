// Limite de quadros por segundo (30 ou 60) e contador na tela. O mapa 3D é desenhado pelo laço do Phaser, então basta segurar esse laço.
(function () {
    'use strict';
    const FOLGA = 2; // ms: a tela nunca avisa no instante exato
    // diz quando o próximo quadro pode sair, ou 0 se ainda é cedo. O limite do próprio Phaser joga fora a sobra de tempo e 30 vira 20 e poucos.
    function proximoQuadro(agora, marcado, intervalo) {
        if (agora < marcado - FOLGA) return 0;
        return Math.max(Math.min(agora, marcado) + intervalo, agora); // o atraso é compensado no próximo; o adiantamento não acumula
    }
    if (typeof module !== 'undefined' && module.exports) { module.exports = { proximoQuadro }; return; }

    let limite = localStorage.getItem('eldora_fps_limite') === '30' ? 30 : 60;
    let mostrar = localStorage.getItem('eldora_fps_mostrar') === '1';
    let placa = null, quadros = 0, desde = 0;

    function contar(agora) {
        quadros++;
        if (agora - desde < 1000) return;
        const fps = Math.round(quadros * 1000 / (agora - desde));
        desde = agora; quadros = 0;
        if (!placa) { placa = document.createElement('div'); placa.id = 'contador-fps'; placa.setAttribute('aria-hidden', 'true'); document.body.append(placa); }
        placa.textContent = fps + ' FPS';
    }

    const passo = Phaser.Core.TimeStep.prototype.step;
    Phaser.Core.TimeStep.prototype.step = function (agora) {
        const proximo = proximoQuadro(agora, this.proximoQuadro || 0, 1000 / limite);
        if (!proximo) return;
        this.proximoQuadro = proximo;
        this._target = 1000 / limite; // senão o Phaser corta o tempo pela metade ao voltar para o jogo
        passo.call(this, agora);
        if (mostrar) contar(agora);
    };

    window.LimiteFps = {
        estado: () => ({ limite, mostrar }),
        limitar(valor) { limite = +valor === 30 ? 30 : 60; localStorage.setItem('eldora_fps_limite', limite); },
        exibir(sim) {
            mostrar = sim; localStorage.setItem('eldora_fps_mostrar', sim ? '1' : '0');
            quadros = 0; desde = performance.now();
            placa?.remove(); placa = null;
        }
    };
})();
