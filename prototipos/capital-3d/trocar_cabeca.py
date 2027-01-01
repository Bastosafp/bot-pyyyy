"""Faz o corpo base de uma classe: o corpo do Aventureiro ou da Aventureira (mesmas juntas e pesos, para as armaduras servirem) com a cabeça de outro modelo.
Uso: python trocar_cabeca.py cabeca.glb nome [triangulos da cabeca] [desenho.jpg]. Lê o corpo base em modelos/ e grava modelos/<nome>. O GLB vem no mesmo padrão: em pé, olhando para +z."""
import base64, json, sys
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from preparar_modelo import OSSOS, assar, desdobrar, passa, refazer, so_pele

LADO, CORTE = 1024, 1.185  # CORTE = altura do pescoço, logo acima da gola
# retoque = o que a IA perdeu na pintura do rosto. marca = riscos na pele do rosto em [x, y]
CLASSES = {'necromante': {'cabelo': 1.35, 'marca': [[(.140, 1.345), (.166, 1.345), (.163, 1.30), (.146, 1.235), (.150, 1.295)], [(.180, 1.345), (.200, 1.345), (.196, 1.31), (.180, 1.268), (.184, 1.31)], [(.118, 1.296), (.214, 1.326), (.216, 1.318), (.122, 1.288)]], 'cor_marca': (.36, .14, .62)},
           # base = de quem é o corpo; anda = quanto a cabeça anda em y e z para encaixar no pescoço dele; comprido = o cabelo desce abaixo do pescoço e balança
           'necromante_f': {'base': 'aventureira', 'anda': (-.012, -.035), 'comprido': True, 'cabelo': 1.35, 'marca': [],
                            # do rosto do modelo para o desenho de 2000 px: x = 0 e a altura y caem neste ponto; passo de um ponto em x e em y
                            'desenho': {'x': 997, 'y': (650, 1.436), 'passo': (.00114, .00128)}, 'cor_marca': (.36, .14, .62)},
           'cacador': {'cabelo': 1, 'furos': .16, 'gola': True, 'pontinhos': True, 'olho': None, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (657, 1.425), 'passo': (.00113, .00144)}},  # o Arqueiro
           'guerreiro': {'cabelo': 1, 'furos': .16, 'gola': True, 'pontinhos': True, 'olho': None, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (657, 1.425), 'passo': (.00113, .00144)}},
           # altura = do GLB inteiro (o coque passa da cabeça); meio = quanto a cabeça veio fora do centro; mecha = o rabo de cavalo que voa para o lado cai: [x e y da dobra, graus]; tinta e pele = cores do desenho; o cabelo perde as pontas roxas
           'guerreiro_f': {'base': 'aventureira', 'altura': 2.114, 'meio': .135, 'anda': (-.03, -.035), 'comprido': True, 'mecha': (.34, 1.58, 45), 'tinta': (1, .6, .42), 'pele': (.96, .75, .6), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 998, 'y': (657, 1.425), 'passo': (.00125, .00122), 'livre': True}},
           # todo = o rosto inteiro, com sobrancelha e franja, vem do desenho (só quando os dois casam bem); fio = [altura em que tudo já é cabelo, brilho mínimo, brilho máximo]
           'mago': {'fio': (1.66, .24, .62), 'altura': 2.09, 'tinta': (1, .8, .72), 'pele': (.97, .82, .7), 'cabelo': 1, 'olho': None, 'furos': .16, 'gola': True, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (645, 1.441), 'passo': (.0011, .00111), 'livre': True, 'todo': (1, .8, .72)}},
           'mago_f': {'base': 'aventureira', 'altura': 2.015, 'anda': (-.012, -.035), 'comprido': True, 'fio': (1.7, .24, .6), 'tinta': (1, .78, .7), 'pele': (.98, .84, .74), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 998, 'y': (645, 1.441), 'passo': (.00113, .00103), 'livre': True, 'todo': (1, .78, .7)}},
           'assassino': {'fio': (1.66, .13, .42), 'altura': 2.09, 'tinta': (.84, .8, 1), 'pele': (.97, .82, .68), 'cabelo': 1, 'olho': None, 'furos': .16, 'gola': True, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1001, 'y': (646, 1.441), 'passo': (.00114, .00114), 'livre': True, 'todo': (.84, .8, 1)}},
           'assassino_f': {'base': 'aventureira', 'altura': 2.01, 'anda': (-.012, -.035), 'comprido': True, 'fio': (1.7, .13, .42), 'tinta': (.84, .8, 1), 'pele': (.98, .83, .72), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (650, 1.441), 'passo': (.00113, .00113), 'livre': True, 'franja': .85, 'todo': (.84, .8, 1)}},
           'curandeiro': {'louro': True, 'fio': (1.66, .25, .85), 'altura': 2.09, 'tinta': (1, .76, .47), 'pele': (.99, .84, .7), 'cabelo': 1, 'olho': None, 'furos': .16, 'gola': True, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (656, 1.441), 'passo': (.00114, .00114), 'livre': True, 'louro': 1.05, 'todo': (1, .76, .47)}},
           'curandeiro_f': {'base': 'aventureira', 'louro': True, 'altura': 1.95, 'anda': (-.012, -.035), 'comprido': True, 'fio': (1.7, .25, .85), 'tinta': (1, .78, .55), 'pele': (.99, .84, .72), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 998, 'y': (652, 1.441), 'passo': (.00113, .0011), 'livre': True, 'louro': 1.05, 'todo': (1, .78, .55)}},
           # lado = [acima desta altura, atrás deste z] tudo é cabelo: a IA inventou a cabeça raspada dos lados e tiras vermelhas; fita = [de, até] a altura em que o vermelho é mesmo a fita do coque
           'samurai': {'fio': (1.7, .12, .36), 'lado': (1.52, .17), 'fita': (1.9, 2), 'altura': 2.135, 'tinta': (1, .96, 1), 'pele': (.97, .8, .66), 'cabelo': 1, 'olho': None, 'furos': .16, 'gola': True, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (657, 1.441), 'passo': (.00118, .00118), 'livre': True, 'franja': .9, 'todo': (1, .96, 1)}},
           'samurai_f': {'base': 'aventureira', 'preto': True, 'fio': (1.7, .12, .36), 'fita': (1.86, 1.99), 'altura': 2.08, 'anda': (-.012, -.035), 'comprido': True, 'tinta': (1, .96, 1), 'pele': (.98, .83, .72), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1002, 'y': (671, 1.441), 'passo': (.00113, .00113), 'livre': True, 'franja': .9, 'limpo': 1.38, 'todo': (1, .96, 1)}},
           # moreno = [centro em y, raio em x e em y] do rosto que vem inteiro do desenho, com tatuagem e mechas; só a pele troca de tom, porque aqui ela não é a parte mais clara
           # careca = tom da pele da cabeça inteira: a IA deixou a nuca marrom; o rosto e a marca da testa vêm do desenho, numa elipse [centro, meia largura, meia altura]
           'monge': {'careca': (.95, .8, .66), 'altura': 1.92, 'cabelo': 1, 'olho': None, 'gola': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (645, 1.441), 'passo': (.00119, .00118), 'careca': (1.5, .265, .33)}},
           # enfeite = desta altura para cima, o que é dourado ou laranja é laço e presilha, não cabelo
           'monge_f': {'base': 'aventureira', 'fio': (1.72, .16, .5), 'enfeite': 1.75, 'altura': 2.113, 'anda': (-.012, -.035), 'comprido': True, 'tinta': (1, .66, .5), 'pele': (.98, .83, .69), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (656, 1.441), 'passo': (.00117, .0012), 'livre': True, 'franja': 1.1, 'limpo': 1.38, 'testa': (1.53, 1.78), 'todo': (1, .66, .5)}},
           'bardo': {'testa_alta': True, 'fio': (1.66, .2, .62), 'altura': 2.03, 'tinta': (1, .68, .45), 'pele': (.98, .82, .66), 'cabelo': 1, 'olho': None, 'furos': .16, 'gola': True, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (658, 1.441), 'passo': (.00117, .00117), 'livre': True, 'barbicha': True, 'todo': (1, .68, .45)}},
           'bardo_f': {'base': 'aventureira', 'testa_alta': True, 'fio': (1.7, .2, .62), 'altura': 1.92, 'anda': (-.012, -.035), 'comprido': True, 'tinta': (1, .68, .45), 'pele': (.98, .83, .69), 'cabelo': 1, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1000, 'y': (656, 1.441), 'passo': (.00117, .00117), 'livre': True, 'mecha': True, 'todo': (1, .68, .45)}},
           'berserker': {'altura': 2.143, 'cabelo': 1.15, 'olho': None, 'furos': .16, 'gola': True, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 1001, 'y': (652, 1.441), 'passo': (.00112, .00118), 'moreno': (1.45, .24, .24)}},
           'berserker_f': {'base': 'aventureira', 'altura': 2.135, 'anda': (-.012, -.035), 'comprido': True, 'prata': True, 'cabelo': 1.15, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 999, 'y': (660, 1.441), 'passo': (.0011, .0012), 'moreno': (1.45, .24, .24)}},  # prata = os brincos e o prendedor vieram verdes, e as pontas do cabelo, roxas
           # rabo = o rabo de cavalo veio voando para o lado: vai para o meio das costas
           'cacador_f': {'base': 'aventureira', 'anda': (-.012, -.035), 'comprido': True, 'rabo': True, 'castanho': 1.6, 'olho': None, 'furos': .16, 'pontinhos': True, 'marca': [], 'cor_marca': (0, 0, 0), 'desenho': {'x': 999, 'y': (655, 1.41), 'passo': (.00113, .00144)}}}

