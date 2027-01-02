"""Prepara um personagem ou uma peça de equipamento gerados por IA (GLB em pose A, olhando para +z) para o esqueleto universal.
Uso: python preparar_modelo.py entrada.glb nome [triangulos] [textura]. Monstro sem ossos: nome começando com mob_. Arma (nome em ARMAS): GLB em pé, ponta para cima, lâmina de frente.
Precisa de: numpy scipy trimesh xatlas pillow fast-simplification
Saída: modelos/<nome>.json (malha, juntas e pesos) e modelos/<nome>.webp (pintura)."""
import base64, hashlib, json, os, subprocess, sys, tempfile, time
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.interpolate import RBFInterpolator
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, maximum_filter1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree, Delaunay

DEDOS = ('dedo1', 'dedo2', 'dedo3', 'dedo4', 'polegar')  # indicador ao mínimo; cada um tem a base e a ponta que dobra (b)
OSSOS = ['quadril', 'tronco', 'cabeca', 'capa', 'rabo'] + [n + s for s in 'ED' for n in ('braco', 'antebraco', 'mao', 'perna', 'canela', 'pe', *DEDOS, *(d + 'b' for d in DEDOS))]
# juntas medidas no corpo do aventureiro com altura 2; lado E (+x), o D é espelhado. Todo corpo novo no mesmo padrão usa as mesmas.
MEIO = {'quadril': (0, .62, .06), 'tronco': (0, .72, .07), 'cabeca': (0, 1.19, .02), 'capa': (0, 1.1, -.07), 'rabo': (0, 1.75, -.3)}
LADO = {'braco': (.215, 1.06, .025), 'antebraco': (.313, .882, .028), 'mao': (.433, .747, .071), 'ponta': (.54, .63, .098), 'perna': (.12, .56, .06), 'canela': (.165, .335, -.01), 'pe': (.2, .09, -.035),
        'dedo1': (.51, .666, .137), 'dedo1b': (.54, .63, .1445), 'dedo1c': (.572, .585, .158), 'dedo2': (.518, .664, .106), 'dedo2b': (.548, .628, .108), 'dedo2c': (.585, .577, .118),
        'dedo3': (.517, .658, .075), 'dedo3b': (.546, .622, .075), 'dedo3c': (.578, .576, .079), 'dedo4': (.512, .65, .045), 'dedo4b': (.537, .614, .047), 'dedo4c': (.557, .583, .052),
        'polegar': (.442, .705, .115), 'polegarb': (.455, .645, .146), 'polegarc': (.473, .595, .166), 'palma': (.478, .65, .092)}  # palma = onde o cabo da arma encosta

# equipamentos: tamanho e lugar no corpo universal; cobre = partes do corpo que somem por baixo da peça, aperta = partes que só encolhem
# (a roupa que ainda aparece na beirada); as duas em [|x| de, até, y de, até], e aperta diz também quanto vai para o centro do corpo e quanto desce; brilho = quanto clarear a pintura; alisa = voltas de alisamento
# ombreira: corte = linha da cava; boca e normal = centro e direção da abertura na peça já no tamanho; braco = desvio do centro do braço em relação ao osso; desce = distância do ombro até a boca
PECAS = {'peitoral_ferro': {'escala': (.85, .68, .8), 'lugar': (0, .838, .045), 'alisa': 6, 'ombreira': {'corte': (.23, .974, -.06), 'boca': (.357, .92, .045), 'normal': (.555, -.83, 0), 'braco': (0, 0, -.004), 'desce': .16, 'cresce': 1}, 'cobre': [[0, .2, .7, .9], [0, .15, .88, 1.1], [.2, .26, .68, .86]], 'aperta': [[0, .3, .63, .76, .06, 0], [.05, .3, 1.07, 1.19, .01, .04]], 'brilho': 1.15},
         # osso = peça rígida, presa inteira nele; oco = fica com a parede de dentro, pintada de escuro; marrom = quanto vermelho a mais que azul já conta como couro; vota = até que claridade quem decide se é couro ou aço são os vizinhos; tinta = cor média de cada material, para as peças do conjunto combinarem
         # o elmo tira o mesmo cabelo que o capuz
         'elmo_ferro': {'escala': (1, 1, 1), 'lugar': (0, 1.63, -.1), 'alisa': 2, 'osso': 'cabeca', 'oco': (0, 1.63, 0), 'tira': 'capuz_batedor', 'cobre': [[0, 1, 1.31, 2.1]], 'aperta': [[0, 1, 1.2, 1.38, .06, 0]], 'tinta': {'azul': (.11, .18, .35), 'couro': (.24, .15, .115), 'aco': .47}},
         # niveis = alturas da peça que caem nas juntas do corpo: [altura no GLB, altura no corpo, quanto andar para a frente]; dobra com os mesmos pesos do corpo
         'calcas_ferro': {'escala': (.76, 1, .8), 'lugar': (0, 0, 0), 'alisa': 3, 'niveis': [[-.5, .12, -.02], [-.43, .155, -.02], [-.07, .335, .0], [.22, .55, .055], [.5, .735, .06]], 'tira': 'calca', 'cobre': [[0, .34, .125, .56]], 'aperta': [[0, .32, .5, .682, .05, 0]], 'tinta': {'azul': (.11, .18, .35), 'couro': (.24, .15, .115), 'aco': .47}},
         # par = o GLB traz um pé só: [onde fica o meio dele em x e z, quantos graus a ponta vira para fora]; o outro é espelhado
         'botas_ferro': {'escala': (.42, .32, .38), 'lugar': (0, .1444, 0), 'par': [.215, .04, 20], 'marrom': 1.25, 'alisa': 3, 'tira': 'bota', 'cobre': [], 'aperta': [], 'tinta': {'azul': (.11, .18, .35), 'couro': (.24, .15, .115), 'aco': .47}},
         # luva = a peça é uma mão E aberta (dedos para cima, costas para +z): onde ficam nela a boca do cano, o pulso e as três juntas de cada dedo; o par é espelhado
         # apaga = [x de, até, y de, até] da palma que vira couro liso (a IA pôs argolas de metal ali)
         'luvas_ferro': {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 6, 'luva': {'boca': (-.045, -.5), 'mao': (-.04, -.22), 'dedo1': [(.115, .1), (.119, .243), (.132, .42)], 'dedo2': [(-.03, .1), (-.03, .254), (-.03, .475)], 'dedo3': [(-.155, .1), (-.168, .23), (-.183, .42)], 'dedo4': [(-.252, .03), (-.275, .15), (-.298, .285)], 'polegar': [(.17, -.17), (.24, -.06), (.31, .075)]},
                         'apaga': (-.25, .16, -.09, .09), 'marrom': 1.9, 'vota': 9, 'tira': 'mao', 'cobre': [], 'aperta': [], 'tinta': {'azul': (.11, .18, .35), 'couro': (.24, .15, .115), 'aco': .47}}}

# pano = roupa mole: dobra com o corpo, mas a gola não segue a cabeça e a manga não dobra no cotovelo
PECAS['peitoral_batedor'] = {'escala': (.74, .74, .68), 'lugar': (0, .9, .055), 'alisa': 1, 'pano': True, 'cobre': [[0, .2, .66, 1.12], [.19, .36, .945, 1.2]], 'aperta': [], 'brilho': 1.2}
PECAS['calcas_batedor'] = {'escala': (.84, 1, .85), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.5, .165, .0], [-.3, .235, .0], [-.15, .335, .02], [.2, .52, .045], [.5, .725, .085]], 'tira': 'calca', 'cobre': [[0, .3, .19, .56]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'brilho': 1.3}
PECAS['botas_batedor'] = {'escala': (.34, .305, .33), 'lugar': (0, .1125, 0), 'par': [.222, .02, 110], 'fina': True, 'alisa': 1, 'tira': 'bota', 'cobre': [], 'aperta': [], 'brilho': 1.3}  # fina = a parede de dentro sai no tamanho original: encolhida, ela mancha a pintura
# longa = veste comprida. tronco = [altura no GLB, altura no corpo, largura x, meio de z no GLB, meio de z no corpo, largura z]; divisa = [altura, x que separa a manga do tronco]; braco = ombro, cotovelo e pulso no GLB; manga = [ao longo e grossura do ombro ao cotovelo, do cotovelo ao pulso, da boca]
PECAS['veste_vigilia'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'pele': {'ilha': 1500, 'minimo': 2}, 'cobre': [[0, .34, .4, .7], [0, .255, .66, .9], [0, .2, .66, 1.17], [.19, .4, .82, 1.2]], 'aperta': [], 'brilho': 1.25, 'longa': {
    'tronco': [[-.5, .16, 1.1, -.02, 0, .95], [-.35, .28, 1.15, -.02, -.005, 1], [-.2, .41, 1.45, .06, .02, 1.3], [-.1, .51, 1.65, .09, .03, 1.45], [0, .6, 1.8, .1, .035, 1.7], [.06, .67, 1.95, .11, .045, 1.9], [.12, .73, 2, .12, .065, 2.15], [.18, .8, 2.8, .115, .07, 2.2], [.24, .93, 2.1, .09, .065, 1.7], [.3, 1.02, 1.5, .06, .055, 1.45], [.36, 1.1, 1.5, .06, .045, 1.5], [.42, 1.17, 1.5, .055, .02, 1.4], [.5, 1.25, 1.5, .055, .02, 1.4]],
    'divisa': [[-.12, .2], [-.1, .19], [-.05, .163], [0, .15], [.06, .135], [.12, .128], [.18, .1], [.22, .1], [.26, .105], [.3, .12]], 'braco': [(.15, .33, .04), (.19, .18, .075), (.255, .02, .12)], 'manga': [(1.25, 1.7), (1.1, 1.6), (.7, 1.35)]}}
# luva sem ponta: os dedos do corpo aparecem (tira 'palma'). escala negativa em x e z = o GLB veio de costas. boca_larg, mao_larg, palma_larg, dedo_larg = [metade para os lados, metade para as costas] no GLB
PECAS['luvas_batedor'] = {'escala': (-1, 1, -1), 'lugar': (0, 0, 0), 'alisa': 1, 'tira': 'palma', 'pele': {'ilha': 150, 'minimo': 3},  # pele: por baixo das abas há outra camada, que só se vê pelas frestas e manchava a pintura
    'cobre': [], 'aperta': [], 'brilho': 1.4,
    'luva': {'boca': (-.045, -.47, -.02), 'mao': (-.03, -.2, -.035), 'dedo1': [(.135, .22, .04), (.158, .47, .085), (.18, .72, .13)], 'dedo2': [(-.02, .25, .045), (-.014, .5, .085), (-.01, .76, .125)], 'dedo3': [(-.178, .22, .04), (-.196, .47, .08), (-.21, .72, .12)], 'dedo4': [(-.325, .15, .025), (-.358, .37, .07), (-.385, .58, .11)], 'polegar': [(.2, -.15, -.03), (.3, .03, .03), (.42, .28, .09)],
             'boca_larg': (.26, .17), 'mao_larg': (.25, .14), 'palma': [(.135, .08, 0), (-.02, .1, 0), (-.2, .07, 0), (.1, -.08, -.02)], 'palma_larg': (.066, .13), 'dedo_larg': .075}}
# capuz: segue a cabeça, e a gola fica com o tronco. gola = [altura em que é toda da cabeça, altura em que é toda do tronco]; o cabelo e as orelhas que ficam dentro dele somem (esconder_cabelo)
PECAS['capuz_batedor'] = {'escala': (1.2, 1.2, 1), 'lugar': (.065, 1.4, 0), 'alisa': 1, 'osso': 'cabeca', 'gola': (1.22, 1.05), 'pele': {'ilha': 1500, 'minimo': 2}, 'pena': (.34, 1.2), 'capuz': True, 'tira': 'capuz_batedor', 'cobre': [], 'aperta': [], 'brilho': 1.2}

# colar: o GLB vem reto, de frente. meio = centro do laço; prende = altura onde o medalhão pendura no cordão; tamanho = escala do cordão e do medalhão no corpo
PECAS['colar_ferro'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 2, 'osso': 'tronco', 'colar': {'meio': .2, 'prende': -.11, 'tamanho': .3}, 'cobre': [], 'aperta': [], 'tinta': {'azul': (.06, .2, .62), 'couro': (.24, .15, .115), 'aco': .55}}

# joias: sob = lugar que, vestido, esconde a joia. anel: GLB em pé, furo ao longo de x, pedra em cima; furo = raio no GLB e no dedo, grossura = escala do aro
_JOIA = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 2, 'cobre': [], 'aperta': [], 'tinta': {'azul': (.06, .2, .62), 'couro': (.24, .15, .115), 'aco': .55}}
PECAS['anel_ferro'] = {**_JOIA, 'osso': 'dedo1E', 'sob': 'maos', 'anel': {'dedo': 'dedo1', 'onde': .45, 'furo': (.33, .018), 'grossura': .045, 'largura': .05}}
# brinco: a argola abraça o lóbulo. fura = centro da argola no GLB; orelha = ponta do lóbulo no corpo; gira = graus: 0 vira a argola para a frente do rosto, 90 para o lado; o par é espelhado
PECAS['brinco_ferro'] = {**_JOIA, 'osso': 'cabeca', 'sob': 'cabeca', 'brinco': {'fura': (0, .18, 0), 'orelha': (.268, 1.278, .06), 'tamanho': .095, 'gira': 50}}

# armas: peça rígida, sem ossos. Sai com o meio do cabo na origem, a ponta para +z e o fio para baixo e para cima (y), do jeito que a palma segura.
# comprimento = tamanho no corpo de altura 2; cabo = trecho de couro no GLB, em fração da altura; fino = quanto afinar o cabo para os dedos fecharem; couro = cor
ARMAS = {'machado_rustico': {'comprimento': .86, 'meio': .089, 'cabo': (.24, .42), 'fino': .62, 'aco': 1.45, 'brilho': 1.25},  # aco = até este vermelho sobre azul é metal e fica cinza
         'espada_ferro': {'comprimento': .95, 'cabo': (.105, .235), 'fino': .68, 'couro': (.24, .15, .115), 'brilho': 1.4},
         'katana_laminada': {'comprimento': 1.08, 'cabo': (.17, .31), 'fino': .8, 'vira': True, 'ouro': .39, 'brilho': 1.25},  # vira = o fio veio do outro lado; ouro = desta fração da altura para baixo, o que é claro e não é vermelho é dourado
         'faca_goblin': {'comprimento': .56, 'cabo': (.08, .36), 'fino': .8, 'couro': (.27, .15, .09), 'brilho': 1.2},
         'picareta_kobold': {'comprimento': 1.02, 'meio': .085, 'cabo': (.2, .36), 'fino': .62, 'brilho': 1.3},
         'pa_gnomo': {'comprimento': .95, 'cabo': (.13, .36), 'fino': .6, 'brilho': .95},
         'escudo_gnomo': {'comprimento': .74, 'cabo': (.45, .55), 'fino': 1, 'brilho': 1.3, 'afasta': .1},  # afasta = escudo: fica do lado de fora da mao esquerda
         'cajado_xama': {'comprimento': 1.5, 'cabo': (.38, .5), 'fino': .8, 'brilho': 1.15, 'emPe': True},
         'adaga_sorrateira': {'comprimento': .68, 'cabo': (.15, .305), 'fino': .8, 'brilho': 1.3, 'par': True},  # par = uma em cada mão
         'martelo_thorek': {'comprimento': .95, 'cabo': (.2, .42), 'fino': .72, 'brilho': 1.1, 'oficio': True},  # oficio = continua na mão quando a pessoa trabalha
         'cajado_merlin': {'comprimento': 1.72, 'cabo': (.36, .47), 'fino': .85, 'meio': .016, 'brilho': 1.6, 'vira': True, 'emPe': True},
         'cajado_selene': {'comprimento': 1.6, 'cabo': (.38, .5), 'fino': .8, 'brilho': 1.1, 'emPe': True},
         'cajado_necromante': {'comprimento': 1.75, 'cabo': (.30, .42), 'fino': .8, 'couro': (.27, .17, .11), 'brilho': 1.35, 'emPe': True},
         'cajado_esperanca': {'comprimento': 1.9, 'cabo': (.25, .37), 'fino': .85, 'linho': True, 'brilho': 1.1, 'emPe': True},
         'alaude_simples': {'comprimento': .85, 'cabo': (.22, .32), 'fino': 1, 'raso': .6, 'brilho': 1.3, 'toca': True},  # toca = instrumento: fica na frente do corpo, com a boca na origem (cabo); raso = achata o fundo, que não cabia entre o peito e a mão
         'cajado_aprendiz': {'comprimento': 1.9, 'cabo': (.25, .37), 'fino': .85, 'couro': (.4, .25, .15), 'madeira': True, 'meio': .033, 'brilho': 1.3, 'emPe': True},  # madeira = o tom de couro vale no cajado todo; meio = quanto a haste veio fora do centro
         # arco: centro = x do punho no GLB (altura 2); corda = [x, pé, topo] dela, que sai do modelo e vira linha viva no jogo, para dobrar no tiro. A corda fica para o lado de quem atira (+y)
         'arco_batedor': {'comprimento': 1.08, 'cabo': (.42, .54), 'fino': .78, 'brilho': 1.15, 'centro': .07, 'corda': (-.19, .32, 1.69), 'aljava': 'aljava_batedor'},
         # aljava: em pé, de costas para o corpo (frente do GLB para trás), com o meio na origem
         'aljava_batedor': {'comprimento': .78, 'cabo': (.3, .5), 'fino': 1, 'brilho': 1.25, 'costas': True}}

