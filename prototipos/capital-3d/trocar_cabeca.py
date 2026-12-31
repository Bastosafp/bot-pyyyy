"""Faz o corpo base de uma classe: o corpo do Aventureiro ou da Aventureira (mesmas juntas e pesos, para as armaduras servirem) com a cabeça de outro modelo.
Uso: python trocar_cabeca.py cabeca.glb nome [triangulos da cabeca] [desenho.jpg]. Lê o corpo base em modelos/ e grava modelos/<nome>. O GLB vem no mesmo padrão: em pé, olhando para +z."""
import base64, json, sys
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image, ImageDraw
from preparar_modelo import OSSOS, assar, passa, so_pele

LADO, CORTE = 1024, 1.185  # CORTE = altura do pescoço, logo acima da gola
# retoque = o que a IA perdeu na pintura do rosto. marca = riscos na pele do rosto em [x, y]
CLASSES = {'necromante': {'cabelo': 1.35, 'marca': [[(.140, 1.345), (.166, 1.345), (.163, 1.30), (.146, 1.235), (.150, 1.295)], [(.180, 1.345), (.200, 1.345), (.196, 1.31), (.180, 1.268), (.184, 1.31)], [(.118, 1.296), (.214, 1.326), (.216, 1.318), (.122, 1.288)]], 'cor_marca': (.36, .14, .62)},
           # base = de quem é o corpo; anda = quanto a cabeça anda em y e z para encaixar no pescoço dele; comprido = o cabelo desce abaixo do pescoço e balança
           'necromante_f': {'base': 'aventureira', 'anda': (-.012, -.035), 'comprido': True, 'cabelo': 1.35, 'marca': [],
                            # do rosto do modelo para o desenho de 2000 px: x = 0 e a altura y caem neste ponto; passo de um ponto em x e em y
                            'desenho': {'x': 997, 'y': (650, 1.436), 'passo': (.00114, .00128)}, 'cor_marca': (.36, .14, .62)}}

def dentro(p, poli):
    x, y, r = p[:, 0], p[:, 1], np.zeros(len(p), bool)
    for (ax, ay), (bx, by) in zip(poli, poli[1:] + poli[:1]): r ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / ((by - ay) or 1e-9) + ax)
    return r

def eh_cabelo(p, c):
    """Preto ou azulado, fora do short verde, da pele e do contorno da regata."""
    return (c.max(-1) < .42) & (c[..., 2] > c[..., 1] * .97) & (p[..., 1] > .78) & ((p[..., 1] > 1.2) | (p[..., 2] < .02) | (np.abs(p[..., 0]) > .17))

def copiar_rosto(p, n, c, foto, m):
    """A IA borra o rosto: olhos, nariz, boca e marca vêm do desenho aprovado; a pele do desenho vira a do modelo, para não marcar o recorte."""
    d = np.asarray(Image.open(foto).convert('RGB').resize((2000, 2000)), float) / 255; x, y = np.abs(p[:, 0]), p[:, 1]; frente = (p[:, 2] > .08) & (n[:, 2] > .1); c = c.copy(); claro = c.max(1)
    pele = np.median(c[frente & (x < .06) & (y > 1.3) & (y < 1.4) & (claro > .6)], 0); baixo = frente & (y > 1.255) & (y < 1.4) & (x < .2); c[baixo & (claro > .3) & (claro < pele.max() * .93)] = pele
    X, Y = m['x'] + p[:, 0] / m['passo'][0], m['y'][0] - (y - m['y'][1]) / m['passo'][1]; q = d[Y.astype(int).clip(0, 1999), X.astype(int).clip(0, 1999)]; roxo = (q[:, 2] > q[:, 1] * 1.15) & (q[:, 0] < .8)
    olho = frente & (((x - .147) / .083) ** 2 + ((y - 1.441) / .08) ** 2 < 1); boca = frente & (x < .06) & (y > 1.262) & (y < 1.31); nariz = frente & (x < .02) & (y > 1.31) & (y < 1.37); marca = frente & (p[:, 0] > .12) & (p[:, 0] < .205) & (y > 1.258) & (y < 1.38) & roxo & (claro > .3)
    for k in (olho, boca, nariz, marca): g = (passa(q[k].max(1), .8, .95) * passa(q[k, 0] - q[k, 2], .03, .08))[:, None]; c[k] = q[k] * (1 - g) + pele * g
    print('rosto do desenho', olho.sum(), boca.sum(), marca.sum()); return c