def dentro(p, poli):
    x, y, r = p[:, 0], p[:, 1], np.zeros(len(p), bool)
    for (ax, ay), (bx, by) in zip(poli, poli[1:] + poli[:1]): r ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / ((by - ay) or 1e-9) + ax)
    return r

def endireitar_rabo(v, f, uv, img):
    """Tira o rabo de cavalo do lado (x < 0), deixa caindo no meio das costas e refaz a nuca que ele cobria com o espelho do outro lado. Devolve também quais faces são do rabo."""
    m = v[f].mean(1); x, y, z = m.T; q = uv[f].mean(1); H, L = img.shape[:2]; c = img[((1 - q[:, 1]) * H).astype(int).clip(0, H - 1), (q[:, 0] * L).astype(int).clip(0, L - 1)]; marrom = (c.max(1) < .6) & (c[:, 0] > c[:, 2] * 1.4)
    alt = np.arange(1.24, 2.02, .04); lar = np.arange(.12, .52, .04); fundo = np.zeros((len(alt), len(lar))); lado = np.zeros(len(alt))
    for i, a in enumerate(alt):
        k = (np.abs(y - a) < .03) & (x > .1) & (z < 0); lado[i] = x[k].max(initial=.1)
        for j, b in enumerate(lar): fundo[i, j] = z[k & (np.abs(x - b) < .03)].min(initial=0)
    i = np.abs(y[:, None] - alt).argmin(1); j = np.abs(np.abs(x)[:, None] - lar).argmin(1)
    rabo = (z < .06) & (x < .13) & ((z < 0) | (marrom & (x < -lado[i] - .02))) & np.where(y > 1.24, (z < fundo[i, j] - .02) | ((x < -lado[i] - .02) & marrom), marrom & (z < -.12))
    copia = f[~rabo & (x > 0) & (z < -.05) & (y > 1.24)]; fica = rabo | ~((x < 0) & (z < -.05) & (y > 1.24)); f, rabo = f[fica], rabo[fica]
    a = np.arange(.7, 2.05, .05); k = rabo; my = v[f].mean(1); eixo = np.array([np.median(my[k & (np.abs(my[:, 1] - b) < .06)][:, 0]) if (k & (np.abs(my[:, 1] - b) < .06)).sum() > 20 else np.nan for b in a]); bom = np.isfinite(eixo); eixo = np.interp(a, a[bom], eixo[bom]); eixo = np.convolve(np.pad(eixo, 2, 'edge'), np.ones(5) / 5, 'valid'); eixo *= np.interp(a, (1.75, 1.95), (1, .4))
    print('rabo', rabo.sum(), 'faces; eixo', eixo.round(2)); usa, novo = np.unique(f[rabo], return_inverse=True); r = v[usa].copy(); r[:, 0] = (r[:, 0] - np.interp(r[:, 1], a, eixo)) * np.interp(r[:, 1], (1.2, 1.9), (.72, 1)); r[:, 2] -= .01 * passa(r[:, 1], 1.9, 1.7)
    n = len(v); e = v[copia.ravel()] * [-1, 1, 1]; f = f.copy(); f[rabo] = novo.reshape(-1, 3) + n
    return np.concatenate([v, r, e]), np.concatenate([f, np.arange(len(e)).reshape(-1, 3)[:, ::-1] + n + len(r)]), np.concatenate([uv, uv[usa], uv[copia.ravel()]]), np.concatenate([rabo, np.zeros(len(copia), bool)])