cabelo_banshee = lambda x, y, z: (y > .84) & ((z < np.where(y < 1, -.2, -.105)) | (x > .4) & (y > 1.05) | (x > .33) & (y > 1.17))
# monstros com corpo de gente: juntas medidas no modelo com altura 2 (lado E, o D é espelhado); soma = o que os movimentos do esqueleto ganham para as proporções dele
MONSTROS = {'mob_goblin_batedor': {
    'meio': {'quadril': (0, .62, -.02), 'tronco': (0, .76, -.03), 'cabeca': (0, 1.16, -.01)},
    'lado': {'braco': (.31, 1.0, -.08), 'antebraco': (.455, .85, -.08), 'mao': (.62, .69, -.01), 'ponta': (.73, .57, .02), 'palma': (.655, .585, .035), 'perna': (.17, .52, -.03), 'canela': (.205, .35, -.03), 'pe': (.23, .12, -.06),
             'dedo1': (.7, .59, .085), 'dedo1b': (.725, .53, .11), 'dedo1c': (.745, .475, .125), 'dedo2': (.735, .59, .03), 'dedo2b': (.765, .52, .033), 'dedo2c': (.785, .455, .036), 'dedo3': (.735, .59, -.045), 'dedo3b': (.76, .525, -.048), 'dedo3c': (.775, .465, -.05),
             'polegar': (.605, .655, .075), 'polegarb': (.6, .6, .125), 'polegarc': (.595, .53, .145)},
    'soma': {'bracoE': [0, 0, .4], 'bracoD': [0, 0, -.4]},
    'tapa': ((-.4, 1.2, -.6), (.4, 1.95, -.2))},  # tapa = caixa onde a IA deixou furos (costas do capuz)
  # raio = grossura do braço em cada junta (ombro, cotovelo, pulso, ponta): com ela o braço é separado pela distância, não pela cor. ombro = [onde começa, onde já é só braço]; pescoco, saia e joelho = alturas
  'mob_xama_goblin': {
    'meio': {'quadril': (0, .62, -.02), 'tronco': (0, .74, -.02), 'cabeca': (0, 1.16, 0)},
    'lado': {'braco': (.36, .93, .03), 'antebraco': (.46, .815, .08), 'mao': (.55, .71, .18), 'ponta': (.68, .56, .26), 'palma': (.63, .6, .235), 'perna': (.17, .46, 0), 'canela': (.185, .3, 0), 'pe': (.19, .13, -.03),
             'dedo1': (.66, .63, .315), 'dedo1b': (.675, .58, .345), 'dedo1c': (.69, .535, .36), 'dedo2': (.69, .62, .25), 'dedo2b': (.705, .565, .265), 'dedo2c': (.72, .505, .285), 'dedo3': (.665, .615, .19), 'dedo3b': (.685, .56, .205), 'dedo3c': (.7, .505, .22), 'dedo4': (.62, .61, .135), 'dedo4b': (.64, .55, .145), 'dedo4c': (.655, .49, .165),
             'polegar': (.545, .65, .29), 'polegarb': (.55, .6, .33), 'polegarc': (.555, .545, .35)},
    'soma': {'bracoE': [0, 0, .25], 'bracoD': [0, 0, -.25]}, 'raio': (.1, .1, .12, .16), 'ombro': (.37, .46), 'pescoco': (1.14, 1.2), 'saia': .3, 'limpa': 1.1},
  'mob_cogumelo_gigante': {
    'meio': {'quadril': (0, .62, .02), 'tronco': (0, .74, .02), 'cabeca': (0, 1.2, 0)},
    'lado': {'braco': (.42, .9, .03), 'antebraco': (.58, .74, .05), 'mao': (.74, .55, .14), 'ponta': (.84, .32, .18), 'palma': (.78, .44, .16), 'perna': (.26, .5, 0), 'canela': (.28, .3, .02), 'pe': (.3, .16, 0)},
    'soma': {}, 'raio': (.17, .22, .26, .24), 'ombro': (.36, .48), 'pescoco': (1.08, 1.3), 'saia': 9, 'aba': .42},  # aba = mais longe que isto do meio, acima do pescoço, é chapéu
  'mob_ent_jovem': {
    'meio': {'quadril': (0, .55, -.1), 'tronco': (0, .7, -.1), 'cabeca': (0, 1.02, -.08)},
    'lado': {'braco': (.35, .93, -.13), 'antebraco': (.5, .74, -.1), 'mao': (.67, .6, -.08), 'ponta': (.78, .36, -.06), 'palma': (.7, .48, -.06), 'perna': (.2, .5, -.1), 'canela': (.24, .28, -.12), 'pe': (.26, .12, -.12)},
    'soma': {}, 'raio': (.13, .14, .17, .17), 'ombro': (.27, .38), 'pescoco': (.99, 1.05), 'inclina': .35, 'saia': 9, 'aba': .42},  # inclina = o queixo desce na frente do peito: o corte do pescoço desce junto
  # cauda = não tem pernas: o pano de baixo segue um osso só e o corpo paira no ar. fora = [x, y] de onde para fora e para cima tudo é braço (mangas penduradas)
  'mob_espectro_do_bosque': {
    'meio': {'quadril': (0, .66, .02), 'tronco': (0, .8, .02), 'cabeca': (0, 1.2, .05)},
    'lado': {'braco': (.4, 1.06, .06), 'antebraco': (.55, .95, .11), 'mao': (.68, .85, .17), 'ponta': (.84, .56, .25), 'palma': (.77, .72, .2), 'perna': (0, .6, .05), 'canela': (0, .36, .12), 'pe': (0, .1, .2)},
    'soma': {}, 'raio': (.15, .16, .16, .16), 'ombro': (.3, .42), 'pescoco': (1.15, 1.3), 'inclina': .35, 'saia': 9, 'fora': (.38, .52), 'cauda': True},
  # ondeCauda e ondeAsa = quanto cada ponto (x sem sinal, y, z) é rabo ou asa: têm ossos próprios e balançam sozinhos
  'mob_kobold_escavador': {
    'meio': {'quadril': (0, .62, .06), 'tronco': (0, .78, .06), 'cabeca': (0, 1.28, .08), 'cauda': (0, .55, -.1), 'cauda2': (.12, .2, -.38)},
    'lado': {'braco': (.37, 1.11, .06), 'antebraco': (.52, .93, .07), 'mao': (.66, .77, .17), 'ponta': (.8, .55, .22), 'palma': (.7, .64, .22), 'perna': (.23, .52, .1), 'canela': (.25, .32, .18), 'pe': (.25, .13, .08),
             'dedo1': (.745, .65, .34), 'dedo1b': (.75, .58, .355), 'dedo1c': (.735, .49, .365), 'dedo2': (.795, .64, .265), 'dedo2b': (.795, .56, .275), 'dedo2c': (.79, .47, .285), 'dedo3': (.8, .64, .17), 'dedo3b': (.8, .56, .175), 'dedo3c': (.78, .47, .18),
             'dedo4': (.78, .63, .08), 'dedo4b': (.78, .57, .08), 'dedo4c': (.76, .52, .08), 'polegar': (.59, .68, .35), 'polegarb': (.595, .63, .365), 'polegarc': (.59, .57, .39)},
    'soma': {}, 'raio': (.13, .12, .13, .15), 'ombro': (.27, .36), 'pescoco': (1.24, 1.32), 'inclina': .15, 'saia': 9, 'fora': (.52, .42), 'ondeCauda': lambda x, y, z: np.maximum(passa(z, -.05, -.13), (x < .13) & (z < .02) & (y < .45)) * (y < .78), 'lanterna': (0, 1.8, .45, .078)},
  'mob_gargula_de_vigia': {  # centro = z do corpo no modelo: o rabo comprido puxava o meio para trás
    'meio': {'quadril': (0, .62, -.02), 'tronco': (0, .8, -.02), 'cabeca': (0, 1.27, .06), 'cauda': (0, .5, -.2), 'cauda2': (.05, .14, -.8)},
    'lado': {'braco': (.42, 1.16, -.02), 'antebraco': (.55, .87, -.02), 'mao': (.66, .69, .05), 'ponta': (.78, .4, .15), 'palma': (.7, .55, .12), 'perna': (.26, .55, 0), 'canela': (.28, .34, .04), 'pe': (.3, .15, -.02), 'asa': (.22, 1.25, -.48)},
    'soma': {}, 'raio': (.2, .18, .18, .2), 'ombro': (.26, .36), 'pescoco': (1.26, 1.34), 'inclina': .35, 'saia': 9, 'fora': (.56, .3), 'centro': .5,
    'ondeCauda': lambda x, y, z: passa(z, -.18, -.32) * (y < .68) * ((x < .17) | (z < -.28)),
    'ondeAsa': lambda x, y, z: (y > .72) * passa(x, .12, .26) * np.where(y < 1.04, (x > .8) | (z < -.3), np.where(y < 1.28, (x > .6) | (z < -.24), (x > .6) | (z < -.05 + (x - .35) * .25)))},
  # moradores: o mesmo esqueleto. ondeCapa = quanto cada ponto é capa: tem osso próprio, preso nos ombros
  'npc_varek': {
    'meio': {'quadril': (0, .62, 0), 'tronco': (0, .8, 0), 'cabeca': (0, 1.33, 0), 'capa': (0, 1.2, -.17)},
    'lado': {'braco': (.3, 1.17, -.02), 'antebraco': (.42, .95, -.03), 'mao': (.55, .76, 0), 'ponta': (.62, .6, .03), 'palma': (.6, .67, .02), 'perna': (.15, .55, 0), 'canela': (.165, .38, 0), 'pe': (.18, .13, -.02)},
    'soma': {}, 'raio': (.15, .12, .11, .13), 'ombro': (.2, .3), 'pescoco': (1.33, 1.39), 'inclina': .35, 'saia': .5, 'fora': (.44, .3), 'centro': .08, 'claro': .82,
    'ondeCapa': lambda x, y, z: passa(y, 1.24, 1.1) * (x < .42 + (.8 - y) * .4) * ((z < np.where(y > .95, -.15, np.where(y > .5, -.235, -.17))) | ((x > .31) & (z < -.03) & (y < .95)))},
  'npc_selene': {
    'meio': {'quadril': (0, .55, .02), 'tronco': (0, .68, .02), 'cabeca': (0, 1.1, .05), 'capa': (0, .86, -.2)},
    'lado': {'braco': (.27, .88, 0), 'antebraco': (.42, .79, .05), 'mao': (.56, .73, .09), 'ponta': (.68, .63, .14), 'palma': (.645, .645, .12), 'perna': (.16, .45, .03), 'canela': (.17, .28, .03), 'pe': (.17, .13, .03),
             'dedo1': (.665, .7, .175), 'dedo1b': (.695, .667, .2), 'dedo1c': (.725, .635, .225), 'dedo2': (.67, .685, .145), 'dedo2b': (.7, .645, .158), 'dedo2c': (.73, .605, .17), 'dedo3': (.655, .665, .11), 'dedo3b': (.68, .625, .11), 'dedo3c': (.705, .585, .11),
             'dedo4': (.625, .66, .075), 'dedo4b': (.64, .63, .07), 'dedo4c': (.655, .595, .065), 'polegar': (.565, .69, .17), 'polegarb': (.575, .655, .195), 'polegarc': (.585, .625, .225)},
    'soma': {}, 'raio': (.14, .14, .17, .16), 'ombro': (.24, .36), 'pescoco': (1.1, 1.14), 'saia': .2, 'fora': (.4, .5), 'centro': .04, 'punho': .068, 'forro': (.215, .62, .35, .28, .25, .18, .01, (.24, .07, .3)),
    'ondeCabeca': lambda x, y, z: np.where((z > .1) & (x < .3), passa(y, 1., 1.05), passa(y, 1.11, 1.14)),
    'ondeCapa': lambda x, y, z: passa(y, .87, .74) * ((z < -.19 - np.maximum(.7 - y, 0) * .3) | ((x > .31 + (.7 - y) * .4) & (z < -.045 + (.7 - y) * .25)))},
  'npc_thorek': {
    'meio': {'quadril': (0, .56, 0), 'tronco': (0, .72, 0), 'cabeca': (0, 1.33, .02)},
    'lado': {'braco': (.4, 1.15, -.02), 'antebraco': (.57, .9, 0), 'mao': (.67, .68, .08), 'ponta': (.68, .43, .14), 'palma': (.61, .5, .13), 'perna': (.22, .5, 0), 'canela': (.23, .32, -.01), 'pe': (.25, .15, -.04)},
    'soma': {}, 'raio': (.3, .2, .17, .18), 'ombro': (.28, .36), 'pescoco': (1.3, 1.36), 'saia': .42, 'fora': (.46, .3), 'centro': -.05,
    'ondeCabeca': lambda x, y, z: passa(y + .95 * np.maximum(z, 0), 1.31, 1.35) * ((y > 1.45) | (x < .28 + (y - 1.18) * .35))},
  'npc_paracelso': {  # tira = faces jogadas fora: as lentes vieram opacas na frente dos olhos
    'meio': {'quadril': (0, .58, 0), 'tronco': (0, .74, 0), 'cabeca': (0, 1.1, .02), 'capa': (0, .6, -.12)},
    'lado': {'braco': (.23, .97, 0), 'antebraco': (.39, .8, .03), 'mao': (.53, .71, .07), 'ponta': (.62, .56, .09), 'palma': (.58, .59, .1), 'perna': (.14, .52, 0), 'canela': (.14, .32, 0), 'pe': (.15, .13, -.01),
             'dedo1': (.615, .62, .135), 'dedo1b': (.64, .57, .155), 'dedo1c': (.65, .53, .17), 'dedo2': (.62, .6, .1), 'dedo2b': (.64, .55, .11), 'dedo2c': (.65, .5, .12), 'dedo3': (.6, .58, .065), 'dedo3b': (.615, .535, .07), 'dedo3c': (.62, .5, .072),
             'dedo4': (.555, .59, .03), 'dedo4b': (.565, .55, .025), 'dedo4c': (.57, .51, .022), 'polegar': (.52, .65, .15), 'polegarb': (.535, .61, .175), 'polegarc': (.54, .57, .195)},
    'soma': {}, 'raio': (.13, .12, .14, .13), 'ombro': (.19, .29), 'pescoco': (1.1, 1.14), 'saia': lambda x, y, z: (y > .5) | (x > .235) | (z < -.13), 'fora': (.31, .5), 'centro': .04, 'punho': .07,
    'ondeCabeca': lambda x, y, z: np.where(z < -.09, passa(y, 1.09, 1.12), passa(y + .34 * np.maximum(z + .09, 0), 1.15, 1.18)),
    'preso': lambda x, y, z: (x > .25) & (x < .375) & (y < .6) & (y > .42), 'ondeCapa': lambda x, y, z: passa(y, .6, .46) * (z < -.16),
    'tira': lambda p, n: (p[:, 2] > .37) & (p[:, 2] < .392) & (np.abs(n[:, 2]) > .9) & (np.hypot(np.abs(p[:, 0]) - .15, p[:, 1] - 1.39) < .115)},
  'npc_flora': {  # capa = a ponta do cabelo comprido, que balança nas costas
    'meio': {'quadril': (0, .74, 0), 'tronco': (0, .92, 0), 'cabeca': (0, 1.32, 0), 'capa': (0, 1.2, -.14)},
    'lado': {'braco': (.19, 1.17, .02), 'antebraco': (.33, .98, .03), 'mao': (.43, .85, .045), 'ponta': (.55, .73, .05), 'palma': (.48, .775, .05), 'perna': (.11, .6, .03), 'canela': (.11, .36, .03), 'pe': (.11, .14, .01),
             'dedo1': (.5, .795, .085), 'dedo1b': (.525, .765, .09), 'dedo1c': (.55, .735, .09), 'dedo2': (.505, .79, .055), 'dedo2b': (.53, .76, .057), 'dedo2c': (.555, .725, .057), 'dedo3': (.5, .78, .03), 'dedo3b': (.52, .755, .022), 'dedo3c': (.54, .728, .018),
             'dedo4': (.48, .775, .01), 'dedo4b': (.495, .755, -.004), 'dedo4c': (.515, .737, -.012), 'polegar': (.43, .79, .09), 'polegarb': (.45, .765, .11), 'polegarc': (.455, .74, .125)},
    'soma': {}, 'centro': .1, 'raio': (.13, .1, .075, .08), 'ombro': (.17, .27), 'saia': lambda x, y, z: (y > .44) & ~((np.abs(x - .11) < .105) & (np.abs(z - .04) < .11) & (y < .72)), 'fora': (.25, .6),
    'preso': lambda X, y, z: cabelo_flora(y, z) | (y > .44) & (np.abs(X) < np.interp(y, (.45, .78, .87, .93), (.45, .345, .3, .2))),
    'ondeCabeca': lambda x, y, z: np.where(cabelo_flora(y, z), passa(y, 1.02, 1.38), passa(y, 1.28, 1.34)),
    'ondeCapa': lambda x, y, z: cabelo_flora(y, z) * passa(y, 1.2, .95)},
  'npc_lyria': {
    'meio': {'quadril': (0, .86, 0), 'tronco': (0, 1.04, .03), 'cabeca': (0, 1.37, 0)},
    'lado': {'braco': (.17, 1.25, 0), 'antebraco': (.31, 1.08, 0), 'mao': (.42, .94, 0), 'ponta': (.55, .82, -.005), 'palma': (.465, .885, 0), 'perna': (.1, .72, .03), 'canela': (.1, .42, .01), 'pe': (.1, .14, 0),
             'dedo1': (.47, .885, .033), 'dedo1b': (.505, .86, .039), 'dedo1c': (.54, .83, .044), 'dedo2': (.475, .875, .005), 'dedo2b': (.515, .85, -.002), 'dedo2c': (.55, .82, -.007), 'dedo3': (.47, .875, -.025), 'dedo3b': (.5, .85, -.042), 'dedo3c': (.53, .822, -.053),
             'dedo4': (.45, .885, -.045), 'dedo4b': (.47, .86, -.065), 'dedo4c': (.49, .832, -.083), 'polegar': (.41, .91, .055), 'polegarb': (.425, .88, .078), 'polegarc': (.437, .855, .095)},
    'soma': {}, 'raio': (.11, .12, .1, .08), 'ombro': (.13, .22), 'saia': lambda x, y, z: (y > .53) & ~((np.abs(x - .1) < .09) & (np.abs(z - .03) < .1) & (y < .75)), 'fora': (.25, .8), 'punho': .05,
    'preso': lambda X, y, z: (y > .5) & ((np.abs(X) < np.interp(y, (.55, .7, .8, .88, .95, 1, 1.04, 1.05), (.5, .46, .4, .36, .3, .25, .2, 0))) | (y < 1) & (z > .11) | (y < 1.15) & (z < -.09)),
    'ondeCabeca': lambda x, y, z: passa(y - np.where(z < -.06, 1.27, 1.35), -.015, .015)},
  'npc_mercadora': {
    'meio': {'quadril': (0, .74, 0), 'tronco': (0, .92, 0), 'cabeca': (0, 1.33, 0)},
    'lado': {'braco': (.19, 1.17, -.01), 'antebraco': (.33, .97, 0), 'mao': (.42, .84, .04), 'ponta': (.57, .68, .06), 'palma': (.48, .77, .05), 'perna': (.13, .62, .03), 'canela': (.13, .37, .02), 'pe': (.15, .13, 0),
             'dedo1': (.505, .775, .11), 'dedo1b': (.535, .735, .118), 'dedo1c': (.56, .69, .125), 'dedo2': (.515, .76, .072), 'dedo2b': (.545, .72, .075), 'dedo2c': (.575, .68, .077), 'dedo3': (.515, .755, .04), 'dedo3b': (.54, .715, .038), 'dedo3c': (.565, .685, .035),
             'dedo4': (.49, .76, .005), 'dedo4b': (.51, .73, 0), 'dedo4c': (.54, .7, -.005), 'polegar': (.43, .79, .11), 'polegarb': (.435, .75, .135), 'polegarc': (.44, .72, .155)},
    'soma': {}, 'centro': .1, 'raio': (.11, .11, .08, .09), 'ombro': (.15, .24), 'saia': lambda x, y, z: (y > .45) & ~((np.abs(x - .13) < .1) & (np.abs(z - .04) < .11) & (y < .72)), 'fora': (.25, .6),
    'preso': lambda X, y, z: (y > .44) & (np.abs(X) < np.interp(y, (.45, .6, .85, .9, .97, 1), (.4, .37, .33, .26, .2, 0))),
    'ondeCabeca': lambda x, y, z: passa(y - np.interp(x, (.15, .16, .2, .3), (1.325, 1.29, 1.235, 1.19)), -.015, .015)},
  'npc_refinador': {
    'meio': {'quadril': (0, .72, 0), 'tronco': (0, .9, 0), 'cabeca': (0, 1.34, .02)},
    'lado': {'braco': (.2, 1.19, .015), 'antebraco': (.33, 1.03, .01), 'mao': (.45, .86, .1), 'ponta': (.54, .66, .15), 'palma': (.48, .75, .15), 'perna': (.15, .6, 0), 'canela': (.16, .36, 0), 'pe': (.19, .14, 0),
             'dedo1': (.5, .76, .205), 'dedo1b': (.51, .71, .215), 'dedo1c': (.51, .66, .215), 'dedo2': (.525, .755, .175), 'dedo2b': (.54, .7, .177), 'dedo2c': (.53, .645, .175), 'dedo3': (.525, .755, .135), 'dedo3b': (.54, .7, .135), 'dedo3c': (.535, .645, .135),
             'dedo4': (.52, .755, .095), 'dedo4b': (.535, .705, .092), 'dedo4c': (.53, .66, .09), 'polegar': (.42, .79, .185), 'polegarb': (.425, .745, .195), 'polegarc': (.425, .7, .2)},
    'soma': {}, 'centro': -.02, 'raio': (.13, .13, .12, .12), 'ombro': (.15, .24), 'pescoco': (1.325, 1.35), 'saia': lambda x, y, z: (y > .455) & ~((np.abs(x - .14) < .11) & (np.abs(z) < .11) & (y < .62)), 'fora': (.25, .6),
    'preso': lambda X, y, z: (y > .44) & (np.abs(X) < np.interp(y, (.44, .6, .85, .95, .97, .98), (.35, .31, .25, .21, .2, 0)))},
  'npc_intendente': {  # tira = a mão veio com um dedo a mais
    'meio': {'quadril': (0, .72, 0), 'tronco': (0, .9, 0), 'cabeca': (0, 1.33, 0), 'capa': (0, 1.14, -.19)},
    'lado': {'braco': (.27, 1.2, 0), 'antebraco': (.43, .99, .02), 'mao': (.58, .77, .09), 'ponta': (.67, .58, .1), 'palma': (.605, .67, .11), 'perna': (.17, .62, 0), 'canela': (.2, .42, .02), 'pe': (.26, .14, 0),
             'dedo1': (.63, .69, .155), 'dedo1b': (.66, .63, .16), 'dedo1c': (.665, .575, .16), 'dedo2': (.63, .69, .105), 'dedo2b': (.665, .63, .107), 'dedo2c': (.67, .575, .107), 'dedo3': (.63, .69, .06), 'dedo3b': (.66, .635, .06), 'dedo3c': (.665, .585, .06),
             'dedo4': (.62, .69, .02), 'dedo4b': (.65, .645, .008), 'dedo4c': (.655, .605, .005), 'polegar': (.52, .73, .17), 'polegarb': (.52, .69, .175), 'polegarc': (.53, .645, .175)},
    'soma': {}, 'centro': 0, 'raio': (.17, .14, .12, .11), 'ombro': (.22, .32), 'saia': lambda x, y, z: (z > .13) & (x < .125) & (y > .36), 'fora': (.42, .5),
    'tira': lambda p, n: (np.abs(p[:, 0]) > .57) & (p[:, 1] < .7) & (p[:, 2] > .182 + (.7 - p[:, 1]) * .18),
    'preso': lambda X, y, z: (y < 1.08) & (y > .5) & (np.abs(X) < np.interp(y, (.5, .6, .85, .95, 1.05), (.4, .36, .3, .27, .24))),
    'ondeCabeca': lambda x, y, z: passa(y - np.where((z > .19) & (x < .14), 1.275, np.interp(x, (0, .12, .16, .28), (1.31, 1.33, 1.35, 1.4))), -.015, .015),
    'ondeCapa': lambda x, y, z: passa(y, 1.12, 1) * ((z < -.165 - (.95 - y) * .1) | (x > .33 + np.maximum(.6 - y, 0) * .35) & (z < np.interp(y, (.17, .5, .6, .8, 1.1), (.1, 0, -.05, -.1, -.14))))},
  'npc_costureira': {
    'meio': {'quadril': (0, .74, 0), 'tronco': (0, .9, 0), 'cabeca': (0, 1.28, 0), 'capa': (0, 1.18, -.2)},
    'lado': {'braco': (.19, 1.13, 0), 'antebraco': (.32, .96, .01), 'mao': (.42, .84, .02), 'ponta': (.57, .71, .04), 'palma': (.47, .78, .03), 'perna': (.11, .62, .03), 'canela': (.11, .38, .02), 'pe': (.12, .14, 0),
             'dedo1': (.49, .77, .075), 'dedo1b': (.52, .745, .085), 'dedo1c': (.55, .715, .095), 'dedo2': (.5, .765, .037), 'dedo2b': (.535, .735, .037), 'dedo2c': (.57, .7, .037), 'dedo3': (.49, .76, 0), 'dedo3b': (.52, .735, -.005), 'dedo3c': (.55, .705, -.01),
             'dedo4': (.47, .765, -.025), 'dedo4b': (.49, .74, -.04), 'dedo4c': (.51, .715, -.05), 'polegar': (.43, .79, .08), 'polegarb': (.445, .76, .11), 'polegarc': (.45, .73, .14)},
    'soma': {}, 'centro': .1, 'raio': (.12, .1, .085, .085), 'ombro': (.15, .24), 'saia': lambda x, y, z: (y > .46) & ~((np.abs(x - .11) < .1) & (np.abs(z - .03) < .1) & (y < .72)), 'fora': (.28, .6),
    'preso': lambda X, y, z: cabelo_costureira(np.abs(X), y, z) | (y > .45) & (np.abs(X) < np.interp(y, (.46, .62, .75, .85, .9, .97, 1), (.47, .43, .36, .34, .28, .2, 0))),
    'ondeCabeca': lambda x, y, z: np.where(cabelo_costureira(x, y, z), passa(y, 1, 1.38), passa(y - np.where((z > .1) | (x > .1), 1.262, 1.3), -.015, .015)),
    'ondeCapa': lambda x, y, z: cabelo_costureira(x, y, z) * passa(y, 1.15, .85)},
  'npc_bruxa': {  # o cabelo desce por cima da capa; as mechas da frente seguem a cabeça
    'meio': {'quadril': (0, .6, 0), 'tronco': (0, .78, 0), 'cabeca': (0, 1.18, 0), 'capa': (0, .95, -.17)},
    'lado': {'braco': (.2, 1.05, .03), 'antebraco': (.34, .88, .06), 'mao': (.46, .8, .15), 'ponta': (.6, .65, .2), 'palma': (.53, .73, .2), 'perna': (.12, .45, .02), 'canela': (.12, .28, .02), 'pe': (.12, .12, 0),
             'dedo1': (.55, .74, .25), 'dedo1b': (.575, .7, .26), 'dedo1c': (.6, .66, .268), 'dedo2': (.56, .735, .215), 'dedo2b': (.59, .69, .225), 'dedo2c': (.612, .64, .23), 'dedo3': (.55, .73, .175), 'dedo3b': (.575, .685, .175), 'dedo3c': (.6, .635, .172),
             'dedo4': (.53, .725, .145), 'dedo4b': (.55, .685, .135), 'dedo4c': (.567, .635, .13), 'polegar': (.475, .76, .245), 'polegarb': (.48, .73, .27), 'polegarc': (.485, .69, .29)},
    'soma': {}, 'centro': 0, 'raio': (.13, .16, .12, .1), 'ombro': (.2, .3), 'saia': .2, 'fora': (.36, .6), 'punho': .08,
    'preso': lambda X, y, z: cabelo_bruxa(np.abs(X), y, z) | (y < .95) & (np.abs(X) < np.interp(y, (.2, .35, .6, .7, .8, .88, .95), (.42, .4, .38, .33, .27, .24, .2))),
    'ondeCabeca': lambda x, y, z: np.where(cabelo_bruxa(x, y, z), passa(y, .95, 1.3), np.where((x > .1) & (x < .28) & (y > .99) & (z > np.interp(y, (1, 1.1, 1.17), (.205, .16, .1))), passa(y, .97, 1.15), passa(y - np.where(z > .05, 1.165, 1.215), -.012, .012))),
    'ondeCapa': lambda x, y, z: passa(y, .95, .85) * ~cabelo_bruxa(x, y, z) * ((z < np.interp(y, (.2, .7, .85, 1), (-.34, -.2, -.165, -.17))) | (y < .88) & (x > np.interp(y, (.2, .35, .5, .7, .85), (.42, .41, .36, .33, .3))) & (z < np.interp(y, (.2, .5, .7, .9), (.2, .08, .01, -.05))))},
  'npc_sylas': {
    'meio': {'quadril': (0, .62, 0), 'tronco': (0, .78, 0), 'cabeca': (0, 1.24, .03)},
    'lado': {'braco': (.25, 1.08, -.03), 'antebraco': (.43, .9, .02), 'mao': (.56, .75, .09), 'ponta': (.72, .56, .16), 'palma': (.62, .66, .15), 'perna': (.14, .54, 0), 'canela': (.15, .3, 0), 'pe': (.16, .13, -.04),
             'dedo1': (.65, .67, .22), 'dedo1b': (.68, .62, .235), 'dedo1c': (.7, .575, .24), 'dedo2': (.67, .66, .185), 'dedo2b': (.7, .61, .195), 'dedo2c': (.72, .56, .195), 'dedo3': (.67, .65, .145), 'dedo3b': (.7, .6, .15), 'dedo3c': (.715, .55, .15),
             'dedo4': (.64, .65, .09), 'dedo4b': (.665, .6, .09), 'dedo4c': (.685, .565, .085), 'polegar': (.52, .7, .17), 'polegarb': (.525, .655, .22), 'polegarc': (.54, .6, .25)},
    'soma': {}, 'centro': -.05, 'raio': (.17, .14, .14, .14), 'ombro': (.2, .32), 'saia': .55, 'fora': (.34, .5), 'preso': lambda X, y, z: (y > .55) & (np.abs(X) < np.interp(y, (.55, .8, .95, 1.05), (.34, .3, .23, 0))),
    'ondeCabeca': lambda x, y, z: np.where(z > .17, passa(y - np.interp(z, (.17, .24, .3), (1.13, 1.06, 1.0)), -.012, .012), passa(y - np.interp(z, (-.12, -.05, .05, .17), (1.285, 1.265, 1.235, 1.13)), -.015, .015))},
  'npc_grom': {  # a pele de lobo começa na cabeça e desce solta pelas costas até a cauda
    'meio': {'quadril': (0, .62, 0), 'tronco': (0, .8, 0), 'cabeca': (0, 1.27, -.02), 'capa': (0, 1.05, -.25)},
    'lado': {'braco': (.24, 1.08, .01), 'antebraco': (.4, .93, .02), 'mao': (.53, .77, .09), 'ponta': (.66, .6, .12), 'palma': (.585, .7, .11), 'perna': (.15, .5, 0), 'canela': (.15, .33, 0), 'pe': (.17, .12, -.02),
             'dedo1': (.61, .7, .155), 'dedo1b': (.635, .655, .17), 'dedo1c': (.65, .61, .175), 'dedo2': (.62, .69, .125), 'dedo2b': (.645, .645, .133), 'dedo2c': (.665, .6, .138), 'dedo3': (.62, .69, .09), 'dedo3b': (.645, .645, .095), 'dedo3c': (.665, .6, .1),
             'dedo4': (.61, .69, .06), 'dedo4b': (.63, .65, .058), 'dedo4c': (.65, .61, .058), 'polegar': (.525, .74, .15), 'polegarb': (.535, .7, .18), 'polegarc': (.545, .655, .2)},
    'soma': {}, 'centro': .13, 'raio': (.13, .12, .13, .13), 'ombro': (.18, .28), 'saia': lambda x, y, z: (y > .44) | (x > .28) | (x < .09) & (y > .28), 'fora': (.42, .3), 'punho': .08,
    'preso': lambda X, y, z: pelo_grom(np.abs(X), y, z) | (np.abs(X) < np.interp(y, (.32, .44, .6, .8, .95, 1), (.42, .42, .34, .27, .22, 0))) & ((y > .44) | (np.abs(X) > .28)),
    'ondeCabeca': lambda x, y, z: np.where(pelo_grom(x, y, z), passa(y, 1.05, 1.4), np.where((x > .15) & (x < .37) & (z > .18) & (y < 1.3), passa(y, 1.05, 1.25), passa(y - np.where((z > .07) & (x < .2), 1.25, 1.3), -.012, .012))),
    'ondeCapa': lambda x, y, z: pelo_grom(x, y, z) * passa(y, 1.1, .8)},
  'npc_elara': {
    'meio': {'quadril': (0, .74, 0), 'tronco': (0, .92, .02), 'cabeca': (0, 1.3, 0)},
    'lado': {'braco': (.18, 1.17, -.03), 'antebraco': (.31, .98, -.02), 'mao': (.41, .87, 0), 'ponta': (.54, .71, .03), 'palma': (.46, .81, .01), 'perna': (.11, .6, -.02), 'canela': (.11, .35, -.02), 'pe': (.12, .13, -.04),
             'dedo1': (.49, .79, .055), 'dedo1b': (.52, .75, .078), 'dedo1c': (.545, .715, .09), 'dedo2': (.5, .78, .025), 'dedo2b': (.525, .74, .038), 'dedo2c': (.545, .7, .043), 'dedo3': (.49, .775, -.01), 'dedo3b': (.515, .735, -.007), 'dedo3c': (.535, .7, -.005),
             'dedo4': (.47, .77, -.035), 'dedo4b': (.485, .74, -.04), 'dedo4c': (.5, .71, -.042), 'polegar': (.435, .82, .06), 'polegarb': (.455, .78, .09), 'polegarc': (.475, .74, .105)},
    'soma': {}, 'centro': .04, 'raio': (.11, .09, .08, .08), 'ombro': (.14, .23), 'saia': lambda x, y, z: (y > .31) & ~((np.abs(x - .11) < .09) & (np.abs(z + .02) < .1) & (y < .6)), 'fora': (.25, .6),
    'preso': lambda X, y, z: (y > .31) & (np.abs(X) < np.interp(y, (.31, .5, .7, .85, .93, 1, 1.05), (.4, .37, .3, .23, .19, .17, 0))),
    'ondeCabeca': lambda x, y, z: np.where((x > .06) & (x < .24) & (y < 1.33) & (z > np.interp(y, (1.05, 1.1, 1.2, 1.27, 1.33), (.22, .195, .125, .06, .03))), passa(y, 1.04, 1.28), passa(y - np.interp(z, (-.08, -.04), (1.255, 1.285)), -.012, .012))},
  'npc_borin': {
    'meio': {'quadril': (0, .6, 0), 'tronco': (0, .78, 0), 'cabeca': (0, 1.27, .02)},
    'lado': {'braco': (.33, 1.12, -.05), 'antebraco': (.53, .93, -.03), 'mao': (.67, .78, .05), 'ponta': (.8, .53, .12), 'palma': (.71, .66, .1), 'perna': (.2, .55, 0), 'canela': (.22, .3, 0), 'pe': (.24, .15, -.05),
             'dedo1': (.74, .66, .17), 'dedo1b': (.755, .6, .2), 'dedo1c': (.75, .545, .215), 'dedo2': (.78, .66, .14), 'dedo2b': (.8, .59, .15), 'dedo2c': (.795, .53, .152), 'dedo3': (.78, .65, .08), 'dedo3b': (.805, .58, .083), 'dedo3c': (.8, .525, .083),
             'dedo4': (.76, .65, .015), 'dedo4b': (.78, .59, .015), 'dedo4c': (.775, .54, .015), 'polegar': (.6, .71, .15), 'polegarb': (.605, .65, .185), 'polegarc': (.61, .6, .19)},
    'soma': {}, 'centro': -.02, 'raio': (.2, .17, .2, .2), 'ombro': (.27, .4), 'saia': .52, 'fora': (.42, .4), 'punho': .08, 'preso': lambda X, y, z: (y > .52) & (np.abs(X) < np.interp(y, (.52, .8, .95, 1.05), (.42, .4, .33, 0))),
    'ondeCabeca': lambda x, y, z: passa(y - np.interp(z, (-.28, -.23, -.16, -.08, .05, .12, .16, .22, .28), (1.08, 1.21, 1.3, 1.315, 1.3, 1.2, 1.13, 1.06, .965)), -.015, .015)},
  'npc_merlin': {  # a barba é da cabeça: o corte acompanha a linha dela sobre o peito
    'meio': {'quadril': (0, .58, 0), 'tronco': (0, .72, 0), 'cabeca': (0, 1.12, .02), 'capa': (0, .88, -.2)},
    'lado': {'braco': (.28, .92, 0), 'antebraco': (.42, .8, .06), 'mao': (.53, .72, .13), 'ponta': (.64, .56, .18), 'palma': (.58, .61, .175), 'perna': (.16, .48, .02), 'canela': (.16, .3, .02), 'pe': (.18, .14, 0),
             'dedo1': (.6, .62, .225), 'dedo1b': (.635, .575, .24), 'dedo1c': (.655, .53, .255), 'dedo2': (.61, .61, .19), 'dedo2b': (.645, .56, .2), 'dedo2c': (.665, .515, .205), 'dedo3': (.61, .6, .14), 'dedo3b': (.64, .56, .143), 'dedo3c': (.665, .52, .145),
             'dedo4': (.595, .605, .095), 'dedo4b': (.625, .57, .093), 'dedo4c': (.645, .54, .092), 'polegar': (.515, .67, .225), 'polegarb': (.52, .635, .26), 'polegarc': (.525, .6, .285)},
    'soma': {'bracoD': [0, 0, -.35], 'maoD': [.3, -.55, 0]}, 'raio': (.15, .15, .17, .14), 'ombro': (.25, .36), 'pescoco': (1.1, 1.14), 'saia': .24, 'fora': (.37, .53), 'punho': .08,
    'ondeCabeca': lambda x, y, z: np.maximum(passa(y - np.interp(z, (-.6, -.28, -.2, -.1, .03, .12, .25, .4), (1.05, 1.09, 1.125, 1.165, 1.13, 1.11, .955, .78)), -.015, .015), (x < .08) & (z > .285) & (y > .69) & (y < 1)),
    'preso': lambda x, y, z: (z > .15) & (x > .18) & (x < .42) & (y < .57),
    'ondeCapa': lambda x, y, z: passa(y, .87, .72) * ((z < -.225 - np.maximum(.7 - y, 0) * .13) | ((x > .31 + (.7 - y) * .3) & (z < np.where(y > .65, -.12, -.04 + (.6 - y) * .35))))},
  'mob_espantalho_vivo': {
    'meio': {'quadril': (0, .62, 0), 'tronco': (0, .8, -.02), 'cabeca': (0, 1.18, .03)},
    'lado': {'braco': (.27, 1.03, -.02), 'antebraco': (.43, .9, 0), 'mao': (.57, .79, .08), 'ponta': (.72, .57, .18), 'palma': (.63, .71, .14), 'perna': (.15, .55, 0), 'canela': (.2, .33, 0), 'pe': (.23, .13, 0)},
    'soma': {}, 'raio': (.13, .17, .2, .24), 'ombro': (.2, .3), 'pescoco': (1.15, 1.22), 'aba': .3, 'saia': 9, 'fora': (.45, 0), 'ondeCabeca': lambda x, y, z: passa(y, 1.15, 1.21)},
  'mob_gnomo_de_jardim_travesso': {  # preso = bolsa do cinto: fica no quadril mesmo encostada no braço
    'meio': {'quadril': (0, .58, 0), 'tronco': (0, .75, 0), 'cabeca': (0, 1.12, 0)},
    'lado': {'braco': (.33, .98, 0), 'antebraco': (.44, .86, .05), 'mao': (.56, .72, .09), 'ponta': (.7, .55, .17), 'palma': (.61, .66, .16), 'perna': (.18, .5, 0), 'canela': (.19, .3, .02), 'pe': (.2, .12, 0),
             'dedo1': (.66, .61, .235), 'dedo1b': (.695, .56, .24), 'dedo1c': (.71, .51, .245), 'dedo2': (.69, .6, .2), 'dedo2b': (.72, .55, .2), 'dedo2c': (.745, .49, .2), 'dedo3': (.7, .6, .15), 'dedo3b': (.73, .55, .15), 'dedo3c': (.75, .49, .155),
             'dedo4': (.67, .6, .095), 'dedo4b': (.7, .56, .1), 'dedo4c': (.73, .51, .105), 'polegar': (.56, .64, .21), 'polegarb': (.56, .6, .235), 'polegarc': (.565, .55, .245)},
    'soma': {}, 'raio': (.13, .14, .12, .14), 'ombro': (.26, .37), 'saia': 9, 'fora': (.48, 0), 'preso': lambda X, y, z: (X < -.2) & (X > -.44) & (y > .4) & (y < .76) & (z > .17),
    'ondeCabeca': lambda x, y, z: np.maximum(passa(y, 1.1, 1.17), passa(y + z, 1.13, 1.2) * (z > .05)) * (x < .55)},
  'mob_lobisomem_campones': {
    'meio': {'quadril': (0, .72, 0), 'tronco': (0, .92, 0), 'cabeca': (0, 1.4, -.05), 'cauda': (0, .66, -.22), 'cauda2': (.14, .3, -.6)},
    'lado': {'braco': (.42, 1.28, -.08), 'antebraco': (.55, 1.0, -.05), 'mao': (.66, .8, .05), 'ponta': (.74, .56, .11), 'palma': (.74, .68, .11), 'perna': (.19, .68, .03), 'canela': (.24, .42, .08), 'pe': (.25, .17, -.04)},
    'soma': {}, 'centro': .24, 'raio': (.24, .2, .14, .19), 'ombro': (.3, .42), 'saia': 9, 'fora': (.45, .5), 'ondeCauda': lambda x, y, z: passa(z, -.16, -.24) * (y < .76) * ((x < .15) | (z < -.24)),
    'ondeCabeca': lambda x, y, z: np.maximum(passa(y + z * .6, 1.38, 1.5), passa(y, 1.42, 1.52) * (z < 0))},
  'mob_banshee_dos_campos': {  # o cabelo comprido não é braço: em cima segue a cabeça e embaixo o tronco
    'meio': {'quadril': (0, .72, 0), 'tronco': (0, .88, 0), 'cabeca': (0, 1.38, 0)},
    'lado': {'braco': (.24, 1.2, 0), 'antebraco': (.38, 1.02, 0), 'mao': (.51, .87, 0), 'ponta': (.66, .69, .03), 'palma': (.58, .78, .03), 'perna': (0, .6, 0), 'canela': (0, .36, 0), 'pe': (0, .1, 0)},
    'soma': {}, 'centro': .1, 'raio': (.13, .12, .08, .1), 'ombro': (.16, .27), 'saia': 9, 'fora': (.25, .66), 'cauda': True, 'preso': lambda X, y, z: cabelo_banshee(abs(X), y, z),
    'ondeCabeca': lambda x, y, z: np.maximum(passa(y, 1.36, 1.43), cabelo_banshee(x, y, z) * passa(y, 1.0, 1.38))},
  'mob_passaro_roc_gigante': {  # ave: não tem braços (os ossos ficam sem peso), só asas, rabo e duas patas
    'meio': {'quadril': (0, .6, -.02), 'tronco': (0, .85, .03), 'cabeca': (0, 1.32, .14), 'cauda': (0, .62, -.22), 'cauda2': (0, .25, -.43)},
    'lado': {'braco': (.28, 1.2, 0), 'antebraco': (.3, 1, 0), 'mao': (.3, .85, 0), 'ponta': (.3, .7, 0), 'palma': (.3, .8, 0), 'perna': (.2, .5, -.03), 'canela': (.2, .33, -.03), 'pe': (.21, .1, -.01), 'asa': (.32, 1.18, -.03)},
    'soma': {}, 'centro': .02, 'raio': (.001,) * 4, 'ombro': (8, 9), 'saia': 9, 'fora': (9, 9), 'ondeAsa': lambda x, y, z: passa(x, .29, .37) * (y > .62),
    'ondeCauda': lambda x, y, z: passa(z, -.17, -.25) * passa(y, .8, .65) * ((y > .15) | (z < -.3)), 'ondeCabeca': lambda x, y, z: np.maximum(passa(y, 1.25, 1.42), (z > .42) & (y > 1.2)) * (x < .34)},
  'mob_corvo_carniceiro_gigante': {
    'meio': {'quadril': (0, .62, -.02), 'tronco': (0, .9, .03), 'cabeca': (0, 1.42, .02), 'cauda': (0, .6, -.27), 'cauda2': (0, .32, -.52)},
    'lado': {'braco': (.28, 1.3, 0), 'antebraco': (.3, 1.1, 0), 'mao': (.3, .95, 0), 'ponta': (.3, .8, 0), 'palma': (.3, .9, 0), 'perna': (.24, .52, -.1), 'canela': (.25, .33, -.12), 'pe': (.26, .1, -.03), 'asa': (.37, 1.35, -.2)},
    'soma': {}, 'centro': .12, 'claro': .92, 'raio': (.001,) * 4, 'ombro': (8, 9), 'saia': 9, 'fora': (9, 9), 'ondeAsa': lambda x, y, z: passa(x, .35, .43) * (y > np.where(x < .6, .76, .48)),
    'ondeCauda': lambda x, y, z: passa(z, -.25, -.36) * passa(y, .75, .6) * ((y > .14) | (z < -.35)), 'ondeCabeca': lambda x, y, z: np.maximum(passa(y, 1.36, 1.56), (z > .3) & (y > 1.4)) * (x < .36)},
  'mob_golem_de_pedra_pequeno': {  # ondeCabeca = os ombros ficam mais altos que a boca
    'meio': {'quadril': (0, .6, 0), 'tronco': (0, .78, 0), 'cabeca': (0, 1.02, 0)},
    'lado': {'braco': (.55, 1.42, -.05), 'antebraco': (.72, 1.02, -.05), 'mao': (.88, .72, .08), 'ponta': (.9, .38, .15), 'palma': (.9, .55, .12), 'perna': (.28, .55, 0), 'canela': (.32, .32, .02), 'pe': (.35, .15, 0)},
    'soma': {}, 'raio': (.3, .27, .25, .3), 'ombro': (.38, .48), 'ondeCabeca': lambda x, y, z: passa(y, 1.0, 1.1) * (1 - passa(x, .4, .47) * (y < 1.62)), 'saia': 9, 'fora': (.56, .34)}}

