// Confere a média de quadros do limite de FPS em telas de várias velocidades, com pequenos atrasos.
const assert = require('assert');
const { proximoQuadro } = require('../static/js/limite_fps.js');

function media(hz, limite, tremor = 0) {
    let marcado = 0, saiu = 0;
    const total = hz * 20;
    for (let i = 0; i < total; i++) {
        const proximo = proximoQuadro(1000 + i * 1000 / hz + Math.sin(i * 7) * tremor, marcado, 1000 / limite);
        if (proximo) { marcado = proximo; saiu++; }
    }
    return saiu / 20;
}
for (const tremor of [0, 0.8]) {
    for (const hz of [60, 90, 120, 144]) {
        for (const limite of [30, 60]) {
            const m = media(hz, limite, tremor);
            assert(m > limite * 0.93 && m < limite * 1.03, `tela de ${hz} Hz, limite ${limite}: deu ${m}`);
        }
    }
    assert(media(60.3, 60, tremor) > 60.2, 'tela um pouco acima de 60 Hz não pode pular quadro');
    assert(media(22, 30, tremor) > 21.9, 'aparelho lento não perde quadro por causa do limite');
}
console.log('OK: 30 e 60 FPS certos em telas de 60, 90, 120 e 144 Hz; aparelho lento não perde quadros.');