def eh_cabelo(p, c):
    """Preto ou azulado, fora do short verde, da pele e do contorno da regata."""
    return (c.max(-1) < .42) & (c[..., 2] > c[..., 1] * .97) & (p[..., 1] > .78) & ((p[..., 1] > 1.2) | (p[..., 2] < .02) | (np.abs(p[..., 0]) > .17))

def eh_castanho(p, c):
    return (c.max(-1) < .5) & ((c[..., 0] > c[..., 1] * 1.12) | (c[..., 2] > c[..., 1])) & (p[..., 1] > .78) & ((p[..., 1] > 1.2) | (p[..., 2] < .02) | (np.abs(p[..., 0]) > .2))

def eh_louro(p, c, lim=1.17):
    """Amarelo, enquanto a pele é rosada e a regata é quase branca; fora do short verde."""
    return (c[..., 1] > c[..., 2] * lim) & (c[..., 1] < c[..., 0] * .96) & (p[..., 1] > .78)

def eh_preto(p, c):
    """Preto neutro, que eh_cabelo e eh_castanho não pegam; fora do short verde e do contorno da regata."""
    return (c.max(-1) < .42) & (c[..., 1] < c[..., 0] * 1.12) & (p[..., 1] > .78) & ((p[..., 1] > 1.2) | (p[..., 2] < .02) | (np.abs(p[..., 0]) > .2))

def cair_mecha(v, x, y, graus):
    """Dobra para baixo, na altura da orelha, a mecha que passa de x para o lado, atrás da cabeça."""
    a = np.radians(graus) * passa(v[:, 0], x - .06, x + .16) * passa(v[:, 2], -.06, -.14) * passa(v[:, 1], y + .12, y - .08) * passa(v[:, 1], .98, 1.08); d = v[:, :2] - [x, y]; r = v.copy()
    r[:, 0] = x + d[:, 0] * np.cos(a) + d[:, 1] * np.sin(a); r[:, 1] = y - d[:, 0] * np.sin(a) + d[:, 1] * np.cos(a); return r