# rosto: a IA borra os olhos dos slimes; com o desenho (5º argumento) o rosto é pintado por cima, de frente. 13 pontos iguais nos dois: [x, y no modelo pronto], [x, y no desenho, de 0 a 1]
# ordem: olho direito dele (fora, embaixo, dentro, em cima), olho esquerdo (dentro, embaixo, fora, em cima), boca (cantos, embaixo), bochechas. corpo = cor do corpo no desenho; faixas = [altura no modelo, cor], quando o corpo muda de cor de baixo para cima; estrelas = quantas pintar fora do rosto
ROSTO = {
    'mob_slime_azul': {'corpo': (.2, .54, .84), 'limpo': True, 'modelo': [(-.307, .4), (-.26, .325), (-.157, .455), (-.255, .545), (.072, .415), (.175, .288), (.283, .44), (.26, .505), (-.145, .372), (.033, .357), (-.07, .212), (-.383, .368), (.34, .305)],
                       'desenho': [(.326, .556), (.374, .616), (.422, .549), (.365, .484), (.545, .585), (.608, .648), (.679, .56), (.655, .517), (.419, .605), (.524, .619), (.468, .69), (.302, .597), (.687, .652)]},
    'mob_slime_brilhante': {'faixas': [(0, (.5, .68, .8)), (.2, (.6, .78, .86)), (.4, (.71, .85, .9)), (.6, (.82, .9, .93)), (.8, (.9, .93, .95)), (1, (.93, .95, .96))], 'estrelas': 46,
                            'modelo': [(-.32, .5), (-.2, .402), (-.105, .57), (-.18, .638), (.097, .44), (.165, .337), (.29, .43), (.18, .563), (-.072, .447), (.047, .428), (-.025, .335), (-.285, .388), (.248, .31)],
                            'desenho': [(.262, .5), (.365, .57), (.424, .44), (.362, .393), (.575, .555), (.64, .627), (.746, .56), (.655, .447), (.438, .548), (.548, .558), (.487, .636), (.268, .578), (.712, .662)]},
    'mob_slime_venenoso': {'corpo': (.27, .58, .1), 'some': .1, 'tapa': ((-.5, .1, 0), (.5, .7, .9)),  # tapa = a IA deixou um furo no olho e outro na boca
                           'modelo': [(-0.285, 0.5), (-0.2, 0.4), (-0.105, 0.46), (-0.215, 0.575), (-0.055, 0.5), (-0.3, 0.595), (0.185, 0.395), (0.24, 0.31), (0.345, 0.42), (0.15, 0.42), (0.372, 0.51), (-0.24, 0.265), (0.192, 0.265), (0.01, 0.15), (0.025, 0.385), (-0.088, 0.375), (-0.36, 0.33), (-0.362, 0.43), (0.105, 0.645), (0.2, 0.575), (0.42, 0.36), (0.485, 0.31)],
                           'desenho': [(0.342, 0.533), (0.41, 0.59), (0.452, 0.557), (0.373, 0.468), (0.473, 0.53), (0.327, 0.458), (0.588, 0.581), (0.635, 0.621), (0.687, 0.542), (0.575, 0.566), (0.692, 0.5), (0.351, 0.65), (0.607, 0.674), (0.5, 0.734), (0.511, 0.594), (0.455, 0.593), (0.284, 0.608), (0.295, 0.536), (0.545, 0.423), (0.601, 0.464), (0.728, 0.584), (0.779, 0.623)]},
    'mob_slime_eletrico': {'corpo': (.25, .69, .83), 'some': .08,
        'modelo': [(-0.285, 0.41), (-0.2, 0.337), (-0.115, 0.41), (-0.235, 0.52), (0.065, 0.41), (0.155, 0.318), (0.245, 0.4), (0.205, 0.49), (-0.098, 0.375), (0.04, 0.365), (-0.03, 0.258), (-0.31, 0.345), (0.252, 0.308), (-0.075, 0.515), (-0.255, 0.54), (0.23, 0.505)],
        'desenho': [(0.307, 0.55), (0.352, 0.597), (0.385, 0.545), (0.335, 0.485), (0.503, 0.58), (0.56, 0.627), (0.642, 0.56), (0.625, 0.512), (0.388, 0.593), (0.48, 0.597), (0.437, 0.674), (0.287, 0.58), (0.623, 0.64), (0.425, 0.52), (0.328, 0.463), (0.637, 0.49)]},
    'mob_slime_magma': {'lava': True, 'some': .05, 'tapa': ((-.7, .08, -.7), (.7, .95, .7)),
        'modelo': [(-0.242, 0.5), (-0.155, 0.378), (-0.07, 0.46), (-0.21, 0.58), (0.13, 0.4), (0.215, 0.31), (0.305, 0.41), (0.29, 0.49), (-0.02, 0.365), (0.06, 0.345), (-0.107, 0.33), (0.128, 0.34), (0.01, 0.215), (-0.095, 0.26), (0.125, 0.265)],
        'desenho': [(0.34, 0.5), (0.385, 0.573), (0.44, 0.525), (0.372, 0.443), (0.553, 0.56), (0.62, 0.625), (0.672, 0.57), (0.672, 0.518), (0.468, 0.582), (0.517, 0.606), (0.41, 0.625), (0.552, 0.6), (0.48, 0.682), (0.418, 0.655), (0.54, 0.655)]},
    'mob_rei_slime': {'realeza': True, 'some': .06, 'tapa': ((-.3, .4, 0), (.3, .7, .9)),
        'modelo': [(-0.225, 0.57), (-0.15, 0.513), (-0.095, 0.56), (-0.172, 0.645), (0.075, 0.56), (0.145, 0.513), (0.2, 0.57), (0.148, 0.645), (-0.07, 0.54), (0.045, 0.54), (-0.01, 0.472), (-0.01, 0.56), (-0.255, 0.52), (0.222, 0.51)],
        'desenho': [(0.367, 0.465), (0.402, 0.502), (0.442, 0.462), (0.388, 0.43), (0.522, 0.46), (0.565, 0.502), (0.6, 0.47), (0.588, 0.432), (0.44, 0.487), (0.52, 0.487), (0.482, 0.533), (0.48, 0.48), (0.34, 0.508), (0.617, 0.512)]},
}

def longe(pts, n):
    """n pontos bem espalhados: cada um é o mais longe dos que já saíram."""
    p = pts[:20000]; d = np.full(len(p), 9.); saem = []
    for _ in range(n): i = int(d.argmax()) if saem else 0; saem.append(i); d = np.minimum(d, np.linalg.norm(p - p[i], axis=1))
    return saem

def lava(pts, nor, cor):
    """A IA entregou lava vermelha e pedra preta: pedra marrom com as faces marcadas, lava laranja, e amarela acesa no fundo das rachaduras (perto das pedras)."""
    pedra = cor.max(1) < .42; d = cKDTree(pts[pedra]).query(pts)[0]; brasa = (1 - passa(d, .006, .035))[:, None]; quente = passa(cor[:, 1], .1, .5)[:, None]
    laranja = np.array((.93, .36, .07)) * (1 - quente) + np.array((1, .6, .14)) * quente; faceta = .8 + .45 * np.abs(nor @ (.36, .8, .48))
    return np.where(pedra[:, None], np.outer(faceta, (.36, .25, .235)), laranja * (1 - brasa) + np.array((1, .74, .16)) * brasa)

def realeza(nor, cor):
    """Coroa e capa do Rei Slime: o ouro veio marrom, as joias azuis vieram roxas e o corpo escuro."""
    r, g, a = cor.T; ouro = (r > g * 1.3) & (r < g * 2.6) & (g > a * 1.3); joia = (a > g * 1.5) & (a > r * 1.3) & (a < .7) & (r > g * .7); corpo = (a > r * 1.6) & ~joia; faceta = .78 + .4 * np.abs(nor @ (.36, .8, .48)); cor = cor.copy()
    cor[ouro] = np.outer(faceta[ouro], (.95, .69, .2)); cor[joia] = np.outer(faceta[joia], (.22, .52, .95)); cor[corpo] = cor[corpo] * .6 + np.array((.27, .4, .42)); return np.clip(cor, 0, 1)

def por_rosto(pts, nor, cor, r, desenho):
    img = np.asarray(Image.open(desenho).convert('RGB'), float) / 255; A, B = np.array(r['modelo']), np.array(r['desenho']); cor = cor + np.array(r['corpo']) - np.median(cor, 0) if 'corpo' in r else lava(pts, nor, cor) if 'lava' in r else realeza(nor, cor) if 'realeza' in r else np.stack([np.interp(pts[:, 1], [y for y, _ in r['faixas']], [c[i] for _, c in r['faixas']]) for i in range(3)], 1)  # o corpo fica na cor do desenho
    if 'limpo' in r: cor[np.abs(cor - r['corpo']).max(1) > .15] = r['corpo']  # a casca de dentro é clara e vaza para fora em pintinhas
    for n, i in enumerate(longe(pts, r.get('estrelas', 0))):  # estrela de 4 pontas deitada na pele: tamanhos e cores alternados
        u = np.cross(nor[i], (0, 0, 1) if abs(nor[i][1]) > .8 else (0, 1, 0)); u /= np.linalg.norm(u); w = np.cross(nor[i], u); d = pts - pts[i]; t = (.075, .035, .05)[n % 3]; cor[(np.sqrt(np.abs(d @ u)) + np.sqrt(np.abs(d @ w)) < np.sqrt(t)) & (np.linalg.norm(d, axis=1) < .1)] = ((1, .8, .5), (1, 1, 1))[n % 2]
    k = np.where((pts[:, 2] > 0) & (nor[:, 2] > 0) & (np.abs(pts[:, 0]) < .6))[0]; onde = RBFInterpolator(A, B, kernel='thin_plate_spline', smoothing=1e-5)(pts[k, :2])
    c = np.array(Image.fromarray((img * 255).astype(np.uint8)).resize((1024, 1024), 1), float) / 255; c = c[np.clip((onde[:, 1] * 1024).astype(int), 0, 1023), np.clip((onde[:, 0] * 1024).astype(int), 0, 1023)]
    casco = ConvexHull(A); fora = (casco.equations[:, :2] @ pts[k, :2].T + casco.equations[:, 2:]).max(0); peso = ((1 - passa(fora, .04, r.get('some', .2))) * passa(pts[k, 2] / pts[:, 2].max(), .25, .5))[:, None]; cor[k] = c * peso + cor[k] * (1 - peso); return np.clip(cor, 0, 1)

def passa(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def pesos(v, arestas):
    x, y = np.abs(v[:, 0]), v[:, 1]; W = np.zeros((len(v), len(OSSOS))); i = OSSOS.index
    j = {k: np.array(p) for k, p in LADO.items()}; e = v * [1, 1, 1]; e[:, 0] = x
    fora = np.where(y > .9, .21, .21 + (.9 - y) * .45)  # linha entre a axila e o lado do corpo
    braco = np.where(y > .88, passa(x - fora, -.045, .05), (x > fora).astype(float)) * (y > .53) * (y < 1.19)
    def corte(a, b, c, larg):  # passagem de um osso para o outro na bissetriz da junta
        n = (j[b] - j[a]) / np.linalg.norm(j[b] - j[a]) + (j[c] - j[b]) / np.linalg.norm(j[c] - j[b]); n /= np.linalg.norm(n); return passa((e - j[b]) @ n, -larg, larg)
    cotovelo, pulso, joelho = corte('braco', 'antebraco', 'mao', .03), corte('antebraco', 'mao', 'ponta', .022), corte('perna', 'canela', 'pe', .05)
    cabeca = passa(y, 1.165, 1.215) * (1 - braco); tronco = passa(y, .66, .82); perna = passa(y, .63, .5) * (1 - braco); pe = passa(y, .14, .08)
    corpo = (1 - braco) * (1 - cabeca) * (1 - perna)
    W[:, i('cabeca')] = cabeca; W[:, i('tronco')] = corpo * tronco; W[:, i('quadril')] = corpo * (1 - tronco)
    for s, lado in (('E', v[:, 0]), ('D', -v[:, 0])):
        b, p = braco * (lado > 0), perna * passa(lado, -.02, .02)
        W[:, i('braco' + s)] = b * (1 - cotovelo); W[:, i('antebraco' + s)] = b * cotovelo * (1 - pulso); W[:, i('mao' + s)] = b * cotovelo * pulso
        W[:, i('perna' + s)] = p * (1 - joelho); W[:, i('canela' + s)] = p * joelho * (1 - pe); W[:, i('pe' + s)] = p * joelho * pe
    # espalha os pesos pela malha, para a manga e o ombro dobrarem sem rasgar
    i0, i1 = np.concatenate([arestas, arestas[:, ::-1]]).T; g = np.bincount(i0, minlength=len(v))[:, None]; solto = np.maximum(g, 1); firme = W.copy()
    for _ in range(8):
        soma = np.zeros_like(W); np.add.at(soma, i0, W[i1]); W = np.where(g > 0, W * .4 + soma / solto * .6, W)
    solta = passa(x, .245, .285)[:, None] * passa(y, .96, .92)[:, None] * (y > .53)[:, None]; W = W * (1 - solta) + firme * solta  # do cotovelo para baixo a dobra é seca, senão o braço vira borracha
    perto = passa(x, .1, .19)[:, None]; ib = [i(n + s) for s in 'ED' for n in ('braco', 'antebraco', 'mao')]; W[:, [i('tronco')]] += W[:, ib].sum(1, keepdims=True) * (1 - perto); W[:, ib] *= perto  # a gola não acompanha o braço
    # dedos: cada ponto da mão segue o dedo mais próximo, dobrando na base e no meio
    def ate(a, b): d = j[b] - j[a]; t = ((e - j[a]) @ d) / (d @ d); return np.linalg.norm(e - j[a] - np.clip(t, 0, 1)[:, None] * d, axis=1), t * np.linalg.norm(d)
    base, meio = [ate(d, d + 'b') for d in DEDOS], [ate(d + 'b', d + 'c') for d in DEDOS]; qual = np.argmin([np.minimum(p[0], q[0]) for p, q in zip(base, meio)], 0)
    for n, d in enumerate(DEDOS):
        larg = .014 if n < 4 else .022; f1, f2 = (qual == n) * passa(base[n][1], -larg, larg), passa(meio[n][1], -.01, .01)
        for s in 'ED': m = W[:, i('mao' + s)]; W[:, i(d + s)], W[:, i(d + 'b' + s)] = m * f1 * (1 - f2), m * f1 * f2
    for s in 'ED': W[:, i('mao' + s)] -= sum(W[:, i(d + b + s)] for d in DEDOS for b in ('', 'b'))
    ordem = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ordem, 1); return ordem, w / w.sum(1, keepdims=True)

