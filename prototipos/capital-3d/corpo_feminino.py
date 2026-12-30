"""Faz o corpo base feminino: o GLB aprovado, encostado nos ossos do Aventureiro para as armaduras servirem, com as mãos dele (dedos separados e com ossos).
Uso: python corpo_feminino.py base.glb desenho.jpg nome. Lê modelos/aventureiro e grava modelos/<nome>. O GLB vem em pé, olhando para +z."""
import base64, json, sys
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image
from scipy.spatial import cKDTree
import preparar_modelo as pm
from preparar_modelo import LADO as JUNTA, OSSOS, assar, passa, pesos, so_pele

TELA, TRI, PULSO = 1024, 12500, .35  # PULSO = distância do ombro, pelo braço, onde entra a mão do Aventureiro
OMBRO, PONTA = np.array(JUNTA['braco']), np.array(JUNTA['ponta']); EIXO = (PONTA - OMBRO) / np.linalg.norm(PONTA - OMBRO)
# quanto andar em z para o membro ficar em volta do osso: [altura, passo] na perna e [distância do ombro, passo] no braço
PERNA, BRACO = np.array([[0, -.063], [.12, -.065], [.2, -.055], [.33, -.045], [.47, 0]]).T, np.array([[.1, 0], [.2, .032], [.3, .044], [.4, .066], [.6, .08]]).T
PELE, SHORT, TOP = (.95, .72, .575), (.27, .35, .2), (.93, .87, .77)
MEIO_X, BASE_Y, PASSO = 1000.5, 706, .00109  # do rosto do modelo para o desenho de 2000 px: x = 0 e y = 1.327 caem neste ponto

def ao_longo(p): return (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - OMBRO) @ EIXO
def no_braco(p): x, y = np.abs(p[:, 0]), p[:, 1]; return (x > np.where(y > .9, .22, .22 + (.9 - y) * .45)) & (y > .5) & (y < 1.15)

def alinhar(v):
    v = v.copy(); b = no_braco(v); v[b, 2] += np.interp(ao_longo(v[b]), *BRACO); p = ~b & (v[:, 1] < .5); v[p, 2] += np.interp(v[p, 1], *PERNA); return v

def tingir(c, k, alvo, forca):
    luz = c[k].max(1); c[k] = np.clip(np.outer((luz / np.median(luz)) ** forca, alvo), 0, 1)

def pintar(p, n, c, desenho):
    c0 = c; x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; claro = c.max(1); sat = (claro - c.min(1)) / (claro + 1e-6); rosto = (z > .08) & (y > 1.2) & (y < 1.58) & (x < .27) & (n[:, 2] > .1)
    olho = ((x - .153) / .1) ** 2 + ((y - 1.392) / .083) ** 2 < 1; cabelo = (y > 1.13) & (claro < .62) & (sat > .55) & (c[:, 0] > .13) & ~(rosto & olho & (c[:, 0] < c[:, 2] * 2.2))
    pele = (claro > .5) & (sat > .36) & ~cabelo & ((y > .19) | (x > .4)); short = (y > .47) & (y < .81) & (x < .32) & ~pele & ~no_braco(p); top = (y > .81) & (y < 1.2) & ~pele & ~cabelo & (x < .25); bota = (y < .24) & ~pele
    sobrancelha = rosto & (y > 1.45) & (claro < .3) & ~cabelo; c = c.copy()
    tingir(c, pele, PELE, .55); tingir(c, short, SHORT, .7); tingir(c, top, TOP, .45); c[bota] = np.clip(c[bota] * (1.75, 1.95, 2), 0, 1); c[cabelo] = np.clip(c[cabelo] * (1.25, 1.5, 1.55), 0, 1); c[sobrancelha] = (.22, .12, .07); c[top & (claro < .5)] = np.array(TOP) * .8
    face = np.median(c[rosto & pele & (x < .06) & (y > 1.3) & (y < 1.4)], 0); c[rosto & (y > 1.28) & (y < 1.455) & (claro < .5) & (c0[:, 0] < c0[:, 2] * 2.6)] = face; c[rosto & pele & (x > .2) & (y > 1.47)] = np.median(c[cabelo], 0)  # restos de cílio e pele pintada por cima da mecha
    # olhos e boca vêm do desenho aprovado
    X, Y = MEIO_X + p[:, 0] / PASSO, BASE_Y - (y - 1.327) / PASSO; pega = desenho[Y.astype(int).clip(0, 1999), X.astype(int).clip(0, 1999)]
    velho = rosto & olho & ~cabelo; novo = velho & (((x - .153) / .088) ** 2 + ((y - 1.392) / .073) ** 2 < 1); boca = rosto & (x < .07) & (y > 1.235) & (y < 1.285); nariz = rosto & (x < .02) & (y > 1.29) & (y < 1.33)
    c[velho] = face
    for k in (novo, boca, nariz): g = passa(pega[k].max(1), .8, .95) * (np.ptp(pega[k], 1) > .2); c[k] = pega[k] * (1 - g[:, None]) + face * g[:, None]  # a pele do desenho vira a do rosto, sem marcar o recorte
    print('pontos', {k: int(q.sum()) for k, q in dict(pele=pele, short=short, top=top, bota=bota, cabelo=cabelo, olho=novo, boca=boca).items()}); return c, cabelo

