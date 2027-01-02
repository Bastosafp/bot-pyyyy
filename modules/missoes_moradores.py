# modules/missoes_moradores.py
"""Missões curtas dos moradores da Capital: secundárias, sem trava entre elas e fora da história principal.

Entram em QUESTS_DATA (missoes.py) e FALAS (historia_falas.py). O id é mNN_<npc>_<assunto>: o mapa 3D e o
guia leem o npc dali para saber de quem é a missão que já foi aceita.
"""

_REGIOES = {
    "capital_eldora": "Capital, fora do Portão Sul",
    "pradaria_inicial": "Pradaria Inicial",
    "floresta_sombria": "Floresta Sombria",
    "pedreira_granito": "Pedreira de Granito",
    "campos_linho": "Campos de Linho",
    "pico_grifo": "Pico do Grifo",
    "mina_ferro": "Mina de Ferro",
    "forja_abandonada": "Forja Abandonada",
}


def _missao(nivel, npc, titulo, regiao, objetivo, alvos, xp, ouro, item, quantos):
    return {
        "titulo": titulo,
        "npc": npc,
        "level_req": nivel,
        "pre_req": None,
        "secundaria": True,
        "objetivo": objetivo,
        "regiao_objetivo": regiao,
        "regiao_nome": _REGIOES[regiao],
        "requer_monstros_na_regiao": True,
        "req_itens": {},
        "req_abates": {alvo: quantidade for alvo, (_, quantidade) in alvos.items()},
        "nomes_abates": {alvo: nome for alvo, (nome, _) in alvos.items()},
        "recompensas": {"xp": xp, "gold": ouro, "itens": {item: quantos}},
    }