def alisar(v, f, voltas):
    """Tira rebites e asperezas menores que o contorno (viravam cacos pretos), sem encolher a peça (Taubin)."""
    unicos, volta = np.unique(v.round(6), axis=0, return_inverse=True); volta = volta.ravel(); q = volta[f]; ar = np.unique(np.sort(np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]), 1), axis=0)
    i0, i1 = np.concatenate([ar, ar[:, ::-1]]).T; g = np.maximum(np.bincount(i0, minlength=len(unicos)), 1)[:, None]
    for _ in range(voltas):
        for k in (.5, -.53): unicos = unicos + k * (np.stack([np.bincount(i0, unicos[i1, c], len(unicos)) for c in range(3)], 1) / g - unicos)
    return unicos[volta]

def calcar(v, luva):
    """Leva cada junta da luva à mesma junta da mão do corpo e deforma o resto de forma suave, para ela dobrar onde a mão dobra. Em volta de cada junta vão também pontos de lado e de costas, que dão a grossura."""
    J = {k: np.array(p) for k, p in LADO.items()}; un = lambda a: a / np.linalg.norm(a); h = un(J['ponta'] - J['mao']); costas = un(np.cross([0, 0, 1], h)); lado = np.cross(h, costas); A, B = [], []
    def junta(a, da, b, db, larg, grossa):  # ponto e direção na luva e no corpo; [quanto na luva, quanto no corpo] para os lados e para as costas
        a, da, z = np.array([*a, 0.])[:3], un(np.array([*da, 0.])[:3]), np.array([0, 0, 1.]); n = un(costas - (costas @ db) * db)
        for i, (p, q) in ((0, (0, 0)), (1, larg), (-1, larg)): A.append(a + np.cross(da, z) * i * p); B.append(b + np.cross(db, n) * i * q)
        for i in (1, -1): A.append(a + z * i * grossa[0]); B.append(b + n * i * grossa[1])
    braco = un(J['mao'] - J['antebraco']); boca = J['mao'] - braco * .092; L = luva.get; palma, (pl, pg), dl = L('palma', [(.1, -.01), (-.03, -.01), (-.2, -.03), (.07, -.12)]), L('palma_larg', (.05, .105)), L('dedo_larg', .062)
    junta(luva['boca'], (0, 1), boca, braco, (L('boca_larg', (.21,))[0], .078), (L('boca_larg', (0, .18))[1], .074)); junta(luva['mao'], (0, 1), J['mao'], un(braco + h), (L('mao_larg', (.19,))[0], .063), (L('mao_larg', (0, .13))[1], .052))
    for q, lat, alt in zip(palma, (.058, .008, -.052, .04), (.08, .082, .076, .04)): junta(q, (0, 1), J['mao'] + lado * lat + h * alt, h, (pl, .02), (pg, .036))  # os nós e a palma ficam firmes: sem isso o polegar puxava a base do indicador
    for d in DEDOS:
        a, b = np.array(luva[d]), np.array([J[d], J[d + 'b'], J[d + 'c']]); b += ((b - J['mao']) @ lado)[:, None] * lado * (.36 if d != 'polegar' else 0)  # a luva é mais larga que a mão: assim ela encosta na guarda da espada
        for k in range(3): i = min(k, 1); junta(a[k], a[i + 1] - a[i], b[k], un(b[i + 1] - b[i]), (dl, .021), (dl + .003, .022))
    return RBFInterpolator(np.array(A), np.array(B), kernel='thin_plate_spline', degree=1)(v)

def pendurar(v, c, roupas):
    """Passa o colar reto em volta do pescoço, encostado por fora no corpo e nas roupas dadas (modelos já prontos), e pendura o medalhão no peito."""
    partes = []
    for n in roupas:
        d = json.load(open(f'modelos/{n}.json')); p = np.frombuffer(base64.b64decode(d['pos']), '<f4').reshape(-1, 3); f = np.frombuffer(base64.b64decode(d['idx']), '<u2').reshape(-1, 3); m = p[f].mean(1); partes.append(trimesh.Trimesh(p, f[(np.abs(m[:, 0]) < .2) & (m[:, 1] > .7) & (m[:, 1] < 1.18)], process=False))
    corpo, t, Q = trimesh.util.concatenate(partes), c['tamanho'], np.array([0, .95, .05]); a = np.linspace(-np.pi, np.pi, 96, endpoint=False)
    guia = np.stack([.09 * np.sin(a), 1.07 - .09 * np.cos(a), .06 + .17 * np.cos(a)], 1); D = guia - Q; D /= np.linalg.norm(D, axis=1, keepdims=True)
    onde, raio, _ = corpo.ray.intersects_location(np.tile(Q, (96, 1)), D); longe = np.zeros(96); np.maximum.at(longe, raio, np.linalg.norm(onde - Q, axis=1)); assert (longe > 0).all(), 'o cordão passou onde não há corpo'
    P = Q + D * (gaussian_filter1d(maximum_filter1d(longe, 3, mode='wrap'), 2, mode='wrap') + .05 * t)[:, None]
    p0 = P[48]; X, K = np.meshgrid(np.linspace(-.05, .05, 9), np.linspace(.03, .12, 10)); X, K = X.ravel(), K.ravel(); onde, raio, _ = corpo.ray.intersects_location(np.stack([X, p0[1] - K, np.ones(90)], 1), np.tile([0., 0, -1], (90, 1))); z = np.full(90, -1.); np.maximum.at(z, raio, onde[:, 2])
    falta = z + .012 - p0[2]; inclina = min((falta / K).max(), .45); P[:, 2] += max((falta - inclina * K).max(), 0) * np.exp(-(a / .7) ** 2); p0 = P[48]  # peito saltado: o colar cai mais à frente em vez de o medalhão deitar
    tg = np.roll(P, -1, 0) - np.roll(P, 1, 0); B = np.cross(tg, D); B /= np.linalg.norm(B, axis=1, keepdims=True); B *= np.sign((B * (P - P.mean(0))).sum(1))[:, None]
    x, y = v[:, 0], v[:, 1] - c['meio']; ang, r = np.arctan2(x, -y), np.hypot(x, y); medalha = ((np.abs(x) < .2) & (v[:, 1] < -.16)) | ((np.abs(x) < .055) & (v[:, 1] < 0)); em = lambda M, q: np.stack([np.interp(q, np.append(a, np.pi), np.append(M[:, i], M[0, i])) for i in range(3)], 1)
    k = ((ang[~medalha] + np.pi) / (2 * np.pi) * 96).astype(int) % 96; raios = np.array([(r[~medalha][k == i].min() + r[~medalha][k == i].max()) / 2 if (k == i).any() else np.nan for i in range(96)]); bom = np.isfinite(raios); raios = gaussian_filter1d(np.interp(a, a[bom], raios[bom]), 1, mode='wrap')
    saida = em(P, ang) + em(D, ang) * (v[:, 2] * t)[:, None] + em(B, ang) * ((r - np.interp(ang, a, raios, period=2 * np.pi)) * t)[:, None]
    baixo = np.array([0, -1, inclina]) / np.hypot(1, inclina); frente = np.array([0, inclina, 1]) / np.hypot(1, inclina); m = v[medalha]
    saida[medalha] = p0 + m[:, :1] * t * [1, 0, 0] + (c['prende'] - m[:, 1:2]) * t * baixo + m[:, 2:] * t * frente; print('colar sobre', roupas, 'altura', saida[:, 1].min().round(3), 'a', saida[:, 1].max().round(3), 'inclina', round(float(inclina), 2)); return saida

def por_joia(v, peca):
    """Leva o anel ao dedo ou o brinco à orelha esquerda."""
    if 'brinco' in peca: b = peca['brinco']; g = np.radians(b['gira']); q = (v - b['fura']) * b['tamanho']; return np.stack([q[:, 0] * np.cos(g) + q[:, 2] * np.sin(g), q[:, 1], q[:, 2] * np.cos(g) - q[:, 0] * np.sin(g)], 1) + b['orelha']
    a = peca['anel']; A, B = np.array(LADO[a['dedo']]), np.array(LADO[a['dedo'] + 'b']); h = (B - A) / np.linalg.norm(B - A); costas = np.cross([0, 0, 1], h); costas /= np.linalg.norm(costas); lado = np.cross(h, costas)
    r = np.hypot(v[:, 1], v[:, 2]); y, z = v[:, 1] / r, v[:, 2] / r; pedra = np.hypot(v[:, 0], v[:, 2]); alto = np.where((v[:, 1] > .47) & (pedra < .12), .16 * np.sqrt(np.clip(1 - (pedra / .12) ** 2, 0, 1)), 0)  # a IA fez a pedra chata: ganha uma cúpula
    r = a['furo'][1] + (r + alto - a['furo'][0]) * a['grossura']; return A + (B - A) * a['onde'] + h * v[:, :1] * a['largura'] + costas * (y * r)[:, None] + lado * (z * r)[:, None]

def abrir_rosto(v, meio, de, ate, testa, ponta):
    """Abre a frente do elmo: gira as placas da bochecha em volta da cabeça (a beirada vai do ângulo `de` para `ate`) e encurta a ponta do nariz até a altura `ponta`."""
    v = v.copy(); d = v[:, [0, 2]] - [0, meio]; r = np.linalg.norm(d, axis=1); a = np.degrees(np.arctan2(np.abs(d[:, 0]), d[:, 1])); nariz = (a < de * .7) & (v[:, 1] < testa) & (d[:, 1] > 0)
    novo = np.interp(a, [0, de, 125, 180], [0, ate, 125, 180]); k = np.where(nariz, 0, 1 - passa(v[:, 1], testa - .08, testa + .02)); a = np.radians(a + (novo - a) * k)
    v[:, 0], v[:, 2] = np.sin(a) * r * np.sign(d[:, 0]), np.cos(a) * r + meio; v[nariz, 1] = testa - (testa - v[nariz, 1]) * (testa - ponta) / (testa - v[nariz, 1].min()); return v

def separar_ombreiras(v, f, o):
    """A IA cola a ombreira no peito: corta na cava e entorta cada uma até a boca ficar no eixo do braço, com o topo quase parado para não entrar no peito. Devolve pontos, faces e quem é ombreira."""
    x0, y0, inclina = o['corte']; fora = np.abs(v[:, 0]) > x0 + (v[:, 1] - y0) * inclina; fora &= v[:, 1] > .8; n = fora[f].sum(1); f = f[(n == 0) | (n == 3)]; v = v.copy()
    A, B = np.array(LADO['braco']), np.array(LADO['antebraco']); e = (B - A) / np.linalg.norm(B - A); n = np.array(o['normal']) / np.linalg.norm(o['normal'])
    w = np.cross(n, e); w /= np.linalg.norm(w); ang = np.arccos(n @ e); gira = lambda p, k: p * np.cos(ang * k) + np.cross(w, p) * np.sin(ang * k) + (p @ w)[:, None] * w * (1 - np.cos(ang * k))  # Rodrigues, k = quanto do giro
    leva = e * o['desce'] + o['braco'] - gira((np.array(o['boca']) - A)[None], np.ones((1, 1)))[0]; assert np.allclose(gira(n[None], np.ones((1, 1)))[0], e); print('ombreira gira', round(np.degrees(ang)), 'graus e anda', leva.round(3))
    for lado in (1, -1):
        k = fora & (v[:, 0] * lado > 0); p = v[k] * [lado, 1, 1] - A; q = passa(p @ e, -.06, .12)[:, None]; p = gira(p, q) + leva * q - o['braco']; t = (p @ e)[:, None] * e; v[k] = (t + (p - t) * o['cresce'] + A + o['braco'] + np.array([.012, 0, 0]) * q) * [lado, 1, 1]
    enterrado = fora & (np.abs(v[:, 0]) < .17) & (v[:, 1] < 1); return v, f[~enterrado[f].any(1)], fora

def pintar_linho(c, ouro):
    """Leva o pano cru e o verde da IA para os tons do conjunto de Linho; a sola e o ouro ficam."""
    c = c.copy(); luz = c.max(1); verde = ((c[:, 1] >= c[:, 0]) & (luz < .7)) | ((c[:, 1] > c[:, 0] * .88) & (luz < .6)); cru = ~verde & (c[:, 0] < c[:, 2] * ouro) & (luz > .25)
    c[cru] = np.outer(np.clip(luz[cru], .93, 1), (.95, .9, .79)); c[verde] = np.outer(np.clip(luz[verde], .38, .5), (.8, 1, .56)); return c

def estampar(p, n, c, peca, foto):
    """Tira as manchas que a IA inventou no pano e repinta o bordado com o desenho aprovado. p = posição no GLB antes de vestir."""
    d = np.asarray(Image.open(foto).convert('RGB').resize((800, 800), Image.LANCZOS), float) / 255; c = c.copy(); perto = lambda o, r: (((p[:, :2] - o) / r) ** 2).sum(1) < 1; claro = np.ptp(c, 1) < .3; pano = np.median(c[claro & (c.max(1) > .7)], 0)
    for o, r, lado in peca['limpa']: k = perto(o, r) & (n[:, 2] * lado >= 0) & ((c.max(1) < pano.max() * .95) | (np.ptp(c, 1) > .2)); c[k] = pano
    verde = c[:, 1] > c[:, 0] * 1.2; c[verde] = np.outer(np.clip(c[verde].max(1) + .08, 0, .75), peca['folha'])
    for o, r in peca['sombra']: k = perto(o, r) & (np.ptp(c, 1) < .2) & (c.max(1) < .72); c[k] = np.multiply(peca['folha'], .42)
    if 'faixa' in peca:
        y0, y1, g = peca['faixa']; ang = np.degrees(np.abs(np.arctan2(p[:, 2], np.abs(p[:, 0]) - np.interp(p[:, 1], (.1, .4), (.235, .12))))); perna = (p[:, 1] > y0) & (p[:, 1] < y1)
        c[perna & (ang > g) & ((n[:, 2] < .25) | (p[:, 2] < 0) | (ang < g + 50))] = pano; c[perna & (ang < g + 4)] = (.8, .6, .28); c[perna & (ang < g)] = np.multiply(peca['folha'], .46); k = (np.abs(p[:, 0]) < .14) & (p[:, 1] > .15) & (p[:, 1] < .46) & (p[:, 2] > .185) & ~(c[:, 0] > c[:, 2] * 1.7); c[k] = np.multiply(peca['folha'], .42)  # o laço da cintura
    for o, r, m in peca['estampa']['pontos']:
        k = perto(o, r) & (n[:, 2] > .1); q = (p[k, :2] - o) * peca['estampa']['escala'] * [1, -1] + m; c[k] = np.clip(np.stack([map_coordinates(d[..., i], [q[:, 1], q[:, 0]], order=1) for i in range(3)], 1) * pano / np.median(d[60:700, 330:480][d[60:700, 330:480].min(-1) > .8], 0), 0, 1)
    if 'pano' in peca: k = c[:, 1] <= c[:, 0] * 1.2; claro = k & (np.ptp(c, 1) < .3) & (np.abs(p[:, 0]) > .2) & (p[:, 1] > -.1); c[claro] = np.maximum(c[claro], pano * .97); c[k] = np.minimum(c[k] / pano, 1.03) * peca['pano']  # sem as sombras encardidas dos lados
    return c

def alisar_nuca(v, f, centro, raios):
    """Leva a parte de trás do capuz para uma cúpula lisa. Devolve pontos, faces (sem as que ficaram do avesso) e quanto cada ponto é nuca."""
    k = passa(v[:, 2], .02, -.16) * passa(v[:, 1], 1.18, 1.3); d = (v - centro) / raios; v = v * (1 - k)[:, None] + (centro + d / np.linalg.norm(d, axis=1)[:, None] * raios) * k[:, None]; m = trimesh.Trimesh(v, f, process=False)
    return v, f[(k[f].min(1) < .9) | ((m.face_normals * (m.triangles_center - centro)).sum(1) > 0)], k

def remendar(v, f, centro, raios, passo=.012):
    """Recorta da frente a elipse do emblema em relevo, que a IA deixou rasgado, e costura um pano liso na beirada. Devolve pontos, faces e, de cada ponto novo, o vizinho da beirada."""
    unicos, volta = np.unique(v.round(6), axis=0, return_inverse=True); volta = volta.ravel(); primeiro = np.zeros(len(unicos), int); primeiro[volta] = np.arange(len(v)); m = v[f].mean(1); f = f[~(((((v[f][..., :2] - centro) / raios) ** 2).sum(-1) < 1).any(1) & (m[:, 2] > .1))]
    e = volta[f][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2); s = np.sort(e, 1); _, k, n = np.unique(s, axis=0, return_index=True, return_counts=True); solta = e[k[n == 1]]; prox = {}; [prox.setdefault(x, []).append(y) for x, y in solta]; melhor = []
    while prox:  # anda por cada beirada; a do recorte é a mais comprida em volta do emblema
        a = next(iter(prox)); laco = [a]
        while a in prox:
            q = prox[a]; a = q.pop(); prox.pop(laco[-1]) if not q else None
            if a in laco: laco = laco[laco.index(a):]; break
            laco.append(a)
        r = (((unicos[laco][:, :2] - centro) / raios) ** 2).sum(1)
        if r.max() < 2.2 and unicos[laco][:, 2].min() > .05 and len(laco) > len(melhor): melhor = laco
    L = unicos[melhor]; x, y = (np.arange(c - r * 1.3, c + r * 1.3, passo) for c, r in zip(centro, raios)); g = np.stack(np.meshgrid(x, y), -1).reshape(-1, 2); poli = [tuple(q) for q in L[:, :2]]
    dentro = lambda p: np.bitwise_xor.reduce([((ay > p[:, 1]) != (by > p[:, 1])) & (p[:, 0] < (bx - ax) * (p[:, 1] - ay) / ((by - ay) or 1e-9) + ax) for (ax, ay), (bx, by) in zip(poli, poli[1:] + poli[:1])]); g = g[dentro(g) & (cKDTree(L[:, :2]).query(g)[0] > passo * .7)]
    z = RBFInterpolator(L[:, :2], L[:, 2], smoothing=1e-4, kernel='thin_plate_spline')(g); P = np.concatenate([L[:, :2], g]); t = Delaunay(P).simplices; t = t[dentro(P[t].mean(1))]; a = P[t]; vira = np.linalg.det(a[:, 1:] - a[:, :1]) < 0; t[vira] = t[vira][:, ::-1]; print('remendo', len(L), 'na beirada', len(t), 'triângulos')
    ids = np.concatenate([primeiro[melhor], len(v) + np.arange(len(g))]); return np.concatenate([v, np.column_stack([g, z])]), np.concatenate([f, ids[t]]), primeiro[melhor][cKDTree(L[:, :2]).query(g)[1]]

def por_dentro(p, n, centro):
    """Parede de dentro de uma peça oca: perto do centro e virada para ele."""
    d = p - centro; r = np.linalg.norm(d, axis=1); return ((n * d).sum(1) < -.35 * r) & (r < .5) & ((r < .33) | (d[:, 1] < .15))

def acertar_cores(p, n, c, peca):
    """A IA muda o azul e o couro de uma peça para outra e escurece as costas: leva cada material à cor do conjunto e deixa o aço igual em toda a volta."""
    t, luz = peca['tinta'], c.max(1); azul = c[:, 2] > c[:, 0] * 1.5; azul &= luz > .15; couro = (c[:, 0] > c[:, 2] * peca.get('marrom', 1.6)) & (luz > .06); perto = cKDTree(p[::40]).query(p, k=25, workers=-1)[1]; couro = np.where(luz < peca.get('vota', .3), couro[::40][perto].mean(1) > .5, couro) & ~azul; aco = ~azul & ~couro; saida = c.copy()
    for k, cor in ((azul, t['azul']), (couro, t['couro'])):
        if k.any(): saida[k] = np.outer((luz[k] / np.median(luz[k])) ** .6, cor)
    i = np.flatnonzero(aco); am = i[::max(1, len(i) // 30000)]; _, viz = cKDTree(p[am]).query(p[i], k=150, workers=-1); media = luz[am][viz].mean(1); cinza = luz[i] * (t['aco'] / np.maximum(media, .05)) ** .9
    saida[i] = cinza[:, None] * [1, .98, 1.01]
    if 'oco' in peca: saida[por_dentro(p, n, peca['oco'])] = (.05, .04, .05)
    return np.clip(saida, 0, 1)

def pesos_peca(v, fora):
    """Armadura: o metal do tronco fica rígido, as ombreiras seguem os braços e as placas do quadril seguem um pouco as pernas."""
    y = v[:, 1]; W = np.zeros((len(v), len(OSSOS))); i = OSSOS.index; A, B = np.array(LADO['braco']), np.array(LADO['antebraco']); e = (B - A) / np.linalg.norm(B - A)
    braco = fora * (.7 + .3 * passa((np.abs(v) * [1, 1, 0] + v * [0, 0, 1] - A) @ e, -.05, .06)); perna = passa(y, .7, .62) * .4; tronco = np.maximum(passa(y, .68, .78), fora)
    W[:, i('tronco')] = (1 - braco) * tronco; W[:, i('quadril')] = (1 - braco) * (1 - tronco)
    for s, lado in (('E', v[:, 0]), ('D', -v[:, 0])):
        W[:, i('braco' + s)] = braco * (lado > 0); p = perna * passa(lado, .02, .08) * (1 - braco); W[:, i('perna' + s)] = p; W[:, i('quadril')] -= np.minimum(p, W[:, i('quadril')])
    ordem = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ordem, 1); return ordem, w / w.sum(1, keepdims=True)

def por_chapeu(v, c):
    g, d = np.radians(c['gira']), np.radians(c['deita']); x, y, z = v[:, 0] * np.cos(g) - v[:, 2] * np.sin(g), v[:, 1], v[:, 0] * np.sin(g) + v[:, 2] * np.cos(g)
    x, y = x * np.cos(d) - y * np.sin(d) - c['centro'][0], x * np.sin(d) + y * np.cos(d) - c['aba'][0]; z = z - c['centro'][1]; r = np.maximum(np.hypot(x, z), 1e-6); copa, mais = c['copa']; k = np.where(y < c.get('sobe', .06), np.minimum(r, copa) * mais + np.maximum(r - copa, 0) * c['borda'] * (1 - (1 - c['frente']) * passa(z / r, .1, .8)), r * mais) / r
    x, y, z, t = x * k, y * np.where(y > 0, *c['alto']), z * k, np.radians(c['tomba']); return np.stack([x, c['aba'][1] + y * np.cos(t) + z * np.sin(t), z * np.cos(t) - y * np.sin(t) + c['meio']], 1)

def guardar_cabelo(nome, altura, tomba, lista):
    """Anota no corpo o cabelo que fica dentro da copa do chapéu."""
    d = json.load(open(f'modelos/{nome}.json')); P, F = np.frombuffer(base64.b64decode(d['pos']), '<f4').reshape(-1, 3), np.frombuffer(base64.b64decode(d['idx']), '<u2').reshape(-1, 3); y = P[F][:, :, 1] - np.maximum(P[F][:, :, 2], -.3) * np.tan(np.radians(tomba)); some = np.flatnonzero((y.mean(1) > altura) | (y.max(1) > altura + .03))
    d['roupa'][lista] = base64.b64encode(some.astype('<u2').tobytes()).decode(); json.dump(d, open(f'modelos/{nome}.json', 'w')); print(nome, 'guarda', len(some))

def moldar_veste(v, f, c):
    """Alarga o tronco e a saia por altura e leva cada manga ao braço do corpo. Devolve pontos, faces e quanto cada ponto é manga."""
    a, x, y = np.array(c['tronco']).T, np.abs(v[:, 0]), v[:, 1]; no = lambda k: np.interp(y, a[0], a[k]); reto = np.stack([v[:, 0] * no(2), no(1), (v[:, 2] - no(3)) * no(5) + no(4)], 1)
    dy, dx = np.array(c['divisa']).T; manga = (x > np.interp(y, dy, dx)) & (y > dy[0]); k = manga * passa(y, .36, .27); G, J = np.array(c['braco']), np.array([LADO[n] for n in ('braco', 'antebraco', 'mao')]); e = np.stack([x, y, v[:, 2]], 1); soma, peso = np.zeros_like(v), np.zeros(len(v))
    for i, (longo, grosso) in enumerate(c['manga']):
        j = min(i, 1); g, h = G[j + 1] - G[j], J[j + 1] - J[j]; L = np.linalg.norm(g); g, h = g / L, h / np.linalg.norm(h); o, d = (G[2], J[2]) if i == 2 else (G[i], J[i]); w = np.cross(g, h); s = np.linalg.norm(w); w /= s; ang = np.arctan2(s, g @ h)
        q = e - o; ao = q @ g; r = q - ao[:, None] * g; r = r * np.cos(ang) + np.cross(w, r) * np.sin(ang) + (r @ w)[:, None] * w * (1 - np.cos(ang)); t = (e - G[0]) @ g if i == 0 else ao
        limite = L if i < 2 else 9; dentro = (passa(ao, -.03, .03) if i else 1) * (passa(ao, limite + .03, limite - .03) if i < 2 else 1); soma += (d + h * (ao * longo)[:, None] + r * grosso) * dentro[:, None]; peso += dentro
    braco = soma / np.maximum(peso, 1e-6)[:, None]; braco[:, 0] *= np.sign(v[:, 0]); mista = manga[f].any(1) & ~manga[f].all(1) & (y[f].mean(1) < .25); print('faces entre manga e tronco', mista.sum()); return reto * (1 - k)[:, None] + braco * k[:, None], f[~mista], k

def pesos_veste(v, k):
    """k = quanto é manga. A gola fica no tronco e a saia segue as pernas, com folga para não colar nelas."""
    W, i, y = np.zeros((len(v), len(OSSOS))), OSSOS.index, v[:, 1]; A, B, C = (np.array(LADO[n]) for n in ('braco', 'antebraco', 'mao')); e = np.abs(v * [1, 0, 0]) + v * [0, 1, 1]; n = (B - A) / np.linalg.norm(B - A) + (C - B) / np.linalg.norm(C - B); n /= np.linalg.norm(n); cotovelo = passa((e - B) @ n, -.04, .04)
    braco = np.maximum(k, passa(np.abs(v[:, 0]), .2, .32) * (y > .9)) * passa((e - A) @ ((B - A) / np.linalg.norm(B - A)), -.07, .08); tronco = passa(y, .68, .8); perna = passa(y, .62, .36) * .8; canela = passa(y, .36, .18) * .3
    W[:, i('tronco')], W[:, i('quadril')] = tronco * (1 - braco), (1 - tronco) * (1 - perna) * (1 - braco)
    for s, lado in (('E', v[:, 0]), ('D', -v[:, 0])): p = perna * passa(lado, -.12, .12) * (1 - braco); q = braco * (lado > 0); W[:, i('perna' + s)], W[:, i('canela' + s)], W[:, i('braco' + s)], W[:, i('antebraco' + s)] = p * (1 - canela), p * canela, q * (1 - cotovelo), q * cotovelo
    ordem = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ordem, 1); return ordem, w / w.sum(1, keepdims=True)

