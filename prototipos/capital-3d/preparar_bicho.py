# Monstro de quatro patas: python preparar_bicho.py modelo.glb mob_lobo_magro [triângulos] [lado da pintura]
# Alinha o corpo pelas patas, reduz, pinta e prende aos ossos que bicho.js move. Altura 2, olhando para +z, E = esquerda dele (+x).
import sys, json, hashlib, numpy as np, trimesh
import preparar_modelo as pm
from preparar_modelo import passa

# juntas de um lado só (o outro é espelhado); f = pata da frente, t = de trás; rabo = raiz, meio e ponta como vieram no modelo
LOBO = {'meio': {'corpo': (0, 1.12, -.5), 'peito': (0, 1.15, .05), 'pescoco': (0, 1.28, .38), 'cabeca': (0, 1.5, .55)},
        'f': [(.26, 1.12, .4), (.26, .76, .32), (.27, .27, .4), (.29, 0, .5)], 't': [(.27, 1.1, -.55), (.3, .7, -.47), (.3, .41, -.79), (.3, 0, -.7)],
        'grosso': {'f': (.17, .34), 't': (.17, .42)}}
BICHOS = {'mob_lobo_magro': {**LOBO, 'rabo': [(0, 1.22, -.78), (.2, 1.02, -1.08), (.6, 1.18, -1.08)]},
          'mob_lobo_alfa': {**LOBO, 'rabo': [(0, 1.2, -.8), (.08, .95, -1.08), (.42, .72, -1.3)], 'grosso': {'f': (.2, .38), 't': (.2, .44)},
                            'f': [(.29, 1.1, .4), (.29, .72, .3), (.29, .27, .38), (.3, 0, .5)], 't': [(.3, 1.07, -.58), (.32, .68, -.5), (.32, .4, -.82), (.32, 0, -.7)]}}
OSSOS = ['corpo', 'peito', 'pescoco', 'cabeca', 'rabo', 'rabo2'] + [p + n + s for s in 'ED' for p in 'ft' for n in '123']

def endireitar(v):
    """A linha do meio das patas de trás ao meio das da frente vira +z; base em 0, altura 1."""
    v = v - [0, v[:, 1].min(), 0]; h = np.ptp(v[:, 1]); p = v[v[:, 1] < h * .05][:, [0, 2]]; fr = p[:, 1] > (p[:, 1].min() + p[:, 1].max()) / 2
    meio = lambda q: ((q[:, 0].min() + q[:, 0].max()) / 2, np.median(q[:, 1])); (ax, az), (bx, bz) = meio(p[~fr]), meio(p[fr]); g = np.arctan2(bx - ax, bz - az); c, s = np.cos(g), np.sin(g)
    v = v - [(ax + bx) / 2, 0, (az + bz) / 2]; return np.stack([v[:, 0] * c - v[:, 2] * s, v[:, 1], v[:, 0] * s + v[:, 2] * c], 1) / h