MISSOES_MORADORES = {
    "m04_flora_canteiro": _missao(
        4, "flora", "O canteiro da Flora", "capital_eldora",
        "Slimes Terra comem as raízes das flores que a Flora plantou fora do Portão Sul. Derrote 6 e volte à Loja do Reino.",
        {"slime_terra": ("Slime Terra", 6)}, 150, 120, "pocao_cura_leve", 3),
    "m07_costureira_botoes": _missao(
        7, "costureira", "Botões de presa", "floresta_sombria",
        "Goblins levaram a caixa de botões da Costureira. Derrote 5 Goblins Batedores e 3 Lobos Magros na Floresta Sombria e volte à Loja de Skins.",
        {"goblin_batedor": ("Goblin Batedor", 5), "lobo_magro": ("Lobo Magro", 3)}, 250, 150, "pocao_mana_leve", 3),
    "m10_barda_cancao": _missao(
        10, "barda", "A canção sem final", "floresta_sombria",
        "Os espectros da floresta cantam o verso que falta na canção da Barda. Derrote 4 Espectros do Bosque e volte à Taverna.",
        {"espectro_do_bosque": ("Espectro do Bosque", 4)}, 500, 250, "pergaminho_de_reparo", 1),
    "m13_paracelso_sopa": _missao(
        13, "paracelso", "Sopa que não é sopa", "floresta_sombria",
        "Paracelso precisa dos esporos frescos da Floresta Sombria. Derrote 6 Cogumelos Gigantes e 3 Javalis com Presas e volte à Casa de Alquimia.",
        {"cogumelo_gigante": ("Cogumelo Gigante", 6), "javali_com_presas": ("Javali com Presas", 3)}, 900, 350, "pocao_cura_media", 2),
    "m16_refinador_cheiro": _missao(
        16, "refinador", "Cheiro de ferro", "pedreira_granito",
        "Kobolds cavam a Pedreira atrás de ferro velho. Derrote 5 Kobolds Escavadores e 3 Tatus de Rocha e volte à Casa de Refino.",
        {"kobold_escavador": ("Kobold Escavador", 5), "tatu_de_rocha": ("Tatu de Rocha", 3)}, 1100, 450, "nucleo_de_forja", 1),
    "m19_merlin_olhos": _missao(
        19, "merlin", "Olhos de pedra", "pedreira_granito",
        "Merlin quer saber o que transforma os pássaros da Pedreira em pedra. Derrote 4 Salamandras de Pedra e 2 Basiliscos Jovens e volte à tenda dele.",
        {"salamandra_de_pedra": ("Salamandra de Pedra", 4), "basilisco_jovem": ("Basilisco Jovem", 2)}, 1500, 600, "pocao_mana_media", 2),
    "m22_lyria_nao_voltou": _missao(
        22, "lyria", "Quem não voltou", "pedreira_granito",
        "Um entregador da Guilda não voltou da Pedreira. Abra caminho: derrote 4 Gárgulas de Vigia e 4 Golens de Pedra Pequenos e volte à Guilda.",
        {"gargula_de_vigia": ("Gárgula de Vigia", 4), "golem_de_pedra_pequeno": ("Golem de Pedra Pequeno", 4)}, 1900, 750, "pedra_de_aprimoramento", 1),
    "m25_mercadora_carroca": _missao(
        25, "mercadora", "A carroça parada", "campos_linho",
        "A carroça da Mercadora ficou presa nos Campos de Linho. Derrote 5 Espantalhos Vivos e 4 Lobisomens Camponeses e volte ao Mercado.",
        {"espantalho_vivo": ("Espantalho Vivo", 5), "lobisomem_campones": ("Lobisomem Camponês", 4)}, 2500, 1000, "pergaminho_de_reparo", 1),
    "m29_costureira_seda": _missao(
        29, "costureira", "Seda de verdade", "campos_linho",
        "A Costureira precisa de seda boa. Derrote 8 Vermes de Seda e 4 Gnomos de Jardim Travessos nos Campos de Linho e volte à Loja de Skins.",
        {"verme_de_seda": ("Verme de Seda", 8), "gnomo_de_jardim_travesso": ("Gnomo de Jardim Travesso", 4)}, 3500, 1300, "pocao_cura_media", 3),
    "m33_intendente_bandeira": _missao(
        33, "intendente", "A bandeira nova", "campos_linho",
        "O Portão Sul está sem bandeira. Derrote 6 Pássaros Roc Gigantes e 5 Banshees dos Campos e volte à Sede do Clã.",
        {"passaro_roc_gigante": ("Pássaro Roc Gigante", 6), "banshee_dos_campos": ("Banshee dos Campos", 5)}, 4500, 1600, "nucleo_de_forja", 2),
    "m38_flora_fita": _missao(
        38, "flora", "A fita do alto", "pico_grifo",
        "As harpias levaram uma fita azul da janela da Flora. Derrote 8 Harpias Saqueadoras e 4 Corvos Carniceiros Gigantes e volte à Loja do Reino.",
        {"harpia_saqueadora": ("Harpia Saqueadora", 8), "corvo_carniceiro_gigante": ("Corvo Carniceiro Gigante", 4)}, 6500, 2000, "pedra_de_aprimoramento", 2),
    "m43_barda_ninho": _missao(
        43, "barda", "O ninho de ouro", "pico_grifo",
        "Dizem que os grifos dormem em ninhos de ouro, e a Barda quer a verdade. Derrote 5 Grifos Jovens e 5 Elementais do Ar Menores e volte à Taverna.",
        {"grifo_jovem": ("Grifo Jovem", 5), "elemental_do_ar_menor": ("Elemental do Ar Menor", 5)}, 8500, 2500, "pocao_mana_media", 3),
    "m49_refinador_turno": _missao(
        49, "refinador", "Turno da noite", "mina_ferro",
        "Alguém martela de noite na Mina de Ferro. Derrote 8 Kobolds Capatazes e 6 Slimes de Ferrugem e volte à Casa de Refino.",
        {"kobold_capataz": ("Kobold Capataz", 8), "slime_de_ferrugem": ("Slime de Ferrugem", 6)}, 11000, 3200, "nucleo_de_forja", 3),
    "m55_merlin_engrenagens": _missao(
        55, "merlin", "Engrenagens com saudade", "forja_abandonada",
        "As máquinas da Forja Abandonada ainda esperam os donos. Derrote 6 Autômatos com Defeito e 5 Cães de Caça de Metal e volte à tenda do Merlin.",
        {"automato_com_defeito": ("Autômato com Defeito", 6), "cao_de_caca_de_metal": ("Cão de Caça de Metal", 5)}, 14000, 3800, "pedra_de_aprimoramento", 3),
    "m62_paracelso_fogo": _missao(
        62, "paracelso", "Fogo engarrafado", "forja_abandonada",
        "Paracelso quer uma chama que não se apague. Derrote 7 Salamandras de Fogo e 6 Elementais de Fogo na Forja Abandonada e volte à Casa de Alquimia.",
        {"salamandra_de_fogo": ("Salamandra de Fogo", 7), "elemental_de_fogo": ("Elemental de Fogo", 6)}, 19000, 4800, "pocao_cura_grande", 2),
}

