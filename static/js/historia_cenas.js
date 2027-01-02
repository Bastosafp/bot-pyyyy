// /static/js/historia_cenas.js
// Cenas da história com fundo escuro e respostas. Só mostra: não muda nada no servidor.
(function () {
    'use strict';

    const CSS = `
#cena-fundo{position:fixed;inset:0;z-index:9999998;background:#05070d;transition:background .9s ease}
#cena-fundo.luz{background:rgba(255,250,235,.96)}
#cena-fundo.quarto{background:rgba(5,7,13,.12)}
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

    // A cena toca uma vez, para quem ainda não falou com Varek.
    const chave = () => `eldora-abertura-${localStorage.getItem('jogadorEldoraID') || ''}`;
    function vaiAbrir() {
        const p = window.perfilDadosGlobais || window.perfilInicial;
        return !!p && Number(p.level || 1) <= 1 && !p.quests?.q1_varek_recruta && !localStorage.getItem(chave());
    }

    async function abertura(nome, genero) {
        const A = 'Anselmo', filho = /^f/i.test(genero || '') ? 'minha filha' : 'meu filho';
        const fundo = abrirFundo();
        try {
            window.Capital3D?.deitar?.();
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
            fundo.className = 'quarto';
            await falar([
                [A, `${nome}. Acorda. Você estava falando dormindo outra vez.`],
                [A, 'O mesmo sonho?'],
            ]);
            const resposta = await responder([
                'Alguém segurava a minha mão.', 'Quem assobiou?', 'Não lembro de nada antes daqui.',
            ]);
            await falar([
                [A, ['Quando o capitão te achou na praça, a sua mão estava fechada. Como quem segura outra.',
                    'Deve ser o portão. Os guardas assobiam a noite toda.',
                    'Nem precisa. Da praça pra cá, eu lembro por nós dois.'][resposta]],
            ]);
            fundo.className = '';
            await pausa(900);
            window.Capital3D?.levantar?.();
            fundo.className = 'quarto';
            await falar([
                [A, `Faz um inverno que você dorme nesta cama. Quem perguntar de onde você veio, eu digo: é ${filho}.`],
                [A, 'E é verdade. Filho a gente não acha só no berço.'],
                [A, 'O capitão Varek está chamando recrutas na praça. Vai lá ver o que ele quer.'],
                [A, 'Depois volta pra casa. Este quarto é seu.'],
            ]);
        } finally {
            localStorage.setItem(chave(), '1'); // só no fim: quem fechar no meio vê de novo
            window.Capital3D?.levantar?.();
            fundo.remove();
        }
    }

    // Depois que Bento diz o nome (q14), só o jogador pode contar a Anselmo.
    // shortcut: lembrado só neste aparelho; em outro a conversa pode se repetir. Levar ao servidor se um dia valer prêmio.
    const chaveBento = () => `eldora-bento-${localStorage.getItem('jogadorEldoraID') || ''}`;
    function bento() {
        if (window.perfilDadosGlobais?.quests?.q14_selene_o_que_ela_guardava?.status !== 'resgatada') return null;
        return localStorage.getItem(chaveBento()) ? 'contado' : 'contar';
    }

    async function contarBento(genero) {
        const A = 'Anselmo', filha = /^f/i.test(genero || '');
        const fundo = abrirFundo();
        fundo.className = 'quarto';
        try {
            await falar([
                [A, 'Você entrou sem fazer barulho. Você só faz isso quando é coisa séria.'],
            ]);
            const jeito = await responder(['Eu encontrei o Bento.', 'O nome dele era Bento. Não era?', 'Senta um pouco, pai.']);
            await falar([
                ['', 'Anselmo para de enxugar a caneca.'],
                [A, ['Encontrou onde? Não. Espera. Eu já sei pela sua cara.', 'Era. Ninguém diz esse nome aqui faz dois invernos.', 'Você nunca me chamou assim. Então é o Bento.'][jeito]],
                [A, 'Eu ponho um prato a mais toda noite. Digo que é pra você repetir.'],
                [A, 'Ele tinha medo do escuro, sabia? E foi ser guarda.'],
                [A, 'Só me responde uma coisa. Ele estava sozinho?'],
            ]);
            const fim = await responder(['Não. Eu estava com ele.', 'Ele ainda guardava a estrada. Salvou um viajante.', 'Ele sentiu o cheiro da sua sopa.']);
            await falar([
                [A, ['Então está bom. Era só isso que eu queria saber.', 'Mesmo depois? É. É bem a cara dele.', 'Da sopa. Ele reclamava dela todo dia, aquele menino.'][fim]],
                ['', 'Ele ri. Depois não ri mais. Você fica ali até passar.'],
                [A, 'A estrada me levou um filho. E a praça me deu ' + (filha ? 'uma filha' : 'outro') + '.'],
                [A, 'Deixa a capa na parede. O quarto é dos dois.'],
            ]);
            localStorage.setItem(chaveBento(), '1');
        } finally { fundo.remove(); }
    }

    window.EldoraCenas = { abertura, vaiAbrir, bento, contarBento };
})();