def copiar_rosto(p, n, c, foto, m, alisa=True):
    """A IA borra o rosto: olhos, nariz, boca e marca vêm do desenho aprovado; a pele do desenho vira a do modelo, para não marcar o recorte."""
    d = np.asarray(Image.open(foto).convert('RGB').resize((2000, 2000)), float) / 255; x, y = np.abs(p[:, 0]), p[:, 1]; frente = (p[:, 2] > .08) & (n[:, 2] > .1); velha = c; c = c.copy(); claro = c.max(1)
    pele = np.median(c[frente & (x < .06) & (y > 1.3) & (y < 1.4) & (claro > .6)], 0); baixo = frente & (y > 1.255) & (y < 1.4) & (x < .2); c[alisa & baixo & (claro > .3) & (claro < pele.max() * .93)] = pele
    X, Y = m['x'] + p[:, 0] / m['passo'][0], m['y'][0] - (y - m['y'][1]) / m['passo'][1]; q = d[Y.astype(int).clip(0, 1999), X.astype(int).clip(0, 1999)]; roxo = (q[:, 2] > q[:, 1] * 1.15) & (q[:, 0] < .8)
    if m.get('careca'):
        a, rx, ry = m['careca']; k = frente & ((x / rx) ** 2 + ((y - a) / ry) ** 2 < 1); s = q[k]; tom = s[:, 0] / np.maximum(s[:, 2], .01); g = (passa(s.max(1), .66, .8) * passa(tom, 1.12, 1.28) * passa(tom, 1.9, 1.62))[:, None]; g[((y[k] > 1.6) & (x[k] > .1)) | ((y[k] < 1.36) & (x[k] > .08)) | (x[k] > .245)] = 1; c[k] = s * (1 - g) + pele * g; return c
    if m.get('moreno'):
        a, rx, ry = m['moreno']; k = frente & ((x / rx) ** 2 + ((y - a) / ry) ** 2 < 1); k &= ~((claro < .42) & (p[:, 2] > np.median(p[k & (x < .06) & (np.abs(y - 1.55) < .05) & (claro > .55), 2]) + .03)); s = q[k]; carne = passa(s.max(1), .5, .62) * passa(s[:, 0] / s[:, 2], 1.45, 1.6) * passa(s[:, 1] / s[:, 0], .52, .58); c[k] = s * (1 - carne[:, None]) + pele * carne[:, None]; print('rosto inteiro do desenho', k.sum()); return c
    olho = frente & (((x - .147) / .083) ** 2 + ((y - 1.441) / .08) ** 2 < 1); boca = frente & (x < .06) & (y > 1.262) & (y < 1.31); nariz = frente & (x < .02) & (y > 1.31) & (y < 1.37); marca = frente & (p[:, 0] > .12) & (p[:, 0] < .205) & (y > 1.258) & (y < 1.38) & roxo & (claro > .3) & ('limpo' not in m)
    if not alisa and not m.get('livre'): olho &= ~((c[:, 0] > c[:, 2] * 1.8) & (c[:, 0] > c[:, 1] * 1.2) & (claro < .62))  # a franja na frente do olho continua cabelo
    if m.get('livre') and not m.get('todo'): c[frente & (((x - .147) / .14) ** 2 + ((y - 1.441) / .125) ** 2 < 1) & (c[:, 0] < c[:, 2] * 2)] = pele  # sobras do olho borrado em volta do novo
    for k in (olho, boca, nariz, marca): g = (passa(q[k].max(1), .8, .95) * passa(q[k, 0] - q[k, 2], .1, .2))[:, None]; c[k] = q[k] * (1 - g) + pele * g
    if m.get('todo'): k = frente & ((x / .23) ** 2 + ((y - 1.46) / .2) ** 2 < 1) & ~((q.max(1) < .7) & (y < m.get('limpo', 0)) & ~olho & ~boca & ~nariz); g = (passa(q[k].max(1), .8, .95) * passa(q[k, 0] - q[k, 2], .1, .2))[:, None]; c[k] = q[k] * (1 - g) + pele * g; k &= ~olho & (q.max(1) < .5) & (y > 1.47); c[k] = np.outer(np.clip(q[k].max(1) * m.get('franja', 1.35), .16, .6), m['todo'])  # franja no tom do cabelo
    if m.get('louro'): k = frente & ((x / .23) ** 2 + ((y - 1.46) / .2) ** 2 < 1) & ~olho & (y > 1.44) & (q[:, 0] > q[:, 2] * 1.42); c[k] = np.outer(np.clip(q[k].max(1) * m['louro'], .25, .85), m['todo'])  # a franja do desenho no mesmo tom do resto
    if m.get('testa'): k = frente & (x < .055) & (y > m['testa'][0]) & (y < m['testa'][1]) & (q.max(1) > .55); g = passa(q[k, 0] / np.maximum(q[k, 2], .01), 1.5, 1.75)[:, None]; c[k] = c[k] * (1 - g) + np.array((.87, .58, .2)) * g  # marca dourada
    if m.get('barbicha'): k = (p[:, 2] > .05) & (x < .17) & (y < 1.262) & (y > CORTE); c[k] = pele; k &= (x < .045) & (n[:, 2] > .1) & (y > 1.218); g = passa(q[k].max(1), .8, .55)[:, None]; c[k] = pele * (1 - g) + q[k] * g  # a IA pintou o queixo inteiro
    if m.get('mecha'):  # mecha que salta do rosto: a curva da pele, medida nos pontos claros, diz o que está na frente dela
        base = lambda k: np.stack([np.ones(k.sum()), x[k] ** 2, x[k] ** 4, y[k], y[k] ** 2], 1); r = (p[:, 2] > .08) & (x < .24) & (y > 1.38) & (y < 1.7); s = r & frente & (velha.max(1) > .7) & (velha[:, 2] > velha[:, 0] * .5); w = np.linalg.lstsq(base(s), p[s, 2], rcond=None)[0]; k = np.zeros(len(p), bool); k[r] = p[r, 2] - base(r) @ w > .022
        k &= velha.max(1) < .7; print('mecha', k.sum(), s.sum()); c[k] = velha[k]
    print('rosto do desenho', olho.sum(), boca.sum(), marca.sum()); return c