N, VC = "", "Você"

FALAS_MORADORES = {
    "m04_flora_canteiro": {
        "aceite": [
            ("Flora", "Plantei um canteiro fora do Portão Sul. Hoje de manhã só achei buracos."),
            (VC, "Coelhos?"),
            ("Flora", "Coelho não deixa gosma. São slimes de terra. Comem tudo pela raiz."),
            ("Flora", "Tire seis de lá para mim? Se sobrar alguma flor, é sua."),
        ],
        "conclusao": [
            (N, "Você põe no balcão uma muda torta, com uma flor só."),
            ("Flora", "Sobrou uma! Essa é teimosa. Vou chamar de Teimosa."),
            (VC, "Você dá nome às flores?"),
            ("Flora", "Dou. O que tem nome a gente não esquece de regar."),
        ],
    },
    "m07_costureira_botoes": {
        "aceite": [
            ("Costureira", "Sumiu a minha caixa de botões. Duzentos botões! E uma pegada de goblin no tapete."),
            (VC, "O que um goblin quer com botões?"),
            ("Costureira", "Pregar nos lobos, pelo que me contaram. Vá ver. E me traga o que der."),
        ],
        "conclusao": [
            (N, "Um dos lobos usava mesmo um colete. Com onze botões, todos tortos."),
            ("Costureira", "Onze. E costurados com ponto de cruz. O goblin leva jeito."),
            ("Costureira", "Dos dentes que você trouxe eu faço o resto. Botão de presa não quebra nunca."),
        ],
    },
    "m10_barda_cancao": {
        "aceite": [
            ("Barda", "Tenho uma canção antiga que para no meio. Minha avó também não sabia o fim."),
            ("Barda", "Um lenhador jura que os espectros da floresta cantam o resto. Vá ouvir por mim?"),
            (VC, "E se eles não quiserem cantar?"),
            ("Barda", "Aí você faz o que sabe fazer. Mas ouça primeiro."),
        ],
        "conclusao": [
            (N, "Você canta o que ouviu: \"e subiram a montanha cantando, de mãos dadas\"."),
            ("Barda", "De mãos dadas. Bonito. E depois?"),
            (VC, "Depois eles param. Todos no mesmo lugar."),
            ("Barda", "Então não é canção sem final. É gente que parou de cantar."),
            (N, "Ela guarda o alaúde. Naquela noite a Taverna fecha mais cedo."),
        ],
    },
    "m13_paracelso_sopa": {
        "aceite": [
            ("Paracelso", "Preciso de esporo de cogumelo gigante. Fresco! Os javalis comem tudo antes de mim."),
            (VC, "É para uma poção?"),
            ("Paracelso", "É... para uma sopa. Anote aí: sopa. Se alguém perguntar, é sopa."),
        ],
        "conclusao": [
            (N, "O caldeirão borbulha verde. O cheiro é de chuva e de meia velha."),
            (VC, "Isso não é sopa."),
            ("Paracelso", "Não. É um calmante para quem não dorme. Ainda não funciona em ninguém."),
            ("Paracelso", "Mas você não dormiu em pé só de cheirar, então falta pouco. Tome, pelo trabalho."),
        ],
    },
    "m16_refinador_cheiro": {
        "aceite": [
            ("Refinador", "Sinta isso. Cheiro de ferro vindo da Pedreira. E lá só tem granito."),
            (VC, "Alguém achou um veio?"),
            ("Refinador", "Ou enterrou alguma coisa. Os kobolds já estão cavando. Chegue antes deles."),
        ],
        "conclusao": [
            (N, "Você entrega o que os kobolds juntavam: pregos, ferraduras e um anel de corrente gasto."),
            ("Refinador", "Os pregos eu derreto. As ferraduras também."),
            ("Refinador", "O anel, não. Tem um risco aqui que parece letra. Vou limpar com calma."),
        ],
    },
    "m19_merlin_olhos": {
        "aceite": [
            ("Merlin", "Comprei um pardal de pedra perfeito. Até as penas. Sabe qual é o problema?"),
            (VC, "Ninguém esculpiu."),
            ("Merlin", "Ninguém esculpiu! Há um basilisco na Pedreira, e as salamandras vivem em volta dele."),
            ("Merlin", "Vá lá, mas não o encare. Olhe para os pés. Ele tem pés horríveis, você vai ver."),
        ],
        "conclusao": [
            (N, "Merlin pinga uma gota no pardal de pedra. Uma pena fica marrom. Depois outra."),
            ("Merlin", "Está vendo? Quem vira pedra não morreu. Só ficou esperando alguém."),
            (N, "O pardal dá uma volta na tenda, derruba três frascos e vai embora."),
            ("Merlin", "Paguei caro naquele pardal."),
        ],
    },
    "m22_lyria_nao_voltou": {
        "aceite": [
            ("Lyria", "Um entregador saiu para a Pedreira há três dias. O nome dele é Nilo."),
            ("Lyria", "Aventureiro cai e aparece de novo na cidade. Entregador, não."),
            ("Lyria", "As gárgulas fecharam o caminho. Abra para mim? Eu não quero riscar esse nome."),
        ],
        "conclusao": [
            (N, "Nilo entra na Guilda mancando, com a bolsa de cartas no peito."),
            ("Nilo", "Fiquei três dias dentro de um forno velho. Os golens passavam e eu segurava o espirro."),
            (N, "Lyria abre o livro e escreve ao lado do nome dele: \"voltou\"."),
            ("Lyria", "Você não sabe como é raro eu usar essa palavra. Obrigada."),
        ],
    },
    "m25_mercadora_carroca": {
        "aceite": [
            ("Mercadora", "Minha carroça parou nos Campos de Linho. O cocheiro voltou a pé, branco feito farinha."),
            (VC, "O que ele viu?"),
            ("Mercadora", "Diz que os espantalhos mudavam de lugar quando ele piscava. E que algo uivou."),
            ("Mercadora", "Conheço toda estrada daqui. Naquela, espantalho nunca andou. Limpe o caminho."),
        ],
        "conclusao": [
            ("Mercadora", "A carroça chegou! Faltou só um queijo. Foi você?"),
            (VC, "Foi o lobisomem."),
            ("Mercadora", "Sei. Ele deixou migalha na sua gola."),
            ("Mercadora", "Está pago. Quem abre a estrada come de graça."),
        ],
    },
    "m29_costureira_seda": {
        "aceite": [
            ("Costureira", "Vou precisar de seda de verdade. A dos vermes dos Campos é a melhor que existe."),
            ("Costureira", "Cuidado com os gnomos. Eles amarram o cadarço da gente."),
            (VC, "É para alguma festa?"),
            ("Costureira", "Tomara. O último vestido que fiz com ela foi para um enterro."),
        ],
        "conclusao": [
            (N, "Ela passa a seda entre os dedos, bem devagar."),
            ("Costureira", "A moça tinha dezenove anos. Fiz a barra três vezes. Queria que ficasse certo."),
            ("Costureira", "Esta aqui vai virar roupa de quem está vivo. Já decidi."),
        ],
    },
    "m33_intendente_bandeira": {
        "aceite": [
            ("Intendente", "O vento rasgou a bandeira do Portão Sul. Portão sem bandeira parece casa vazia."),
            ("Intendente", "Quero penas de Roc no mastro, para ela ser vista de longe."),
            (VC, "E as banshees?"),
            ("Intendente", "Gritam toda noite perto do portão. Meus guardas não dormem. Resolva as duas coisas."),
        ],
        "conclusao": [
            (N, "A bandeira nova sobe. No Portão Sul, um guarda assobia: dois curtos e um longo."),
            ("Intendente", "Portão aberto. Fazia tempo que eles não davam esse toque com vontade."),
            ("Intendente", "Se um dia isto aqui precisar ser defendido, eu já sei quem chamar."),
        ],
    },
    "m38_flora_fita": {
        "aceite": [
            ("Flora", "Deixei uma fita azul secando na janela. Uma harpia levou."),
            (VC, "Posso comprar outra para você."),
            ("Flora", "Não. Tem que ser aquela. Era de uma amiga."),
            (N, "É a primeira vez que você vê a Flora sem sorrir."),
        ],
        "conclusao": [
            (N, "A fita estava no ninho mais alto, entre colheres e moedas. Inteira."),
            ("Flora", "Ela diria que eu sou boba por chorar por uma fita."),
            (VC, "O que aconteceu com ela?"),
            ("Flora", "Um dia eu conto. Hoje eu só quero guardar isto num lugar sem janela."),
        ],
    },
    "m43_barda_ninho": {
        "aceite": [
            ("Barda", "Dizem que grifo dorme em ninho de ouro. Já cantei isso mil vezes."),
            ("Barda", "Ontem uma criança me perguntou se é verdade. E eu não soube responder."),
            (VC, "Então eu subo lá e olho."),
            ("Barda", "Cuidado com o vento. Lá em cima ele tem mãos."),
        ],
        "conclusao": [
            (VC, "Não é ouro. É palha."),
            ("Barda", "Palha. Mil vezes mentindo."),
            (VC, "Mas de manhã o sol bate nela. E aí é ouro."),
            (N, "A Barda fica quieta. Depois pega o alaúde e muda um verso."),
        ],
    },
    "m49_refinador_turno": {
        "aceite": [
            ("Refinador", "Tenho recebido ferro da Mina batido de noite. Quem está batendo?"),
            (VC, "A Mina não fecha à noite?"),
            ("Refinador", "Fecha. Por isso perguntei. Ponha os capatazes para fora e olhe as bigornas."),
        ],
        "conclusao": [
            (VC, "Eram kobolds. Mas uma bigorna estava quente, e não havia ninguém perto."),
            ("Refinador", "Meu avô contava isso. Mineiro que não bateu a saída continua no turno."),
            (N, "Ele tira do bolso um cartão de ponto velho e fura a marca da saída."),
            ("Refinador", "Pronto. Quem quer que seja, pode ir para casa."),
        ],
    },
    "m55_merlin_engrenagens": {
        "aceite": [
            ("Merlin", "Esta engrenagem gira sozinha. Sempre para o mesmo lado: o da Forja Abandonada."),
            (VC, "Magia?"),
            ("Merlin", "Saudade. Máquina bem feita sente falta de quem dava corda nela."),
            ("Merlin", "As de lá ficaram bravas de tanto esperar. Desligue as que puder, com respeito."),
        ],
        "conclusao": [
            (N, "O último cão de metal não atacou. Deitou aos seus pés e parou."),
            ("Merlin", "Ele achou que você era o dono. Foi o melhor jeito de parar."),
            (N, "Merlin põe a engrenagem na mesa. Ela não gira mais."),
        ],
    },
    "m62_paracelso_fogo": {
        "aceite": [
            ("Paracelso", "Preciso de um fogo que não se apague. Salamandra e elemental, misturados."),
            (VC, "Outra sopa?"),
            ("Paracelso", "Não. Uma lamparina honesta. A que eu fazia apagava os sonhos de quem ficava perto."),
            ("Paracelso", "Fiz isso por um ano e chamei de remédio. Quero fazer uma que só dê luz."),
        ],
        "conclusao": [
            (N, "A chama nova é pequena e firme. Não tem cheiro nenhum."),
            ("Paracelso", "Fiquei uma hora olhando para ela. Dormi na cadeira e sonhei com a minha mãe."),
            ("Paracelso", "Funciona. Leve isto. Eu tenho uma lamparina para trocar na torre."),
        ],
    },
}
