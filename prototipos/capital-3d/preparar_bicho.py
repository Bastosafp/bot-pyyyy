# Monstro de quatro patas: python preparar_bicho.py modelo.glb mob_lobo_magro [triângulos] [lado da pintura]
# Alinha o corpo pelas patas, reduz, pinta e prende aos ossos que bicho.js move. Altura 2, olhando para +z, E = esquerda dele (+x).
import sys, json, hashlib, numpy as np, trimesh
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import preparar_modelo as pm
from preparar_modelo import passa

# juntas de um lado só (o outro é espelhado); f = pata da frente, t = de trás; rabo = raiz, meio e ponta como vieram no modelo
LOBO = {'meio': {'corpo': (0, 1.12, -.5), 'peito': (0, 1.15, .05), 'pescoco': (0, 1.28, .38), 'cabeca': (0, 1.5, .55)},
        'f': [(.26, 1.12, .4), (.26, .76, .32), (.27, .27, .4), (.29, 0, .5)], 't': [(.27, 1.1, -.55), (.3, .7, -.47), (.3, .41, -.79), (.3, 0, -.7)],
        'grosso': {'f': (.17, .34), 't': (.17, .42)}}
BICHOS = {'mob_lobo_magro': {**LOBO, 'rabo': [(0, 1.22, -.78), (.2, 1.02, -1.08), (.6, 1.18, -1.08)]},
          'mob_lobo_alfa': {**LOBO, 'rabo': [(0, 1.2, -.8), (.08, .95, -1.08), (.42, .72, -1.3)], 'grosso': {'f': (.2, .38), 't': (.2, .44)},
                            'f': [(.29, 1.1, .4), (.29, .72, .3), (.29, .27, .38), (.3, 0, .5)], 't': [(.3, 1.07, -.58), (.32, .68, -.5), (.32, .4, -.82), (.32, 0, -.7)]}}