def tapar_furos(o, maior):
    """Fecha com um leque os furos do cabelo menores que `maior`; a cor vem depois, do ponto pintado mais perto."""
    P, volta = np.unique(np.asarray(o.vertices).round(6), axis=0, return_inverse=True); f = volta.ravel()[np.asarray(o.faces)]; e = f[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2); f0 = len(f)
    _, i, n = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True); solta = e[i[n == 1]]; novos, leque = [], []
    for g in trimesh.graph.connected_components(solta, min_len=3):
        if np.ptp(P[g], 0).max() > maior or P[g][:, 1].min() < CORTE + .06: continue
        do = solta[np.isin(solta[:, 0], g)]; leque.append(np.stack([do[:, 1], do[:, 0], np.full(len(do), len(P) + len(novos))], 1)); novos.append(P[g].mean(0))
    print('furos tapados', len(novos)); return trimesh.Trimesh(np.concatenate([P, novos]), np.concatenate([f, *leque]), process=False) if novos else o

def sem_pontinhos(p, c, tudo=False):
    """Sardas pretas que a IA espalha na pintura do rosto: cada ponto vira a mediana dos vizinhos."""
    k = np.flatnonzero((p[:, 2] > .05) & (p[:, 1] > 1.19) & (p[:, 1] < 1.56) & (np.abs(p[:, 0]) < .3)) if not tudo else np.arange(len(p)); c = c.copy(); velha = c[k]
    c[k] = np.median(velha[cKDTree(p[k]).query(p[k], 24 if tudo else 60, workers=4)[1]], 1); return c

def alisar_careca(o, vezes=220):
    """Sem cabelo por cima, o degrau entre o rosto e o crânio virava risco no contorno. Refaz a cabeça como uma superfície só, desmancha o degrau e devolve a forma geral que o alisamento encolheu; orelhas e pescoço ficam como estão."""
    s = refazer(np.asarray(o.vertices), np.asarray(o.faces), 4); trimesh.smoothing.filter_taubin(s, lamb=.5, nu=.505, iterations=15); P = np.asarray(s.vertices).copy(); L = trimesh.smoothing.laplacian_calculation(s, equal_weight=True); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    w = (passa(y, 1.24, 1.32) * (1 - passa(x, .265, .285) * passa(z, .15, .11) * passa(y, 1.62, 1.56)))[:, None] * .6
    def liso(a):
        for _ in range(vezes): a = a + w * (L @ a - a)
        return a
    Q = liso(P); Q = Q + liso(P - Q); s = trimesh.Trimesh(Q, s.faces, process=False)
    s.update_faces(s.triangles_center[:, 1] > CORTE + .004); partes = trimesh.graph.connected_components(s.face_adjacency, nodes=np.arange(len(s.faces))); s.update_faces(max(partes, key=len)); s.remove_unreferenced_vertices(); print('careca', s.bounds.round(2).tolist()); return s

def quem_e_cabelo(c): return eh_louro if c.get('louro') else eh_preto if c.get('preto') else eh_castanho if c.get('tinta') or c.get('prata') else eh_cabelo