def pesos_pano(v, arestas):
    osso, w = pesos(np.stack([v[:, 0] * .82, np.minimum(v[:, 1], 1.16), v[:, 2]], 1), arestas); osso = osso.copy()
    for s in 'ED': osso[osso == OSSOS.index('antebraco' + s)] = OSSOS.index('braco' + s)
    return osso, w

# refaz = a malha da IA veio rasgada: uma superfície nova e fechada envolve a peça e só a pintura é aproveitada (número = de quantas direções um ponto precisa ser visto para contar como fora). verde = pedras e runas azuis viram o verde do conjunto; liso = [z do corpo, y até]: atrás disso, abaixo do cinto, as manchas da IA viram pano escuro
# chapeu: gira = para a joia ficar na frente; deita = tira a inclinação que a IA deu; aba = altura dela no GLB e no corpo (o cabelo acima some nos corpos de `guarda`); copa = [raio no GLB, aumento]; borda = aumento da aba dali para fora; alto = aumento para cima e para baixo da aba; frente e tomba = aba da frente mais curta e chapéu caído para trás, porque a câmera do jogo olha de cima e a aba tapava o rosto
PECAS['chapeu_seda'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'chapeu': {'gira': 90, 'deita': 14, 'centro': (.05, 0), 'meio': .035, 'aba': (-.2, 1.7), 'copa': (.3, 1.45), 'borda': 1.05, 'alto': (1.1, .9), 'frente': .35, 'tomba': 17}, 'osso': 'cabeca', 'tira': 'capuz_batedor', 'guarda': ['mago', 'mago_leve', 'mago_f', 'mago_f_leve'], 'cobre': [], 'aperta': [], 'brilho': 1.3, 'azul': (.13, .25, .86)}  # azul = o tom da túnica, para o pano que veio arroxeado
PECAS['botas_seda'] = {**PECAS['chapeu_seda'], 'escala': (.31, .27, .285), 'lugar': (0, .135, 0), 'par': [.215, .035, 20], 'fina': True, 'tira': 'bota', 'brilho': 1.4}
for k in ('chapeu', 'osso', 'guarda'): del PECAS['botas_seda'][k]
PECAS['botas_sorrateiras'] = {**PECAS['botas_seda'], 'escala': (.43, .235, .32), 'lugar': (0, .14, 0), 'par': [.215, .024, 20], 'azul': (.62, .2, 1), 'brilho': 1.15}
PECAS['tunica_seda'] = {**PECAS['veste_vigilia'], 'cobre': [[0, 0.34, 0.4, 0.7], [0, 0.255, 0.66, 0.9], [0, 0.2, 0.66, 1.21], [0.19, 0.4, 0.82, 1.2]], 'longa': {
    'tronco': [[-.5, .17, .95, .006, 0, 1.2], [-.35, .29, .95, .006, 0, 1.2], [-.2, .42, 1.08, .03, .024, 1.16], [-.1, .52, 1.3, .047, .029, 1.27], [0, .62, 1.41, .075, .03, 1.31], [.06, .68, 1.44, .078, .047, 1.4], [.116, .74, 1.44, .079, .072, 1.39], [.18, .83, 1.49, .048, .078, 1.16], [.24, .94, 1.39, .054, .038, 1.31], [.3, 1.03, 1.2, .066, .057, 1.17], [.36, 1.11, 1.23, .073, .042, 1.07], [.42, 1.17, 1.15, .074, .02, 1], [.5, 1.24, .9, .07, .02, 1]],
    'divisa': [[-.165, .25], [-.15, .245], [-.07, .215], [0, .203], [.1, .158], [.22, .14], [.26, .14], [.3, .15]], 'braco': [(.145, .285, .04), (.255, .14, .066), (.3, -.05, .11)], 'manga': [(1.09, 1.3), (.97, 1.25), (.6, 1.1)]}}
PECAS['veste_linho'] = {**PECAS['tunica_seda'], 'brilho': 1.2, 'alisa': 3, 'folha': (.8, 1, .56),
    # estampa = [centro no GLB, raios, centro no desenho] do que a IA borrou; limpa = manchas que ela inventou, viram pano [centro, raios, frente ou costas]
    'estampa': {'escala': (706, 740), 'pontos': [[(.118, .235), (.082, .105), (485, 245)], [(-.19, -.322), (.036, .075), (270, 625)], [(-.016, -.34), (.036, .075), (395, 625)]]}, 'limpa': [[(.1, .29), (.05, .06), -1], [(-.1, .29), (.05, .06), -1], [(.34, .01), (.13, .09), 0], [(-.34, .01), (.13, .09), 0]], 'sombra': [[(.28, -.2), (.08, .12)], [(-.28, -.2), (.08, .12)]],
    'longa': {'tronco': [[-0.482, 0.42, 0.94, -0.008, -0.003, 1.06], [-0.3, 0.52, 0.95, -0.003, 0.01, 1.08], [-0.15, 0.61, 1.15, 0.005, 0.02, 1.17], [0, 0.72, 1.31, 0.017, 0.055, 1.4], [0.08, 0.8, 1.16, 0.017, 0.068, 1.2], [0.15, 0.87, 1.04, 0.012, 0.053, 1.16], [0.22, 0.95, 0.99, 0.01, 0.032, 1.08], [0.3, 1.04, 0.96, 0.011, 0.045, 0.95], [0.36, 1.11, 0.97, -0.001, 0.04, 1.02], [0.41, 1.165, 0.87, -0.013, 0.018, 1.07], [0.484, 1.24, 0.82, 0.0, -0.005, 1.05]],
    'divisa': [[-.24, .25], [-.15, .235], [-.05, .2], [0, .19], [.08, .197], [.36, .2]], 'braco': [(.25, .31, 0), (.355, .07, 0), (.42, -.17, .03)], 'manga': [(.75, 1.15), (.8, 1), (.7, .95)]}}
PECAS['luvas_vigilia'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'verde': True, 'tira': 'mao', 'pele': {'ilha': 150, 'minimo': 3}, 'cobre': [], 'aperta': [], 'brilho': 1.4,
    'luva': {'boca': (-.035, -.46), 'mao': (-.025, -.16), 'dedo1': [(.092, .16), (.094, .29), (.1, .43)], 'dedo2': [(-.018, .17), (-.018, .31), (-.018, .475)], 'dedo3': [(-.105, .155), (-.122, .285), (-.136, .43)], 'dedo4': [(-.17, .09), (-.2, .2), (-.225, .31)], 'polegar': [(.12, -.07), (.18, .06), (.235, .19)],
             'boca_larg': (.22, .12), 'mao_larg': (.148, .09), 'palma': [(.085, .06), (-.018, .06), (-.14, .03), (.05, -.05)], 'palma_larg': (.04, .085), 'dedo_larg': .042}}
PECAS['luvas_seda'] = {**PECAS['luvas_vigilia'], 'azul': (.13, .25, .86), 'brilho': 1.5,
    'luva': {'boca': (-.03, -.47), 'mao': (-.034, -.285), 'dedo1': [(.1, .03), (.11, .225), (.118, .415)], 'dedo2': [(-.027, .045), (-.027, .25), (-.027, .47)], 'dedo3': [(-.13, .03), (-.148, .225), (-.16, .41)], 'dedo4': [(-.215, -.01), (-.245, .14), (-.27, .28)], 'polegar': [(.15, -.14, -.05), (.21, 0, -.06), (.278, .14, -.06)],
             'boca_larg': (.2, .185), 'mao_larg': (.165, .14), 'palma': [(.085, -.07), (-.027, -.07), (-.15, -.09), (.07, -.2)], 'palma_larg': (.045, .105), 'dedo_larg': .046}}
del PECAS['luvas_seda']['verde']
PECAS['couraca_sorrateira'] = {**PECAS['peitoral_batedor'], 'escala': (.74, 1, .78), 'lugar': (0, 0, .045), 'niveis': [[-.5, .5, .035, 1.1], [-.32, .625, .02, 1.12], [-.136, .72, .005, 1.04], [.04, .9, 0, 1], [.38, 1.135, 0, .98], [.5, 1.2, 0, .95]],
    'cobre': [[0, 0.26, 0.625, 0.88], [0, 0.2, 0.86, 1.12], [0.07, 0.2, 1.1, 1.18], [0.19, 0.235, 1, 1.2]], 'aperta': [[0, 0.3, 0.56, 0.7, 0.055, 0], [0.2, 0.4, 0.93, 1.2, 0.025, 0.02]], 'brilho': 1.5}
# niveis: a faixa dos olhos estica quase o dobro na altura, para os buracos caberem nos olhos grandes
PECAS['mascara_sorrateira'] = {'escala': (.863, 1, .9), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.243, 1.18, .23], [.045, 1.372, .23], [.13, 1.512, .23], [.245, 1.61, .23]], 'osso': 'cabeca', 'cobre': [], 'aperta': [], 'brilho': 1.5, 'azul': (.62, .2, 1)}
PECAS['luvas_sorrateiras'] = {**PECAS['luvas_seda'], 'azul': (.62, .2, 1), 'brilho': 1.4,
    'luva': {'boca': (-.047, -.47), 'mao': (-.038, -.235), 'dedo1': [(.065, .06, .03), (.08, .24, 0), (.094, .42, -.045)], 'dedo2': [(-.028, .07, .03), (-.032, .26, 0), (-.036, .47, -.045)], 'dedo3': [(-.122, .06, .03), (-.138, .24, 0), (-.152, .42, -.045)], 'dedo4': [(-.2, .03, .02), (-.23, .16, 0), (-.252, .3, -.03)], 'polegar': [(.13, -.11, -.02), (.193, 0, -.02), (.25, .11, -.02)],
             'boca_larg': (.193, .16), 'mao_larg': (.155, .125), 'palma': [(.07, -.05), (-.03, -.05), (-.14, -.07), (.06, -.16)], 'palma_larg': (.045, .105), 'dedo_larg': .044}}
PECAS['botas_vigilia'] = {'escala': (.37, .27, .335), 'lugar': (0, .135, 0), 'par': [.215, .035, 200], 'fina': True, 'alisa': 1, 'verde': True, 'tira': 'bota', 'cobre': [], 'aperta': [], 'brilho': 1.4}
PECAS['calcas_sorrateiras'] = {'escala': (.8, 1, .8), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.5, .15, .03, 1, 1], [-.06, .335, .03, 1, 1], [.26, .52, .05, 1, 1], [.36, .6, .052, .9, .8], [.42, .665, .055, .88, .74], [.5, .75, .055, .9, .74]], 'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .725]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'brilho': 1.2, 'azul': (.62, .2, 1)}  # niveis com 5 números: o último afina a frente e as costas, para o cinto não furar a couraça
PECAS['calcas_vigilia'] = {'escala': (1, 1, .66), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.5, .15, -.04, .87], [-.4, .2, -.01, .85], [-.2, .3, .02, .68], [0, .42, .03, .62], [.2, .55, .045, .7], [.5, .71, .05, .88]], 'verde': True, 'liso': (0, .67), 'refaz': 5, 'tira': 'calca', 'cobre': [[0, .34, .16, .72]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'brilho': 1.2}
PECAS['capuz_vigilia'] = {'escala': (1, 1, 1.15), 'lugar': (0, 0, .03), 'alisa': 1, 'niveis': [[-.5, .99, 0, .8], [-.32, 1.1, 0, .85], [-.2, 1.19, 0, 1.05], [-.1, 1.3, 0, 1.25], [.2, 1.7, 0, 1.3], [.5, 2.07, 0, 1.3]], 'osso': 'cabeca', 'gola': (1.24, 1.08), 'pele': {'ilha': 6000}, 'verde': True, 'vaga': ((-.3, 1.2, -.05), (.3, 1.85, .335)), 'tapa': ((-.6, 1.12, -.7), (.6, 2, -.02)), 'tira': 'capuz_batedor', 'guarda': ['necromante', 'necromante_leve', 'necromante_f', 'necromante_f_leve'], 'cobre': [], 'aperta': [], 'brilho': 1.25}  # 4º número dos niveis = largura; tapa = caixa em que os rasgos do pano se fecham; vaga = caixa do rosto: a parede que a IA pôs ali, dentro do capuz, não conta para esconder; guarda = corpos em que o cabelo deste capuz também entra na lista de `tira`
# linho = o pano cru e o verde vão para o tom do conjunto, sem as manchas da camada de dentro que a IA deixou colada na de fora; o número é o vermelho sobre o azul a partir do qual já é sola ou ouro
PECAS['botas_linho'] = {**PECAS['botas_batedor'], 'escala': (.34, .34, .43), 'lugar': (0, .145, 0), 'par': [.215, .024, 290], 'casca': {'lados': True}, 'linho': 1.62, 'brilho': 1.3}
PECAS['luvas_linho'] = {**PECAS['luvas_vigilia'], 'pele': {'lados': True}, 'linho': 1.5, 'brilho': 1.4,
    'luva': {**PECAS['luvas_sorrateiras']['luva'], 'boca': (-.041, -.477), 'mao': (-.038, -.22), 'dedo1': [(.069, .06), (.089, .243), (.101, .42)], 'dedo2': [(-.01, .075), (-.014, .27), (-.02, .475)], 'dedo3': [(-.104, .06), (-.125, .25), (-.146, .433)], 'dedo4': [(-.186, .04), (-.217, .173), (-.246, .302)], 'polegar': [(.138, -.094), (.194, .018), (.25, .117)]}}
del PECAS['luvas_linho']['verde']
PECAS['luvas_placas'] = {**PECAS['luvas_linho'], 'aco': 1.3, 'couro': (.95, .58, .4), 'couro_ate': 5, 'brilho': 1.5,
    'luva': {**PECAS['luvas_linho']['luva'], 'boca': (-.055, -.495), 'mao': (-.055, -.24), 'dedo1': [(.07, .08), (.082, .25), (.093, .42)], 'dedo2': [(-.038, .09), (-.038, .28), (-.038, .475)], 'dedo3': [(-.136, .09), (-.153, .26), (-.165, .43)], 'dedo4': [(-.224, .06), (-.25, .19), (-.274, .31)], 'polegar': [(.152, -.094), (.194, .004), (.27, .117)]}}
del PECAS['luvas_placas']['linho']
PECAS['calcas_seda'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.5, .15, .03, .88, .85], [-.41, .2, .03, .8, .72], [-.2, .3, .03, .7, .66], [.1, .46, .04, .7, .74], [.35, .645, .05, .78, .74], [.5, .785, .05, .9, .84]], 'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .715]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'brilho': 1.3, 'azul': (.13, .25, .86)}
PECAS['calcas_linho'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 2, 'niveis': [[-.5, .15, .03, .88, .85], [-.41, .2, .03, .8, .72], [-.2, .3, .03, .7, .66], [.1, .46, .04, .7, .74], [.35, .62, .05, .78, .74], [.5, .74, .055, .92, .85]], 'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .715]], 'aperta': [[0, .32, .5, .7, .05, 0]],
    'brilho': 1.25, 'folha': (.8, 1, .56), 'pano': (.93, .88, .77), 'estampa': {'escala': (703, 722), 'pontos': [[(-.225, .2), (.066, .1), (247, 240)]]}, 'limpa': [[(-.215, .17), (.075, .14), 1], [(0, 0), (.36, .41), -1]], 'sombra': [], 'refaz': 2, 'lixa': 60, 'faixa': (-.41, .4, 42)}  # faixa = de que altura a que altura da perna, e meia abertura em graus, vai a lista verde do lado; atrás fica liso
PECAS['peitoral_placas'] = {**PECAS['peitoral_ferro'], 'escala': (.8, 1, .74), 'lugar': (0, 0, .02), 'alisa': 3, 'niveis': [[-.456, .53, 0], [-.12, .785, 0], [0, .9, 0], [.456, 1.2, 0]],
    'ombreira': {'corte': (.276, .953, -.66), 'boca': (.36, .94, .02), 'normal': (.67, -.74, 0), 'braco': (0, 0, -.004), 'desce': .16, 'cresce': 1}, 'pelo': .765, 'aco': 1.42, 'cobre': [*PECAS['peitoral_ferro']['cobre'], [.14, .27, .7, .93]], 'brilho': 1.25}  # pelo = abaixo desta altura os fiapos soltos viram um volume só; aco = até este vermelho sobre azul é metal e fica cinza
PECAS['do_laminado'] = {**PECAS['peitoral_placas'], 'escala': (.8, 1, .78), 'lugar': (0, 0, .03), 'niveis': [[-.367, .5, 0, .9, .9], [-.1, .76, 0, 1, .95], [0, .9, 0, 1, 1], [.367, 1.2, 0, 1, 1]], 'cobre': [*PECAS['peitoral_placas']['cobre'], [.1, .33, .9, 1.19]]}
PECAS['elmo_chifres'] = {'escala': (1.2, 1.24, 1.24), 'lugar': (0, 1.59, -.03), 'alisa': 2, 'refaz': 3, 'lixa': 15, 'abre': {'meio': 0, 'de': 16, 'ate': 48, 'testa': 1.66, 'ponta': 1.62}, 'osso': 'cabeca', 'aco': 1.3, 'chifre': True, 'pescoco': True, 'couro': (1, .6, .4), 'tira': 'capuz_batedor', 'guarda': ['berserker', 'berserker_f'], 'cobre': [], 'aperta': [], 'brilho': 1.3}
PECAS['kabuto_laminado'] = {'escala': (1.42, 1, 1.45), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.47, 1.19, .02, .84, .9], [-.2, 1.47, .02, .84, .95], [.05, 1.75, .02, .93, 1], [.28, 2.09, 0, 1, 1], [.467, 2.3, 0, 1, 1]], 'lua': .02, 'aba': (.44, .4, .09), 'osso': 'cabeca', 'tira': 'capuz_batedor', 'guarda': ['samurai', 'samurai_f'], 'cobre': [], 'aperta': [], 'brilho': 1.25}
PECAS['haidate_laminado'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.5, .15, .03, .95, .95], [-.2, .31, .03, 1, 1.05], [-.04, .385, .035, .9, 1], [.2, .5, .04, .84, .95], [.33, .6, .045, .8, .88], [.5, .74, .055, .88, .84]], 'canela': (.2, .0, .3, .4, .62), 'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .715]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'brilho': 1.25}
PECAS['suneate_laminado'] = {**PECAS['botas_batedor'], 'escala': (.44, .33, .42), 'lugar': (0, .165, 0), 'par': [.215, .035, 10], 'casca': {'lados': True}, 'brilho': 1.3}
PECAS['kote_laminado'] = {**PECAS['luvas_batedor'], 'escala': (1, 1, 1), 'pele': {'lados': True}, 'laca': True, 'brilho': 1.4,
    'luva': {'boca': (-.025, -.48), 'mao': (-.025, -.13), 'dedo1': [(.055, .15, .015), (.073, .29, .015), (.09, .43, .015)], 'dedo2': [(-.027, .16, .015), (-.027, .31, .015), (-.025, .475, .015)], 'dedo3': [(-.112, .15, .015), (-.122, .285, .015), (-.133, .43, .015)], 'dedo4': [(-.178, .1, .015), (-.198, .215, .015), (-.217, .33, .015)], 'polegar': [(.135, -.02, 0), (.17, .09, 0), (.208, .19, 0)],
             'boca_larg': (.17, .15), 'mao_larg': (.13, .11), 'palma': [(.045, .05), (-.03, .055), (-.115, .045), (.07, -.05)], 'palma_larg': (.04, .075), 'dedo_larg': .037}}
PECAS['gi_iniciado'] = {**PECAS['peitoral_batedor'], 'escala': (.76, 1, .8), 'lugar': (0, 0, 0), 'niveis': [[-.373, .5, .035, 1.16, 1.12], [-.2, .66, .02, 1.1, 1.06], [-.12, .745, .01, 1.03, 1], [-.03, .82, .02, 1, .98], [.1, .96, .03, 1, 1], [.22, 1.08, .05, 1.02, 1], [.37, 1.2, .07, 1, .95]], 'cobre': [[0, .24, .6, 1.02], [0, .19, 1, 1.215], [.17, .36, .93, 1.2]], 'aperta': [[0, .32, .5, .72, .05, 0]], 'pele': {'lados': True}, 'monge': 3.6, 'zona': lambda x, y: (y < -.308) | ((x - y > .2) & (x > .24) & (y > -.2)) | ((y > -.16) & (y < -.06) & (x < .29)), 'brilho': 1.35}
PECAS['calcas_iniciado'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 2, 'niveis': [[-.443, .15, .02, .8, .9], [-.34, .215, .02, .8, .85], [-.19, .33, .02, .72, .74], [.1, .5, .025, .76, .8], [.28, .63, .015, .72, .72], [.443, .735, .015, .76, .66]], 'longe': 1, 'corta': lambda x, y, z: ((y > .24) & ((x / .29) ** 2 + (z / .23) ** 2 > 1.08) & (x > 0) & (z > -.05)) | ((x > .26) & (y > .13) & (y < .3)) | ((x > .32 + (.3 - y) * .5) & (y > .08)) | ((x > .27) & (z > .1) & (y > .03) & (y < .3)), 'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .715]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'monge': 3.6, 'zona': lambda x, y: (y > .3) | (y < -.37), 'brilho': 1.35}
# a cabeça dela, com o cabelo, é maior que a careca dele: uma bandana para cada um. gira_y = [graus, z do centro do anel]
PECAS['bandana_iniciado'] = {'gira_y': (-130, -.1), 'escala': (.88, .62, .96), 'lugar': (0, 1.66, 0), 'niveis': [[1.4, 1.4, 0, 1, 1], [1.64, 1.64, 0, 1, 1], [1.787, 1.787, 0, .91, .91]], 'alisa': 2, 'osso': 'cabeca', 'cobre': [], 'aperta': [], 'brilho': 1.1}
PECAS['bandana_iniciado_f'] = {**PECAS['bandana_iniciado'], 'escala': (1.04, .62, 1.15), 'lugar': (0, 1.66, .015)}
PECAS['sandalias_iniciado'] = {**PECAS['botas_batedor'], 'escala': (.44, .36, .37), 'lugar': (0, .102, 0), 'par': [.215, .05, 8], 'casca': {'lados': True}, 'brilho': 1.45}
PECAS['faixas_iniciado'] = {**PECAS['kote_laminado'], 'brilho': 1.25,
    'luva': {'boca': (-.043, -.48), 'mao': (-.038, -.13), 'dedo1': [(.059, .17), (.068, .3), (.077, .44)], 'dedo2': [(-.031, .185), (-.031, .325), (-.031, .475)], 'dedo3': [(-.108, .17), (-.121, .3), (-.133, .43)], 'dedo4': [(-.166, .125), (-.192, .225), (-.217, .33)], 'polegar': [(.11, -.01), (.16, .07), (.213, .15)],
             'boca_larg': (.145, .115), 'mao_larg': (.12, .1), 'palma': [(.05, .07), (-.031, .075), (-.115, .065), (.06, -.04)], 'palma_larg': (.04, .09), 'dedo_larg': .036}}
del PECAS['faixas_iniciado']['laca']
# arma do Monge: vestida nas duas mãos, por cima das faixas. Larguras menores que as do GLB = a peça sai maior que a mão; boca além da peça = punho curto, com as faixas aparecendo
PECAS['manoplas_iniciado'] = {**PECAS['faixas_iniciado'], 'brilho': 1.35,
    'luva': {'boca': (-.046, -.72), 'mao': (-.046, -.27), 'dedo1': [(.095, .215, -.035), (.1, .32, -.035), (.102, .42, -.035)], 'dedo2': [(-.03, .24, -.035), (-.032, .35, -.035), (-.033, .47, -.035)], 'dedo3': [(-.14, .215, -.035), (-.153, .32, -.035), (-.164, .425, -.035)], 'dedo4': [(-.25, .155, -.035), (-.265, .23, -.035), (-.28, .305, -.035)], 'polegar': [(.155, -.1, -.03), (.23, .03, -.03), (.29, .13, -.03)],
             'boca_larg': (.15, .125), 'mao_larg': (.15, .11), 'palma': [(.08, .08), (-.03, .09), (-.14, .075), (.07, -.06)], 'palma_larg': (.04, .09), 'dedo_larg': .034}}
PECAS['faixas_iniciado_punho'] = {**PECAS['faixas_iniciado'], 'corta': lambda x, y, z: ((np.stack([np.abs(x), y, z], 1) - LADO['mao']) @ (np.array(LADO['mao']) - LADO['antebraco'])) > -.006, 'tira': 'palma'}  # com a manopla por cima só o punho aparece: as faixas dos dedos furavam o couro
PECAS['colete_viajante'] = {**PECAS['peitoral_batedor'], 'escala': (.7, 1, .72), 'lugar': (0, 0, .03), 'niveis': [[-.5, .55, .01, 1, .98], [-.2, .735, .01, 1, 1], [.05, .9, .01, 1, 1], [.33, 1.125, .01, .97, 1.02], [.5, 1.235, .01, .95, 1]], 'pele': {'lados': True}, 'cobre': [[0, .16, .64, 1.1], [0, .24, .64, .88]], 'aperta': [[0, .26, .56, .9, .05, 0], [.07, .27, 1.04, 1.22, .025, .035]], 'brilho': 1.45}
PECAS['chapeu_elegante'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'espelha': lambda x, y, z: (np.abs(z) < .04) & (((x < -.22) & (y > .06)) | ((x > -.42) & (x < -.27) & (y > 0))), 'chapeu': {'sobe': 9, 'gira': 0, 'deita': 0, 'centro': (0, 0), 'meio': .02, 'aba': (-.1, 1.7), 'copa': (.25, 1.5), 'borda': .68, 'alto': (1.2, .5), 'frente': .75, 'tomba': 12}, 'osso': 'cabeca', 'tira': 'capuz_batedor', 'guarda': ['bardo', 'bardo_leve', 'bardo_f', 'bardo_f_leve'], 'cobre': [], 'aperta': [], 'brilho': 1.12}
PECAS['calcas_viajante'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.5, .15, .03, .84, .85], [-.38, .22, .03, .84, .82], [-.15, .36, .02, .82, .78], [.1, .5, .02, .84, .84], [.33, .63, .025, .84, .84], [.5, .785, .03, .9, .9]], 'canela': (.212, -.005, .255, .33, .6), 'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .765]], 'aperta': [[0, .32, .5, .8, .05, 0]], 'brilho': np.array([1.18, 1.11, .98])}
PECAS['botas_macias'] = {**PECAS['botas_batedor'], 'escala': (.48, .3, .38), 'lugar': (0, .139, 0), 'par': [.215, .05, 8], 'casca': {'lados': True}, 'dobra': lambda x, y, z: (x < .06) & (y > .2 - z * .15), 'brilho': 1.35}
PECAS['luvas_sem_dedos'] = {**PECAS['luvas_batedor'], 'escala': (-1, 1, 1), 'pele': {'lados': True}, 'brilho': 1.5,
    'luva': {'boca': (-.05, -.48, -.02), 'mao': (-.04, -.17, .01), 'dedo1': [(.12, .28, -.05), (.133, .47, -.08), (.145, .67, -.11)], 'dedo2': [(-.03, .3, -.05), (-.03, .51, -.08), (-.03, .71, -.11)], 'dedo3': [(-.165, .28, -.05), (-.18, .48, -.08), (-.195, .68, -.11)], 'dedo4': [(-.285, .2, -.05), (-.32, .38, -.08), (-.35, .56, -.11)], 'polegar': [(.21, -.06, 0), (.32, .1, -.02), (.43, .26, -.04)],
             'boca_larg': (.225, .18), 'mao_larg': (.235, .16), 'palma': [(.12, .14, -.02), (-.03, .16, -.02), (-.175, .13, -.02), (.09, -.04, 0)], 'palma_larg': (.06, .13), 'dedo_larg': .073}}