def main(entrada, foto, nome):
    d = json.load(open('modelos/aventureiro.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n)
    P0, N0, U0, I0, O0, W0 = le('pos', '<f4', 3).astype(float), le('nor', '<f4', 3), le('uv', '<f4', 2), le('idx', '<u2', 3).astype(int), le('osso', 'u1', 4), le('peso', '<f4', 4); tela = np.asarray(Image.open('modelos/aventureiro.webp').convert('RGB'), float) / 255
    desenho = np.asarray(Image.open(foto).convert('RGB').resize((2000, 2000)), float) / 255
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = np.asarray(m.vertices, float), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    v = (v - [0, v[:, 1].min(), 0]) * 2 / np.ptp(v[:, 1]); f = so_pele(v, f); o = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 1500000, seed=1); bar = trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)
    q = (uv[f[fi]] * bar[..., None]).sum(1); cor, cabelo = pintar(pts, o.face_normals[fi], img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)], desenho)
    o = trimesh.Trimesh(alinhar(v), f, process=False); pts = (o.vertices[f[fi]] * bar[..., None]).sum(1); nor = o.face_normals[fi]
    # corpo leve, sem as mãos
    s = o.copy(); s.merge_vertices(merge_tex=True, merge_norm=True); a, b = fast_simplification.simplify(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.int32), target_count=TRI, agg=4); a = np.asarray(a, float); mao = no_braco(a) & (ao_longo(a) > PULSO)
    s = trimesh.Trimesh(a, b[~mao[b].all(1)]); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices(); a = np.asarray(s.vertices).copy()
    # o fim do antebraço encosta no do Aventureiro, para a emenda não aparecer
    masc = trimesh.Trimesh(P0, I0, process=False); k = np.flatnonzero(no_braco(a) & (ao_longo(a) > .24)); perto, _, tri = trimesh.proximity.closest_point(masc, a[k]); g = passa(ao_longo(a[k]), .24, PULSO - .02)[:, None]; a[k] = a[k] * (1 - g) + (perto - masc.face_normals[tri] * .0015) * g
    corpo = trimesh.Trimesh(a, s.faces, process=False); osso, w = pesos(a, corpo.edges_unique)
    k = no_braco(a) & (ao_longo(a) > .2); j = cKDTree(P0).query(a[k])[1]; osso[k], w[k] = O0[j], W0[j]
    k = cabelo[cKDTree(pts).query(a)[1]] & (a[:, 1] > 1.13); osso[k], w[k] = [OSSOS.index('cabeca'), 0, 0, 0], [1, 0, 0, 0]
    meio = P0[I0].mean(1); lado = I0[no_braco(meio) & (ao_longo(meio) > PULSO - .025)]; usa, novo = np.unique(lado, return_inverse=True); novo = novo.reshape(-1, 3)
    maos = trimesh.Trimesh(P0, lado, process=False); pm_, fm = trimesh.sample.sample_surface(maos, 200000, seed=2); q = (U0[lado[fm]] * trimesh.triangles.points_to_barycentric(maos.triangles[fm], pm_)[..., None]).sum(1); cm = tela[np.clip((q[:, 1] * len(tela)).astype(int), 0, len(tela) - 1), np.clip((q[:, 0] * tela.shape[1]).astype(int), 0, tela.shape[1] - 1)].copy(); tingir(cm, np.ones(len(cm), bool), PELE, .55)
    fora = no_braco(pts) & (ao_longo(pts) > PULSO); pts, nor, cor = np.concatenate([pts[~fora], pm_]), np.concatenate([nor[~fora], maos.face_normals[fm]]), np.concatenate([cor[~fora], cm])
    V, N, F, O, W = np.concatenate([a, P0[usa]]), np.concatenate([corpo.vertex_normals, N0[usa]]), np.concatenate([corpo.faces, novo + len(a)]), np.concatenate([osso, O0[usa]]), np.concatenate([w, W0[usa]])
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(V, np.float32), np.asarray(F, np.uint32), np.asarray(N, np.float32)); op = xatlas.PackOptions(); op.resolution = TELA; op.padding = 3; op.bilinear = True; atlas.generate(pack_options=op); vm, nf, nuv = atlas[0]
    tex, _ = assar(V[vm], N[vm], nf, nuv, TELA, pts, nor, cor); Image.fromarray((tex * 255).astype('u1')).save(f'modelos/{nome}.webp', quality=90, method=6); P = V[vm]; assert len(P) < 65536 and np.isfinite(N).all() and np.allclose(W.sum(1), 1, atol=.01)
    b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode(); json.dump({'ossos': d['ossos'], 'juntas': d['juntas'], 'pos': b64(P, '<f4'), 'nor': b64(N[vm], '<f4'), 'uv': b64(nuv, '<f4'), 'idx': b64(nf, '<u2'), 'osso': b64(O[vm], 'u1'), 'peso': b64(W[vm].round(3), '<f4')}, open(f'modelos/{nome}.json', 'w')); pm.marcar_roupa(nome)
    # a perna de fora some junto com o short quando veste uma calça
    d = json.load(open(f'modelos/{nome}.json')); c = P[nf].mean(1); perna = (np.abs(c[:, 0]) < .3) & (c[:, 1] > .2) & (c[:, 1] < .75) & ~no_braco(c); r = np.frombuffer(base64.b64decode(d['roupa']['calca']), '<u2'); perna[r] = True; d['roupa']['calca'] = b64(np.flatnonzero(perna), '<u2'); json.dump(d, open(f'modelos/{nome}.json', 'w')); print(nome, len(nf), 'triângulos', len(P), 'vértices')

if __name__ == '__main__':
    main(*sys.argv[1:4])