def main(entrada, nome, tri=6000, foto=None):
    c = CLASSES[nome]; base = c.get('base', 'aventureiro'); comprido = c.get('comprido'); d = json.load(open(f'modelos/{base}.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n)
    P0, N0, U0, I0, O0, W0 = le('pos', '<f4', 3), le('nor', '<f4', 3), le('uv', '<f4', 2), le('idx', '<u2', 3).astype(int), le('osso', 'u1', 4), le('peso', '<f4', 4); velho = np.asarray(Image.open(f'modelos/{base}.webp').convert('RGB'), float) / 255; assert velho.shape[0] == LADO
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = np.asarray(m.vertices, float), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    v = (v - [0, v[:, 1].min(), 0]) * 2 / np.ptp(v[:, 1]); f = so_pele(v, f); o = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 1500000, seed=1)
    q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]
    cor0 = cor.copy(); pele = np.median(cor[(np.abs(pts[:, 0]) > .3) & (pts[:, 1] > .65) & (pts[:, 1] < .9)], 0)
    claro = cor.max(1); rosto = (pts[:, 2] > .1) & (pts[:, 1] > 1.2) & (np.abs(pts[:, 0]) < .3); olho = rosto & (pts[:, 1] > 1.33) & (pts[:, 1] < 1.5) & (cor[:, 2] > cor[:, 0] * 1.05) & (claro > .25); cinza = cor[olho].max(1); cor[olho] = np.clip(np.outer(cinza, (.68, .3, 1)), 0, 1)
    cabelo = (claro < .4) & (pts[:, 1] > 1.18) & ~olho; cor[cabelo] = np.clip(cor[cabelo] * c['cabelo'], 0, 1)
    marca = rosto & (claro > .6) & np.any([dentro(pts, p) for p in c['marca']], 0); cor[marca] = c['cor_marca']; print('olho', olho.sum(), 'marca', marca.sum(), 'pele', pele.round(2))
    if foto: cor = copiar_rosto(pts, nor, cor, foto, c['desenho'])
    meio = v[f].mean(1); acima = meio[:, 1] > CORTE
    if comprido:  # a mecha inteira vem junto: a cor da face é a maioria dos pontos dela, alisada nas vizinhas
        soma, n = np.bincount(fi, eh_cabelo(pts, cor0), len(f)), np.bincount(fi, minlength=len(f)); unicos, volta = np.unique(v.round(6), axis=0, return_inverse=True); a, b = trimesh.Trimesh(unicos, volta.ravel()[f], process=False).face_adjacency.T
        for _ in range(12): soma, n = soma + .5 * (np.bincount(a, soma[b], len(f)) + np.bincount(b, soma[a], len(f))) / 3, n + .5 * (np.bincount(a, n[b], len(f)) + np.bincount(b, n[a], len(f))) / 3
        mecha = soma > n * .5; acima = (acima & ((meio[:, 1] > 1.215) | (np.abs(meio[:, 0]) < .075))) | (mecha & (meio[:, 1] > .78))  # sem a alça da regata
    o.update_faces(acima); o.remove_unreferenced_vertices(); o.merge_vertices(merge_tex=True, merge_norm=True)
    partes = trimesh.graph.connected_components(o.face_adjacency, nodes=np.arange(len(o.faces))); o.update_faces(np.concatenate([p for p in partes if len(p) > 150])); o.remove_unreferenced_vertices()
    s = trimesh.Trimesh(*fast_simplification.simplify(np.asarray(o.vertices, np.float32), np.asarray(o.faces, np.int32), target_count=tri, agg=4)); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices()
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(s.vertex_normals, np.float32)); op = xatlas.PackOptions(); op.resolution = LADO; op.padding = 3; op.bilinear = True; atlas.generate(pack_options=op); vm, nf, nuv = atlas[0]; P1, N1 = np.asarray(s.vertices)[vm], np.asarray(s.vertex_normals)[vm]
    tex, _ = assar(P1, N1, nf, nuv, LADO, pts, nor, cor)
    P1 = P1 + [0, *c.get('anda', (0, 0))]
    # a pele do corpo passa para o tom da classe: só nos triângulos de braço, mão e pescoço, sem mexer na manga
    membro = np.isin(O0, [k for k, n in enumerate(OSSOS) if n.startswith(('braco', 'antebraco', 'mao', 'dedo', 'polegar'))]); braco = (membro * W0).sum(1) > .5; perto = braco | ((P0[:, 1] > 1.1) & (np.hypot(P0[:, 0], P0[:, 2]) < .17)); mascara = Image.new('L', (LADO, LADO)); lapis = ImageDraw.Draw(mascara)
    for t in U0[I0[perto[I0].all(1)]] * LADO: lapis.polygon([tuple(k) for k in t], fill=255, outline=255)
    carne = (np.asarray(mascara) > 0) & (velho[..., 0] > velho[..., 2] * 1.22); luz = velho.max(-1); velho = velho.copy(); velho[carne] = np.clip(np.outer((luz[carne] / np.median(luz[carne & (luz > .5)])) ** .7, pele * .95), 0, 1)
    if comprido:  # corpo de pele à mostra: braços, pernas, barriga e pescoço, sem a bota
        mascara = Image.new('L', (LADO, LADO)); lapis = ImageDraw.Draw(mascara)
        for t in U0[I0[P0[I0][:, :, 1].mean(1) > .12]] * LADO: lapis.polygon([tuple(k) for k in t], fill=255, outline=255)
        antes = np.asarray(Image.open(f'modelos/{base}.webp').convert('RGB'), float) / 255; carne = (np.asarray(mascara) > 0) & (antes[..., 0] > antes[..., 1] * 1.18) & (antes[..., 0] < antes[..., 1] * 1.55) & (luz > .45); velho = antes.copy(); velho[carne] = np.clip(np.outer((luz[carne] / np.median(luz[carne])) ** .7, pele * .97), 0, 1)
    # tira a cabeça antiga e junta as duas pinturas lado a lado
    meio = P0[I0].mean(1); fica = (meio[:, 1] < CORTE + .01) & ~((meio[:, 1] > 1.165) & (meio[:, 2] > .095));  # sem o queixo antigo
    if comprido: na_cabeca = (np.isin(O0, [OSSOS.index('cabeca'), OSSOS.index('rabo')]) * W0).sum(1) > .5; fica &= ~(na_cabeca[I0].any(1) & (meio[:, 1] > 1.09) & ((meio[:, 2] < -.05) | (np.abs(meio[:, 0]) > .1)))  # o cabelo antigo
    I = np.concatenate([I0[fica], nf.astype(int) + len(P0)]); usa, novo = np.unique(I, return_inverse=True); I = novo.reshape(-1, 3); junta = lambda a, b: np.concatenate([a, b])[usa]
    osso1 = np.zeros((len(P1), 4), int); osso1[:, 0] = OSSOS.index('cabeca'); peso1 = np.tile([1., 0, 0, 0], (len(P1), 1))
    if comprido:  # as pontas balançam com o osso do rabo de cavalo e seguem um pouco as costas
        g = passa(P1[:, 1], 1.32, 1.02); osso1[:, 1:3] = OSSOS.index('rabo'), OSSOS.index('tronco'); peso1[:, :3] = np.stack([1 - g, g * .6, g * .4], 1); troca = g > .5; osso1[troca, 0], osso1[troca, 1] = OSSOS.index('rabo'), OSSOS.index('cabeca'); peso1[troca, 0], peso1[troca, 1] = (g * .6)[troca], (1 - g)[troca]
        so = ~eh_cabelo(P1, tex[(nuv[:, 1] * LADO).astype(int).clip(0, LADO - 1), (nuv[:, 0] * LADO).astype(int).clip(0, LADO - 1)]) & (P1[:, 2] > 0) & (np.abs(P1[:, 0]) < .15); osso1[so], peso1[so] = [OSSOS.index('cabeca'), 0, 0, 0], [1, 0, 0, 0]  # rosto e queixo
    indice = np.cumsum(fica) - 1
    P, N, U = junta(P0, P1), junta(N0, N1), junta(U0 * [.5, 1], nuv * [.5, 1] + [.5, 0]); assert len(P) < 65536 and np.isfinite(N).all()
    b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode(); roupa = {k: b64(indice[(r := np.frombuffer(base64.b64decode(x), '<u2').astype(int))[fica[r]]], '<u2') for k, x in d['roupa'].items()}
    Image.fromarray((np.concatenate([velho, tex], 1) * 255).astype('u1')).save(f'modelos/{nome}.webp', quality=88, method=6)
    json.dump({**d, 'roupa': roupa, 'pos': b64(P, '<f4'), 'nor': b64(N, '<f4'), 'uv': b64(U, '<f4'), 'idx': b64(I, '<u2'), 'osso': b64(junta(O0, osso1), 'u1'), 'peso': b64(junta(W0, peso1).round(3), '<f4')}, open(f'modelos/{nome}.json', 'w')); print(nome, len(I), 'triângulos', fica.sum(), 'do corpo', {k: len(base64.b64decode(x)) // 2 for k, x in roupa.items()})

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:4]), *sys.argv[4:5])
