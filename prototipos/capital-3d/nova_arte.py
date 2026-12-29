"""Põe um personagem novo no teste 3D a partir de uma imagem de corpo inteiro com fundo liso (verde, magenta ou azul).
Uso, nesta pasta: python nova_arte.py <chave> <imagem>   ex.: python nova_arte.py selene C:/imagens/selene.png"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Braço solto, em pontos da imagem original: contorno do braço, cotovelo e eixo para refazer o corpo que ele escondia.
BRACOS = {'thorek': {'contorno': [(435, 1028), (485, 1050), (525, 1075), (545, 1108), (590, 1120), (635, 1162), (642, 1190), (635, 1240), (610, 1285), (628, 1340), (640, 1348),
                                  (742, 1352), (815, 1435), (813, 1465), (692, 1668), (575, 1680), (100, 1680), (100, 1028)], 'cotovelo': (505, 1115), 'eixo': 1000, 'de': 645}}

RETRATO = {'selene': (1055, .325), 'paracelso': (1005, .335), 'flora': (1015, .36)}  # meio e meia largura do retrato, quando o padrão corta algo


def recorta(im):
    a = np.asarray(im.convert('RGB'), float); f = np.median(a[:20].reshape(-1, 3), 0); k = f > 128
    assert k.any() and not k.all(), f'O fundo precisa ser verde, magenta ou azul liso; veio {f}'
    d = lambda c: c[..., k].min(-1) - c[..., ~k].max(-1)
    al = np.clip(1 - (d(a) - 12) / (d(f) - 40), 0, 1)[..., None]; c = np.clip((a - (1 - al) * f) / np.maximum(al, .05), 0, 255)
    c -= np.maximum(d(c), 0)[..., None] * k; al[al < .06] = 0  # tira o reflexo do fundo na borda
    if k[2]:  # azul e rosa também aparecem nos frascos: só mexe perto do fundo de verdade
        fora = Image.fromarray(((d(a) > d(f) * (.75 if k[0] else .6)) * 255).astype('uint8')).resize((im.width // 2, im.height // 2), Image.NEAREST)
        if not k[0]: ImageDraw.floodfill(fora, (0, 0), 128); fora = fora.point(lambda v: 255 if v == 128 else 0)  # o azul dos frascos é igual ao fundo: vale só o ligado à borda
        fora = np.asarray(fora.filter(ImageFilter.MaxFilter(7)).resize(im.size, Image.NEAREST)) > 0; al[~fora] = 1; c[~fora] = a[~fora]
    return Image.fromarray(np.concatenate([c, al * 255], 2).clip(0, 255).astype('uint8'), 'RGBA')


def separa(im, b):
    mascara = Image.new('L', im.size); ImageDraw.Draw(mascara).polygon(b['contorno'], fill=255)
    a, m = np.array(im), np.asarray(mascara) > 0; braco = a.copy(); braco[~m] = 0; a[m] = 0
    ys, xs = np.nonzero(m); v = xs >= b['de']; ys, xs = ys[v], xs[v]; a[ys, xs] = np.asarray(im)[ys, 2 * b['eixo'] - xs]
    return Image.fromarray(a), Image.fromarray(braco)


def quadro(im, caixa):  # 512 x 512, pés na base; RGBa evita borda escura ao reduzir
    q = im.crop(caixa).convert('RGBa'); k = 500 / q.height; q = q.resize((round(q.width * k), 500), Image.LANCZOS).convert('RGBA')
    o = Image.new('RGBA', (512, 512)); o.alpha_composite(q, ((512 - q.width) // 2, 8)); return o


def uri(im):
    o = io.BytesIO(); im.save(o, 'WEBP', quality=88, method=4); return 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode()


def main(chave, caminho):
    im = recorta(Image.open(caminho)); x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox(); h = y1 - y0
    b = BRACOS.get(chave); cx = b['eixo'] if b else im.width // 2; w = min(max(cx - x0, x1 - cx), round(h * .512)); caixa = (cx - w, y0, cx + w, y1)
    novo = {}
    if b:
        corpo, braco = separa(im, b); novo = {chave: uri(quadro(corpo, caixa)), chave + '_braco': uri(quadro(braco, caixa))}; ex, ey = b['cotovelo']
        print('cotovelo no quadro: [%.3f, %.3f]' % ((ex - cx) / h * 500 / 512, 1 - (8 + (ey - y0) * 500 / h) / 512))
    else: novo[chave] = uri(quadro(im, caixa))
    rx, rl = RETRATO.get(chave, (cx, .3)); r = im.crop((rx - round(h * rl), y0, rx + round(h * rl), y0 + h // 2)).convert('RGBa'); r.thumbnail((240, 240), Image.LANCZOS); novo['rosto_' + chave] = uri(r.convert('RGBA'))
    t = open('sprites.js', encoding='utf-8').read(); i, j = t.index('{'), t.rindex('}') + 1; todos = {**json.loads(t[i:j]), **novo}
    os.makedirs('arte', exist_ok=True); im.thumbnail((1254, 1254), Image.LANCZOS); im.save(f'arte/{chave}.png')
    with open('sprites.js', 'w', encoding='utf-8', newline='\n') as f: f.write(t[:i] + json.dumps(todos, indent=1) + t[j:])
    print(chave, 'pronto:', len(novo), 'imagens')


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(*sys.argv[1:])
