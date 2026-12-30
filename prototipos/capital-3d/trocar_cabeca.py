"""Faz o corpo base de uma classe: o corpo do Aventureiro (mesmas juntas e pesos, para as armaduras servirem) com a cabeça de outro modelo.
Uso: python trocar_cabeca.py cabeca.glb nome [triangulos da cabeca]. Lê modelos/aventureiro e grava modelos/<nome>. O GLB vem no mesmo padrão: em pé, olhando para +z."""
import base64, json, sys
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image, ImageDraw
from preparar_modelo import OSSOS, assar, so_pele

LADO, CORTE = 1024, 1.185  # CORTE = altura do pescoço, logo acima da gola
# retoque = o que a IA perdeu na pintura do rosto. marca = riscos na pele do rosto em [x, y]
CLASSES = {'necromante': {'cabelo': 1.35, 'marca': [[(.140, 1.345), (.166, 1.345), (.163, 1.30), (.146, 1.235), (.150, 1.295)], [(.180, 1.345), (.200, 1.345), (.196, 1.31), (.180, 1.268), (.184, 1.31)], [(.118, 1.296), (.214, 1.326), (.216, 1.318), (.122, 1.288)]], 'cor_marca': (.36, .14, .62)}}

def dentro(p, poli):
    x, y, r = p[:, 0], p[:, 1], np.zeros(len(p), bool)
    for (ax, ay), (bx, by) in zip(poli, poli[1:] + poli[:1]): r ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / ((by - ay) or 1e-9) + ax)
    return r

def main(entrada, nome, tri=6000):
    c = CLASSES[nome]; d = json.load(open('modelos/aventureiro.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n)
    P0, N0, U0, I0, O0, W0 = le('pos', '<f4', 3), le('nor', '<f4', 3), le('uv', '<f4', 2), le('idx', '<u2', 3).astype(int), le('osso', 'u1', 4), le('peso', '<f4', 4); velho = np.asarray(Image.open('modelos/aventureiro.webp').convert('RGB'), float) / 255; assert velho.shape[0] == LADO
    m = trimesh.load(entrada, force='mesh', process=False); v, f, uv = np.asarray(m.vertices, float), np.asarray(m.faces), np.asarray(m.visual.uv); img = np.asarray(m.visual.material.baseColorTexture.convert('RGB'), float) / 255; H, L = img.shape[:2]
    v = (v - [0, v[:, 1].min(), 0]) * 2 / np.ptp(v[:, 1]); f = so_pele(v, f); o = trimesh.Trimesh(v, f, process=False); pts, fi = trimesh.sample.sample_surface(o, 1500000, seed=1)
    q = (uv[f[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip(((1 - q[:, 1]) * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]; nor = o.face_normals[fi]
    pele = np.median(cor[(np.abs(pts[:, 0]) > .3) & (pts[:, 1] > .65) & (pts[:, 1] < .9)], 0)
    claro = cor.max(1); rosto = (pts[:, 2] > .1) & (pts[:, 1] > 1.2) & (np.abs(pts[:, 0]) < .3); olho = rosto & (pts[:, 1] > 1.33) & (pts[:, 1] < 1.5) & (cor[:, 2] > cor[:, 0] * 1.05) & (claro > .25); cinza = cor[olho].max(1); cor[olho] = np.clip(np.outer(cinza, (.68, .3, 1)), 0, 1)
    cabelo = (claro < .4) & (pts[:, 1] > 1.18) & ~olho; cor[cabelo] = np.clip(cor[cabelo] * c['cabelo'], 0, 1)
    marca = rosto & (claro > .6) & np.any([dentro(pts, p) for p in c['marca']], 0); cor[marca] = c['cor_marca']; print('olho', olho.sum(), 'marca', marca.sum(), 'pele', pele.round(2))
    o.update_faces(v[f][:, :, 1].mean(1) > CORTE); o.remove_unreferenced_vertices(); o.merge_vertices(merge_tex=True, merge_norm=True)
    partes = trimesh.graph.connected_components(o.face_adjacency, nodes=np.arange(len(o.faces))); o.update_faces(np.concatenate([p for p in partes if len(p) > 150])); o.remove_unreferenced_vertices()
    s = trimesh.Trimesh(*fast_simplification.simplify(np.asarray(o.vertices, np.float32), np.asarray(o.faces, np.int32), target_count=tri, agg=4)); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices()
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(s.vertex_normals, np.float32)); op = xatlas.PackOptions(); op.resolution = LADO; op.padding = 3; op.bilinear = True; atlas.generate(pack_options=op); vm, nf, nuv = atlas[0]; P1, N1 = np.asarray(s.vertices)[vm], np.asarray(s.vertex_normals)[vm]
    tex, _ = assar(P1, N1, nf, nuv, LADO, pts, nor, cor)
    # a pele do corpo passa para o tom da classe: só nos triângulos de braço, mão e pescoço, sem mexer na manga
    membro = np.isin(O0, [k for k, n in enumerate(OSSOS) if n.startswith(('braco', 'antebraco', 'mao', 'dedo', 'polegar'))]); braco = (membro * W0).sum(1) > .5; perto = braco | ((P0[:, 1] > 1.1) & (np.hypot(P0[:, 0], P0[:, 2]) < .17)); mascara = Image.new('L', (LADO, LADO)); lapis = ImageDraw.Draw(mascara)
    for t in U0[I0[perto[I0].all(1)]] * LADO: lapis.polygon([tuple(k) for k in t], fill=255, outline=255)
    carne = (np.asarray(mascara) > 0) & (velho[..., 0] > velho[..., 2] * 1.22); luz = velho.max(-1); velho = velho.copy(); velho[carne] = np.clip(np.outer((luz[carne] / np.median(luz[carne & (luz > .5)])) ** .7, pele * .95), 0, 1)
    # tira a cabeça antiga e junta as duas pinturas lado a lado
    meio = P0[I0].mean(1); fica = (meio[:, 1] < CORTE + .01) & ~((meio[:, 1] > 1.165) & (meio[:, 2] > .095));  # sem o queixo antigo
    I = np.concatenate([I0[fica], nf.astype(int) + len(P0)]); usa, novo = np.unique(I, return_inverse=True); I = novo.reshape(-1, 3); junta = lambda a, b: np.concatenate([a, b])[usa]
    osso1 = np.zeros((len(P1), 4), int); osso1[:, 0] = OSSOS.index('cabeca'); peso1 = np.tile([1., 0, 0, 0], (len(P1), 1)); indice = np.cumsum(fica) - 1
    P, N, U = junta(P0, P1), junta(N0, N1), junta(U0 * [.5, 1], nuv * [.5, 1] + [.5, 0]); assert len(P) < 65536 and np.isfinite(N).all()
    b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode(); roupa = {k: b64(indice[(r := np.frombuffer(base64.b64decode(x), '<u2').astype(int))[fica[r]]], '<u2') for k, x in d['roupa'].items()}
    Image.fromarray((np.concatenate([velho, tex], 1) * 255).astype('u1')).save(f'modelos/{nome}.webp', quality=88, method=6)
    json.dump({**d, 'roupa': roupa, 'pos': b64(P, '<f4'), 'nor': b64(N, '<f4'), 'uv': b64(U, '<f4'), 'idx': b64(I, '<u2'), 'osso': b64(junta(O0, osso1), 'u1'), 'peso': b64(junta(W0, peso1).round(3), '<f4')}, open(f'modelos/{nome}.json', 'w')); print(nome, len(I), 'triângulos', fica.sum(), 'do corpo', {k: len(base64.b64decode(x)) // 2 for k, x in roupa.items()})

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:4]))