PECAS['calcas_placas'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 2, 'niveis': [[-.5, .15, 0, .74, .74], [-.225, .33, 0, .72, .72], [.09, .5, .03, .76, .76], [.25, .6, .045, .82, .76], [.5, .73, .055, .8, .74]], 'refaz': 2, 'lixa': 15, 'aco': 1.3, 'felpa': .53,
    'tira': 'calca', 'cobre': [[0, .34, .16, .6], [0, .27, .6, .715]], 'aperta': [[0, .32, .5, .7, .05, 0]], 'brilho': 1.35}  # felpa = desta altura para cima o cinza é pelo, não metal
PECAS['botas_placas'] = {**PECAS['botas_batedor'], 'escala': (.38, .31, .4), 'lugar': (0, .155, 0), 'par': [-.215, .024, -35], 'casca': {'lados': True}, 'aco': 1.3, 'couro': (.95, .58, .4), 'couro_ate': 5, 'tufo': .23, 'brilho': 1.3}  # tufo = desta altura para cima o que é claro e quente é pelo
# nuca = [centro, raios] da cúpula lisa que troca as dobras que a IA inventou atrás; pano = cor do linho da veste
PECAS['capuz_linho'] = {'escala': (1, 1, 1), 'lugar': (0, 0, 0), 'alisa': 1, 'niveis': [[-.484, .95, -.02, .8, .6], [-.28, 1.1, -.02, .85, .62], [-.17, 1.2, -.02, 1.05, .8], [0, 1.48, -.02, 1.3, .92], [.138, 1.7, -.02, 1.35, .95], [.484, 2.13, -.02, 1.35, .95]], 'nuca': [(0, 1.58, 0), (.5, .55, .52)], 'testa': [(0, 1.915), (.24, .125)],
    'brilho': 1.1, 'folha': (.8, 1, .56), 'pano': (.93, .88, .77), 'estampa': {'escala': (745, 745), 'pontos': [[(0, .28), (.156, .12), (305, 184)]]}, 'limpa': [[(0, .32), (.22, .14), 1], [(.36, -.05), (.06, .05), 0], [(-.36, -.05), (.06, .05), 0]], 'sombra': [],
    'osso': 'cabeca', 'gola': (1.24, 1.08), 'pele': {'ilha': 6000}, 'vaga': ((-.3, 1.2, -.05), (.3, 1.85, .335)), 'tira': 'capuz_batedor', 'guarda': ['curandeiro', 'curandeiro_f'], 'cobre': [], 'aperta': []}
def visto_de_fora(cheio, minimo=1):
    """Cubinhos vazios de onde se sai em linha reta para fora em pelo menos `minimo` das 26 direções."""
    ceu = np.zeros(cheio.shape, np.int8)
    for d in np.ndindex(3, 3, 3):
        d = np.array(d) - 1
        if not d.any(): continue
        eixo = int(np.flatnonzero(d)[0]); C = np.moveaxis(cheio, eixo, 0)[::d[eixo]]; U = np.moveaxis(ceu, eixo, 0)[::d[eixo]]; passo = tuple(np.delete(d, eixo)); luz = np.ones(C.shape[1:], bool)
        for z in range(len(C)): luz = np.roll(luz, passo, (0, 1)) & ~C[z]; U[z] += luz
    return ceu >= minimo if minimo else ceu

def girar_y(v, graus, cz):
    """Gira a peça em volta do próprio eixo (que passa em z = cz), para o nó ficar do lado certo, e deixa o eixo na origem."""
    a = np.radians(graus); x, z = v[:, 0], v[:, 2] - cz; return np.stack([x * np.cos(a) + z * np.sin(a), v[:, 1], z * np.cos(a) - x * np.sin(a)], 1)

def engrossar_lua(v, f, peca):
    """A meia-lua do kabuto é uma lâmina: na redução, a frente se misturava com as costas e saíam cacos escuros. lua = quanto engrossa de cada lado."""
    unicos, volta = np.unique(v.round(6), axis=0, return_inverse=True); volta = volta.ravel(); n = trimesh.Trimesh(unicos, volta[f], process=False).vertex_normals[volta]; x, y, z = (v / peca['escala']).T
    lua = (y > .09) & (z > .02) & (np.hypot(x, z) > np.interp(y, (.09, .12, .2, .28), (.325, .305, .25, .1))); print('meia-lua', lua.sum(), 'pontos'); return v + n * (lua * peca['lua'])[:, None]

def so_pele(v, f, passo=.005, ilha=0, chao=False, minimo=1, lados=False):
    """A IA entrega o corpo oco, com uma parede de fora e outra de dentro, que aparecia nas dobras. Divide o espaço em cubinhos e fica só com as faces que alguém de fora enxerga, olhando de 26 direções. Ilhas tiradas com menos de `ilha` faces voltam: eram erro da conta e viravam buraco. Com `chao`, a base conta como tapada: por um furo embaixo se enxergava o lado de dentro. `lados` serve para as duas paredes coladas: é de fora a face que tem mais céu aberto na frente do que atrás."""
    m = trimesh.Trimesh(v, f, process=False); p = np.concatenate([trimesh.sample.sample_surface(m, 3000000, seed=2)[0], v]); o = v.min(0) - 6 * passo; n = np.ceil((np.ptp(v, 0) + 12 * passo) / passo).astype(int)
    cheio = np.zeros(n, bool); cheio[tuple(((p - o) / passo).astype(int).T)] = True; cheio[:, :8] |= chao; ceu = visto_de_fora(cheio, 0 if lados else minimo); voto = np.zeros(len(f)); c, nn = m.triangles_center, m.face_normals
    if lados:
        voto = sum(ceu[tuple(((c + s * nn * e - o) / passo).astype(int).T)] * float(s) for e in (.01, .014, .02) for s in (1, -1)) / 26
        a, i = trimesh.sample.sample_surface(m, 1500000, seed=3); arv = cKDTree(a)  # o forro logo atrás do pano enxergaria o céu através dele: quem tem outra face igual na frente é de dentro
        for h in np.arange(.0035, .02, .003): d, j = arv.query(c + nn * h, distance_upper_bound=.002, workers=-1); k = np.isfinite(d); k[k] = (nn[i[j[k]]] * nn[k]).sum(1) > .8; voto[k] = -1.5
    for d in () if lados else (1, 1.5, 2, 2.5, 3):  # o primeiro cubinho vazio na direção da face diz de que lado ela está
        k = tuple(((c + nn * passo * d - o) / passo).astype(int).T); livre = (voto == 0) & ~cheio[k]; voto[livre] = np.where(ceu[k][livre], 1, -1)
    unicos, volta = np.unique(v.round(6), axis=0, return_inverse=True); adj = trimesh.Trimesh(unicos, volta.ravel()[f], process=False).face_adjacency; i0, i1 = np.concatenate([adj, adj[:, ::-1]]).T; w = voto.astype(float)
    for _ in range(60 if lados else 30): w = voto + (.95 if lados else .9) * np.bincount(i0, w[i1], len(f)) / 3  # entre os dedos não cabe cubinho: vale o voto dos vizinhos
    fica = w > 0; dentro = fica[adj].all(1); _, g = connected_components(coo_matrix((np.ones(dentro.sum()), adj[dentro].T), (len(f), len(f))), False); fica &= np.bincount(g, minlength=g.max() + 1)[g] > 40
    if ilha: sai = ~fica[adj].any(1); _, g = connected_components(coo_matrix((np.ones(sai.sum()), adj[sai].T), (len(f), len(f))), False); fica |= np.bincount(g, minlength=g.max() + 1)[g] < ilha
    print('pele de fora', fica.sum(), 'de', len(f)); return f[fica]

def refazer(v, f, minimo, passo=.006):
    """Envolve a peça com uma superfície nova, fechada e lisa."""
    from skimage.measure import marching_cubes
    p = trimesh.sample.sample_surface(trimesh.Trimesh(v, f, process=False), 3000000, seed=2)[0]; o = v.min(0) - 6 * passo; cheio = np.zeros(np.ceil((np.ptp(v, 0) + 12 * passo) / passo).astype(int), bool); cheio[tuple(((p - o) / passo).astype(int).T)] = True
    P, F, _, _ = marching_cubes(gaussian_filter((~visto_de_fora(cheio, minimo)).astype(float), 1), .5); s = trimesh.Trimesh(P * passo + o + passo / 2, F, process=False)
    if s.volume < 0: s.invert()
    print('superfície nova', len(F)); return s

def dividir(v, f, marca):
    """Corta ao meio as arestas marcadas e refaz os triângulos dos dois lados, sem deixar fresta. marca(pontos médios, comprimentos) → quais."""
    lados = np.sort(f[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), 1); ar, qual = np.unique(lados, axis=0, return_inverse=True); qual = qual.reshape(-1, 3); meio = v[ar].mean(1)
    corta = marca(meio, np.linalg.norm(v[ar[:, 0]] - v[ar[:, 1]], axis=1)); novo = np.full(len(ar), -1); novo[corta] = len(v) + np.arange(corta.sum()); m = novo[qual]; n = (m >= 0).sum(1); sai = [f[n == 0]]
    k = n == 3; (a, b, c), (x, y, z) = f[k].T, m[k].T; sai += [np.stack(t, 1) for t in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))]
    for r in range(3):  # gira o triângulo até o corte ficar sempre no mesmo lugar
        g, h = np.roll(f, -r, 1), np.roll(m, -r, 1); k = (n == 1) & (h[:, 0] >= 0); a, b, c = g[k].T; x = h[k, 0]; sai += [np.stack(t, 1) for t in ((a, x, c), (x, b, c))]
        k = (n == 2) & (h[:, 2] < 0); a, b, c = g[k].T; x, y = h[k, 0], h[k, 1]; sai += [np.stack(t, 1) for t in ((x, b, y), (a, x, y), (a, y, c))]
    return np.concatenate([v, meio[corta]]), np.concatenate(sai)

def refinar_dedos(s, pts, nor, aresta=.014):
    """A redução deixa cada dedo sem pontos no meio e ele rasga ao fechar: divide as arestas longas da mão e encosta os pontos novos no modelo original."""
    A, B = np.array(LADO['mao']), np.array(LADO['ponta']); h = (B - A) / np.linalg.norm(B - A); v, f = np.asarray(s.vertices), np.asarray(s.faces); frente = lambda q: ((np.abs(q) * [1, 1, 0] + q * [0, 0, 1] - A) @ h) * (np.abs(q[:, 0]) > .4) * (q[:, 1] > .5)
    zona = (np.abs(pts[:, 0]) > .4) & (pts[:, 1] > .5) & (pts[:, 1] < .8); arv, np_, nn = cKDTree(pts[zona]), pts[zona], nor[zona]; area = trimesh.Trimesh(v, f, process=False).area
    for _ in range(3):
        n = len(v); v, f = dividir(v, f, lambda q, c: (frente(q) > .055) & (c > aresta)); N = trimesh.Trimesh(v, f, process=False).vertex_normals[n:]
        d, i = arv.query(v[n:], k=24); igual = (nn[i] * N[:, None]).sum(-1) > .6; ok = igual.any(1) & (d[np.arange(len(d)), igual.argmax(1)] < .006); v[n:][ok] = np_[i[np.arange(len(d)), igual.argmax(1)]][ok]
    t = trimesh.Trimesh(v, f, process=False); assert abs(t.area / area - 1) < .02, 'a divisão mudou a superfície'; return t

def normais(v, N, arestas, peca):
    """O contorno cresce pela normal: suave e curta dentro das dobras, ele não solta cacos. Vale para a armadura toda e para as mãos do corpo."""
    i0, i1 = np.concatenate([arestas, arestas[:, ::-1]]).T; g = np.maximum(np.bincount(i0, minlength=len(v)), 1)[:, None]; media = lambda a: np.stack([np.bincount(i0, a[i1, c], len(v)) for c in range(a.shape[1])], 1) / g; S = N
    for _ in range(3): S = S + media(S); S = S / (np.linalg.norm(S, axis=1, keepdims=True) + 1e-9)
    funda = ((media(v) - v) * S).sum(1, keepdims=True) / (np.bincount(i0, np.linalg.norm(v[i0] - v[i1], axis=1), len(v))[:, None] / g + 1e-9); S = S * (1 - .92 * passa(media(funda), .0, .2)) * (1 if peca else .75)
    return S if peca else np.where(((np.abs(v[:, 0]) > .4) & (v[:, 1] > .5) & (v[:, 1] < .8))[:, None], S, N)

