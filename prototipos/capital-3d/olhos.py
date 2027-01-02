"""Diz ao jogo onde ficam os olhos do monstro sem ossos, para ele piscar e fazer cara de dor.
Uso: python olhos.py [nome...]  (sem nome: todos). preparar_modelo.py já chama no fim.
Grava em modelos/<nome>.json a lista olhos: [centro x, centro y, raio x, raio y, r, g, b da pálpebra (cor da pele em volta)]."""
import base64, json, os, sys
import numpy as np, trimesh
from PIL import Image

OLHOS = {  # medidos de frente, no modelo de altura 1: [esquerda, direita, embaixo, em cima] de cada olho
    'mob_pequeno_slime': ((-.23, -.05, .445, .67), (.115, .285, .32, .55)),
    'mob_slime_verde': ((-.385, -.18, .295, .54), (.05, .26, .31, .54)),
    'mob_slime_terra': ((-.295, -.06, .345, .595), (.135, .385, .275, .525)),
    'mob_slime_escuridao': ((-.225, -.04, .335, .52), (.17, .35, .255, .45)),
    'mob_slime_azul': ((-.33, -.145, .325, .565), (.035, .285, .295, .51)),
    'mob_slime_brilhante': ((-.325, -.1, .4, .64), (.085, .295, .335, .57)),
    'mob_slime_venenoso': ((-.29, -.095, .4, .58), (.18, .345, .31, .465)),
    'mob_slime_eletrico': ((-.285, -.095, .33, .54), (.035, .25, .325, .505)),
    'mob_slime_magma': ((-.24, -.07, .38, .58), (.13, .305, .31, .49)),
    'mob_rei_slime': ((-.225, -.09, .51, .645), (.065, .205, .51, .645))}

def aplicar(nome):
    if not OLHOS.get(nome): return
    pasta = 'modelos' if os.path.exists(f'modelos/{nome}.json') else '../../static/capital3d/modelos'  # os mais antigos só existem na pasta do jogo
    d = json.load(open(f'{pasta}/{nome}.json')); g = lambda k, t, c: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, c)
    v, uv, f = g('pos', '<f4', 3), g('uv', '<f4', 2), g('idx', '<u2', 3).astype(int); img = np.asarray(Image.open(f'{pasta}/{nome}.webp').convert('RGB'), float) / 255; L = len(img)
    m = trimesh.Trimesh(v, f, process=False); p, i = trimesh.sample.sample_surface(m, 400000, seed=1); k = (p[:, 2] > 0) & (m.face_normals[i][:, 2] > .2); p, i = p[k], i[k]
    q = (uv[f[i]] * trimesh.triangles.points_to_barycentric(m.triangles[i], p)[..., None]).sum(1); cor = img[np.clip((q[:, 1] * L).astype(int), 0, L - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; d['olhos'] = []
    for a, b, c, e in OLHOS[nome]:
        cx, cy, rx, ry = (a + b) / 2, (c + e) / 2, (b - a) / 2, (e - c) / 2; r = np.hypot((p[:, 0] - cx) / rx, (p[:, 1] - cy) / ry); pele = cor[(r > 1.15) & (r < 1.55)]; claro = pele.sum(1); pele = np.median(pele[(claro > np.quantile(claro, .35)) & (claro < np.quantile(claro, .85))], 0)
        d['olhos'].append([round(float(x), 4) for x in (cx, cy, rx, ry, *pele)])
    json.dump(d, open(f'{pasta}/{nome}.json', 'w')); print(nome, d['olhos'])

if __name__ == '__main__':
    for n in sys.argv[1:] or OLHOS: aplicar(n)
