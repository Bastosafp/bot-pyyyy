"""Faz a versão leve de um corpo, usada nos outros jogadores do mapa: menos triângulos, pintura menor, mesmos ossos.
Uso: python corpo_leve.py necromante [triangulos]. Lê modelos/<nome> e grava modelos/<nome>_leve."""
import base64, json, sys
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image
from scipy.spatial import cKDTree
from preparar_modelo import assar, desdobrar, marcar_roupa

LADO, MAOS = 512, .22  # MAOS = parte dos triângulos das mãos que fica antes de reduzir o resto: elas são pequenas na tela

def main(nome, tri=4500):
    d = json.load(open(f'modelos/{nome}.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n); b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode()
    P, I, U = le('pos', '<f4', 3).astype(float), le('idx', '<u2', 3).astype(int), le('uv', '<f4', 2); img = np.asarray(Image.open(f'modelos/{nome}.webp').convert('RGB'), float) / 255; H, L = img.shape[:2]
    o = trimesh.Trimesh(P, I, process=False); pts, fi = trimesh.sample.sample_surface(o, 700000, seed=1); q = (U[I[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip((q[:, 1] * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]
    s = trimesh.Trimesh(P, I, process=False); s.merge_vertices(merge_tex=True, merge_norm=True); s.update_faces(s.nondegenerate_faces()); mao = np.zeros(len(I), bool); mao[np.frombuffer(base64.b64decode(d['roupa']['mao']), '<u2')] = True
    mao = mao[cKDTree(P[I].mean(1)).query(s.triangles_center)[1]]; menos = lambda m, n: fast_simplification.simplify(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32), target_count=int(n), agg=4)
    partes = [trimesh.Trimesh(*menos(s.submesh([np.flatnonzero(k)], append=True), n)) for k, n in ((~mao, tri - tri * MAOS), (mao, tri * MAOS))]; s = trimesh.util.concatenate(partes); grupos = trimesh.graph.connected_components(s.face_adjacency, nodes=np.arange(len(s.faces))); s.update_faces(np.concatenate([g for g in grupos if len(g) > 11])); s = desdobrar(s)  # sem lascas soltas de cabelo
    s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices()
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(s.vertex_normals, np.float32)); op = xatlas.PackOptions(); op.resolution = LADO; op.padding = 2; op.bilinear = True; atlas.generate(pack_options=op); vm, f, uv = atlas[0]; v, n = np.asarray(s.vertices)[vm], np.asarray(s.vertex_normals)[vm]; assert np.isfinite(n).all()
    tex, cheio = assar(v, n, f, uv, LADO, pts, o.face_normals[fi], cor); Image.fromarray((tex * 255).astype('u1')).save(f'modelos/{nome}_leve.webp', quality=88, method=6); perto = cKDTree(P).query(v)[1]
    fora = ('pos', 'nor', 'uv', 'idx', 'osso', 'peso', 'roupa'); json.dump({**{k: x for k, x in d.items() if k not in fora}, 'pos': b64(v, '<f4'), 'nor': b64(n, '<f4'), 'uv': b64(uv, '<f4'), 'idx': b64(f, '<u2'), 'osso': b64(le('osso', 'u1', 4)[perto], 'u1'), 'peso': b64(le('peso', '<f4', 4)[perto], '<f4')}, open(f'modelos/{nome}_leve.json', 'w')); print(nome, len(I), '->', len(f), 'triângulos', len(v), 'vértices, pintura', round(cheio * 100), '%'); marcar_roupa(nome + '_leve')

if __name__ == '__main__':
    main(sys.argv[1], *map(int, sys.argv[2:3]))