def limpar_pintura(p, c):
    """A IA escurece as costas: iguala a cor da camisa e da calça em volta do corpo e apaga as pontas pretas dos dedos."""
    x, y = np.abs(p[:, 0]), p[:, 1]; claro, sat = c.max(1), (c.max(1) - c.min(1)) / (c.max(1) + 1e-6); pele = (c[:, 0] > c[:, 2] * 1.35) & (claro > .45)
    verde = (c[:, 1] > c[:, 0] * 1.03) & (sat > .22)
    for zona in ((y > .66) & (y < 1.18) & (x < .34) & ~pele & ~verde & (claro > .42), (y > .19) & (y < .74) & (x < .3) & (c[:, 1] >= c[:, 0] * .95) & (sat > .15)):
        idx = np.flatnonzero(zona & (claro > .1)); frente = idx[p[idx, 2] > .1]; alvo = np.median(c[frente], 0)
        am = idx[:: max(1, len(idx) // 30000)]; arv = cKDTree(p[am]); _, viz = arv.query(p[idx], k=60, distance_upper_bound=.09, workers=-1); viz = np.minimum(viz, len(am) - 1)
        media = c[am][viz].mean(1); c[idx] = np.clip(c[idx] * (alvo / np.maximum(media, .08)) ** .85, 0, 1)
        if alvo.min() > .6:  # camisa: some com o recorte que a IA desenhou nas costas
            k = (passa(-p[idx, 2], 0, .05) * passa(p[idx, 1], .74, .8) * passa(p[idx, 1], 1.12, 1.07) * passa(np.abs(p[idx, 0]), .2, .15) * .85)[:, None]; c[idx] = c[idx] * (1 - k) + alvo * k
            risco = (p[:, 2] < -.01) & (x < .19) & (y > .77) & (y < 1.1) & ~verde & (claro < .6); c[risco] = alvo
    mao = (x > .415) & (y < .8) & (y > .5); escuro = mao & (claro < .5); c[escuro] = np.median(c[mao & pele], 0) * .93
    return c

def main(entrada, nome, tri=14000, lado=1024, foto=None):
    t0 = time.time(); m = trimesh.load(entrada, force='mesh', process=False); v = np.asarray(m.vertices, float); peca = PECAS.get(nome); v = v if not peca or 'gira_y' not in peca else girar_y(v, *peca['gira_y']); esc = 2 / np.ptp(v[:, 1]); f = np.asarray(m.faces); f = so_pele(v, f, **peca.get('casca', {'ilha': 1500})) if peca and 'fina' in peca else f; v = v * peca['escala'] + peca['lugar'] if peca else (v - [0, v[:, 1].min(), 0]) * esc; uv = np.asarray(m.visual.uv)
    img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    if peca and 'par' in peca:
        x, z, g = peca['par']; g = np.radians(g); v = np.stack([v[:, 0] * np.cos(g) + v[:, 2] * np.sin(g) + x, v[:, 1], v[:, 2] * np.cos(g) - v[:, 0] * np.sin(g) + z], 1)
    if peca and 'luva' in peca and np.prod(peca['escala']) < 0: f = f[:, ::-1]  # veio da mão direita: espelhada, as faces viram do avesso
    if peca and 'luva' in peca:
        a, b, c, d = peca.get('apaga', (0, 0, 0, 0)); liso = (v[:, 0] > a) & (v[:, 0] < b) & (v[:, 1] > c) & (v[:, 1] < d) & (v[:, 2] < -.04); liso = np.tile(liso, 2); f = so_pele(v, f, **peca.get('pele', {'ilha': 1500})); v = calcar(v, peca['luva'])  # a parede de dentro sai antes de encolher: depois ela fica fina demais para separar
    if peca and ('par' in peca or 'luva' in peca): f = np.concatenate([f, f[:, ::-1] + len(v)]); v = np.concatenate([v, v * [-1, 1, 1]]); uv = np.concatenate([uv, uv])
    if peca and 'espelha' in peca:  # a IA entortou um dos lados: a metade boa (x negativo) vira as duas; da cópia saem as faces que `espelha` aponta (a pena é uma só)
        f = f[v[f][..., 0].mean(1) < 0]; v = np.where([True, False, False], np.minimum(v, 0), v); g = f[~peca['espelha'](*v[f].mean(1).T)]; f = np.concatenate([f, g[:, ::-1] + len(v)]); v = np.concatenate([v, v * [-1, 1, 1]]); uv = np.concatenate([uv, uv])
    if peca: v = alisar(v, f, peca['alisa'])
    cru = v
    if peca and 'abre' in peca: v = abrir_rosto(v, **peca['abre'])
    if peca and 'chapeu' in peca: v = por_chapeu(v, peca['chapeu'])
    if peca and 'lua' in peca: v = engrossar_lua(v, f, peca)
    if peca and 'aba' in peca: z0, k, sobe = peca['aba']; v = np.stack([v[:, 0], v[:, 1] + sobe * passa(v[:, 2], z0 - .2, z0) * (1 - passa(np.abs(v[:, 0]), .3, .45)), np.where(v[:, 2] > z0, z0 + (v[:, 2] - z0) * k, v[:, 2])], 1)  # a câmera do jogo olha de cima: a aba recua e sobe para não tapar os olhos
    if peca and 'niveis' in peca: a, b, z, *lar = np.array(peca['niveis']).T; v = np.stack([v[:, 0] * (np.interp(v[:, 1], a, lar[0]) if lar else 1), np.interp(v[:, 1], a, b), v[:, 2] * (np.interp(v[:, 1], a, lar[1]) if len(lar) > 1 else 1) + np.interp(v[:, 1], a, z)], 1)
    if peca and 'corta' in peca: f = f[~peca['corta'](*cru[f].mean(1).T)]  # laço que furaria a peça de cima
    if peca and 'canela' in peca: cx, cz, de, ate, k = peca['canela']; g = 1 - (1 - k) * passa(v[:, 1], ate, de); v = np.stack([np.sign(v[:, 0]) * (cx + (np.abs(v[:, 0]) - cx) * g), v[:, 1], cz + (v[:, 2] - cz) * g], 1)  # afina cada perna em volta do próprio eixo, para entrar no cano da bota
    inteira = f
    if peca and 'longa' in peca: v, f, manga = moldar_veste(v, f, peca['longa'])
    if peca and 'ombreira' in peca: v, f, fora = separar_ombreiras(v, f, peca['ombreira'])
    if peca and 'oco' in peca:  # engrossa a parede para dentro: fina, a redução misturava os dois lados e saíam cacos pretos
        d = v - peca['oco']; k = por_dentro(v, trimesh.Trimesh(v, f, process=False).vertex_normals, np.array(peca['oco'])); v[k] -= d[k] * .07
    elif peca and 'pena' in peca: na_pena = lambda g: (v[g].mean(1)[:, 0] > peca['pena'][0]) & (v[g].mean(1)[:, 1] < peca['pena'][1]); a, b = so_pele(v, f, **peca['pele']), so_pele(v, f, ilha=150, minimo=3); f = np.concatenate([a[~na_pena(a)], b[na_pena(b)]])  # pena = [x de, y até] do pingente: fina demais, com as duas paredes ela fica preta
    elif not peca or not {'luva', 'fina'} & set(peca): f = so_pele(v, f, **(peca.get('pele', {'ilha': 1500}) if peca else {}))
    if peca and 'testa' in peca: v, f, viz = remendar(v, f, *map(np.array, peca['testa'])); q = v[-len(viz):]; a, b, _, lar, _ = np.array(peca['niveis']).T; y = np.interp(q[:, 1], b, a); cru = np.concatenate([cru, np.stack([q[:, 0] / np.interp(y, a, lar), y, q[:, 2]], 1)]); uv = np.concatenate([uv, uv[viz]])
    if peca and 'nuca' in peca: v, f, nuca = alisar_nuca(v, f, *map(np.array, peca['nuca']))
    orig = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(orig, 1500000, seed=1)
    bar = trimesh.triangles.points_to_barycentric(orig.triangles[fi], pts); q = (uv[f[fi]] * bar[..., None]).sum(1); cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = orig.face_normals[fi]
    if peca and 'brinco' in peca:  # a IA pintou o brinco todo de vermelho: separa o nó pelo tom e a conta pela altura
        luz = .3 + .7 * cor.max(1, keepdims=True); no = cor[:, 0] > cor[:, 2] * 3.5; conta = ~no & (pts[:, 1] < -.18); cor = luz * np.where(no[:, None], (1, .5, .3), np.where(conta[:, None], (.3, .4, 1), (1, 1, 1)))
    escuro = (cor.max(1) < .12) & ((pts[:, 1] > -.1) | (np.abs(pts[:, 0]) > .2))  # sombra preta que a IA pintou no cordão do colar
    cor = acertar_cores(pts, nor, cor, peca) if peca and 'tinta' in peca else np.clip(cor * peca['brilho'], 0, 1) if peca else limpar_pintura(pts, cor)
    crua = cor.copy()
    if peca and 'dobra' in peca:  # a IA manchou de marrom um lado da dobra azul do cano
        crus = np.tile(np.asarray(m.vertices), (len(v) // len(m.vertices), 1)); q = (crus[f[fi]] * bar[..., None]).sum(1); azul = crua[:, 2] > crua[:, 0] * 1.5; k = peca['dobra'](*q.T) & ~azul; cor[k] = np.median(cor[azul], 0) * np.clip(crua[k].max(1) / np.median(crua[k].max(1)), .85, 1.12)[:, None]
    if peca and 'monge' in peca:  # a IA manchou as costas de preto: o que não é dourado, vermelho ou jade vira pano creme
        luz = crua.max(1); verde = (crua[:, 1] > crua[:, 0] * 1.05) & (luz > .25); rubro = (crua[:, 0] > crua[:, 1] * 2) & (luz > .2); ouro = ~verde & ~rubro & (crua[:, 0] > crua[:, 2] * peca['monge']) & (crua[:, 1] > crua[:, 0] * .58) & (luz > .5); cada = np.arange(0, len(pts), 6); arv = cKDTree(pts[cada]); viz = arv.query(pts, 60, workers=4)[1]; rubro, ouro, verde = [q[cada][viz].mean(1) > .5 for q in (rubro, ouro, verde)]; gx, gy, _ = ((cru[f[fi]] * bar[..., None]).sum(1) / peca['escala']).T; gx = np.abs(gx); rubro &= ~((gx - gy > .2) & (gx > .24) & (gy > -.2) & (luz < .62)) | ('longe' in peca)  # o avesso da manga também é dourado: escuro, ele furava o punho
        ouro |= ~rubro & ~verde & peca['zona'](gx, gy)  # barra, punhos e cinto inteiros
        pano = ~(verde | rubro | ouro); m = np.median(luz[pano & (nor[:, 2] > .3)]); cor[pano] = np.outer(np.where(nor[pano, 2] > 0, np.clip(luz[pano] / m, .94, 1.03), 1), (.93, .88, .76)); cor[ouro] = np.outer(np.clip(luz[ouro] * 1.05, .68, .98), (1, .76, .2))
    if peca and 'laca' in peca: luz = cor.max(1); k = cor[:, 0] < cor[:, 1] * 2; ouro = k & (luz > .4) & (cor[:, 0] > cor[:, 2] * 1.3); cor[ouro] = np.outer(np.clip(luz[ouro], 0, .95), (.9, .66, .24)); k &= ~ouro; cor[k] = np.outer(luz[k] * .8, (1, .98, 1.04)); cor[~k & ~ouro] *= .82  # luva do Samurai: o dourado veio rosado e a laca preta, marrom
    if peca and 'aco' in peca: luz = cor.max(1); k = (cor[:, 0] < cor[:, 2] * peca['aco']) & (luz > .25); cor[k] = np.outer(np.clip(luz[k] * .86, 0, .84), (.97, .98, 1)); k = ~k & (cor[:, 0] < cor[:, 2] * 2.3) & (cor[:, 1] > cor[:, 2] * 1.05) & (luz > .5) & (pts[:, 1] > peca.get('pelo', 0)); cor[k] = np.outer(luz[k], (.68, .4, .26))  # a ferrugem veio salmão
    if peca and 'felpa' in peca: k = (pts[:, 1] > peca['felpa']) & (crua[:, 0] < crua[:, 1] * 1.4); cor[k] = np.outer(crua[k].max(1), (1, .84, .7))
    if peca and 'chifre' in peca: x = np.abs(pts[:, 0]); k = (x > .33) & (pts[:, 1] > 1.8 + (.587 - x) * .48) & (crua[:, 0] < crua[:, 1] * 2.6); cor[k] = np.outer(np.clip(crua[k].max(1), .3, .75), (.62, .55, .52))
    if peca and 'aco' in peca and 'couro' in peca: luz = cor.max(1); k = (cor[:, 0] >= cor[:, 2] * peca['aco']) & (cor[:, 0] < cor[:, 1] * peca.get('couro_ate', 2.6)) & ~((np.abs(pts[:, 0]) > .33) & (pts[:, 1] > 1.8 + (.587 - np.abs(pts[:, 0])) * .48) & ('chifre' in peca)); cor[k] = np.outer(luz[k], peca['couro'])
    if peca and 'tufo' in peca: k = (pts[:, 1] > peca['tufo']) & (crua.max(1) > .62) & (crua[:, 0] > crua[:, 2] * 1.15) & (crua[:, 0] < crua[:, 1] * 1.6); cor[k] = np.outer(crua[k].max(1), (1, .84, .7))
    if peca and 'linho' in peca: cor = pintar_linho(cor, peca['linho'])
    if peca and 'estampa' in peca: cor = estampar((cru[f[fi]] * bar[..., None]).sum(1), nor, cor, peca, foto)
    if peca and 'nuca' in peca: k = (nuca[f[fi]].min(1) * passa(pts[:, 1], 1.19, 1.25))[:, None]; cor = cor * (1 - k) + np.array(peca['pano']) * k
    if peca and 'capuz' in peca:  # a IA borrou o pano das costas: o que não é verde ali, acima da correia, copia o verde em volta
        zona = (pts[:, 2] < -.1) & (pts[:, 1] > 1.42 + (pts[:, 2] + .5) * .25); bom = (cor[:, 1] > cor[:, 0] * 1.35) & (cor[:, 1] > cor[:, 2] * 1.35) & (cor[:, 1] > .2); ruim = np.flatnonzero(zona & ~bom); fonte = np.flatnonzero(zona & bom)[::20]
        cor[ruim] = cor[fonte][cKDTree(pts[fonte]).query(pts[ruim], k=40, workers=-1)[1]].mean(1); print('pano limpo', len(ruim), 'de', int(zona.sum()))
    if peca and 'azul' in peca: k = cor[:, 2] > 1.6 * np.maximum(cor[:, 0], cor[:, 1]); cor[k] = np.maximum(np.outer(cor[k, 2], peca['azul']), cor[k] * [1, 1, 0])
    if peca and 'verde' in peca: k = (cor[:, 1] > cor[:, 0] * 1.4) & (cor[:, 2] > cor[:, 0] * 1.4) & (cor.max(1) > .25); cor[k] = np.outer(cor[k].max(1), (.22, 1, .62))
    if peca and 'liso' in peca: z = pts[:, 2] - np.interp(pts[:, 1], *np.array(peca['niveis']).T[1:3]); k = (z < peca['liso'][0]) & (pts[:, 1] < peca['liso'][1]) & (np.ptp(cor, 1) > .07) & ~((cor[:, 1] > cor[:, 0] * 2)); cor[k] = np.outer(np.clip(cor[k].max(1), .12, .3), (.85, .78, 1))
    if peca and 'colar' in peca: cor[escuro] = np.array(peca['tinta']['couro']) * .85
    if peca and 'apaga' in peca: cor[liso[f[fi]].all(1)] = peca['tinta']['couro']
    print('pintura lida', round(time.time() - t0, 1), 's', len(f), 'triângulos')
    s = refazer(v, inteira, peca['refaz']) if peca and 'refaz' in peca else trimesh.Trimesh(v, f, process=False)
    if peca and 'pelo' in peca: k = v[f][..., 1].max(1) < peca['pelo']; a = refazer(v, f[k], 5); trimesh.smoothing.filter_taubin(a, lamb=.5, nu=.505, iterations=20); s = trimesh.util.concatenate([trimesh.Trimesh(v, f[~k], process=False), trimesh.Trimesh(a.vertices, a.faces, process=False)])
    s.merge_vertices(merge_tex=True, merge_norm=True)
    if peca and 'lixa' in peca: trimesh.smoothing.filter_taubin(s, lamb=.5, nu=.505, iterations=peca['lixa'])  # some com as dobras fundas que a IA riscou no pano
    if peca:  # pedacinhos soltos da IA
        partes = trimesh.graph.connected_components(s.face_adjacency, nodes=np.arange(len(s.faces))); s.update_faces(np.concatenate([p for p in partes if len(p) > 200])); s.remove_unreferenced_vertices()
        if 'tapa' in peca: s = tapar_furos(s, peca['tapa'])
    a, b = fast_simplification.simplify(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.int32), target_count=tri, agg=4); s = trimesh.Trimesh(a, b); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices(); print('leve', len(s.faces), 'triângulos')
    if peca:  # a redução dobra alguns triângulos por cima dos vizinhos, e o contorno aparecia neles: vira de volta quem está contra todos os lados
        s = desdobrar(s)
    if not peca or 'luva' in peca: s = refinar_dedos(s, pts, nor, .02 if peca else .014); print('com dedos', len(s.faces), 'triângulos')
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(s.vertex_normals, np.float32)); op = xatlas.PackOptions(); op.resolution = lado; op.padding = 3; op.bilinear = True; atlas.generate(pack_options=op)
    vm, nf, nuv = atlas[0]; N = normais(np.asarray(s.vertices), np.asarray(s.vertex_normals), s.edges_unique, peca)
    P, N = np.asarray(s.vertices)[vm], N[vm]; print('recorte', round(time.time() - t0, 1), 's', len(P), 'pontos', atlas.chart_count, 'recortes')
    tex, cheio = assar(P, N, nf, nuv, lado, pts, nor, cor, .2 if peca and 'oco' in peca else .02); Image.fromarray((tex * 255).astype(np.uint8)).save(f'modelos/{nome}.webp', quality=90, method=6)
    sv = np.asarray(s.vertices); arestas = s.edges_unique
    if peca and 'osso' in peca: osso, w = np.zeros((len(sv), 4), int), np.tile([1., 0, 0, 0], (len(sv), 1)); osso[:, 0] = OSSOS.index(peca['osso'])
    if peca and 'gola' in peca: k = passa(sv[:, 1], peca['gola'][1], peca['gola'][0]); osso[:, 1] = OSSOS.index('tronco'); w[:, 0], w[:, 1] = k, 1 - k
    if peca and 'osso' in peca: pass
    elif peca and 'longa' in peca: osso, w = pesos_veste(sv, manga[cKDTree(v).query(sv)[1]])
    elif peca and 'ombreira' in peca:  # cada pedaço inteiro é ombreira ou peito: ponto a ponto, a cava esticava junto com o braço
        n, g = connected_components(coo_matrix((np.ones(len(arestas)), arestas.T), (len(sv), len(sv))), False); voto = np.bincount(g, fora[cKDTree(v).query(sv)[1]], n) / np.bincount(g, minlength=n); print('pedaços', n, 'ombreira', np.bincount(g)[voto > .5], 'dúvida', voto[(voto > .1) & (voto < .9)].round(2)); osso, w = pesos_peca(sv, voto[g] > .5)
    else: osso, w = (pesos_pano if peca and 'pano' in peca else pesos)(sv, arestas)
    outra = {}
    if peca and 'colar' in peca:  # dois caimentos da mesma malha: sobre a camisa e sobre o peitoral
        (P, N), (P2, N2) = [(q[vm], normais(q, trimesh.Trimesh(q, s.faces, process=False).vertex_normals, arestas, peca)[vm]) for q in (pendurar(sv, peca['colar'], r) for r in (['aventureiro'], ['aventureiro', 'peitoral_ferro']))]; outra = {'pos_peito': P2, 'nor_peito': N2}
    osso, w = osso[vm], w[vm]
    if peca and 'sob' in peca:
        q = por_joia(sv, peca); P, N = q[vm], normais(q, trimesh.Trimesh(q, s.faces, process=False).vertex_normals, arestas, peca)[vm] * .6  # contorno mais fino: a joia é miúda
        if 'brinco' in peca: nf = np.concatenate([nf, nf[:, ::-1] + len(P)]); P, N = (np.concatenate([k, k * [-1, 1, 1]]) for k in (P, N)); nuv, osso, w = (np.concatenate([k, k]) for k in (nuv, osso, w))
    juntas = {k: list(p) for k, p in MEIO.items()}
    for s_, k in (('E', 1), ('D', -1)): juntas.update({n + s_: [p[0] * k, p[1], p[2]] for n, p in LADO.items()})
    assert np.isfinite(w).all() and np.allclose(w.sum(1), 1), 'peso inválido'; assert len(P) < 65536, 'pontos demais para índice de 16 bits'
    b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode()
    json.dump({**{k: b64(q, '<f4') for k, q in outra.items()}, **({k: peca[k] for k in ('cobre', 'aperta', 'tira', 'sob') if k in peca} if peca else {}), 'ossos': OSSOS, 'juntas': juntas, 'pos': b64(P, '<f4'), 'nor': b64(N, '<f4'), 'uv': b64(nuv, '<f4'), 'idx': b64(nf, '<u2'), 'osso': b64(osso, 'u1'), 'peso': b64(w, '<f4')}, open(f'modelos/{nome}.json', 'w'))
    if not peca: marcar_roupa(nome)
    if peca and 'capuz' in peca:
        for c in CORPOS: esconder_cabelo(c, nome)
    if peca and 'guarda' in peca:
        for c in peca['guarda']: guardar_cabelo(c, peca['chapeu']['aba'][1] - .05, peca['chapeu']['tomba'], peca['tira']) if 'chapeu' in peca else esconder_cabelo(c, nome, peca['tira'])
    print('pronto', round(time.time() - t0, 1), 's; textura coberta', round(cheio * 100), '%')

def marcar_roupa(nome):
    """Anota no corpo quais triângulos são da calça de pano (verde), das botas e das mãos, para sumirem quando a pessoa veste outras."""
    d = json.load(open(f'modelos/{nome}.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n); T = le('uv', '<f4', 2)[le('idx', '<u2', 3)]; Y = le('pos', '<f4', 3)[le('idx', '<u2', 3)][:, :, 1].mean(1)
    img = np.asarray(Image.open(f'modelos/{nome}.webp').convert('RGB'), float) / 255; m = T.mean(1, keepdims=True); q = (np.concatenate([m, T * .7 + m * .3], 1) * (img.shape[1], img.shape[0])).astype(int); c = img[q[..., 1].clip(0, img.shape[0] - 1), q[..., 0].clip(0, img.shape[1] - 1)]
    verde = ((c[..., 1] > c[..., 0] * 1.03) & (c.max(-1) - c.min(-1) > .22 * c.max(-1))).sum(1) >= 2; maos = [OSSOS.index(o) for o in OSSOS if o.startswith(('mao', 'dedo', 'polegar'))]; mao = (np.isin(le('osso', 'u1', 4), maos) * le('peso', '<f4', 4)).sum(1)[le('idx', '<u2', 3)]; A, B = np.array(LADO['antebraco']), np.array(LADO['mao']); longe = ((le('pos', '<f4', 3) * [1, 0, 0]).__abs__() + le('pos', '<f4', 3) * [0, 1, 1] - B) @ (B - A) / np.linalg.norm(B - A); mao = (mao.max(1) > .02) & (longe[le('idx', '<u2', 3)].min(1) > -.075); pele = ((c[..., 0] > c[..., 2] * 1.35) & (c.max(-1) > .7)).sum(1) >= 2; partes = {'calca': verde & (Y > .1) & (Y < .75), 'bota': ~verde & ~(pele & (Y > .15)) & (Y < .23), 'mao': mao, 'palma': (mao | ((longe > -.088) & (np.abs(le('pos', '<f4', 3)[:, 0]) > .33) & (le('pos', '<f4', 3)[:, 1] > .5))[le('idx', '<u2', 3)].all(1)) & ~dedos_de_fora(le('pos', '<f4', 3))[le('idx', '<u2', 3)].any(1)}
    d.pop('calca', None); d['roupa'] = {**d.get('roupa', {}), **{k: base64.b64encode(np.flatnonzero(p).astype('<u2').tobytes()).decode() for k, p in partes.items()}}; json.dump(d, open(f'modelos/{nome}.json', 'w')); print('roupa do corpo:', {k: int(p.sum()) for k, p in partes.items()})
    for c in PECAS:
        if 'capuz' in PECAS[c] and os.path.exists(f'modelos/{c}.json'): esconder_cabelo(nome, c)

CORPOS = [n + s for n in ('aventureiro', 'aventureira', 'cacador', 'cacador_f', 'necromante', 'necromante_f', 'guerreiro', 'guerreiro_f', 'mago', 'mago_f') for s in ('', '_leve')]
def esconder_cabelo(nome, capuz, lista=None):
    """Anota no corpo os triângulos da cabeça que ficam dentro do capuz: os que, vistos do meio da cabeça, têm pano na frente. Perto da beirada só some o que atravessaria o pano. Rabo de cavalo e mechas que descem do queixo ficam guardados."""
    ler = lambda d, k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n); d, c = (json.load(open(f'modelos/{n}.json')) for n in (nome, capuz)); pano = trimesh.Trimesh(ler(c, 'pos', '<f4', 3), ler(c, 'idx', '<u2', 3), process=False)
    P, F, O, W = ler(d, 'pos', '<f4', 3), ler(d, 'idx', '<u2', 3), ler(d, 'osso', 'u1', 4), ler(d, 'peso', '<f4', 4); cabeca, rabo = ((np.isin(O, [OSSOS.index(n) for n in ns if n in OSSOS]) * W).sum(1)[F].min(1) > .5 for ns in (('cabeca', 'rabo'), ('rabo',)))
    C = np.array([0, 1.55, 0]); alvo = P[F].mean(1); quais = np.flatnonzero(cabeca); D = alvo[quais] - C; longe = np.linalg.norm(D, axis=1); D /= longe[:, None]
    q = trimesh.sample.sample_surface(pano, 400000, seed=3)[0]; vaga = PECAS[capuz].get('vaga'); q = (q[~((q > vaga[0]) & (q < vaga[1])).all(1)] if vaga else q) - C; casa = lambda d: ((np.arctan2(d[:, 0], d[:, 2]) + np.pi) / (2 * np.pi) * 119.99).astype(int) * 60 + ((d[:, 1] / np.linalg.norm(d, axis=1) + 1) / 2 * 59.99).astype(int)  # mapa de distância em volta da cabeça
    mapa = np.full(7200, 9.); np.minimum.at(mapa, casa(q), np.linalg.norm(q, axis=1)); pano_em = lambda dirs: mapa[casa(dirs)]
    reto, beira = pano_em(D), pano_em(D + [0, 0, .22]); frente = (alvo[quais, 1] < 1.34) & (alvo[quais, 2] > .05)
    some = (longe > reto - .03) | ((reto < 9) & (beira < 9) & ~frente); fora = rabo.copy(); fora[quais] |= some | ((alvo[quais, 1] < 1.34) & ((np.abs(alvo[quais, 0]) > .24) | (((O == OSSOS.index('rabo')) * W).sum(1)[F[quais]].max(1) > .1))); fora |= cabeca & (alvo[:, 2] > .1) & (alvo[:, 1] > 1.6) & (P[F][..., 1].max(1) > 1.74) if PECAS[capuz].get('pescoco') else False
    fora &= ~(((alvo[:, 1] < 1.34) & ((np.hypot(alvo[:, 0], alvo[:, 2]) < .15) | ((alvo[:, 2] > 0) & (np.abs(alvo[:, 0]) < .24))) & (((O == OSSOS.index('rabo')) * W).sum(1)[F].max(1) < .1)) | ((alvo[:, 1] < 1.4) & (alvo[:, 2] > .08) & (np.abs(alvo[:, 0]) < .19))) if PECAS[capuz].get('pescoco') else True  # elmo aberto embaixo: o pescoço e o queixo aparecem
    fora |= np.isin(np.arange(len(F)), ler(d['roupa'], lista, '<u2', 1)) if lista else False; d['roupa'][lista or capuz] = base64.b64encode(np.flatnonzero(fora).astype('<u2').tobytes()).decode(); json.dump(d, open(f'modelos/{nome}.json', 'w')); print(nome, 'esconde', int(fora.sum()), 'de', int(cabeca.sum()))

def dedos_de_fora(p):
    """Pontos do corpo que a luva sem ponta deixa à mostra: do meio da primeira falange em diante (no polegar, da segunda)."""
    e = np.abs(p * [1, 0, 0]) + p * [0, 1, 1]; J = lambda n: np.array(LADO[n]); perto, fora = np.full(len(p), 9.), np.zeros(len(p), bool)
    for d in DEDOS:
        for a, b, corte in ((J(d), J(d + 'b'), 2 if d == 'polegar' else .55), (J(d + 'b'), J(d + 'c'), .2 if d == 'polegar' else -1)):
            t = ((e - a) @ (b - a)) / ((b - a) @ (b - a)); longe = np.linalg.norm(e - a - t.clip(0, 1)[:, None] * (b - a), axis=1); k = longe < perto; perto[k] = longe[k]; fora[k] = t[k] > corte
    return fora

def tapar_furos(s, caixa):
    """Fecha com um leque de triângulos cada furo pequeno cuja beirada está toda dentro da caixa."""
    e = np.sort(s.edges, 1); _, i, n = np.unique(e, axis=0, return_index=True, return_counts=True); b = s.edges[i[n == 1]]; _, g = connected_components(coo_matrix((np.ones(len(b)), b.T), (len(s.vertices),) * 2), False); v, f, feitos = s.vertices.tolist(), s.faces.tolist(), 0
    for k in np.unique(g[b[:, 0]]):
        q = b[g[b[:, 0]] == k]; p = s.vertices[np.unique(q)]
        if (p < caixa[0]).any() or (p > caixa[1]).any() or np.ptp(p, 0).max() > .4: continue
        f += [[y, x, len(v)] for x, y in q]; v.append(p.mean(0)); feitos += 1
    print('furos tapados', feitos); return trimesh.Trimesh(v, f, process=False)

def pesos_monstro(v, arestas, cor, juntas):
    """Pesos do monstro com corpo de gente. A cor separa o que a posição não separa: perna verde da saia, mão da munhequeira e lenço do ombro."""
    j = {k: np.array(p) for k, p in {**juntas['meio'], **juntas['lado']}.items()}; dedos = [d for d in DEDOS if d in j]; ossos = [*juntas['meio'], *(n + s for s in 'ED' for n in ('braco', 'antebraco', 'mao', 'perna', 'canela', 'pe', *(('asa',) if 'asa' in j else ()), *dedos, *(d + 'b' for d in dedos)))]
    W = np.zeros((len(v), len(ossos))); i = ossos.index; x, y = np.abs(v[:, 0]), v[:, 1]; e = np.stack([x, y, v[:, 2]], 1); pele = cor[:, 1] > cor[:, 0] * 1.02; lenco = (cor[:, 0] > cor[:, 1] * 2.2) & (y < 1.2)
    def corte(a, b, c, larg): n = (j[b] - j[a]) / np.linalg.norm(j[b] - j[a]) + (j[c] - j[b]) / np.linalg.norm(j[c] - j[b]); n /= np.linalg.norm(n); return passa((e - j[b]) @ n, -larg, larg)
    if 'raio' in juntas:
        nos = [j[k] for k in ('braco', 'antebraco', 'mao', 'ponta')]; perto = np.full(len(v), np.inf)
        for a, b, ra, rb in zip(nos, nos[1:], juntas['raio'], juntas['raio'][1:]): d = b - a; t = np.clip(((e - a) @ d) / (d @ d), 0, 1); perto = np.minimum(perto, np.linalg.norm(e - a - t[:, None] * d, axis=1) - ra - (rb - ra) * t)
        braco = passa(perto, .04, 0) * passa(x, *juntas['ombro']); cabeca = juntas['ondeCabeca'](x, y, v[:, 2]) if 'ondeCabeca' in juntas else np.maximum(passa(y + juntas.get('inclina', 0) * v[:, 2], *juntas['pescoco']), (x ** 2 + v[:, 2] ** 2 > juntas.get('aba', 9) ** 2) & (y > juntas['pescoco'][0])); braco = np.maximum(braco, (x > juntas.get('fora', (juntas['ombro'][1] + .16,))[0]) & (y > juntas.get('fora', (0, 0))[1])) * (1 - cabeca); saia = juntas['saia'](x, y, v[:, 2]) if callable(juntas['saia']) else y > juntas['saia']; pele[:] = True
    else: braco = np.where(y > .93, passa(x, .24, .36), x > .31 + (.95 - y) * .2) * (y < 1.15) * (y > .42) * ~lenco; cabeca = passa(y, 1.135, 1.165) * ~lenco * (1 - braco); saia = ~pele & (y > .33)
    if 'preso' in juntas: braco = braco * ~juntas['preso'](v[:, 0], y, v[:, 2])
    corpo = (1 - braco) * (1 - cabeca); tronco = passa(y, .68, .82)
    perna = corpo * np.where(saia, passa(y, .66, .4) * .4, passa(y, .6, .5)); cotovelo, pulso, joelho, pe = corte('braco', 'antebraco', 'mao', .05), corte('antebraco', 'mao', 'ponta', .03) * pele, corte('perna', 'canela', 'pe', .05) * ~saia, passa(y, .17, .1)
    if 'punho' in juntas: d = j['ponta'] - j['mao']; u = ((e - j['mao']) @ d) / (d @ d); pulso = pulso * ((np.linalg.norm(e - j['mao'] - u[:, None] * d, axis=1) < juntas['punho']) | (u > .35))  # a boca larga da manga não vira com a mão
    if 'preso' in juntas: perna = perna * ~juntas['preso'](v[:, 0], y, v[:, 2])
    if 'cauda' in juntas: perna, joelho, pe = corpo * passa(y, .68, .3), passa(y, .45, .25), pe * 0
    W[:, i('cabeca')] = cabeca; W[:, i('tronco')] = (corpo - perna) * tronco; W[:, i('quadril')] = (corpo - perna) * (1 - tronco)
    def ate(a, b): d = j[b] - j[a]; t = ((e - j[a]) @ d) / (d @ d); return np.linalg.norm(e - j[a] - np.clip(t, 0, 1)[:, None] * d, axis=1), t * np.linalg.norm(d)
    base, meio = [ate(d, d + 'b') for d in dedos], [ate(d + 'b', d + 'c') for d in dedos]; qual = np.argmin([np.minimum(p[0], q[0]) for p, q in zip(base, meio)], 0) if dedos else None
    for s, l in (('E', v[:, 0]), ('D', -v[:, 0])):
        b, p = braco * (l > 0), perna * ((s == 'E') if 'cauda' in juntas else passa(l, -.04, .04)); mao = b * cotovelo * pulso
        W[:, i('braco' + s)] = b * (1 - cotovelo); W[:, i('antebraco' + s)] = b * cotovelo * (1 - pulso); W[:, i('perna' + s)] = p * (1 - joelho); W[:, i('canela' + s)] = p * joelho * (1 - pe); W[:, i('pe' + s)] = p * joelho * pe
        for n, d in enumerate(dedos): f1, f2 = (qual == n) * passa(base[n][1], -.02, .02), passa(meio[n][1], -.015, .015); W[:, i(d + s)], W[:, i(d + 'b' + s)] = mao * f1 * (1 - f2), mao * f1 * f2
        W[:, i('mao' + s)] = mao - sum(W[:, i(d + b + s)] for d in dedos for b in ('', 'b'))
    if 'ondeCapa' in juntas: m = juntas['ondeCapa'](x, y, v[:, 2]) * 1.; W *= (1 - m)[:, None]; W[:, i('capa')] = m
    if 'ondeAsa' in juntas:
        m = juntas['ondeAsa'](x, y, v[:, 2]) * 1.; W *= (1 - m)[:, None]
        for s, l in (('E', v[:, 0] > 0), ('D', v[:, 0] <= 0)): W[:, i('asa' + s)] = m * l
    if 'ondeCauda' in juntas: m = juntas['ondeCauda'](x, y, v[:, 2]); k = passa(v[:, 2], j['cauda2'][2] + .12, j['cauda2'][2] - .12); W *= (1 - m)[:, None]; W[:, i('cauda')] = m * (1 - k); W[:, i('cauda2')] = m * k
    i0, i1 = np.concatenate([arestas, arestas[:, ::-1]]).T; g = np.bincount(i0, minlength=len(v))[:, None]
    for _ in range(3): soma = np.zeros_like(W); np.add.at(soma, i0, W[i1]); W = np.where(g > 0, W * .5 + soma / np.maximum(g, 1) * .5, W)
    ordem = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ordem, 1); w = (w / w.sum(1, keepdims=True)).round(2); w[:, 0] += 1 - w.sum(1); assert np.isfinite(w).all(), 'peso inválido'  # duas casas: o arquivo comprime bem melhor
    lados = {k + s: [p[0] * l, p[1], p[2]] for s, l in (('E', 1), ('D', -1)) for k, p in juntas['lado'].items()}
    return ordem, w, {'ossos': ossos, 'juntas': {**juntas['meio'], **lados}, 'soma': juntas['soma'], **({'flutua': True} if 'cauda' in juntas else {})}

def arma(entrada, nome, tri=3000, lado=512):
    a = ARMAS[nome]; m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = np.asarray(m.vertices, float), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    if 'corda' in a:
        v = (v - [0, v[:, 1].min(), 0]) * 2 / np.ptp(v[:, 1]); x, y0, y1 = a['corda']; meio = v[f].mean(1); f = f[~((np.abs(meio[:, 0] - x) < .035) & (meio[:, 1] > y0 + .07) & (meio[:, 1] < y1 - .07))]; f = so_pele(v, f); v = (v - [a['centro'], 0, 0]) * [-1, 1, -1]
    if 'vira' in a: v = v * [-1, 1, -1]
    if 'meio' in a: v = v - [a['meio'], 0, 0]
    if 'afasta' in a: v = (v - [0, v[:, 1].min(), 0]) * 2 / np.ptp(v[:, 1]); f = so_pele(v, f)
    if 'raso' in a: v = v * [1, 1, a['raso']]
    if 'costas' in a: v = (v - [0, v[:, 1].min(), 0]) * 2 / np.ptp(v[:, 1]); f = so_pele(v, f)
    alt = (v[:, 1] - v[:, 1].min()) / np.ptp(v[:, 1]); c0, c1 = a['cabo']; k = 1 - (1 - a['fino']) * passa(alt, c0 - .02, c0 + .005) * (1 - passa(alt, c1 - .005, c1 + .02)); v = np.stack([v[:, 2] * k, v[:, 0] * k, (alt - (c0 + c1) / 2) * np.ptp(v[:, 1])], 1) * a['comprimento'] / np.ptp(v[:, 1]) + [a.get('afasta', 0), 0, 0]
    o = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 600000, seed=1); q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]
    if 'costas' in a: v = np.stack([-v[:, 1], v[:, 2], -v[:, 0]], 1); o.vertices = v; pts, nor = [np.stack([-q[:, 1], q[:, 2], -q[:, 0]], 1) for q in (pts, nor)]
    if 'corda' in a or 'costas' in a:  # a IA deixa camadas pretas por dentro da peça, que vazavam para a pintura
        preto = cor.max(1) < .16; o.update_faces(np.bincount(fi, preto, len(f)) < .5 * np.maximum(np.bincount(fi, minlength=len(f)), 1)); pts, nor, cor = pts[~preto], nor[~preto], cor[~preto]
    couro = ('couro' in a) & (cor[:, 0] > cor[:, 2] * 1.5) & (abs(pts[:, 2]) < (c1 - c0) * a['comprimento'] * .8)
    if 'madeira' in a: couro = cor[:, 0] > cor[:, 1] * 1.8
    if 'linho' in a:  # a IA deixou o cristal preto e o pano rosado
        alto = (pts[:, 2] - pts[:, 2].min()) / np.ptp(pts[:, 2]); escuro = cor.max(1) < .3; ouro = cor[:, 0] > cor[:, 2] * 2.3; folha = cor[:, 1] > cor[:, 0]; rosa = ~escuro & ~ouro & ~folha; luz = cor.max(1)
        cor[rosa] = np.outer(np.clip(luz[rosa] * 1.08, 0, 1), (.95, .88, .75)); cor[escuro] = (.05, .5, .22); k = escuro & (alto > .7); brilha = np.clip((alto[k] - .74) / .17, 0, 1)[:, None]; faceta = (.82 + .3 * np.abs(nor[k] @ (.36, .48, .8)))[:, None]; cor[k] = np.clip(((.5, .95, .35) * (1 - brilha) + brilha * np.array((.08, .66, .36))) * faceta, 0, 1)
    if 'aco' in a: k = cor[:, 0] < cor[:, 2] * a['aco']; cor[k] = np.outer(np.clip(cor[k].max(1) * .95, 0, .8), (.97, .98, 1))
    if 'ouro' in a: k = (pts[:, 2] < (a['ouro'] - (c0 + c1) / 2) * a['comprimento']) & (cor.max(1) > .42) & (cor[:, 0] < cor[:, 1] * 1.6); cor[k] = np.outer(cor[k].max(1), (.86, .6, .22))
    luz = cor[couro].max(1); cor = np.clip(cor * a['brilho'], 0, 1); cor[couro] = np.clip(np.outer(luz / np.median(luz), a['couro']), 0, 1) if 'couro' in a else 0  # a IA avermelha o couro
    o.merge_vertices(merge_tex=True, merge_norm=True); partes = trimesh.graph.connected_components(o.face_adjacency, nodes=np.arange(len(o.faces))); o.update_faces(np.concatenate([p for p in partes if len(p) > 200])); o.remove_unreferenced_vertices()
    malha = rigido(o, nome, tri, lado, pts, nor, cor, None, {k: True for k in ('emPe', 'par', 'toca', 'oficio') if a.get(k)} if {'emPe', 'par', 'toca', 'oficio'} & a.keys() else {'arco': [round((a['centro'] - a['corda'][0]) * a['comprimento'] / 2, 3), *[round((y / 2 - (c0 + c1) / 2) * a['comprimento'], 3) for y in a['corda'][1:]]], 'aljava': a['aljava']} if 'corda' in a else None, tapa=((-9,) * 3, (9,) * 3) if 'afasta' in a else None); print('arma', *malha, 'couro', couro.sum())