BICHOS.update({
  # baixos e largos: alto = onde a pata some no corpo e onde já é toda pata; barriga = abaixo daqui tudo é pata; caida = para onde o rabo aponta; firme = quanto o pescoço dobra
  'mob_tatu_de_rocha': {'meio': {'corpo': (0, .8, -.6), 'peito': (0, .8, .1), 'pescoco': (0, .8, .7), 'cabeca': (0, .92, .95)}, 'grosso': {'f': (.24, .3), 't': (.26, .32)}, 'alto': (.74, .56), 'barriga': .35,
    'f': [(.48, .68, .46), (.5, .42, .46), (.48, .18, .58), (.48, 0, .68)], 't': [(.5, .72, -.68), (.54, .48, -.64), (.42, .22, -.9), (.42, 0, -.78)], 'rabo': [(.15, .65, -1.12), (.42, .55, -1.42), (.9, .5, -1.76)], 'grossoRabo': (.42, .3),
    'ondeRabo': lambda x, y, z: np.maximum(passa(y, .8, .7), (x > .3) & (z < -1.3)) * passa(z, -1.02, -1.2), 'caida': [-.3, -.1], 'firme': .45,
    'ondeCabeca': lambda x, y, z: passa(z - .25 * (y - 1), .84, .97), 'ondePescoco': lambda x, y, z: passa(z, .6, .85) * passa(y, .95, .7)},
  'mob_salamandra_de_pedra': {'meio': {'corpo': (0, 1, -.6), 'peito': (0, 1, .05), 'pescoco': (0, 1.12, .45), 'cabeca': (0, 1.2, .82)}, 'grosso': {'f': (.3, .34), 't': (.3, .36)}, 'alto': (.98, .66), 'barriga': .38,
    'f': [(.62, .88, .45), (.72, .52, .4), (.72, .2, .42), (.72, 0, .52)], 't': [(.6, .85, -.68), (.66, .6, -.58), (.66, .25, -.8), (.66, 0, -.7)], 'rabo': [(0, .95, -1.1), (0, .8, -1.7), (0, .9, -2.5)], 'grossoRabo': (.75, .55),
    'espinha': ([(1.12, -2.1), (.8, -1.72), (.48, -1.38), (.18, -1.08), (0, -.8), (-.08, -.5), (-.13, -.15), (-.15, .2), (-.11, .6), (0, 1), (.28, 1.6)], [(-.82, .7, -.72, .48), (.65, .28, .72, .48), (-.75, -.6, -.66, -.75), (.67, -.9, .66, -.75)]),
    'caida': [-.25, .12], 'firme': .45, 'ondeCabeca': lambda x, y, z: passa(z + .5 * (y - 1.3), .7, 1), 'ondePescoco': lambda x, y, z: passa(z, .3, .7)},
  'mob_basilisco_jovem': {'meio': {'corpo': (0, .85, -.5), 'peito': (0, .8, 0), 'pescoco': (0, .9, .25), 'cabeca': (0, 1.2, .52)}, 'grosso': {'f': (.19, .24), 't': (.2, .28)}, 'alto': (.95, .62), 'barriga': .34,
    'f': [(.34, .76, .2), (.42, .48, .12), (.42, .2, .3), (.42, 0, .45)], 't': [(.32, .85, -.56), (.38, .52, -.42), (.38, .27, -.72), (.4, 0, -.6)], 'rabo': [(.05, .78, -.85), (.38, .75, -1.2), (.8, .7, -1.63)], 'grossoRabo': (.34, .22),
    'caida': [-.25, -.05], 'firme': .7, 'ondeCabeca': lambda x, y, z: passa(y + .5 * (z - .4), 1.05, 1.3), 'ondePescoco': lambda x, y, z: passa(y + .6 * (z - .3), .82, 1.08)},
  # rasteja = lagarta: as patinhas não têm osso que pese (alto e barriga abaixo do chão) e o corpo anda se curvando
  'mob_verme_de_seda': {'meio': {'corpo': (0, .7, -.8), 'peito': (0, .75, .15), 'pescoco': (0, .85, .7), 'cabeca': (0, 1.15, 1.15)}, 'grosso': {'f': (.01, .01), 't': (.01, .01)}, 'alto': (-1, -2), 'barriga': -1,
    'f': [(.45, .5, .8), (.45, .3, .8), (.45, .12, .8), (.45, 0, .8)], 't': [(.45, .5, -.85), (.45, .3, -.85), (.45, .12, -.85), (.45, 0, -.85)], 'rabo': [(0, .7, -1.25), (0, .7, -1.55), (0, .85, -1.8)], 'grossoRabo': (1.2, 1),
    'ondeRabo': lambda x, y, z: passa(z, -1.05, -1.4), 'caida': [0, .6], 'firme': .5, 'rasteja': True, 'ondeCabeca': lambda x, y, z: passa(z, 1.15, 1.42) * passa(y, .62, .88), 'ondePescoco': lambda x, y, z: passa(z + .5 * (y - 1), .55, 1.05)}})
BICHOS['mob_javali_com_presas'] = {'meio': {'corpo': (0, 1, -.5), 'peito': (0, 1.05, .1), 'pescoco': (0, 1.15, .5), 'cabeca': (0, 1.1, .8)}, 'grosso': {'f': (.24, .3), 't': (.24, .32)}, 'alto': (.72, .44), 'barriga': .32,
  'f': [(.4, .74, .42), (.37, .42, .44), (.35, .2, .5), (.35, 0, .56)], 't': [(.4, .72, -.52), (.37, .42, -.62), (.35, .2, -.62), (.35, 0, -.56)], 'rabo': [(0, 1.12, -.86), (0, .9, -1.18), (0, .6, -1.34)], 'grossoRabo': (.34, .24),
  'ondeRabo': lambda x, y, z: passa(z, -.84, -.93), 'caida': [-.3, 0], 'firme': .5, 'refaz': 1, 'ondeCabeca': lambda x, y, z: passa(z - .12 * (y - 1), .66, .88), 'ondePescoco': lambda x, y, z: passa(z, .25, .62)}
OSSOS = ['corpo', 'peito', 'pescoco', 'cabeca', 'rabo', 'rabo2'] + [p + n + s for s in 'ED' for p in 'ft' for n in '123']

def endireitar(v):
    """A linha do meio das patas de trás ao meio das da frente vira +z; base em 0, altura 1."""
    v = v - [0, v[:, 1].min(), 0]; h = np.ptp(v[:, 1]); p = v[v[:, 1] < h * .05][:, [0, 2]]; fr = p[:, 1] > (p[:, 1].min() + p[:, 1].max()) / 2
    meio = lambda q: ((q[:, 0].min() + q[:, 0].max()) / 2, np.median(q[:, 1])); (ax, az), (bx, bz) = meio(p[~fr]), meio(p[fr]); g = np.arctan2(bx - ax, bz - az); c, s = np.cos(g), np.sin(g)
    v = v - [(ax + bx) / 2, 0, (az + bz) / 2]; return np.stack([v[:, 0] * c - v[:, 2] * s, v[:, 1], v[:, 0] * s + v[:, 2] * c], 1) / h

