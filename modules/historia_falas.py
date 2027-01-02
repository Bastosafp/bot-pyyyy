# modules/historia_falas.py
"""Falas da história em balões. Só texto: regra, alvo e prêmio ficam em missoes.py.

Cada fala é (quem, texto) ou (quem, texto, quando), onde `quando(quests)` diz se ela
aparece para aquele jogador. `quem` vazio é narração. Limite: 140 letras por balão.
Momentos: "aceite", "antes_de_decidir", "decisao:<id da escolha>" e "conclusao".
"""

from modules.missoes_moradores import FALAS_MORADORES

V, S, T, N = "Capitão Varek", "Arquimaga Selene", "Mestre Thorek", ""
VOZ, MORTO, M, VC = "???", "Sussurro", "Malvoren", "Você"


def _q(quest_id, campo, *valores):
    return lambda quests: (quests.get(quest_id) or {}).get(campo) in valores


def _ajudou_bento(quests):
    caravana = quests.get("q3_varek_provacao") or {}
    return caravana.get("decisao_alma") == "libertar" or caravana.get("decisao_foco") == "selar"


_MALVOREN_FICA = [
    (N, "Ele abaixa a arma."),
    (M, "Eldora é acesa com gente. Eu vou apagar. Me ajude."),
    (M, "Você eu não firo. Um dia vai entender."),
]

