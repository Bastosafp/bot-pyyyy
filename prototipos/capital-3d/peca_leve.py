"""Alivia uma peça já pronta, no lugar: menos triângulos e pintura menor, mesmos ossos. Os campos da peça (tira, cobre, aperta) vêm de PECAS.
Uso: python peca_leve.py peitoral_ferro 7000 768"""
import base64, hashlib, json, sys
import fast_simplification, numpy as np, trimesh, xatlas
from PIL import Image
from scipy.spatial import cKDTree
from preparar_modelo import PECAS, assar

def main(nome, tri, lado):
    d = json.load(open(f'modelos/{nome}.json')); le = lambda k, t, n: np.frombuffer(base64.b64decode(d[k]), t).reshape(-1, n); b64 = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode()
    P, I, U = le('pos', '<f4', 3).astype(float), le('idx', '<u2', 3).astype(int), le('uv', '<f4', 2); img = np.asarray(Image.open(f'modelos/{nome}.webp').convert('RGB'), float) / 255; H, L = img.shape[:2]
    o = trimesh.Trimesh(P, I, process=False); pts, fi = trimesh.sample.sample_surface(o, 700000, seed=1); q = (U[I[fi]] * trimesh.triangles.points_to_barycentric(o.triangles[fi], pts)[..., None]).sum(1); cor = img[np.clip((q[:, 1] * H).astype(int), 0, H - 1), np.clip((q[:, 0] * L).astype(int), 0, L - 1)]
    s = trimesh.Trimesh(P, I, process=False); s.merge_vertices(merge_tex=True, merge_norm=True); s.update_faces(s.nondegenerate_faces())
    s = trimesh.Trimesh(*fast_simplification.simplify(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.int32), target_count=tri, agg=4)); s.update_faces(s.nondegenerate_faces()); s.remove_unreferenced_vertices()
    atlas = xatlas.Atlas(); atlas.add_mesh(np.asarray(s.vertices, np.float32), np.asarray(s.faces, np.uint32), np.asarray(s.vertex_normals, np.float32)); op = xatlas.PackOptions(); op.resolution = lado; op.padding = 2; op.bilinear = True; atlas.generate(pack_options=op); vm, f, uv = atlas[0]; v, n = np.asarray(s.vertices)[vm], np.asarray(s.vertex_normals)[vm]; assert np.isfinite(n).all() and len(v) < 65536
    tex, _ = assar(v, n, f, uv, lado, pts, o.face_normals[fi], cor); Image.fromarray((tex * 255).astype('u1')).save(f'modelos/{nome}.webp', quality=88, method=6); perto = cKDTree(P).query(v)[1]
    novo = {**d, **{k: PECAS[nome][k] for k in ('cobre', 'aperta', 'tira') if k in PECAS[nome]}, 'pos': b64(v, '<f4'), 'nor': b64(n, '<f4'), 'uv': b64(uv, '<f4'), 'idx': b64(f, '<u2'), 'osso': b64(le('osso', 'u1', 4)[perto], 'u1'), 'peso': b64(le('peso', '<f4', 4)[perto], '<f4'), 'pintura': hashlib.md5(open(f'modelos/{nome}.webp', 'rb').read()).hexdigest()[:8]}
    json.dump(novo, open(f'modelos/{nome}.json', 'w')); print(nome, len(I), '->', len(f), 'triângulos', len(v), 'vértices')

if __name__ == '__main__': main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]))