def pesos(v, arestas, cor, j):
    W = np.zeros((len(v), len(OSSOS))); i = OSSOS.index; y, z = v[:, 1], v[:, 2]; resto = np.ones(len(v))
    def dobra(e, a, b, c, larg):  # passagem de um osso para o outro na bissetriz da junta b
        u = lambda p, q: (q - p) / np.linalg.norm(q - p); n = u(a, b) + u(b, c); return passa((e - b) @ (n / np.linalg.norm(n)), -larg, larg)
    for s, l in (('E', 1), ('D', -1)):
        e = v * [l, 1, 1]
        for p, lado in (('f', z > -.12), ('t', z <= -.12)):
            a, b, c, d = map(np.array, j[p]); ys = [d[1], c[1], b[1], a[1]]; eixo = [np.interp(y, ys, [q[k] for q in (d, c, b, a)]) for k in (0, 2)]; fino, largo = j['grosso'][p]
            r = np.interp(y, [.35, 1.1], [fino, largo]); perto = passa(np.hypot(e[:, 0] - eixo[0], z - eixo[1]), r * 1.25, r * .85); perna = np.where(y < .52, 1., perto * passa(y, 1.22, .78)) * lado * (e[:, 0] > .02)
            k1, k2 = dobra(e, a, b, c, .09), dobra(e, b, c, d, .06); W[:, i(p + '1' + s)] = perna * (1 - k1); W[:, i(p + '2' + s)] = perna * k1 * (1 - k2); W[:, i(p + '3' + s)] = perna * k1 * k2; resto -= perna
    r0, r1, r2 = map(np.array, j['rabo']); ate = lambda a, b: (lambda t: (np.linalg.norm(v - a - np.clip(t, 0, 1)[:, None] * (b - a), axis=1), t))(((v - a) @ (b - a)) / ((b - a) @ (b - a)))
    (d1, t1), (d2, t2) = ate(r0, r1), ate(r1, r2); rabo = resto * passa(np.minimum(d1, d2), .3, .18) * np.where(d2 < d1, 1, passa(t1, -.05, .35)) * (z < r0[2] + .1); k = np.where(d2 < d1, passa(t2, -.1, .3), 0.)
    W[:, i('rabo')] = rabo * (1 - k); W[:, i('rabo2')] = rabo * k; resto -= rabo
    plano = lambda o, n, larg: passa((v - j['meio'][o]) @ np.array(n), -larg, larg); cabeca = plano('cabeca', (0, .35, .94), .09) * passa(y, 1.08, 1.24); pescoco = plano('pescoco', (0, .7, .7), .16) * (1 - cabeca); peito = passa(z, -.4, .2) * (1 - cabeca) * (1 - pescoco)
    for n, w in (('cabeca', cabeca), ('pescoco', pescoco), ('peito', peito), ('corpo', 1 - cabeca - pescoco - peito)): W[:, i(n)] = resto * w
    i0, i1 = np.concatenate([arestas, arestas[:, ::-1]]).T; g = np.bincount(i0, minlength=len(v))[:, None]; W = np.maximum(W, 0)
    for _ in range(5): soma = np.zeros_like(W); np.add.at(soma, i0, W[i1]); W = np.where(g > 0, W * .5 + soma / np.maximum(g, 1) * .5, W)
    ordem = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ordem, 1); w = (w / w.sum(1, keepdims=True)).round(2); w[:, 0] += 1 - w.sum(1); assert np.isfinite(w).all(), 'peso inválido'
    juntas = {n: list(p) for n, p in j['meio'].items()}; juntas.update(rabo=list(r0), rabo2=list(r1), ponta=list(r2))
    for s, l in (('E', 1), ('D', -1)):
        for p in 'ft': juntas.update({p + str(n + 1) + s: [q[0] * l, q[1], q[2]] for n, q in enumerate(j[p])})
    return ordem, w, {'patas': True, 'ossos': OSSOS, 'juntas': juntas}

def bicho(entrada, nome, tri=5000, lado=512):
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = endireitar(np.asarray(m.vertices, float)), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    f = pm.so_pele(v, f, chao=True); o = trimesh.Trimesh(v * 2, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 600000, seed=1); q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1)
    cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]; o.merge_vertices(merge_tex=True, merge_norm=True)
    ilhas = trimesh.graph.connected_component_labels(o.face_adjacency, len(o.faces)); n = np.bincount(ilhas); print('ilhas', len(n), 'maiores', np.sort(n)[-6:]); o.update_faces(n[ilhas] >= 400); o.remove_unreferenced_vertices()  # lascas soltas de pelo viravam triângulos pretos
    print(nome, *pm.rigido(o, nome, tri, lado, pts, nor, cor, {**BICHOS[nome], 'pesos': pesos}))
    n = f'modelos/{nome}'; d = json.load(open(n + '.json')); d['pintura'] = hashlib.md5(open(n + '.webp', 'rb').read()).hexdigest()[:8]; json.dump(d, open(n + '.json', 'w'))

if __name__ == '__main__': bicho(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:5]))
