// Mapa geral do continente: mostra as regiões, onde o herói está e o caminho a pé até cada uma.
// Só mostra. Ninguém viaja por aqui: as estradas, os portais e as travas de nível continuam valendo.
(() => {
    'use strict';

    // Posições em pixels da imagem static/images/mapa_geral.webp; x e y são o meio da região.
    const LARGURA = 1600, ALTURA = 1820;
    const REGIOES = {
        capital_eldora: { nome: "Capital de Eldora", niveis: null, x: 1250, y: 1255, lado: 310, texto: "Forja, mercado, taverna e os atendentes do reino.", monstros: [] },
        pradaria_inicial: { nome: "Pradaria Inicial", niveis: [1, 5], x: 800, y: 1270, lado: 310, texto: "Campos verdes. Daqui saem quase todas as estradas.", monstros: ["Slimes", "Rei Slime"] },
        dungeon_01: { nome: "Catacumbas", niveis: null, x: 722, y: 1146, lado: 60, texto: "A tumba do Rei Caído, no canto noroeste da Pradaria.", monstros: ["Cavaleiro Caído", "Rei Caído"] },
        floresta_sombria: { nome: "Floresta Sombria", niveis: [5, 10], x: 860, y: 925, lado: 270, texto: "Terras tomadas pelas sombras.", monstros: ["Goblin Batedor", "Ent Jovem", "Lobo Alfa"] },
        pedreira_granito: { nome: "Pedreira de Granito", niveis: [15, 25], x: 810, y: 1595, lado: 235, texto: "Minas e rochas ancestrais.", monstros: ["Kobold Escavador", "Gárgula de Vigia", "Basilisco Jovem"] },
        campos_linho: { nome: "Campos de Linho", niveis: [25, 35], x: 335, y: 1260, lado: 285, texto: "Campos de linho e trilhas rurais.", monstros: ["Espantalho Vivo", "Lobisomem Camponês", "Banshee dos Campos"] },
        pico_grifo: { nome: "Pico do Grifo", niveis: [35, 45], x: 300, y: 925, lado: 285, texto: "Picos altos dos grifos.", monstros: ["Harpia Saqueadora", "Grifo Jovem", "Wyvern Filhote"] },
        mina_ferro: { nome: "Mina de Ferro", niveis: [45, 55], x: 285, y: 620, lado: 230, texto: "Três andares de túneis de ferro.", monstros: ["Kobold Capataz", "Troll da Caverna", "Fantasma de Mineiro"] },
        forja_abandonada: { nome: "Forja Abandonada", niveis: [55, 65], x: 285, y: 340, lado: 215, texto: "Rios de lava e ferreiros que nunca pararam. A entrada fica no fundo da Mina.", monstros: ["Elemental de Fogo", "Autômato com Defeito", "Anão Ferreiro Fantasma"] },
        ruinas_valdhar: { nome: "Ruínas de Valdhar", niveis: [65, 75], x: 580, y: 675, lado: 225, texto: "A cidade portuária do Rei Eskel, parada na noite da traição.", monstros: [] },
        pantano_maldito: { nome: "Pântano Maldito", niveis: [75, 85], x: 885, y: 605, lado: 250, texto: "Ilhas de lama, ossadas e runas antigas.", monstros: ["Carniçal Faminto", "Abominação de Lodo", "Crocodilo Mutante"] },
        picos_gelados: { nome: "Picos Gelados", niveis: [85, 95], x: 1270, y: 875, lado: 290, texto: "Neve, cristais e o santuário no alto da montanha.", monstros: ["Golem de Gelo", "Urso Polar Alfa", "Gigante Congelado"] },
        deserto_ancestral: { nome: "Deserto Ancestral", niveis: [95, 105], x: 1130, y: 283, lado: 290, texto: "O oásis, a tenda das runas e a pirâmide do Faraó.", monstros: ["Chacal Fantasma", "Elemental de Areia", "Faraó Maldito"] }
    };
    // Estradas entre as regiões: as mesmas saídas dos mapas do jogo (conferidas em tests/test_capital_3d.py).
    const ESTRADAS = {
        'pradaria_inicial>capital_eldora': "946,1254 957,1254 968,1254 977,1254 986,1254 993,1254 1001,1253 1007,1253 1014,1252 1020,1252 1026,1252 1032,1251 1038,1251 1045,1250 1052,1250 1059,1250 1067,1249 1076,1249 1086,1249 1096,1249 1104,1249",
        'pradaria_inicial>floresta_sombria': "781,1124 782,1117 784,1111 786,1106 790,1101 794,1098 798,1095 803,1093 809,1091 815,1089 820,1088 826,1086 832,1085 837,1083 842,1080 847,1077 850,1073 853,1069 856,1064 857,1057 857,1052",
        'pradaria_inicial>pedreira_granito': "803,1416 803,1421 803,1425 803,1429 804,1433 804,1436 804,1440 804,1442 805,1445 805,1448 805,1451 806,1453 806,1456 806,1459 807,1462 807,1465 807,1468 807,1472 808,1476 808,1481 808,1485",
        'pradaria_inicial>campos_linho': "654,1211 641,1211 628,1212 617,1214 607,1216 598,1218 590,1221 582,1224 574,1227 567,1230 560,1233 554,1237 546,1240 539,1243 531,1246 522,1248 513,1250 503,1252 491,1253 478,1254 469,1254",
        'pradaria_inicial>picos_gelados': "843,1124 847,1111 856,1100 870,1092 889,1085 912,1080 938,1076 967,1073 998,1071 1030,1069 1062,1068 1094,1066 1126,1064 1156,1062 1184,1059 1209,1054 1231,1049 1249,1041 1261,1032 1269,1020 1270,1011",
        'campos_linho>pico_grifo': "335,1126 335,1121 334,1116 333,1112 331,1108 329,1105 327,1102 325,1099 322,1097 320,1094 317,1092 314,1090 312,1088 309,1085 307,1082 305,1079 303,1076 302,1072 301,1068 300,1063 300,1059",
        'pico_grifo>mina_ferro': "309,797 308,792 308,787 307,783 306,779 305,776 303,772 302,770 300,767 298,764 296,762 295,760 293,757 291,754 290,751 288,748 287,745 286,741 285,737 285,732 285,728",
        'pico_grifo>ruinas_valdhar': "434,1010 448,1009 462,1007 474,1002 487,995 498,987 509,978 519,967 528,955 537,943 545,929 552,915 559,900 564,884 569,869 573,853 577,837 579,821 581,806 582,791 582,781",
        'mina_ferro>forja_abandonada': "285,512 285,507 285,502 285,498 285,494 285,491 285,487 285,484 285,481 285,479 285,476 285,473 285,471 285,468 285,465 285,461 285,458 285,454 285,449 285,445 285,441",
        'floresta_sombria>pantano_maldito': "733,938 725,937 720,934 720,929 722,922 728,914 736,904 746,893 758,881 771,868 785,854 800,840 814,826 829,811 842,797 854,782 865,768 874,755 881,742 884,730 885,722",
        'pantano_maldito>deserto_ancestral': "768,525 757,524 748,523 740,520 734,517 729,513 725,509 723,504 722,499 722,493 724,488 727,482 731,477 736,471 743,467 751,462 759,459 769,456 780,453 792,452 800,452 816,452 832,452 848,453 865,453 882,453 898,453 915,454 931,453 946,453 961,452 976,451 989,450 1001,448 1012,446 1021,443 1029,439 1036,435 1040,430 1043,424 1043,419",
        'picos_gelados>deserto_ancestral': "1142,739 1143,724 1144,709 1147,693 1149,677 1153,661 1157,644 1162,627 1166,610 1171,593 1176,576 1181,559 1186,542 1191,525 1195,508 1199,492 1202,476 1205,460 1207,444 1208,429 1208,419",
        'pradaria_inicial>dungeon_01': "816,1214 738,1208 722,1158"
    };
    const ANDARES = { mina_ferro_2: 'mina_ferro', mina_ferro_3: 'mina_ferro' };

    function caminho(origem, destino) {
        const veioDe = { [origem]: null }, fila = [origem];
        for (const atual of fila) {
            for (const estrada in ESTRADAS) {
                const [a, b] = estrada.split('>');
                const vizinha = a === atual ? b : b === atual ? a : null;
                if (vizinha && !(vizinha in veioDe)) { veioDe[vizinha] = atual; fila.push(vizinha); }
            }
        }
        if (!(destino in veioDe)) return [];
        const passos = [];
        for (let r = destino; r; r = veioDe[r]) passos.unshift(r);
        return passos;
    }

    if (typeof module !== 'undefined' && module.exports) { module.exports = { REGIOES, ESTRADAS, caminho }; return; }

    const pct = (valor, total) => `${valor / total * 100}%`;

    function ondeEstou(cena) {
        const regiao = ANDARES[cena?.regiaoAtual] || cena?.regiaoAtual;
        const r = REGIOES[regiao];
        if (!r) return null;
        const mapa = cena.tilemap;
        // Só nos mapas de um andar a vista de cima cobre o mapa inteiro.
        const exato = !['capital_eldora', 'mina_ferro', 'dungeon_01'].includes(regiao) && mapa?.widthInPixels && cena.player;
        const dentro = v => Math.min(.95, Math.max(.05, v)) - .5;
        return {
            regiao,
            x: r.x + (exato ? dentro(cena.player.x / mapa.widthInPixels) * r.lado : 0),
            y: r.y + (exato ? dentro(cena.player.y / mapa.heightInPixels) * r.lado : 0)
        };
    }

    const linha = (rotulo, classe) => { const p = document.createElement('p'); p.textContent = rotulo; if (classe) p.className = classe; return p; };

    window.abrirMapaGeral = function () {
        if (document.getElementById('mapa-geral')) return;
        const cena = window.jogoEldora?.scene?.getScene('MapaScene');
        const eu = ondeEstou(cena);
        cena?.player?.body?.stop();
        if (cena) cena.isMoving = false;
        cena?.input?.keyboard?.resetKeys?.();

        const janela = document.createElement('dialog');
        janela.id = 'mapa-geral';
        janela.setAttribute('aria-label', 'Mapa de Eldora');
        janela.innerHTML = `<div class="mg-rolagem" tabindex="0"><div class="mg-mapa"><img src="/static/images/mapa_geral.webp?v=1" alt="" draggable="false">
            <svg viewBox="0 0 ${LARGURA} ${ALTURA}" aria-hidden="true"></svg></div></div>
            <h2>Mapa de Eldora</h2>
            <div class="mg-botoes"><button type="button" data-zoom="1.25" aria-label="Aproximar">+</button><button type="button" data-zoom="0.8" aria-label="Afastar">−</button><button type="button" class="mg-fechar" aria-label="Fechar mapa">×</button></div>
            <section class="mg-ficha" aria-live="polite"></section>`;
        const rolagem = janela.querySelector('.mg-rolagem'), mapa = janela.querySelector('.mg-mapa'), ficha = janela.querySelector('.mg-ficha');
        let largura = 0, arrastou = false, pega = null;

        function tamanho(nova) {
            const cx = (rolagem.scrollLeft + rolagem.clientWidth / 2) / (largura || 1), cy = (rolagem.scrollTop + rolagem.clientHeight / 2) / (largura || 1);
            largura = Math.max(600, Math.min(2000, nova));
            mapa.style.width = `${largura}px`;
            rolagem.scrollLeft = cx * largura - rolagem.clientWidth / 2;
            rolagem.scrollTop = cy * largura - rolagem.clientHeight / 2;
        }

        function mostrar(id) {
            const r = REGIOES[id], trava = window.ZONAS_DE_RISCO?.[id], passos = eu ? caminho(eu.regiao, id) : [];
            mapa.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.regiao === id)));
            mapa.querySelector('svg').innerHTML = passos.slice(1).map((b, i) => {
                const pontos = ESTRADAS[`${passos[i]}>${b}`] || ESTRADAS[`${b}>${passos[i]}`];
                return `<polyline class="mg-fundo" points="${pontos}"/><polyline class="mg-rota" points="${pontos}"/>`;
            }).join('');
            const titulo = document.createElement('h3');
            titulo.textContent = r.nome;
            ficha.replaceChildren(titulo);
            if (r.niveis) ficha.append(linha(`Nível ${r.niveis[0]} a ${r.niveis[1]}`));
            if (trava) ficha.append(linha(`Alto risco: só entra a partir do nível ${trava.niveis[0]}`, 'mg-risco'));
            ficha.append(linha(r.texto));
            if (r.monstros.length) ficha.append(linha(`Monstros: ${r.monstros.join(', ')}`));
            if (passos.length) ficha.append(linha(passos.length > 1 ? `Caminho: ${passos.map(p => REGIOES[p].nome).join(' → ')}` : 'Você está aqui', 'mg-caminho'));
        }

        for (const [id, r] of Object.entries(REGIOES)) {
            const b = document.createElement('button'), nome = document.createElement('b');
            b.type = 'button';
            b.dataset.regiao = id;
            if (window.ZONAS_DE_RISCO?.[id]) b.className = 'mg-perigo';
            Object.assign(b.style, { left: pct(r.x, LARGURA), top: pct(r.y, ALTURA), width: pct(r.lado, LARGURA), height: pct(r.lado, ALTURA) });
            nome.textContent = r.nome;
            const nivel = document.createElement('small');
            nivel.textContent = r.niveis ? `Nível ${r.niveis.join(' a ')}` : id === 'dungeon_01' ? 'Masmorra' : 'Cidade';
            nome.append(nivel);
            b.append(nome);
            b.onclick = () => { if (!arrastou) mostrar(id); };
            mapa.append(b);
        }
        if (eu) {
            const pino = document.createElement('i');
            pino.className = 'mg-pino';
            Object.assign(pino.style, { left: pct(eu.x, LARGURA), top: pct(eu.y, ALTURA) });
            mapa.append(pino);
        }

        // No celular o dedo já rola a tela; no computador, arrasta com o mouse.
        rolagem.onpointerdown = e => { arrastou = false; if (e.pointerType === 'mouse') pega = [e.clientX, e.clientY, rolagem.scrollLeft, rolagem.scrollTop]; };
        janela.onpointermove = e => {
            if (!pega) return;
            const dx = e.clientX - pega[0], dy = e.clientY - pega[1];
            if (!arrastou && Math.hypot(dx, dy) < 6) return;
            arrastou = true;
            rolagem.scrollLeft = pega[2] - dx;
            rolagem.scrollTop = pega[3] - dy;
        };
        janela.onpointerup = janela.onpointerleave = () => { pega = null; };
        janela.querySelectorAll('[data-zoom]').forEach(b => { b.onclick = () => tamanho(largura * Number(b.dataset.zoom)); });
        janela.querySelector('.mg-fechar').onclick = () => janela.close();
        // O jogo escuta o teclado e o toque na página inteira: nada daqui chega nele.
        for (const tipo of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel']) janela.addEventListener(tipo, e => e.stopPropagation(), { passive: true });
        janela.onclose = () => { janela.remove(); window.__eldoraDialogAberto = false; };

        document.body.append(janela);
        window.__eldoraDialogAberto = true;
        janela.showModal();
        tamanho(Math.max(rolagem.clientHeight * LARGURA / ALTURA, 760));
        if (eu) {
            rolagem.scrollLeft = eu.x / LARGURA * largura - rolagem.clientWidth / 2;
            rolagem.scrollTop = eu.y / LARGURA * largura - rolagem.clientHeight * .35;
        }
        mostrar(eu?.regiao || 'capital_eldora');
        rolagem.focus({ preventScroll: true });
    };
})();