def esticar(v, pontos, patas=()):
    """Modelo que nasceu com a coluna curva: pontos (x, z) da linha do meio, do rabo ao focinho, viram uma reta em +z. Altura 2.
    patas = (x, z de onde está, x, z para onde vai): cada uma anda inteira, sem esticar."""
    c = np.array(pontos, float); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; t = np.linspace(0, u[-1], 1500); curva = CubicSpline(u, c, bc_type='natural'); q, d = curva(t), curva(t, 1); d /= np.linalg.norm(d, axis=1, keepdims=True)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; e = v[:, [0, 2]]; i = cKDTree(q).query(e)[1]; r = e - q[i]; z = s[i] + (r * d[i]).sum(1); x = r[:, 0] * d[i, 1] - r[:, 1] * d[i, 0]
    n = np.stack([x, v[:, 1], z - np.interp(0, q[:, 1], s)], 1)
    for x0, z0, x1, z1 in patas: m = (np.maximum(passa(v[:, 1], .95, .5), v[:, 1] < .36) * passa(np.hypot(v[:, 0] - x0, v[:, 2] - z0), .62, .52))[:, None]; n = n * (1 - m) + (v + [x1 - x0, 0, z1 - z0]) * m
    return n

def pesos(v, arestas, cor, j):
    W = np.zeros((len(v), len(OSSOS))); i = OSSOS.index; y, z = v[:, 1], v[:, 2]; resto = np.ones(len(v))
    def dobra(e, a, b, c, larg):  # passagem de um osso para o outro na bissetriz da junta b
        u = lambda p, q: (q - p) / np.linalg.norm(q - p); n = u(a, b) + u(b, c); return passa((e - b) @ (n / np.linalg.norm(n)), -larg, larg)
    for s, l in (('E', 1), ('D', -1)):
        e = v * [l, 1, 1]
        for p, lado in (('f', z > -.12), ('t', z <= -.12)):
            a, b, c, d = map(np.array, j[p]); ys = [d[1], c[1], b[1], a[1]]; eixo = [np.interp(y, ys, [q[k] for q in (d, c, b, a)]) for k in (0, 2)]; fino, largo = j['grosso'][p]
            r = np.interp(y, [.35, 1.1], [fino, largo]); perto = passa(np.hypot(e[:, 0] - eixo[0], z - eixo[1]), r * 1.25, r * .85); perna = np.where(y < j.get('barriga', .52), 1., perto * passa(y, *j.get('alto', (1.22, .78)))) * lado * (e[:, 0] > .02)
            k1, k2 = dobra(e, a, b, c, .09 if 'alto' not in j else .06), dobra(e, b, c, d, .06); W[:, i(p + '1' + s)] = perna * (1 - k1); W[:, i(p + '2' + s)] = perna * k1 * (1 - k2); W[:, i(p + '3' + s)] = perna * k1 * k2; resto -= perna
    r0, r1, r2 = map(np.array, j['rabo']); ate = lambda a, b: (lambda t: (np.linalg.norm(v - a - np.clip(t, 0, 1)[:, None] * (b - a), axis=1), t))(((v - a) @ (b - a)) / ((b - a) @ (b - a)))
    (d1, t1), (d2, t2) = ate(r0, r1), ate(r1, r2); rabo = resto * passa(np.minimum(d1, d2), *j.get('grossoRabo', (.3, .18))) * (j['ondeRabo'](v[:, 0], y, z) if 'ondeRabo' in j else 1) * np.where(d2 < d1, 1, passa(t1, -.05, .35)) * (z < r0[2] + .1 if 'ondeRabo' not in j else 1); k = np.where(d2 < d1, passa(t2, -.1, .3), 0.)
    W[:, i('rabo')] = rabo * (1 - k); W[:, i('rabo2')] = rabo * k; resto -= rabo
    plano = lambda o, n, larg: passa((v - j['meio'][o]) @ np.array(n), -larg, larg); cabeca = j['ondeCabeca'](v[:, 0], y, z) if 'ondeCabeca' in j else plano('cabeca', (0, .35, .94), .09) * passa(y, 1.08, 1.24)
    pescoco = (j['ondePescoco'](v[:, 0], y, z) if 'ondePescoco' in j else plano('pescoco', (0, .7, .7), .16)) * (1 - cabeca); peito = passa(z, -.4, .2) * (1 - cabeca) * (1 - pescoco)
    for n, w in (('cabeca', cabeca), ('pescoco', pescoco), ('peito', peito), ('corpo', 1 - cabeca - pescoco - peito)): W[:, i(n)] = resto * w
    i0, i1 = np.concatenate([arestas, arestas[:, ::-1]]).T; g = np.bincount(i0, minlength=len(v))[:, None]; W = np.maximum(W, 0)
    for _ in range(5): soma = np.zeros_like(W); np.add.at(soma, i0, W[i1]); W = np.where(g > 0, W * .5 + soma / np.maximum(g, 1) * .5, W)
    ordem = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ordem, 1); w = (w / w.sum(1, keepdims=True)).round(2); w[:, 0] += 1 - w.sum(1); assert np.isfinite(w).all(), 'peso inválido'
    juntas = {n: list(p) for n, p in j['meio'].items()}; juntas.update(rabo=list(r0), rabo2=list(r1), ponta=list(r2))
    for s, l in (('E', 1), ('D', -1)):
        for p in 'ft': juntas.update({p + str(n + 1) + s: [q[0] * l, q[1], q[2]] for n, q in enumerate(j[p])})
    return ordem, w, {**{k: j[k] for k in ('caida', 'firme', 'rasteja') if k in j}, 'patas': True, 'ossos': OSSOS, 'juntas': juntas}