cabelo_costureira = lambda x, y, z: (y > .64) & (z < np.where(x > .36, -.075, np.interp(y, (.66, .8, .9, 1.2, 1.3, 1.36), (-.28, -.2, -.125, -.1, -.08, -.05))))
cabelo_bruxa = lambda x, y, z: (y > .85) & (z < np.where(x > .25, np.interp(y, (.86, .95, 1), (-.14, -.09, -.06)), np.interp(y, (.86, 1, 1.15, 1.25), (-.235, -.225, -.18, -.12))))
pelo_grom = lambda x, y, z: z < np.interp(y, (.3, .6, .7, .9, 1.06, 1.2, 1.35), (-.23, -.22, -.195, -.15, -.14, -.18, -.18))
cabelo_flora = lambda y, z: (y > .83) & (z < np.interp(y, (1.2, 1.3), (-.097, -.05)))

def banshee(p, cor):
    """A IA sujou a pele de marrom: volta a pálida do desenho, com olhos amarelos e a boca do grito; a faixa rosada do peito vira pano."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; r, g, b = cor.T; luz = cor.max(1); viz = cKDTree(p).query(p, 24, workers=-1)[1]; clara = np.array((.93, .88, .78)); maioria = lambda k: k[viz].mean(1) > .5
    loiro = maioria((r > .42) & (b < r * .5)); rosto = (x < np.where(y < 1.5, .15, .2)) & (y > 1.37) & (y < 1.88) & (z > .02) & (~loiro | (x < np.where(y < 1.5, .09, .15)) & (y < 1.66) | (x < .07) & (y < 1.76)); verde = maioria(g > r * .92); colo = (y < 1.4) & (z > -.1) & np.where(x > .2, (x < .34) & (y > 1.19) & ~loiro & ~verde & maioria(b > r * .62), (y > 1.33) & (x < .1) | (y > 1.25 + (x / .13) ** 2 * .1) & (z > 0)); rosa = (y < 1.36) & (y > .5) & (r > g * 1.18) & (b > r * .45) & ~loiro
    suja = cor[viz].mean(1).max(1); cor[rosa] = np.outer(np.clip(luz[rosa], .25, .85), (.86, .76, .56)); k = rosto | colo & ~(rosa & (x > .07) & (x < .2)); cor[k] = clara * (.84 + .16 * np.clip(suja[k] * 1.6, 0, 1))[:, None]; f = z > .08
    def tinta(d, c, macio=.12): w = passa(d, 1, 1 - macio)[:, None] * f[:, None]; cor[:] = cor * (1 - w) + np.array(c) * w
    elipse = lambda cx, cy, a, h: np.hypot((x - cx) / a, (y - cy) / h)
    tinta(elipse(.118, 1.575, .075, .07), (.62, .5, .42), .6); tinta(elipse(.118, 1.575, .056, .056), (.16, .1, .07)); tinta(elipse(.116, 1.57, .046, .046), (.95, .78, .12)); tinta(elipse(.116, 1.558, .036, .026), (1, .95, .45), .6); tinta(elipse(.116, 1.573, .019, .024), (.1, .06, .03)); tinta(np.hypot((p[:, 0] - np.sign(p[:, 0]) * .116 + .016) / .012, (y - 1.592) / .012), (1, 1, 1))
    palpebra = y - 1.606 + (x - .118) * .45 + ((x - .118) * 5) ** 2 * .1; olho = elipse(.118, 1.578, .07, .072); tinta(np.where(palpebra > 0, olho, 9), clara * .93); tinta(np.where(olho < 1, np.abs(palpebra) / .008, 9), (.16, .1, .07), .4); tinta(np.where((x > .05) & (x < .17), np.abs(y - 1.69 + (x - .05) * .4) / .01, 9), (.62, .46, .24), .4); tinta(elipse(0, 1.462, .04, .034), (.5, .25, .2)); tinta(elipse(0, 1.46, .031, .026), (.17, .06, .06)); return cor

def lyria(p, cor):
    """Pele e cabelo vieram do mesmo rosa: clareia a pele, rosa mais frio no cabelo, e põe pupila e brilho nos olhos."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; cor = cor.copy(); viz = cKDTree(p).query(p, 16, workers=-1)[1]; r = cor[:, 1] / cor[:, 0].clip(.01); liso = r[viz].mean(1); azul = cor[:, 2] > cor[:, 0]
    corpo = (y < 1.29) & (r > .66) & (r < .82) & (cor[:, 0] > .85) & (cor[:, 2] > .55); rosto = (y > 1.3) & (y < 1.66) & (x < .18) & (z > .03) & (liso > .605) & ~azul; pele = corpo | rosto
    cabelo = (y > 1.29) & ~pele & (r < .76) & ~azul & (cor[:, 0] > .3); cor[pele] = np.clip(cor[pele] * (1.03, 1.2, 1.15), 0, 1); cor[cabelo] = np.clip(cor[cabelo] * (1.06, 1.1, 1.24), 0, 1); f = (z > .06) & (y > 1.45) & (y < 1.66)
    def tinta(d, c, macio=.2): w = passa(d, 1, 1 - macio)[:, None] * f[:, None]; cor[:] = cor * (1 - w) + np.array(c) * w
    lado = np.sign(p[:, 0]); e = lambda cx, cy, a, h: np.hypot((p[:, 0] - lado * .104 - cx) / a, (y - cy) / h)
    tinta(e(0, 1.54, .034, .026), (.5, .72, .98), .7); tinta(e(0, 1.555, .019, .026), (.08, .09, .25)); tinta(e(-.016, 1.577, .0125, .013), (1, 1, 1)); tinta(e(.014, 1.53, .007, .007), (1, 1, 1))
    return cor

# Rosto dos moradores. pele = cor média que a pele deve ter, da altura 'acima' para cima. olhos = (centro x, centro y, largura, altura, cor da íris), iguais dos dois lados
GENTE = {'npc_elara': {'olhos': (.13, 1.53, .054, .056, (.5, .46, .44), 1)},
         'npc_mercadora': {'olhos': (.108, 1.505, .05, .044, (.52, .29, .12), 1)},
         'npc_flora': {'acima': 1, 'cabelo': (lambda x, y, z: (x ** 2 + (y - 1.62) ** 2 + (z + .01) ** 2 < .27 ** 2) & (z < -.04) & (y < 1.74) | (x < .15) & (y > 1.03) & (y < 1.4) & (z < -.03) & (z > -.1), (.42, .17, .06), 'tudo'), 'espelha': (.03, .2, 1.4, 1.62)},
         'npc_varek': {'pele': (.86, .6, .45), 'olhos': (.1, 1.573, .047, .037, (.62, .34, .1))},
         'npc_paracelso': {'pele': (.76, .53, .4), 'acima': 1.12, 'cabelo': (lambda x, y, z: (z < -.01) | (y > 1.66) & (z < .2), (.27, .26, .26)), 'olhos': (.145, 1.395, .088, .096, (.36, .62, .22), .42, .366)}}  # no fim: tamanho da íris e até que z vai o olho (o aro dos óculos fica na frente)

def gente(p, nor, cor, pele=None, olhos=None, acima=1.38, cabelo=None, espelha=None):
    """Acerta o rosto que a IA escureceu ou manchou: clareia a pele e pinta olhos limpos no lugar dos que vieram borrados."""
    x, y = np.abs(p[:, 0]), p[:, 1]; cor = cor.copy()
    if pele: k = (y > acima) & (cor[:, 0] > cor[:, 2] * 1.35) & (cor.max(1) > .14); cor[k] = np.clip(cor[k] * np.array(pele) / np.median(cor[k], 0), 0, 1)
    if cabelo: k = (y > acima) & cabelo[0](x, y, p[:, 2]) & ((cor[:, 0] > cor[:, 2] * 1.25) | (len(cabelo) > 2)); cor[k] = cabelo[1]  # couro cabeludo que aparecia entre os fios
    if espelha: a, b, c, d = espelha; k = (x > a) & (x < b) & (y > c) & (y < d) & (p[:, 2] > .1); e, r = k & (p[:, 0] > 0), k & (p[:, 0] < 0); q, u = p[e][:, :2], cor[e]; frente = p[e][:, 2] > p[e][:, 2][cKDTree(q).query(q, 40, workers=-1)[1]].max(1) - .012; cor[r] = u[frente][cKDTree(q[frente]).query(p[r][:, :2] * [-1, 1], workers=-1)[1]]  # só a camada da frente do olho; um olho veio manchado: copia o outro
    if olhos:
        cx, cy, a, h, iris, tam, ate = (*olhos, 1, 9)[:7]; f = (p[:, 2] > .1) & (p[:, 2] < ate) & (nor[:, 2] > -.1); d = lambda u, v, k=1, j=None: np.hypot((x - u) / (a * k), (y - v) / (h * (j or k))); r = d(cx, cy)
        def tinta(d, c, macio=.15): w = passa(d, 1, 1 - macio)[:, None] * f[:, None]; cor[:] = cor * (1 - w) + np.array(c) * w
        tinta(d(cx, cy, 1.3), np.median(cor[f & (r > 1.5) & (r < 2.1) & (cor.max(1) > .4)], 0), .3); tinta(r, (.96, .95, .92)); b = h * tam; redondo = lambda k, v=0: np.hypot(x - cx * .97, y - cy - v * b) / (b * k)
        tinta(redondo(.86), np.array(iris) * .55); tinta(redondo(.72), iris); tinta(redondo(.5, -.3), np.clip(np.array(iris) * 1.35, 0, 1), .6); tinta(redondo(.4), (.08, .05, .04)); tinta(np.hypot(p[:, 0] - np.sign(p[:, 0]) * cx * .97 + b * .28, y - cy - b * .35) / (b * .24), (1, 1, 1))
        tinta(np.where(y > cy + h * .15, np.abs(r - 1.02) / .17, 9), (.14, .08, .06), .4); tinta(np.where(y < cy - h * .5, np.abs(r - 1) / .1, 9), (.45, .27, .2), .6)
    return cor

def forro(medidas):
    """Saia rasgada mostrava o fundo: um cone por dentro fecha o vão. medidas = base, topo, raios x e z de cada um, centro z e cor."""
    y0, y1, x0, z0, x1, z1, cz = medidas[:7]; a = np.linspace(0, 2 * np.pi, 25)[:-1]; anel = lambda y, rx, rz: np.stack([np.sin(a) * rx, a * 0 + y, np.cos(a) * rz + cz], 1); i = np.arange(24); j = (i + 1) % 24
    return trimesh.Trimesh(np.concatenate([anel(y0, x0, z0), anel(y1, x1, z1)]), np.concatenate([np.stack([i, j, j + 24], 1), np.stack([i, j + 24, i + 24], 1)]), process=False)

def monstro(entrada, nome, tri=4000, lado=512, desenho=None):
    """Monstro: base no chão, olhando para +z. Sem ossos (slimes) tem altura 1 e só amassa e estica; em MONSTROS tem altura 2 e usa o esqueleto universal."""
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = np.asarray(m.vertices, float), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    v = (v - [(v[:, 0].min() + v[:, 0].max()) / 2, v[:, 1].min(), (v[:, 2].min() + v[:, 2].max()) / 2]) / np.ptp(v[:, 1])
    if 'tira' in MONSTROS.get(nome, {}): q = v * 2 - [0, 0, MONSTROS[nome].get('centro', 0)]; k = MONSTROS[nome]['tira'](q[f].mean(1), trimesh.Trimesh(q, f, process=False).face_normals); f = f[~k]; print('tirou', k.sum())
    f = so_pele(v, f, chao=True); v = v * (2 if nome in MONSTROS else 1) - [0, 0, MONSTROS.get(nome, {}).get('centro', 0)]
    o = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 600000, seed=1); q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]
    if 'forro' in MONSTROS.get(nome, {}): q, k = trimesh.sample.sample_surface(forro(MONSTROS[nome]['forro']), 30000, seed=3); pts = np.concatenate([pts, q]); nor = np.concatenate([nor, forro(MONSTROS[nome]['forro']).face_normals[k]]); cor = np.concatenate([cor, np.tile(MONSTROS[nome]['forro'][7], (len(q), 1))])
    if desenho and 'tapa' in ROSTO[nome]:  # o remendo de um furo não tem pintura de onde copiar: ganha pontos com a cor do vizinho, e o desenho pinta por cima
        u, volta = np.unique(v.round(5), axis=0, return_inverse=True); s = trimesh.Trimesh(u, volta.ravel()[f], process=False); s.update_faces(s.nondegenerate_faces()); n = len(s.faces); t = tapar_furos(s, ROSTO[nome]['tapa'])
        if len(t.faces) > n: novos, i = trimesh.sample.sample_surface(trimesh.Trimesh(t.vertices, t.faces[n:], process=False), 60000, seed=2); cor = np.concatenate([cor, cor[cKDTree(pts).query(novos)[1]]]); pts = np.concatenate([pts, novos]); nor = np.concatenate([nor, np.tile((0., 0, 1), (len(novos), 1))])
    if 'lanterna' in MONSTROS.get(nome, {}): x, y, z, r = MONSTROS[nome]['lanterna']; d = np.hypot(pts[:, 0] - x, pts[:, 1] - y) / r; k = (d < 1) & (pts[:, 2] > z); cor[k] = np.array((1, .95, .7)) * (1 - d[k, None]) + np.array((1, .68, .2)) * d[k, None]  # vidro aceso: a IA o fez preto
    if 'limpa' in MONSTROS.get(nome, {}): k = (cor.max(1) > .2) | (pts[:, 1] > MONSTROS[nome]['limpa']); pts, nor, cor = pts[k], nor[k], cor[k]  # a IA sujou a capa de preto: ali vale a cor do vizinho
    if 'claro' in MONSTROS.get(nome, {}): cor = cor * np.maximum(cor.max(1), .02)[:, None] ** (MONSTROS[nome]['claro'] - 1)  # menor que 1 clareia a pintura que veio escura
    if nome in GENTE: cor = gente(pts, nor, cor, **GENTE[nome])
    if nome == 'mob_banshee_dos_campos': cor = banshee(pts, cor)
    if nome == 'npc_lyria': cor = lyria(pts, cor)
    if nome == 'npc_mercadora': k = (pts[:, 1] > 1.2) & (pts[:, 2] < .22) & (cor[:, 0] > .36) & (cor[:, 1] > cor[:, 0] * .38) & (cor[:, 1] < cor[:, 0] * .78) & (cor[:, 2] < cor[:, 0] * .52) & ((pts[:, 1] > 1.68) | (pts[:, 1] > 1.44) & (pts[:, 2] < -.08) | (np.abs(pts[:, 0]) > .27)) & ((pts[:, 2] > -.24) | (pts[:, 1] < 1.58)); cor[k] = np.clip(cor[k].max(1)[:, None] * 1.5, .45, 1) * (.95, .46, .13)  # o lenço veio marrom
    if nome == 'npc_intendente': k = (pts[:, 1] > .29) & (pts[:, 1] < 1.1) & (pts[:, 2] < -.17 - (.95 - pts[:, 1]) * .1) & (np.abs(pts[:, 0]) < .3 + (.95 - pts[:, 1]) * .2); cor[k] = (.86 + .14 * np.cos(pts[k, 0] * 30))[:, None] * (.045, .2, .56)  # manchas douradas nas costas da capa
    if nome == 'npc_costureira': k = (cor[:, 2] < cor[:, 0] * .55) & (cor[:, 1] > cor[:, 0] * .68) & (cor[:, 1] < cor[:, 0] * 1.05) & (cor[:, 0] > .2); cor[k] = np.clip(cor[k].max(1)[:, None] * 1.7, .35, 1) * (1, .78, .16)  # a fita métrica veio verde-oliva
    if nome in ('npc_sylas', 'npc_grom'): k = (cor[:, 0] > (.6 if nome == 'npc_sylas' else .42)) & (cor[:, 2] > cor[:, 0] * .3) & (cor[:, 1] < cor[:, 0] * .78); print('pele', k.sum(), np.median(cor[k], 0)); cor[k] = np.clip(cor[k] * np.array((.92, .64, .49) if nome == 'npc_sylas' else (.8, .53, .4)) / np.median(cor[k], 0), 0, 1)  # a pele veio rosada
    if nome == 'npc_refinador': k = (pts[:, 1] > .45) & (pts[:, 1] < .64) & (pts[:, 2] < -.05) & (cor[:, 2] > cor[:, 0] * .8); cor[k] = (.36, .17, .1)  # mancha branca atrás do avental
    if desenho: cor = por_rosto(pts, nor, cor, ROSTO[nome], desenho)
    o.merge_vertices(merge_tex=True, merge_norm=True); print('monstro', *rigido(o, nome, tri, lado, pts, nor, cor, MONSTROS.get(nome), tapa=ROSTO.get(nome, {}).get('tapa')))

BLENDER = os.environ.get('BLENDER', 'D:/Programas/Blender/blender-5.3.1-windows-x64/blender.exe')
LISO = {'mob_slime_azul': (24, 90), 'mob_slime_brilhante': (20, 40), 'mob_slime_venenoso': (10, 25), 'mob_slime_eletrico': (8, 60), 'mob_slime_magma': (4, 8), 'mob_rei_slime': (8, 20)}  # passadas de alisamento da forma e da luz, no Blender

def lisar(s, tri, passadas, luz):
    """Pele lisa feita no Blender (lisar.py). Devolve vértices, direção da luz em cada um e triângulos."""
    with tempfile.TemporaryDirectory() as t:
        np.savez(t + '/e.npz', v=s.vertices, f=s.faces); r = subprocess.run([BLENDER, '-b', '--factory-startup', '-P', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lisar.py'), '--', t + '/e.npz', t + '/s.npz', str(tri), str(passadas), str(luz)], capture_output=True, text=True, errors='replace')
        if not os.path.exists(t + '/s.npz'): raise RuntimeError('o Blender falhou:\n' + r.stdout[-1500:] + r.stderr[-1500:])
        with np.load(t + '/s.npz') as d: return d['v'], d['n'], d['f']

def rigido(o, nome, tri, lado, pts, nor, cor, juntas=None, mais=None, tapa=None):
    """Reduz, recorta, pinta e grava uma arma ou um monstro."""
    s = trimesh.Trimesh(*fast_simplification.simplify(np.asarray(o.vertices, np.float32), np.asarray(o.faces, np.int32), target_count=tri, agg=4)); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices()
    if tapa or (juntas and 'tapa' in juntas): s = tapar_furos(s, tapa or juntas['tapa'])
    if juntas and 'forro' in juntas: s = trimesh.util.concatenate([trimesh.Trimesh(s.vertices, s.faces, process=False), forro(juntas['forro'])])  # depois de reduzir: a redução comia o cone
    nv = np.asarray(s.vertex_normals)
    if nome in LISO:
        s = trimesh.Trimesh(o.vertices, o.faces, process=False)
        if tapa: s = tapar_furos(s, tapa)
        v, nv, f = lisar(s, tri, *LISO[nome]); s = trimesh.Trimesh(v, f, process=False)
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(nv, np.float32)); op = xatlas.PackOptions(); op.resolution = lado; op.padding = 3; op.bilinear = True; atlas.generate(pack_options=op)
    vm, nf, nuv = atlas[0]; P, N = np.asarray(s.vertices)[vm], nv[vm]; assert np.isfinite(N).all() and len(P) < 65536
    tex, cheio = assar(P, N, nf, nuv, lado, pts, nor, cor); Image.fromarray((tex * 255).astype(np.uint8)).save(f'modelos/{nome}.webp', quality=92, method=6)
    b64 = lambda x, t: base64.b64encode(np.asarray(x, t).tobytes()).decode(); outra = mais or {}
    if juntas: osso, w, outra = juntas.get('pesos', pesos_monstro)(np.asarray(s.vertices), s.edges_unique, cor[cKDTree(pts).query(s.vertices, 15)[1]].mean(1), juntas); outra.update(osso=b64(osso[vm], 'u1'), peso=b64(w[vm], '<f4'))
    json.dump({**outra, 'pos': b64(P, '<f4'), 'nor': b64(N, '<f4'), 'uv': b64(nuv, '<f4'), 'idx': b64(nf, '<u2')}, open(f'modelos/{nome}.json', 'w'))
    return len(nf), 'triângulos', P.min(0).round(3), P.max(0).round(3), 'coberta', round(cheio * 100), '%'

def desdobrar(s):
    adj = s.face_adjacency; i0, i1 = np.concatenate([adj, adj[:, ::-1]]).T; n = len(s.faces); contra = np.bincount(i0, (s.face_normals[i0] * s.face_normals[i1]).sum(1), n) / np.maximum(np.bincount(i0, minlength=n), 1) < -.2
    s = trimesh.Trimesh(s.vertices, np.where(contra[:, None], s.faces[:, ::-1], s.faces), process=False); print('dobrados', contra.sum()); return s

def assar(P, N, F, UV, lado, pts, nor, cor, lados=.02):
    """Pinta a textura nova: para cada ponto dela, a cor do lugar mais próximo no modelo original."""
    onde = np.full((lado, lado), -1); bc = np.zeros((lado, lado, 3)); T = UV[F] * lado
    for k, t in enumerate(T):
        x0, y0 = np.maximum(np.floor(t.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int) + 1, lado)
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); (ax, ay), (bx, by), (cx, cy) = t; d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9: continue
        u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / d; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / d; w = 1 - u - v; ok = (u >= -.02) & (v >= -.02) & (w >= -.02)
        yy, xx = np.nonzero(ok); onde[yy + y0, xx + x0] = k; bc[yy + y0, xx + x0] = np.stack([u, v, w], -1)[ok]
    ys, xs = np.nonzero(onde >= 0); k = F[onde[ys, xs]]; b = bc[ys, xs][..., None]; p, n = (P[k] * b).sum(1), (N[k] * b).sum(1)
    d, i = cKDTree(pts).query(p, k=8, workers=-1); custo = d + lados * (1 - (nor[i] * n[:, None]).sum(-1)); o = np.argsort(custo, 1)[:, :3]; tex = np.zeros((lado, lado, 3)); tex[ys, xs] = cor[np.take_along_axis(i, o, 1)].mean(1)
    vaz = np.argwhere(onde < 0); _, j = cKDTree(np.stack([ys, xs], 1)).query(vaz, workers=-1); tex[vaz[:, 0], vaz[:, 1]] = tex[ys[j], xs[j]]; return tex, len(ys) / lado ** 2

if __name__ == '__main__':
    (arma if sys.argv[2] in ARMAS else monstro if sys.argv[2].startswith(('mob_', 'npc_')) else main)(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:5]), *sys.argv[5:6])
    n = f'modelos/{sys.argv[2]}'; d = json.load(open(n + '.json')); d['pintura'] = hashlib.md5(open(n + '.webp', 'rb').read()).hexdigest()[:8]; json.dump(d, open(n + '.json', 'w'))  # o jogo baixa a pintura de novo quando ela muda
    if sys.argv[2].startswith('mob_'): import olhos; olhos.aplicar(sys.argv[2])