FALAS = {
    # ---------------------------------------------------------------- ATO I
    "q1_varek_recruta": {
        "resumo": "Você ouve os mortos. Varek não ouve nada.",
        "aceite": [
            (V, "Você é da casa do Anselmo. Fui eu que te levei pra lá, da praça."),
            (N, "Ele abre o caderno, escreve o seu nome e para na linha de baixo."),
            (V, "Origem... Deixo em branco. Um dia você me conta."),
            (V, "Anotei a sua escolha. Os slimes estão nas hortas. Derrube cinco e volte."),
            (N, "Você sai da Capital. Um ruído corre pela pradaria."),
            (MORTO, "Ainda há alguém..."),
            (N, "Você olha em volta. Ninguém."),
        ],
        "conclusao": [
            (V, "Cinco slimes. Contei. Você volta com mais jeito do que foi."),
            (MORTO, "A estrada guarda os que ficaram para trás."),
            (V, "Que cara é essa? Eu não ouvi nada. Tome a sua paga."),
            (N, "Você se afasta. Outra voz, rápida, bem perto do ouvido."),
            (VOZ, "Esses falam bonito, né? Eu não."),
        ],
    },
    "q2_varek_defesas": {
        "resumo": "O assobio do seu sonho quer dizer \"portão aberto\".",
        "aceite": [
            (V, "Anotei. A caravana vai passar por aquela estrada. Quero o caminho limpo."),
            (V, "Quatro slimes azuis e quatro venenosos. Depois volte e me conte."),
            (N, "Noite. A mesma voz devagar."),
            (MORTO, "A caravana... não deixem a estrada em silêncio."),
        ],
        "conclusao": [
            (V, "A estrada aguentou. Você também. Tome a sua paga."),
            (N, "No portão, um guarda assobia: dois curtos e um longo. É o assobio do seu sonho."),
            (V, "Esse toque? Dois curtos e um longo. Quer dizer \"portão aberto\"."),
            (VC, "Eu ouvi isso antes de acordar na praça."),
            (V, "Só a Guarda usa esse toque. Anotei. Não quer dizer que eu acreditei."),
            (MORTO, "A caravana guarda uma alma."),
            (N, "Varek continua escrevendo. Ele não ouviu."),
        ],
    },
    "q3_varek_provacao": {
        "resumo": "Um guarda morto protegia a caravana. A sombra dele te segue.",
        "aceite": [
            (V, "Anotei. Três batedores goblins cercaram a caravana. Tem um viajante lá. Corra."),
            (MORTO, "A estrada... ajude-nos."),
        ],
        "conclusao": [
            (V, "O viajante está vivo. Já me contou a parte dele. Anotei a sua."),
            (N, "Na saída, uma sombra de guarda anda ao seu lado por alguns passos."),
            ("Sombra", "Você me ouve? Então sabe como é.", _q("q3_varek_provacao", "decisao_alma", "escutar")),
            ("Sombra", "Você tem cheiro de sopa. Que saudade."),
            (N, "Ela some no meio da praça."),
            (V, "Procure a Arquimaga Selene. Ela pediu para ver quem chega da fronteira."),
        ],
    },
    "q4_selene_classe": {
        "resumo": "Sua classe não foi aprendida. Suas mãos lembraram.",
    },
    "q5_thorek_profissao": {
        "resumo": "Thorek percebeu: você já trabalhou antes. Onde?",
        "aceite": [
            (T, "Chega mais perto. Aqui se escolhe ofício pela mão, não pela conversa."),
            (T, "Pegue a ferramenta que a sua mão pedir. Depois volte e me mostre."),
        ],
        "conclusao": [
            (N, "Você pega a ferramenta. O primeiro golpe sai certo."),
            (T, "Hum. Aprendiz erra o primeiro golpe. Sempre. Você não errou."),
            (T, "Você já fez isso antes. Onde?"),
            (VC, "Não lembro."),
            (T, "Sua mão lembra. Ferro não mente, e mão também não. Tome a sua paga."),
        ],
    },
    "q5a_varek_coroa_das_gosmas": {
        "resumo": "Um pedaço de cristal tem vozes dentro.",
        "aceite": [
            (V, "Um slime de coroa engoliu um cristal. Eu queria que fosse piada."),
            (V, "Traga o fragmento antes que a Pradaria inteira vire gosma."),
        ],
        "conclusao": [
            (N, "O fragmento sai morno da gosma. Quando você fecha a mão, ouve dezenas de vozes."),
            ("Vozes", "Queremos ir para casa."),
            (V, "Morno? Está gelado, recruta. Olha aqui."),
            (V, "Vou embrulhar isso. A Arquimaga precisa ver."),
            ("Barda", "Vozes, é? Todo aventureiro me diz que só ele ouve. Engraçado."),
        ],
    },
    "q5b_varek_ecos_floresta": {
        "resumo": "Os mortos andam para a Capital, como se alguém chamasse.",
        "aceite": [
            (V, "Olhe o mapa. Todos os espectros andam para o mesmo lado: a Capital."),
            (V, "Fantasma não faz isso, recruta. Alguma coisa está chamando."),
        ],
        "conclusao": [
            (N, "O último totem cai. Um espectro aponta para o norte, onde brilha o Cristal da Capital."),
            ("Espectro", "Portão... aberto..."),
            (V, "Foi isso que ele disse? Nenhum portão meu está aberto."),
            (V, "Anotei. Tome a sua paga. E não conte isso na taverna."),
        ],
    },
    "q5c_selene_tumulos_sem_nome": {
        "resumo": "A Bruxa é inocente. Ela cuida de túmulos sem nome.",
        "aceite": [
            (S, "Este fragmento aponta sempre para o mesmo lugar: o coração da Floresta."),
            (S, "Os lenhadores dizem que a Bruxa chama os mortos lá. Veja antes de acreditar."),
            (S, "Esse lugar me assusta. Um dia te digo por quê."),
        ],
        "conclusao": [
            (N, "Centenas de túmulos, todos sem nome. A Bruxa das Poções varre as folhas de um deles."),
            ("Bruxa das Poções", "Chamar os mortos? Eu limpo as pedras deles. Coisa que a sua cidade nunca fez."),
            ("Bruxa das Poções", "Alguém raspou os nomes, um por um. Isso dá trabalho, sabia?"),
            (S, "Centenas... Obrigada por me contar. Eu precisava ouvir de alguém."),
            (S, "Não vou fingir que não sei de nada. Só não consigo dizer ainda."),
        ],
    },
    "q6_selene_grimorio": {
        "resumo": "Os mortos vão para a Capital. E uma árvore te reconheceu.",
        "aceite": [
            (S, "Preciso de dez ectoplasmas e dez couros de Lobo Alfa. Com eles, abro o seu Grimório."),
            (S, "A Floresta não perdoa pressa. Vá com calma, e volte."),
        ],
        "conclusao": [
            (N, "No caminho de volta, uma árvore com rosto abre os olhos. Só para você."),
            ("Árvore", "De pé outra vez?"),
            (N, "Antes que você responda, ela fecha os olhos."),
            (S, "O rastro deste ectoplasma corre todo para o mesmo lado. Para cá."),
            (S, "Pronto. Seu Grimório está aberto. Cuide bem dele."),
            (N, "Na saída, você vê Paracelso levar um frasco de ectoplasma para a torre. Já é noite."),
        ],
    },
    "q7_selene_guildas": {
        "resumo": "Todo aventureiro ouve vozes. E a fronteira está vazia.",
        "aceite": [
            (S, "Você tem um Grimório. Falta a cidade saber disso."),
            (S, "Vá à Pedreira e mostre que controla o que despertou. Eu escrevo a sua carta."),
        ],
        "conclusao": [
            (N, "Um dos kobolds carregava um caco de cristal. Ele murmura na sua mão."),
            ("Lyria", "Vozes? Deixe eu anotar. Guerreiro, mago, arqueiro... todos dizem a mesma coisa."),
            ("Lyria", "E todos vêm da fronteira. Olhe o livro."),
            ("Mercadora", "Da fronteira? Passei por lá a vida toda. Não mora ninguém há vinte anos."),
            ("Paracelso", "O ectoplasma? É para a lamparina da Arquimaga. Ela não dorme há um ano."),
            (S, "Aqui está a sua carta. Agora a cidade conhece o seu nome."),
        ],
    },
    "q7b_varek_muralhas_de_lapides": {
        "resumo": "As muralhas são lápides. A filha de Varek morreu há um ano.",
        "aceite": [
            (V, "Trinta anos encostado nesta pedra. Quem reparou nas letras foi a Nara, minha filha."),
            (V, "Era aprendiz da Selene. A febre a levou há um ano."),
            (V, "São lápides. Descubra de onde vieram. Ela ia querer saber."),
        ],
        "conclusao": [
            (N, "No fundo da escavação há uma porta com uma coroa partida. Dela, um túnel desce até as Catacumbas."),
            (V, "Então a minha muralha é feita de túmulos."),
            ("Mestre Bórin", "Eu li os nomes quando consertei o muro. Me mandaram calar. Calei."),
            (V, "Vamos ouvir o que o morto lá de baixo tem a dizer."),
        ],
    },
    "q7c_varek_ultima_palavra": {
        "resumo": "O Rei Caído diz que foi traído pela coroa de Eldora.",
        "aceite": [
            (V, "Rei morto não costuma falar. Se este falar, quero cada palavra."),
        ],
        "conclusao": [
            (N, "O Rei Caído larga a espada. Por um instante, parece enxergar você."),
            ("Rei Caído", "Fui traído pela coroa que vocês servem."),
            (N, "Varek escuta tudo. Depois olha para a bandeira e não bate continência."),
            (V, "Servi essa coroa a vida toda. Se for verdade, eu preciso saber."),
            (N, "Fim do Ato I: Os Sussurros."),
        ],
    },
    "q8_selene_eco_das_catacumbas": {
        "resumo": "Os mortos podem te seguir por vontade própria.",
        "aceite": [
            (S, "O Rei Caído guarda uma alma que não se rendeu. Enfrente-o e traga dez ectoplasmas."),
            (S, "Depois veremos se a sua Centelha aguenta esse laço. Não tenha pressa de dizer sim."),
        ],
        "conclusao": [
            (N, "Os ecos se juntam em volta de Selene. Nenhum deles está preso."),
            (S, "Você não mandou. Você pediu, e eles vieram."),
            (S, "O necromante pede. A corrente obriga."),
            (N, "Ela apaga as velas e esconde a mão direita na manga."),
            (S, "O caminho do Necromante está aberto. Se quiser seguir por ele, venha falar comigo."),
        ],
    },
    # --------------------------------------------------------------- ATO II
    "q9_varek_palavras_do_rei": {
        "resumo": "Os mortos dos Campos eram do reino do Rei Eskel.",
        "aceite": [
            (V, "As banshees dos Campos repetem a frase do Rei, palavra por palavra."),
            (V, "Não acredito em fantasma que acusa coroa. Mas quero ter certeza. Traga a verdade."),
        ],
        "conclusao": [
            (N, "Nos trapos dos espantalhos há uma coroa partida ao meio e um nome bordado: Eskel."),
            (N, "Na estrada, um arco com cristal acende quando você passa. Varek passa, e ele apaga."),
            (V, "Nunca acendeu para mim. Nem para ninguém que eu conheça."),
            (N, "Ali perto, uma estátua de urso tem o nome raspado."),
            (V, "Os mortos daqui eram gente desse Eskel. E nunca me ensinaram esse nome. Por quê?"),
        ],
    },
    "q10_selene_linho_e_cinzas": {
        "resumo": "Quando um espírito some, o Cristal brilha mais forte.",
        "aceite": [
            (S, "Os lobisomens dos Campos eram gente comum. Quebre o ciclo deles, por favor."),
            (S, "Os livros da torre não falam desse reino. Alguém arrancou as páginas."),
            (S, "Guarde bem esse brasão. Há quem não queira vê-lo."),
        ],
        "conclusao": [
            (N, "O linho volta a nascer claro. Mas, a cada espírito que some, o Cristal da Capital brilha mais."),
            ("Paracelso", "O Cristal? É maré de mana. Sobe e desce. Coisa normal. Boa noite."),
            (N, "Ele respondeu rápido demais."),
            (S, "Você reparou no Cristal. Não vou dizer que é engano seu."),
            (S, "Há coisas que ainda não consigo contar. Esta é uma delas."),
        ],
    },
    "q11_varek_registro_apagado": {
        "resumo": "O povo de Valdhar entrou na montanha e nunca saiu.",
        "aceite": [
            (V, "Um moleiro guardou o último registro do reino de Eskel. Está no alto do moinho."),
            (V, "Os Rocs fizeram ninho em cima, e os gnomos espalharam as páginas. Traga o que sobrar."),
        ],
        "conclusao": [
            ("Registro", "\"Há trezentos anos, numa só noite, o povo de Valdhar entrou na montanha. Ninguém saiu.\""),
            ("Registro", "\"Os navios foram para o oeste, além da bruma. Levaram a rainha.\""),
            ("Paracelso", "Medi o Cristal de novo. Não há maré nenhuma. Eu me enganei. Ou quis me enganar."),
            (V, "Isto me lembra outro registro: o do enterro da minha filha."),
            (V, "Selene me pediu para não abrir o caixão. Eu não abri."),
            (V, "A página fica comigo, no quartel. Ninguém arranca mais nada.",
             _q("q11_varek_registro_apagado", "escolha", "entregar_varek")),
            (V, "Fique com a página. Você vai achar o que falta nela.",
             _q("q11_varek_registro_apagado", "escolha", "guardar")),
            (V, "Quando você leu os nomes, os camponeses tiraram o chapéu. Eu vi.",
             _q("q11_varek_registro_apagado", "escolha", "ler_em_voz_alta")),
        ],
    },
    "q12_thorek_estrada_antiga": {
        "resumo": "O clã de Thorek fez as correntes que prenderam o povo.",
        "aceite": [
            (T, "Há ferro cravado na rocha do Pico. Onde tem corrente, teve ferreiro."),
            (T, "Eu conheço cada marca de forja deste reino. Abra caminho, e eu leio a pedra."),
        ],
        "conclusao": [
            (N, "Thorek limpa um anel de ferro com o polegar. Debaixo da ferrugem há uma marca."),
            (T, "Esta marca é do meu clã. Meus avós forjaram as correntes que arrastaram aquele povo."),
            (T, "E a coroa da Capital? Já olhei de perto. É só metade de uma coroa."),
            (N, "Ele guarda o martelo e fica um tempo sem falar."),
            (T, "Se foi o meu clã que abriu aquele portão... Não. Deixe. Tome a sua paga."),
        ],
    },
    "q13_varek_oferta_do_arauto": {
        "resumo": "Malvoren acusa: as luzes da Capital queimam gente.",
        "aceite": [
            (V, "Uma fenda se abriu no Pico, e alguém fala lá dentro. Descubra quem é. E volte com vida."),
        ],
        "antes_de_decidir": [
            (N, "Você conta a Varek o que viu no Pico: uma lápide raspada e, sobre ela, uma fenda."),
            (N, "Um homem envolto em sombra saiu de dentro e fez uma reverência."),
            (M, "Eu me chamo Malvoren. Fui conselheiro do Rei Eskel."),
            (M, "Conte as luzes da sua cidade. Depois conte os túmulos vazios."),
        ],
        "decisao:ouvir_malvoren": [
            (M, "Obrigado. Faz muito tempo que ninguém me deixa terminar uma frase."), *_MALVOREN_FICA],
        "decisao:recusar_malvoren": [
            (M, "É justo. Não peço que confie em mim. Peço que conte as luzes."), *_MALVOREN_FICA],
        "decisao:enfrentar_malvoren": [
            (M, "Está no seu direito. Eu também atacaria. Só me deixe terminar."), *_MALVOREN_FICA],
        "conclusao": [
            (N, "A fenda se fechou. De volta à Capital, Varek ouve tudo, pálido."),
            (V, "Acesa com gente. Não sei o que isso quer dizer. Já não gostei."),
            (V, "Vou dobrar a guarda. E nós vamos falar com Selene. Agora."),
            (N, "À noite, a voz rápida volta."),
            (VOZ, "Como é mesmo o nome daquilo? Deixa. Já foi."),
        ],
    },
    "q14_selene_o_que_ela_guardava": {
        "resumo": "Há pessoas presas no Cristal. Selene sempre soube.",
        "aceite": [
            (S, "Feche a porta, por favor. Você merece a verdade, e vai ouvir."),
            (S, "Antes, preciso de ajuda no Pico. A fenda está deformando as criaturas do ninho."),
            (S, "Se Malvoren usar aquele ninho, teremos wyverns nos muros. Vá com cuidado. Eu não vou fugir."),
        ],
        "antes_de_decidir": [
            (S, "Obrigada por voltar. Vou te contar uma parte. Repare que eu disse parte."),
            (S, "Há pessoas no Cristal. Minha ordem guarda isso desde a fundação. Eu sempre soube."),
            (S, "É o povo de Valdhar. Entraram em fila, cada um com o nome gravado em ferro."),
            (N, "Você pensa nos fantasmas que derrotou nos Campos."),
            (S, "Houve quem fugisse da fila. Mas o nome já estava no ferro. Quando o fantasma cai, o ferro puxa."),
            (S, "Cada fantasma que você derrotou foi para lá. Eu devia ter te contado antes."),
            (S, "Pergunte o nome antes do golpe. Nome dito segura, e ele descansa."),
            (N, "A sombra da caravana espera na porta. Você pergunta o nome dela."),
            ("Bento", "Você me deixou ir, e eu agradeço. Mas ninguém descansa sem nome. O meu é Bento.", _ajudou_bento),
            ("Bento", "Bento. Ninguém tinha perguntado.", lambda quests: not _ajudou_bento(quests)),
            ("Bento", "Você dorme na minha cama. Vi a minha capa na parede."),
            (N, "O quarto em cima da Taverna. O filho mais velho de Anselmo."),
            ("Bento", "Saí com uma caravana faz dois invernos. Conta pro meu pai. Diz que eu não estava sozinho."),
            (N, "A sombra se desfaz. Desta vez, o Cristal não pulsa."),
            (S, "Eu achava que era o preço da paz. Nara descobriu isto antes de você."),
        ],
        "decisao:eu_conto": [(V, "Obrigado por não me deixar saber por último.")],
        "decisao:selene_conta": [(V, "Ela me contou olhando para o chão.")],
        "conclusao": [
            (N, "Varek tira do bolso um apito de lata, amassado de um lado."),
            (V, "Fiz dois. Nara levou o dela."),
            (N, "Selene chama você da porta da torre."),
            (S, "Minha ordem esconde mais coisa, e nem eu sei tudo. Procure na Mina de Ferro, de onde tiraram o Cristal."),
            (N, "Fim do Ato II: A Coroa Partida."),
        ],
    },
    # -------------------------------------------------------------- ATO III
    "q15_thorek_veio_do_cristal": {
        "resumo": "Alguém escondeu o Cristal na mina antes de Eldora existir.",
        "aceite": [
            (T, "Meu avô dizia que essa mina tinha um coração. Achei que era jeito de falar."),
            (T, "Tire os capatazes do caminho, e eu leio a rocha."),
        ],
        "conclusao": [
            (N, "No fim da galeria há um vão com o formato exato do Cristal."),
            (T, "Isto não foi escavado. A rocha cresceu em volta."),
            (T, "Ele não nasceu aqui. Alguém escondeu, muito antes de existir Eldora."),
            (T, "Ninguém esconde uma coisa dessas à toa. Esconderam de quem?"),
        ],
    },
    "q16_selene_mineiros_sem_descanso": {
        "resumo": "Os mineiros foram trancados para guardar o segredo.",
        "aceite": [
            (S, "Os mineiros que acharam o Cristal nunca saíram. Os livros da ordem falam em desabamento."),
            (S, "Já não acredito em tudo o que leio. Desça até o Coração da Mina e veja por mim."),
        ],
        "antes_de_decidir": [
            (N, "Você conta a Selene o que viu no fundo da mina."),
            (N, "Os fantasmas pararam de cavar. A porta estava trancada por fora, com o selo da ordem."),
            ("Mineiro", "Eu contei quem passou por aqui. Mais de quatro mil entraram. Nenhum saiu."),
            ("Mineiro", "Depois fecharam a porta. A gente tinha visto."),
        ],
        "decisao:libertar_mineiros": [("Mineiro", "Acabou o turno? Acabou mesmo? Então eu vou.")],
        "decisao:registrar_nomes": [("Mineiro", "Escreve aí: Tobias. Com T grande.")],
        "decisao:selar_galeria": [(N, "Você fecha a galeria com cuidado. Do outro lado, as picaretas param.")],
        "conclusao": [
            (S, "É o selo da primeira Arquimaga. Minha mestra herdou essa culpa. Eu também."),
            (S, "Trancaram gente viva para guardar um segredo. E eu repeti a palavra desabamento."),
            ("Lyria", "Nenhum saiu? Há um ano chega gente aqui que não veio de lugar nenhum. Está no livro."),
        ],
    },
    "q17_varek_selo_mais_antigo": {
        "resumo": "O Cristal não é fonte de magia. É uma tranca.",
        "aceite": [
            (V, "Atrás do vão do Cristal há uma parede riscada. Ninguém aqui conhece aquela língua."),
            (V, "Leve papel e carvão. Copie cada risco."),
        ],
        "conclusao": [
            (N, "Nos desenhos, navios fogem de uma escuridão que engole o mar e escondem o Cristal na montanha."),
            (N, "Num canto, três quadros: uma figura lá dentro empurra outra para fora."),
            (N, "A cada quadro, quem empurra tem menos rosto."),
            (V, "Selene traduziu uma linha: \"Enquanto houver guardiões, a escuridão dormirá.\""),
            (V, "Isto não é fonte de magia. É uma tranca. Então o que ele está trancando?"),
            (V, "Há uma porta de ferro lá embaixo, com a marca do clã do Thorek. Conte a ele."),
        ],
    },
    "q18_thorek_bigorna_das_correntes": {
        "resumo": "Cada elo prende um nome. Um deles enferrujou e abriu.",
        "aceite": [
            (T, "Prometi que nunca entraria aí. Faz quarenta anos que prometo."),
            (T, "As máquinas ainda cumprem ordem velha. Abra caminho. Eu vou logo atrás."),
        ],
        "conclusao": [
            (N, "Na bigorna há elos frios, cada um com um nome. Thorek lê em voz baixa, um por um."),
            (T, "Nome gravado em ferro prende. Meu clã gravou os elos. Mas portão, não abriu nenhum."),
            (N, "O primeiro elo está gasto, de tanto alguém passar o dedo. Diz: Inês."),
            (T, "Este aqui a ferrugem comeu. Sem nome, abriu sozinho. Está vazio."),
            (T, "Vou ler um nome por dia. É o que posso fazer hoje."),
            (N, "Naquela noite a voz rápida não fala. Só assobia: dois curtos e um longo."),
        ],
    },
    "q19_thorek_ferreiros_fantasmas": {
        "resumo": "Prometeram ao povo que seria por um inverno só.",
        "aceite": [
            (T, "Meus avós ainda martelam lá dentro. Não deixam ninguém chegar à bigorna."),
            (T, "Se são do meu sangue, vão me ouvir. Me leve até eles."),
        ],
        "antes_de_decidir": [
            (N, "O último ferreiro para de bater. Olha para Thorek e abaixa o martelo."),
            ("Ferreiro Fantasma", "Disseram que era por um inverno só. Quem disse chorava."),
            ("Ferreiro Fantasma", "Gravamos os nomes para ninguém se perder. E foi o nome que prendeu."),
        ],
        "decisao:reforjar": [(T, "Mais fortes, então, até a gente entender. Não gosto. Mas entendo.")],
        "decisao:quebrar": [(T, "É o que a minha mão quer. Mas um golpe errado leva o nome junto. Vou estudar.")],
        "decisao:guardar_elos": [(T, "Guardar. Isso. Ninguém joga fora o nome de ninguém.")],
        "conclusao": [
            ("Ferreiro Fantasma", "Fizemos também uma chave. Ela abre Valdhar. Está no fundo da forja."),
            (N, "O gancho da chave está vazio. A poeira em volta foi mexida há pouco."),
            (T, "Alguém chegou antes."),
            ("Refinador", "Ferro com nome eu não derreto. Isso não é sucata, é gente. Deixe os elos comigo."),
        ],
    },
    "q20_selene_fogo_que_guarda": {
        "resumo": "A mulher de Malvoren está presa no Cristal.",
        "aceite": [
            (S, "Malvoren está na forja. Se ele levar a chave, chega a Valdhar antes de nós."),
            (S, "Vá agora. E escute o que ele disser, mesmo que seja sobre mim."),
        ],
        "antes_de_decidir": [
            (N, "Você conta a Selene o que viu na forja."),
            (N, "Malvoren estava junto da bigorna, com a chave na mão. Passava o dedo no primeiro elo."),
            (M, "Minha mulher está lá dentro. Ela tem medo do frio."),
            (M, "Entrar é fácil. Eu entraria agora, só para ficar com ela. Mas aí quem viria abrir?"),
            (M, "Me diga que você deixaria a sua."),
        ],
        "decisao:ouvir": [(M, "Obrigado. Vá a Valdhar. Procure o lugar vazio na fila.")],
        "decisao:atacar": [(M, "Eu também atacaria. Mesmo assim, vá a Valdhar. Procure o lugar vazio na fila.")],
        "conclusao": [
            (N, "Ele some na fenda com a chave. Na bigorna fica uma frase, marcada a fogo."),
            (N, "\"Em Valdhar, o rei vai lembrar quem o traiu.\""),
            (S, "O lugar vazio na fila... Ele sabe. Claro que sabe."),
            (S, "Valdhar fica no litoral, onde o mapa dos navios termina. Eu vou também."),
            (S, "Lá eu te conto uma coisa. Prometo. Só me deixe chegar até lá."),
            (N, "Fim do Ato III: O Coração de Ferro."),
        ],
    },
}


FALAS.update(FALAS_MORADORES)


def falas(quest_id: str, momento: str, quests: dict = None) -> list:
    """Balões de um momento da missão, já filtrados pelas escolhas do jogador."""
    quests = quests or {}
    return [
        [fala[0], fala[1]]
        for fala in (FALAS.get(quest_id) or {}).get(momento, [])
        if len(fala) < 3 or fala[2](quests)
    ]


def historia_ate_aqui(quests: dict, missoes: dict) -> list:
    """Uma frase por missão já concluída, na ordem da história, para quem pula texto."""
    feitas = [q for q in FALAS if "resumo" in FALAS[q] and ((quests or {}).get(q) or {}).get("status") == "resgatada"]
    return [{"titulo": (missoes.get(q) or {}).get("titulo", ""), "texto": FALAS[q]["resumo"]} for q in feitas]