def olhos_vivos(p, cor):
    """Os olhos vieram como dois buracos escuros: ganham íris cor de mel e um brilho."""
    for l in (-1, 1):
        k = (cor.max(1) < .3) & (p[:, 0] * l > .2) & (p[:, 2] > 1.1) & (p[:, 1] > .95) & (p[:, 1] < 1.5); c = np.median(p[k], 0); r = np.percentile(np.linalg.norm(p[k] - c, axis=1), 80); d = lambda x, y: np.hypot(p[:, 0] - c[0] - x * r, p[:, 1] - c[1] - y * r) / r; perto = (np.linalg.norm(p - c, axis=1) < r * 1.3) & (cor.max(1) < .6)
        iris = perto & (d(0, 0) < .85) & (d(0, .22) > .62); cor[iris] = (.72, .42, .1); cor[perto & (d(-.28, .38) < .24)] = (1, 1, .97); cor[perto & (d(.3, -.3) < .1)] = (1, .93, .75); print('olho', c.round(2), round(r, 2))

def bicho(entrada, nome, tri=5000, lado=512):
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = endireitar(np.asarray(m.vertices, float)), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    if 'espinha' in BICHOS[nome]: v = esticar(v * 2, *BICHOS[nome]['espinha']) / 2
    refaz = BICHOS[nome].get('refaz'); nova = pm.refazer(v, f, refaz) if refaz else None  # pele nova e fechada: tapa os furinhos da crina
    f = pm.so_pele(v, f, chao=True, lados=bool(refaz)); o = trimesh.Trimesh(v * 2, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 600000, seed=1); q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1)
    cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]; o = trimesh.Trimesh(np.asarray(nova.vertices) * 2, nova.faces, process=False) if refaz else o; o.merge_vertices(merge_tex=True, merge_norm=True)
    if nome == 'mob_verme_de_seda': olhos_vivos(pts, cor)
    ilhas = trimesh.graph.connected_component_labels(o.face_adjacency, len(o.faces)); n = np.bincount(ilhas); print('ilhas', len(n), 'maiores', np.sort(n)[-6:]); o.update_faces(n[ilhas] >= 400); o.remove_unreferenced_vertices()  # lascas soltas de pelo viravam triângulos pretos
    print(nome, *pm.rigido(o, nome, tri, lado, pts, nor, cor, {**BICHOS[nome], 'pesos': pesos}))
    n = f'modelos/{nome}'; d = json.load(open(n + '.json')); d['pintura'] = hashlib.md5(open(n + '.webp', 'rb').read()).hexdigest()[:8]; json.dump(d, open(n + '.json', 'w'))

if __name__ == '__main__': bicho(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:5]))
