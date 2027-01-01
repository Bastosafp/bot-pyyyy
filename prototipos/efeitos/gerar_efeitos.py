"""Folhas de efeito das habilidades (3x4 quadros de 256 px). Uso: python gerar_efeitos.py <pasta> [nome ...]"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

N, Q = 512, 256  # desenha no dobro e reduz
Y, X = np.mgrid[-1:1:N * 1j, -1:1:N * 1j]
R, A = np.hypot(X, Y), np.arctan2(Y, X)
_rng = np.random.default_rng(7)
_base = sum(nd.zoom(np.pad(_rng.random((k, k)), 2, mode='wrap'), 512 / k, order=3, mode='grid-wrap', grid_mode=True)[int(1024 / k):int(1024 / k) + 512, int(1024 / k):int(1024 / k) + 512] * w
            for k, w in ((4, .5), (8, .28), (16, .15), (32, .07)))
_base = (_base - _base.min()) / (_base.max() - _base.min())

def ruido(x, y): return nd.map_coordinates(_base, [(y * 256) % 512, (x * 256) % 512], order=1, mode='wrap')
def passo(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cor(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def surge(t, a, b, c, d): return float(passo(a, b, t) * (1 - passo(c, d, t)))  # aparece de a a b, some de c a d

class Tela:
    def __init__(s): s.rgb, s.a = np.zeros((N, N, 3)), np.zeros((N, N))
    def por(s, m, c):
        m = np.clip(m, 0, 1); s.rgb = s.rgb * (1 - m[..., None]) + np.asarray(c) * m[..., None]; s.a = s.a * (1 - m) + m
    def luz(s, i, h):
        i = np.clip(i, 0, 1); s.rgb = s.rgb + cor(h) * i[..., None]; s.a = np.maximum(s.a, np.minimum(1, s.a + i * .85))
    def chama(s, v, tons, forca=1):  # v 0..1: borda escura -> cor -> miolo claro
        p = np.linspace(.16, .85, len(tons)); c = np.stack([np.interp(v, p, [cor(t)[k] for t in tons]) for k in range(3)], -1)
        s.por(passo(.10, .26, v) * forca, c)
    def brilho(s, h, raio=12, forca=.7):
        g = nd.gaussian_filter(s.a, raio) * forca * (1 - s.a); s.rgb += cor(h) * g[..., None]; s.a = np.maximum(s.a, np.minimum(1, s.a + g * .8))
    def figura(s, f, x, y, esc=1, gira=0, forca=1, corte=None):
        c, a = f; lado = max(4, int(256 * esc)); im = Image.fromarray(np.uint8(np.dstack([c, a]).clip(0, 1) * 255)).resize((lado, lado), Image.LANCZOS).rotate(gira, Image.BICUBIC, expand=True)
        g = Image.new('RGBA', (N, N)); g.paste(im, (int((x + 1) * N / 2 - im.width / 2), int((y + 1) * N / 2 - im.height / 2))); g = np.asarray(g) / 255
        m = g[..., 3] * forca; s.por(m if corte is None else m * corte, g[..., :3])
    def quadro(s):
        borda = passo(1, .86, np.maximum(abs(X), abs(Y))); a = s.a * borda
        cru = np.where(s.a[..., None] > 1e-3, s.rgb / np.maximum(s.a, 1e-3)[..., None], 0).clip(0, 1)
        p = np.dstack([cru * a[..., None], a]).reshape(Q, 2, Q, 2, 4).mean((1, 3)); al = p[..., 3:]
        return Image.fromarray(np.uint8(np.dstack([np.where(al > 1e-3, p[..., :3] / np.maximum(al, 1e-3), 0).clip(0, 1), al]) * 255))

def volume(desenho, claro, meio, escuro, fundo=22, contorno='120c14'):  # figura 256 px: silhueta -> relevo com luz de cima
    g = Image.new('L', (512, 512)); desenho(ImageDraw.Draw(g)); m = np.asarray(g.resize((256, 256), Image.LANCZOS)) / 255
    d = nd.distance_transform_edt(m > .5); h = nd.gaussian_filter(np.sqrt(1 - (1 - np.minimum(d / fundo, 1)) ** 2) * fundo, 1.6)
    gy, gx = np.gradient(h); n = np.sqrt(gx * gx + gy * gy + 1); l = np.clip((.45 * gx + .75 * gy + .55) / n * 1.05, 0, 1) + (_base[:256, :256] - .5) * .22
    c = np.stack([np.interp(l, [.05, .5, .95], [cor(escuro)[k], cor(meio)[k], cor(claro)[k]]) for k in range(3)], -1)
    fio = nd.gaussian_filter((nd.binary_dilation(m > .5, iterations=3)).astype(float), .7); a = np.maximum(m, fio)
    return cor(contorno) * (1 - m[..., None]) + c * m[..., None], a

OSSO = ('fffbe8', 'd9c9a0', '6a5638')
def _osso(d): d.line((130, 256, 382, 256), fill=255, width=46); [d.ellipse((x - 38, y - 38, x + 38, y + 38), fill=255) for x in (112, 400) for y in (226, 286)]
def _caco(d): d.polygon([(150, 300), (230, 190), (380, 230), (330, 300), (250, 330)], fill=255)
def _cranio(d):
    d.ellipse((96, 60, 416, 350), fill=255); d.rounded_rectangle((160, 270, 352, 440), 36, fill=255); d.polygon([(108, 250), (150, 360), (362, 360), (404, 250)], fill=255)
    for l in (-1, 1):  # órbitas caídas para o meio, com cara de bravo
        d.ellipse((256 + l * 70 - 46, 216, 256 + l * 70 + 46, 310), fill=0); d.polygon([(256 + l * 18, 262), (256 + l * 124, 196), (256 + l * 126, 250), (256 + l * 60, 300)], fill=0)
        d.polygon([(256 + l * 150, 330), (256 + l * 100, 336), (256 + l * 112, 372)], fill=0)
    d.line([(300, 62), (282, 104), (306, 132), (290, 168)], fill=0, width=8)
    d.polygon([(256, 296), (232, 348), (280, 348)], fill=0)
    for x in range(192, 332, 32): d.line((x, 382, x, 440), fill=0, width=9)
    d.line((176, 384, 336, 384), fill=0, width=8)
def _costela(d):
    p = [(256 + 190 * np.cos(t) , 250 - 120 * np.sin(t) + 60 * (t / 3.0)) for t in np.linspace(.1, 2.9, 40)]
    for i, (x, y) in enumerate(p): r = 30 - 17 * i / 39; d.ellipse((x - r, y - r, x + r, y + r), fill=255)
def _presa(d): d.polygon([(256 + l * (62 * (1 - u) ** .7) + 46 * np.sin(u * 2.6) - 20, 50 + 410 * u) for l, us in ((-1, np.linspace(0, 1, 24)), (1, np.linspace(1, 0, 24))) for u in us], fill=255)
def _escudo(d, k=0): d.polygon([(256, 40 + k), (330, 80 + k), (436 - k, 92 + k * .7), (424 - k, 270), (360 - k * .6, 390 - k * .6), (256, 474 - k * 1.3), (152 + k * .6, 390 - k * .6), (88 + k, 270), (76 + k, 92 + k * .7), (182, 80 + k)], fill=255)
def _cruz(d): d.polygon([(256, 120), (284, 200), (360, 226), (284, 252), (256, 380), (228, 252), (152, 226), (228, 200)], fill=255)
def _nota(d, dupla):
    for x in ((150, 330) if dupla else (220,)): d.ellipse((x - 58, 340, x + 50, 424), fill=255); d.rectangle((x + 26, 130, x + 50, 384), fill=255)
    if dupla: d.polygon([(176, 100), (380, 70), (380, 140), (176, 170)], fill=255)
    else: d.polygon([(246, 120), (360, 220), (340, 300), (320, 230), (246, 200)], fill=255)
def _pena(d): d.polygon([(256, 60), (320, 160), (310, 310), (262, 440), (250, 440), (206, 300), (204, 160)], fill=255)

FIG = {}
def fig(n):
    if n not in FIG:
        ouro, oliva = ('fffbd0', 'f5b92e', '7a4308'), ('f6ffd8', '9be36a', '1e6b4a')
        FIG[n] = {'osso': lambda: volume(_osso, *OSSO), 'caco': lambda: volume(_caco, *OSSO), 'cranio': lambda: volume(_cranio, *OSSO, 44), 'costela': lambda: volume(_costela, *OSSO, 12),
                  'presa': lambda: volume(_presa, 'ffffff', 'efe4d6', '8d5a52', 24), 'aro': lambda: volume(_escudo, *ouro, 14, '3a1f04'), 'chapa': lambda: volume(lambda d: _escudo(d, 34), 'fff3b0', 'd98f1c', '6b3a08', 60, '4a2a06'),
                  'cruz': lambda: volume(_cruz, 'ffffff', 'ffe99a', 'c47c12', 16, '6b3a08'), 'nota': lambda: volume(lambda d: _nota(d, 0), *oliva, 14, '0d3324'), 'notas': lambda: volume(lambda d: _nota(d, 1), 'fffbd0', 'ffd257', 'a8641a', 14, '4a2a06'),
                  'pena': lambda: volume(_pena, 'ffffff', 'fff0c2', 'd3a24e', 18, 'a8782a')}[n]()
    return FIG[n]

def sorte(k): return np.random.default_rng(k)
def fumaca(t, sobe=1.2, esc=1.4, s=0): return ruido(X * esc + s + .25 * ruido(X * 2 + s, Y * 2 + t), Y * esc + t * sobe + s)
def anel(r, larg, achata=.32, cy=.62): return np.exp(-((np.hypot(X, (Y - cy) / achata) - r) / larg) ** 2)
def faiscas(c, t, k, n, h, f):  # f(i, rng, t) -> x, y, raio, brilho
    g, i = sorte(k), np.zeros((N, N))
    for j in range(n):
        x, y, r, b = f(j, g, t)
        if b > 0: i += b * np.exp(-((X - x) ** 2 + (Y - y) ** 2) / r ** 2)
    c.luz(np.clip(i, 0, 1), h); c.luz(np.clip(i * 1.4 - .6, 0, 1), 'ffffff')
def raios(n, gira=0, fino=14): return np.abs(np.cos(A * n / 2 + gira)) ** fino

def toque_vampirico(t):
    c = Tela(); k = passo(.12, .3, t); f = surge(t, .0, .1, .42, .58)
    giro = A * 2 + 5 * np.log(R + .12) + t * 11 + 1.2 * ruido(X * 1.5, Y * 1.5 + t); v = (.5 + .5 * np.cos(giro)) ** 2 * passo(.95, .45, R) * passo(.03, .2, R)
    c.chama(v * (.55 + .8 * fumaca(t)) * surge(t, .22, .42, .68, 1), ('2a0008', '8a0018', 'e0182c', 'ff7a6a', 'fff0e0'))
    pulso = surge(t, .3, .5, .75, .95); c.luz(np.exp(-(R / (.16 + .1 * np.sin(t * 25) ** 2)) ** 2) * pulso, 'ff2038'); c.luz(np.exp(-(R / .08) ** 2) * pulso, 'ffd8c8')
    if f > .02:
        pr, pa = fig('presa')
        for l in (-1, 1): q = (pr[:, ::l], pa[:, ::l]); c.figura(q, -l * .27, -.62 + .42 * k, .95, 0, f); c.figura((q[0][::-1], q[1][::-1]), -l * .17, .66 - .42 * k, .6, 0, f)
    def gota(j, g, t): a, d, r = g.uniform(0, 6.28), g.uniform(.5, .95), g.uniform(.018, .04); u = np.clip((t - .3 - j * .012) / .55, 0, 1); return np.cos(a + u * 3) * d * (1 - u), np.sin(a + u * 3) * d * (1 - u), r, float(0 < u < 1)
    faiscas(c, t, 3, 26, 'ff2a3c', gota); c.brilho('c00020', 14); return c

def praga_necrotica(t):
    c = Tela(); s = surge(t, 0, .3, .7, 1)
    alt = passo(.95, .1, np.hypot(X / (.85 + .4 * t), (Y - .2 + .25 * t) / 1.0)); v = alt * (.3 + 1.05 * fumaca(t, 1.0, 1.5))
    c.chama(v * s * 1.05, ('0c1a08', '24480e', '4f8a14', 'a4d62a', 'f0ffa8'), .94)
    k = surge(t, .22, .42, .62, .9)
    if k > .02: c.figura(fig('cranio'), 0, .02 - .3 * t, .95 + .5 * t, 0, k * .8, passo(.2, .5, fumaca(t, .9, 2.2, 3) + .5 * k)); [c.luz(np.exp(-((X - x * (1 + .5 * t)) ** 2 + (Y + .02 + .29 * t) ** 2) / .007) * k, 'c8ff3a') for x in (-.125, .125)]
    g = sorte(5)
    for j in range(16):
        x, a, r = g.uniform(-.7, .7), g.uniform(0, .5), g.uniform(.035, .085); u = (t - a) / .5
        if 0 < u < 1:
            d = np.hypot(X - x - .05 * np.sin(u * 9 + j), Y - .62 + u * 1.0); p = r * (.5 + .7 * u); c.por(passo(p, p - .012, d) * .5, cor('7fc21e')); c.luz(np.exp(-((d - p) / .01) ** 2) * .9, 'd8ff6a'); c.luz(np.exp(-((X - x - .05 * np.sin(u * 9 + j) + p * .35) ** 2 + (Y - .62 + u + p * .35) ** 2) / (p * .25) ** 2), 'ffffff')
    c.brilho('6ab01a', 14, .55); return c

def explosao_cadaver(t):
    c = Tela(); u = np.clip((t - .12) / .88, 0, 1); r = 1.25 * u ** .4
    if t < .2: c.figura(fig('cranio'), 0, .15, .85 + 1.2 * t, np.sin(t * 90) * 8, 1); c.luz(np.exp(-(R / (.2 + 2 * t)) ** 2) * t * 5, 'd8a0ff')
    else:
        c.luz(anel(r * .95, .035 + .03 * u) * (1 - u) * 1.3, 'c060ff')
        n = ruido(np.cos(A) * .9 + R * .8 - u, np.sin(A) * .9 + R * .5); corpo = passo(r * 1.05, r * .35, R + .5 * (n - .5)) * passo(u * 1.25 - .7, u * 1.1 - .2, R + .4 * n)
        c.chama(corpo * (.5 + .9 * n) * (1.25 - .75 * u) * (1 - passo(.75, 1, t)), ('16061f', '4a0f78', '8f2ad6', '7dff5a', 'fbffe0'))
        c.luz(raios(14, .4, 30) * passo(r * 1.1, 0, R) * surge(t, .12, .2, .28, .5), 'b8ff8a')
        g = sorte(11)
        for j in range(15):
            a, d, e = g.uniform(0, 6.28), g.uniform(.55, 1.0), g.uniform(.3, .58); w = u ** .55; f = ('osso', 'caco', 'costela')[j % 3]
            c.figura(fig(f), np.cos(a) * d * w, np.sin(a) * d * w * .9 + .45 * u * u, e, np.degrees(a) + u * 500 * (1 if j % 2 else -1), 1 - passo(.78, 1, t))
        c.figura(fig('cranio'), .1 * u, -.75 * u ** .6 + .55 * u * u, .62, u * 260, 1 - passo(.78, 1, t))
    c.luz(np.exp(-(R / .5) ** 2) * surge(t, .1, .18, .2, .38), 'f0ffd0'); c.brilho('8a30e0', 13, .6); return c

def runa(c, r, gira, forca, h, claro, achata=1, cy=0):
    d = np.hypot(X, (Y - cy) / achata); a = np.arctan2((Y - cy) / achata, X) + gira; fio = lambda q, w=.011: np.exp(-((d - q) / w) ** 2)
    m = fio(r, .015) + fio(r * .8) + fio(r * .5, .009)
    m = m + ((np.abs(np.sin(a * 9)) > .55) & (np.abs(np.sin(a * 23 + 1)) > .35) & (d > r * .84) & (d < r * .95)) * .9
    for k in range(3):  # três triângulos girados
        b = (a + k * 2.094 / 3) % 2.0944 - 1.0472; m = m + np.exp(-((d * np.cos(b) - r * .4) / .009) ** 2) * (d < r * .8)
    m = nd.gaussian_filter(np.clip(m, 0, 1), 1); c.luz(m * forca, h); c.luz(np.clip(m * 1.5 - .7, 0, 1) * forca, claro)

def maldicao_decadencia(t):
    c = Tela(); s = surge(t, 0, .22, .72, 1)
    c.chama(passo(1, .2, np.hypot(X / .9, Y / .95)) * (.1 + .95 * fumaca(t, -.9, 1.3, 2)) * s, ('0a0414', '220a3c', '4a1a7a', '7a34b8'), .8)
    runa(c, .3 + .55 * passo(0, .3, t), t * 1.6, s, 'a040ff', 'f0d0ff')
    k = surge(t, .15, .38, .6, .95); some = passo(t * 2.6 - 1.55, t * 2.6 - 1.25, 1.1 * fumaca(0, 0, 2.4, 6) - .35 * Y + .1)
    if k > .02:
        c.figura(fig('cranio'), 0, -.02 + .06 * t, 1.75, 0, min(1, k * 1.3), some); olho = [np.exp(-((X - x) ** 2 + (Y - .005 - .06 * t) ** 2) / .009) for x in (-.232, .232)]
        [c.luz(o * k, '9cff30') or c.luz(np.clip(o * 1.6 - .9, 0, 1) * k, 'ffffff') for o in olho]
        c.luz(nd.gaussian_filter(np.abs(np.gradient(some, axis=0)) + np.abs(np.gradient(some, axis=1)), 2) * 4 * k * passo(.7, .5, R), '9cff30')
    def cai(j, g, t): x, a, v, r = g.uniform(-.7, .7), g.uniform(.1, .6), g.uniform(.8, 1.4), g.uniform(.012, .026); u = t - a; return x, -.4 + v * u + u * u, r, float(0 < u < .5) * (1 - u * 2)
    faiscas(c, t, 9, 34, '8aff30', cai); c.brilho('7a20d0', 14, .6); return c

def armadura_ossos(t):
    c = Tela(); s = 1 - passo(.8, 1, t); fecha = passo(.15, .48, t)
    c.luz(anel(.62, .03, .3, .72) * surge(t, 0, .2, .75, 1), 'd8c8ff'); c.luz(anel(.62 * (1 + max(0, t - .5)), .1, .3, .72) * surge(t, .1, .5, .6, .95) * .6, '9a7aff')
    for j, y in enumerate((-.30, -.05, .20, .43)):
        e, ab = 1.15 - .1 * abs(j - 1), (1 - fecha) * (.55 + .12 * j); f = float(passo(.05 + .04 * j, .22 + .05 * j, t)) * s
        if f < .02: continue
        fc, fa = fig('costela'); c.figura((fc, fa), .24 + ab, y - .3 * (1 - fecha), e * .82, -18 * (1 - fecha), f); c.figura((fc[:, ::-1], fa[:, ::-1]), -.24 - ab, y - .3 * (1 - fecha), e * .82, 18 * (1 - fecha), f)
    if t > .3: k = float(passo(.3, .5, t)) * s; [c.figura(fig('osso'), 0, y, .34, 90, k) for y in (-.32, -.1, .12, .34)]
    for j in range(8):  # ossos em volta, que entram no fecho
        a = j * .785 + t * 5; d = .98 - .25 * fecha; f = surge(t, 0, .12, .42, .6)
        if f > .02: c.figura(fig('osso'), np.cos(a) * d * .9, np.sin(a) * d * .8, .34, -np.degrees(a) * 2, f)
    c.luz((np.exp(-((R - .3 - 1.3 * max(0, t - .46)) / .05) ** 2) + .5 * np.exp(-(R / .5) ** 2)) * surge(t, .44, .52, .56, .8), 'e8dcff'); c.brilho('8a6aff', 13, .55); return c

def brilho_dourado_escudo(t):
    c = Tela(); s = surge(t, .02, .2, .78, 1); e = 1.35 + .55 * float(passo(0, .28, t)) - .12 * surge(t, .2, .3, .3, .45)
    c.luz(raios(12, t * 1.2, 9) * passo(1, .3, R) * surge(t, .2, .42, .7, 1) * .75, 'ffb020'); c.luz(raios(20, -t, 26) * passo(1, .2, R) * surge(t, .25, .45, .65, .95), 'fff0a0')
    if s > .01:
        c.figura(fig('aro'), 0, 0, e, 0, s); c.figura(fig('chapa'), 0, 0, e, 0, s); c.figura(fig('cruz'), 0, -.02, e * .82, 0, s)
        faixa = np.exp(-((X + Y * .45 + 1.25 - 2.9 * passo(.3, .72, t)) / .11) ** 2) * (R < .8); c.luz(faixa * np.clip(c.a, 0, 1) * (np.abs(X) < e * .37) * (np.abs(Y) < e * .47), 'fffbe0')
    c.luz(np.exp(-((R - .35 - 1.0 * max(0, t - .22)) / .035) ** 2) * surge(t, .2, .28, .4, .7), 'ffe68a')
    def poe(j, g, t): a, d, f, r = g.uniform(0, 6.28), g.uniform(.45, .9), g.uniform(0, .5), g.uniform(.014, .03); u = t - .2 - f; return np.cos(a) * d, np.sin(a) * d - u * .5, r, float(0 < u < .4) * np.sin(max(0, u) / .4 * 3.14)
    faiscas(c, t, 21, 30, 'ffc840', poe); c.brilho('ff9a10', 15, .55); return c

def pilar_luz_sagrada(t):
    c = Tela(); s = surge(t, .12, .3, .7, 1); larg = .1 + .26 * float(passo(.1, .38, t)) - .2 * float(passo(.72, 1, t)); topo = passo(-1.2 + 2.2 * t * 2.2, -1.4 + 2.2 * t * 2.2, Y) * passo(-.98, -.5, Y)
    base = passo(.80, .62, Y + .25 * (X / max(larg, .05)) ** 2 * .3); f = .75 + .5 * ruido(X * 3, Y * .5 + t * 2.5)
    c.luz(np.exp(-(X / (larg * 1.5)) ** 2) * f * s * base * topo * .75, 'ffb838'); c.luz(np.exp(-(X / (larg * .75)) ** 4) * f * s * base * topo * .9, 'ffe28a'); c.luz(np.exp(-(X / (larg * .34)) ** 2) * s * base * topo, 'ffffff')
    runa(c, .35 + .5 * float(passo(0, .3, t)), t * 1.5, surge(t, 0, .15, .75, 1), 'ffb830', 'fffbe0', .3, .66)
    for k in range(3): u = (t * 2.2 + k / 3) % 1; c.luz(anel(.5 - .12 * u, .022, .28, .62 - 1.2 * u) * s * np.sin(u * 3.14) * .9, 'ffe08a')
    q = surge(t, .3, .45, .7, .92)
    if q > .02: c.figura(fig('cruz'), 0, -.42 - .12 * t, .85, 0, q)
    g = sorte(4)
    for j in range(7):
        x, a, v = g.uniform(-.75, .75), g.uniform(.1, .4), g.uniform(.9, 1.4); u = t - a; q = surge(u, 0, .1, .4, .55)
        if q > .02: c.figura(fig('pena'), x + .1 * np.sin(u * 9 + j), -.75 + v * u, .26, 35 * np.sin(u * 9 + j) + j * 40, q)
    def poe(j, g, t): x, a, r = g.uniform(-.65, .65), g.uniform(0, .6), g.uniform(.012, .028); u = t - a; return x, .7 - 1.8 * u, r, float(0 < u < .4) * np.sin(max(0, u) / .4 * 3.14)
    faiscas(c, t, 8, 34, 'ffd870', poe); c.brilho('ff9a20', 14, .5); return c

def melodia_restauradora(t):
    c = Tela(); s = surge(t, 0, .2, .75, 1); corre = passo(-1.1 + 2.6 * t, -1.35 + 2.6 * t, X)
    eixo = .22 * np.sin(X * 3.6 + t * 5); abre = .055 + .02 * np.sin(X * 5 - t * 6)
    for k in range(-2, 3):
        m = np.exp(-((Y - eixo - k * abre) / .0085) ** 2) * corre * passo(.98, .7, abs(X)) * s; c.luz(m, '4ade80' if k % 2 else 'ffd257'); c.luz(m * .6, 'ffffff')
    for k in (0, 1):  # duas fitas de luz subindo em espiral
        u = Y * 5 + t * 9 + k * 3.14; m = np.exp(-((X - .58 * np.sin(u)) / (.028 + .03 * (.5 + .5 * np.cos(u)))) ** 2) * passo(.85, .5, abs(Y)) * (.3 + .7 * (.5 + .5 * np.cos(u))) * s
        c.luz(m * .85, '34d399' if k else 'a3e635'); c.luz(np.clip(m * 1.5 - .8, 0, 1), 'ffffff')
    c.luz(anel(.45 + .35 * ((t * 1.8) % 1), .03, .3, .72) * s * (1 - (t * 1.8) % 1), '86efac')
    g = sorte(14)
    for j in range(9):
        x, y, a, e = -.75 + j * .185, g.uniform(.0, .5), j * .055, g.uniform(.34, .5); u = t - a; q = surge(u, .02, .14, .42, .6)
        if q > .02: c.figura(fig('notas' if j % 3 == 1 else 'nota'), x + .07 * np.sin(u * 10 + j), y - 1.05 * u, e, 16 * np.sin(u * 9 + j), q)
    def poe(j, g, t): x, y, a, r = g.uniform(-.8, .8), g.uniform(-.2, .75), g.uniform(0, .6), g.uniform(.012, .028); u = t - a; return x, y - .8 * u, r, float(0 < u < .4) * np.sin(max(0, u) / .4 * 3.14)
    faiscas(c, t, 31, 32, '86ffb0', poe); c.brilho('22c55e', 13, .5); return c

TODOS = [toque_vampirico, praga_necrotica, explosao_cadaver, maldicao_decadencia, armadura_ossos, brilho_dourado_escudo, pilar_luz_sagrada, melodia_restauradora]
def folha(k, pasta):
    f = TODOS[k]; o = Image.new('RGBA', (Q * 3, Q * 4))
    for i in range(12): o.paste(f((i + .6) / 12).quadro(), (Q * (i % 3), Q * (i // 3)))
    p = Path(pasta) / f'{f.__name__}.webp'; o.save(p, quality=70, alpha_quality=75, method=6); return p.name, p.stat().st_size // 1024

if __name__ == '__main__':
    Path(sys.argv[1]).mkdir(parents=True, exist_ok=True)
    quais = [i for i, f in enumerate(TODOS) if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]]
    with ProcessPoolExecutor(3) as ex: [print(*r, 'KB') for r in ex.map(folha, quais, [sys.argv[1]] * len(quais))]
