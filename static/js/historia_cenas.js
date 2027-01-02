// /static/js/historia_cenas.js
// Cenas da história com fundo escuro e respostas. Só mostra: não muda nada no servidor.
(function () {
    'use strict';

    const CSS = `
#cena-fundo{position:fixed;inset:0;z-index:9999998;background:#05070d;transition:background .9s ease}
#cena-fundo.luz{background:rgba(255,250,235,.96)}
#cena-fundo.praca{background:rgba(5,7,13,.35)}
#cena-respostas{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:9999999;display:grid;gap:10px;
 width:calc(100% - 24px);max-width:520px;margin:0 auto}
#cena-respostas button{min-height:50px;padding:10px 16px;border-radius:12px;border:2px solid #c9a45c;text-align:left;cursor:pointer;
 background:linear-gradient(160deg,rgba(17,28,48,.97),rgba(7,12,24,.97));color:#eef2f7;font:600 15.5px/1.35 'Segoe UI',Arial,sans-serif}
@media (prefers-reduced-motion:reduce){#cena-fundo{transition:none}}`;

    function abrirFundo() {
        if (!document.getElementById('cena-estilo')) {
            const estilo = document.createElement('style');
            estilo.id = 'cena-estilo';
            estilo.textContent = CSS;
            document.head.appendChild(estilo);
        }
        const fundo = document.createElement('div');
        fundo.id = 'cena-fundo';
        document.body.appendChild(fundo);
        return fundo;
    }

    function responder(opcoes) {
        return new Promise((pronto) => {
            const caixa = document.createElement('div');
            caixa.id = 'cena-respostas';
            opcoes.forEach((texto, i) => {
                const botao = document.createElement('button');
                botao.type = 'button';
                botao.textContent = texto;
                botao.onclick = (e) => { e.stopPropagation(); caixa.remove(); pronto(i); };
                caixa.appendChild(botao);
            });
            document.body.appendChild(caixa);
        });
    }

    const pausa = (ms) => new Promise((pronto) => setTimeout(pronto, ms));
    const falar = (falas) => window.EldoraDialogoRPG.sequencia(falas);

    async function abertura(nome) {
        const V = 'Capitão Varek';
        const fundo = abrirFundo();
        try {
            await falar([
                ['', 'Escuro. Dois assobios curtos e um longo.'],
                ['???', 'Ei. Achei a sua mão. Segura. Isso. Não solta.'],
                ['???', 'Qual é o seu nome? Não lembra? Então escolhe um. Rápido.'],
                ['???', `${nome}. Gostei. Repete até eu mandar parar.`],
                ['', 'Ao longe, muitas vozes murmuram.'],
                ['???', 'Não escuta eles agora. Corre pra luz. Eu vou logo atr...'],
            ]);
            fundo.className = 'luz';
            await pausa(1100);
            fundo.className = 'praca';
            await falar([
                [V, 'Levanta, recruta. O chão da praça não é cama.'],
                [V, 'Virei as costas um instante e você estava aí.'],
                [V, 'Gente da fronteira, aposto. A Arquimaga avisou que viria mais.'],
            ]);
            const resposta = await responder([
                'Não lembro de fronteira nenhuma.', 'Alguém segurava a minha mão.', 'Quem assobiou?',
            ]);
            await falar([
                [V, ['Ninguém lembra. É isso que me incomoda.', 'Quando olhei, não tinha ninguém.',
                    'É o toque do portão. Os guardas usam toda hora.'][resposta]],
                ['', 'Ele abre o caderno.'],
                [V, `Nome: ${nome}. Origem...`],
                [V, 'Deixo em branco. Um dia você me conta.'],
            ]);
        } finally {
            fundo.remove();
        }
    }

    window.EldoraCenas = { abertura };
})();