def main(entrada, nome, tri=6000, foto=None):
    c = CLASSES[nome]; base = c.get('base', 'aventureiro'); comprido = c.get('comprido'); d = json.load(open(f'modelos/{base}.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n)
    P0, N0, U0, I0, O0, W0 = le('pos', '<f4', 3), le('nor', '<f4', 3), le('uv', '<f4', 2), le('idx', '<u2', 3).astype(int), le('osso', 'u1', 4), le('peso', '<f4', 4); velho = np.asarray(Image.open(f'modelos/{base}.webp').convert('RGB'), float) / 255; assert velho.shape[0] == LADO
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = np.asarray(m.vertices, float), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    v = (v - [0, v[:, 1].min(), 0]) * c.get('altura', 2) / np.ptp(v[:, 1]) + [c.get('meio', 0), 0, 0]; f = so_pele(v, f)
    if c.get('mecha'): v = cair_mecha(v, *c['mecha'])
    if c.get('rabo'): pe = v[f][v[f][:, :, 1].max(1) < .15]; v = v - [(pe[..., 0].min() + pe[..., 0].max()) / 2, 0, 0]; v, f, uv, rabo = endireitar_rabo(v, f, uv, img)
    o = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 800000 if c.get('tinta') else 1500000, seed=1)
    q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]
    cor0 = cor.copy(); pele = np.median(cor[(np.abs(pts[:, 0]) > .3) & (pts[:, 1] > .65) & (pts[:, 1] < .9)], 0)
    claro = cor.max(1); rosto = (pts[:, 2] > .1) & (pts[:, 1] > 1.2) & (np.abs(pts[:, 0]) < .3); olho = rosto & (pts[:, 1] > 1.33) & (pts[:, 1] < 1.5) & (cor[:, 2] > cor[:, 0] * 1.05) & (claro > .25); tom = c.get('olho', (.68, .3, 1)); olho &= tom is not None; cor[olho] = np.clip(np.outer(cor[olho].max(1), tom or 1), 0, 1)  # olho = a cor que a IA perdeu; None = já veio certa
    cabelo = (claro < .4) & ((pts[:, 1] > 1.18) | (rabo[fi] if c.get('rabo') else False)) & ~olho
    if c.get('castanho'):  # clareia sem degrau e tira a sombra vermelha que a IA pinta na pele
        verm = (cor[:, 1] < cor[:, 0] * .62) & (claro > .2) & (cor[:, 2] > cor[:, 0] * .3) & (pts[:, 1] > 1.1); g = passa(cor[verm, 1] / cor[verm, 0], .62, .52)[:, None]; cor[verm] = cor[verm] * (1 - g) + g * pele * (.78 + .2 * claro[verm, None]); marrom = ~verm & (cor[:, 0] > cor[:, 2] * 1.8) & (cor[:, 1] > cor[:, 0] * .5); cor[marrom] *= 1 + (c['castanho'] - 1) * passa(claro[marrom], .75, .4)[:, None]
    else: cor[cabelo] = np.clip(cor[cabelo] * c['cabelo'], 0, 1)
    if c.get('tinta'):
        k = pts[:, 1] > .7; cor[k] = sem_pontinhos(pts[k], cor[k], tudo=True); k = eh_castanho(pts, cor) | (quem_e_cabelo(c)(pts, cor) if comprido else False); cor0 = cor.copy(); topo, escuro, brilho = c.get('fio', (1.74, 0, .85)); fio = k | ((pts[:, 1] > topo) | ((pts[:, 2] < -.05) & (pts[:, 1] > 1.25)) | (np.abs(pts[:, 0]) > .46)) & (pts[:, 1] > 1.2)
        if c.get('fio'): fio |= (pts[:, 1] > 1.5) & (pts[:, 2] < .1) & (cor[:, 2] > cor[:, 0] * .9) | (pts[:, 1] > 1.22) & (cor.max(1) < .16)  # brilho azulado e manchas pretas perto da orelha
        if c.get('louro') and not comprido: fio |= (pts[:, 1] > 1.2) & ((cor[:, 1] > cor[:, 0] * .77) & (cor[:, 2] < cor[:, 0] * .64) | (cor[:, 1] > cor[:, 0] * .84)) & ~(rosto & (((np.abs(pts[:, 0]) - .147) / .085) ** 2 + ((pts[:, 1] - 1.441) / .085) ** 2 < 1))  # cabelo claro: amarelo, enquanto a pele é rosada
        if c.get('lado'): fio |= (pts[:, 1] > c['lado'][0]) & (pts[:, 2] < c['lado'][1])
        if c.get('testa_alta'): fio &= ~((np.abs(pts[:, 0]) < .13) & (pts[:, 1] < 1.8) & (pts[:, 2] > .1) & (cor.max(1) > .6) & (cor[:, 2] > cor[:, 0] * .48))  # a pele que aparece entre as mechas
        carne = ~fio & (pts[:, 1] > 1.1) & (cor.max(1) > .45); cor[carne] = np.clip(cor[carne] * (np.array(c['pele']) / np.median(cor[carne & (pts[:, 2] > .1) & (np.abs(pts[:, 0]) < .1) & (pts[:, 1] > 1.29) & (pts[:, 1] < 1.4)], 0)), 0, 1); pele = np.array(c['pele']); cor[fio] = np.clip(np.outer(np.clip(cor[fio].max(1) * 1.45, escuro, brilho), c['tinta']), 0, 1)
        if c.get('lado'): k = (pts[:, 1] > c['lado'][0]) & ((pts[:, 2] < c['lado'][1]) & (cor0.max(1) > .4) | (np.abs(pts[:, 0]) > .2) & (cor0[:, 0] > cor0[:, 1] * 1.8) | (pts[:, 2] < c['lado'][1]) & (cor0[:, 0] > cor0[:, 1] * 1.5)); cor[k] = np.array(c['tinta']) * .15
        if c.get('enfeite'): k = (pts[:, 1] > c['enfeite']) & (cor0[:, 0] > cor0[:, 2] * 2.5) & (cor0.max(1) > .42); cor[k] = np.clip(cor0[k] * 1.25, 0, 1); k = (pts[:, 1] > c['enfeite']) & (cor0[:, 1] > cor0[:, 2] * 1.25) & (cor0.max(1) > .38) & (cor0[:, 1] > cor0[:, 0] * .6); cor[k] = np.outer(np.clip(cor0[k].max(1) * 1.3, .5, 1), (.95, .7, .27))
        if c.get('fita'): k = (pts[:, 1] > c['fita'][0]) & (pts[:, 1] < c['fita'][1]) & (cor0[:, 0] > cor0[:, 1] * 1.8) & (cor0.max(1) > .15); cor[k] = np.outer(np.clip(cor0[k, 0] * 1.5, .35, .75), (1, .16, .15))
    marca = rosto & (claro > .6) & np.any([dentro(pts, p) for p in c['marca']], 0); cor[marca] = c['cor_marca']; print('olho', olho.sum(), 'marca', marca.sum(), 'pele', pele.round(2))
    if c.get('prata'):
        luz = cor.max(1); k = (pts[:, 1] > 1) & (cor[:, 1] > cor[:, 0] * .82) & (cor[:, 1] > cor[:, 2] * 1.08) & (luz > .17) & (luz < .7); cor[k] = np.outer(np.clip(luz[k] * 1.6, .4, .85), (1, 1, 1.04))
        k = (pts[:, 1] > .7) & (cor[:, 2] > cor[:, 1] * 1.08) & (cor[:, 2] > cor[:, 0] * .66) & (luz < .45); cor[k] = np.outer(np.maximum(luz[k], .2), (1, .74, .72))
    if c.get('careca'): pele = np.array(c['careca']); cor[pts[:, 1] > 1.17] = pele
    if c.get('pontinhos'): cor = sem_pontinhos(pts, cor)
    if foto: cor = copiar_rosto(pts, nor, cor, foto, c['desenho'], not c.get('pontinhos'))
    meio = v[f].mean(1); acima = meio[:, 1] > CORTE; onde_rabo = meio[rabo] + [0, *c['anda']] if c.get('rabo') else None
    if comprido:  # a mecha inteira vem junto: a cor da face é a maioria dos pontos dela, alisada nas vizinhas
        soma, n = np.bincount(fi, quem_e_cabelo(c)(pts, cor0), len(f)), np.bincount(fi, minlength=len(f)); unicos, volta = np.unique(v.round(6), axis=0, return_inverse=True); a, b = trimesh.Trimesh(unicos, volta.ravel()[f], process=False).face_adjacency.T
        for _ in range(12): soma, n = soma + .5 * (np.bincount(a, soma[b], len(f)) + np.bincount(b, soma[a], len(f))) / 3, n + .5 * (np.bincount(a, n[b], len(f)) + np.bincount(b, n[a], len(f))) / 3
        mecha = rabo if c.get('rabo') else soma > n * .5; acima = (acima & ((meio[:, 1] > 1.215) | (np.abs(meio[:, 0]) < .075))) | (mecha & (meio[:, 1] > .7))  # sem a alça da regata
    if c.get('gola'): acima &= ~((meio[:, 1] < 1.225) & (np.bincount(fi, np.ptp(cor0, 1), len(f)) < .16 * np.bincount(fi, minlength=len(f))))  # resto da gola preta e branca
    if c.get('fio'): n = np.maximum(np.bincount(fi, minlength=len(f)), 1); acima &= ~((meio[:, 1] < 1.28) & (np.bincount(fi, np.ptp(cor0, 1), len(f)) < .16 * n) & (np.bincount(fi, cor0.max(1), len(f)) > .45 * n))
    o.update_faces(acima); o.remove_unreferenced_vertices(); o.merge_vertices(merge_tex=True, merge_norm=True)
    partes = trimesh.graph.connected_components(o.face_adjacency, nodes=np.arange(len(o.faces))); o.update_faces(np.concatenate([p for p in partes if len(p) > (600 if c.get('rabo') else 150)])); o.remove_unreferenced_vertices()
    if c.get('furos'): o = tapar_furos(o, c['furos'])
    if c.get('careca'): o = alisar_careca(o)
    s = trimesh.Trimesh(*fast_simplification.simplify(np.asarray(o.vertices, np.float32), np.asarray(o.faces, np.int32), target_count=tri, agg=4)); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices()
    if c.get('fio') or c.get('careca'): s = desdobrar(s); s = desdobrar(s)  # as mechas finas dobram na redução e ficavam pretas
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(s.vertex_normals, np.float32)); op = xatlas.PackOptions(); op.resolution = LADO; op.padding = 3; op.bilinear = True; atlas.generate(pack_options=op); vm, nf, nuv = atlas[0]; P1, N1 = np.asarray(s.vertices)[vm], np.asarray(s.vertex_normals)[vm]
    if c.get('fio'): N1 = N1.copy(); da = np.zeros((len(P1), 3)); da[nf.ravel()] = np.repeat(np.cross(P1[nf[:, 1]] - P1[nf[:, 0]], P1[nf[:, 2]] - P1[nf[:, 0]]), 3, 0); ruim = (N1 * da).sum(1) < .1 * np.linalg.norm(da, axis=1); N1[ruim] = da[ruim] / np.maximum(np.linalg.norm(da[ruim], axis=1), 1e-12)[:, None]; print('normais refeitas', ruim.sum())
    tex, _ = assar(P1, N1, nf, nuv, LADO, pts, nor, cor)
    P1 = P1 + [0, *c.get('anda', (0, 0))]
    # a pele do corpo passa para o tom da classe: só nos triângulos de braço, mão e pescoço, sem mexer na manga
    membro = np.isin(O0, [k for k, n in enumerate(OSSOS) if n.startswith(('braco', 'antebraco', 'mao', 'dedo', 'polegar'))]); braco = (membro * W0).sum(1) > .5; perto = braco | ((P0[:, 1] > 1.1) & (np.hypot(P0[:, 0], P0[:, 2]) < .17)); mascara = Image.new('L', (LADO, LADO)); lapis = ImageDraw.Draw(mascara)
    for t in U0[I0[perto[I0].all(1)]] * LADO: lapis.polygon([tuple(k) for k in t], fill=255, outline=255)
    moreno = c['desenho'].get('moreno') if foto else None; mascara = mascara.filter(ImageFilter.MaxFilter(7)) if moreno else mascara  # na pele escura, a costura que ficasse clara aparecia
    carne = (np.asarray(mascara) > 0) & (velho[..., 0] > velho[..., 2] * 1.22); luz = velho.max(-1); velho = velho.copy(); velho[carne] = np.clip(np.outer((luz[carne] / np.median(luz[carne & (luz > .5)])) ** .7, pele * .95), 0, 1)
    if comprido:  # corpo de pele à mostra: braços, pernas, barriga e pescoço, sem a bota
        membros = Image.new('L', (LADO, LADO)); lapis = ImageDraw.Draw(membros)
        for t in U0[I0[(braco | ((P0[:, 1] > .12) & (P0[:, 1] < .5)))[I0].all(1)]] * LADO: lapis.polygon([tuple(k) for k in t], fill=255, outline=255)
        mascara = Image.new('L', (LADO, LADO)); lapis = ImageDraw.Draw(mascara)
        for t in U0[I0[P0[I0][:, :, 1].mean(1) > .12]] * LADO: lapis.polygon([tuple(k) for k in t], fill=255, outline=255)
        mascara = mascara.filter(ImageFilter.MaxFilter(7)) if moreno else mascara; antes = np.asarray(Image.open(f'modelos/{base}.webp').convert('RGB'), float) / 255; carne = (np.asarray(mascara) > 0) & (antes[..., 0] > antes[..., 1] * np.where((np.asarray(membros.filter(ImageFilter.MaxFilter(7))) > 0) & bool(moreno), 1.07, 1.18)) & (antes[..., 0] < antes[..., 1] * 1.55) & (luz > .45); velho = antes.copy(); velho[carne] = np.clip(np.outer((luz[carne] / np.median(luz[carne])) ** .7, pele * .97), 0, 1)
    # tira a cabeça antiga e junta as duas pinturas lado a lado
    meio = P0[I0].mean(1); fica = (meio[:, 1] < CORTE + .01) & ~((meio[:, 1] > 1.165) & (meio[:, 2] > .095));  # sem o queixo antigo
    if comprido: na_cabeca = (np.isin(O0, [OSSOS.index('cabeca'), OSSOS.index('rabo')]) * W0).sum(1) > .5; fica &= ~(na_cabeca[I0].any(1) & (meio[:, 1] > 1.09) & ((meio[:, 2] < -.05) | (np.abs(meio[:, 0]) > .1)))  # o cabelo antigo
    I = np.concatenate([I0[fica], nf.astype(int) + len(P0)]); usa, novo = np.unique(I, return_inverse=True); I = novo.reshape(-1, 3); junta = lambda a, b: np.concatenate([a, b])[usa]
    osso1 = np.zeros((len(P1), 4), int); osso1[:, 0] = OSSOS.index('cabeca'); peso1 = np.tile([1., 0, 0, 0], (len(P1), 1))
    if comprido:  # as pontas balançam com o osso do rabo de cavalo e seguem um pouco as costas
        g = passa(P1[:, 1], 1.32, 1.02)
        if c.get('rabo'): g = passa(P1[:, 1], 1.8, 1.2) * (cKDTree(onde_rabo).query(P1)[0] < .02)  # só o rabo balança
        osso1[:, 1:3] = OSSOS.index('rabo'), OSSOS.index('tronco'); peso1[:, :3] = np.stack([1 - g, g * .6, g * .4], 1); troca = g > .5; osso1[troca, 0], osso1[troca, 1] = OSSOS.index('rabo'), OSSOS.index('cabeca'); peso1[troca, 0], peso1[troca, 1] = (g * .6)[troca], (1 - g)[troca]
        so = ~quem_e_cabelo(c)(P1, tex[(nuv[:, 1] * LADO).astype(int).clip(0, LADO - 1), (nuv[:, 0] * LADO).astype(int).clip(0, LADO - 1)], *([1.35] if c.get('louro') else [])) & (P1[:, 2] > 0) & (np.abs(P1[:, 0]) < .15); osso1[so], peso1[so] = [OSSOS.index('cabeca'), 0, 0, 0], [1, 0, 0, 0]  # rosto e queixo
    indice = np.cumsum(fica) - 1
    P, N, U = junta(P0, P1), junta(N0, N1), junta(U0 * [.5, 1], nuv * [.5, 1] + [.5, 0]); assert len(P) < 65536 and np.isfinite(N).all()
    b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode(); roupa = {k: b64(indice[(r := np.frombuffer(base64.b64decode(x), '<u2').astype(int))[fica[r]]], '<u2') for k, x in d['roupa'].items()}
    Image.fromarray((np.concatenate([velho, tex], 1) * 255).astype('u1')).save(f'modelos/{nome}.webp', quality=88, method=6)
    json.dump({**d, **({'liso': True} if c.get('careca') else {}), 'roupa': roupa, 'pos': b64(P, '<f4'), 'nor': b64(N, '<f4'), 'uv': b64(U, '<f4'), 'idx': b64(I, '<u2'), 'osso': b64(junta(O0, osso1), 'u1'), 'peso': b64(junta(W0, peso1).round(3), '<f4')}, open(f'modelos/{nome}.json', 'w')); print(nome, len(I), 'triângulos', fica.sum(), 'do corpo', {k: len(base64.b64decode(x)) // 2 for k, x in roupa.items()})

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:4]), *sys.argv[4:5])
