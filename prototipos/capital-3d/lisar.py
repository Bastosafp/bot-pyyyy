"""Roda dentro do Blender: blender -b --factory-startup -P lisar.py -- entrada.npz saida.npz triângulos passadas luz
Solda a pele do monstro, subdivide, alisa, reduz, e traz da versão fina a direção da luz de cada ponto: some o facetado sem pesar mais."""
import sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

entrada, saida, tri, passadas, luz = sys.argv[sys.argv.index('--') + 1:]
d = np.load(entrada)

def objeto(nome, v, f):
    m = bpy.data.meshes.new(nome); m.from_pydata(v.tolist(), [], f.tolist()); m.update()
    o = bpy.data.objects.new(nome, m); bpy.context.collection.objects.link(o); return o

def arrays(o):
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles()
    v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', v); n = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('normal', n)
    f = np.empty(len(m.loop_triangles) * 3, np.int64); m.loop_triangles.foreach_get('vertices', f); return v.reshape(-1, 3), n.reshape(-1, 3), f.reshape(-1, 3)

o = objeto('bicho', d['v'], d['f'])
w = o.modifiers.new('solda', 'WELD'); w.merge_threshold = .0008
r = o.modifiers.new('fina', 'SUBSURF'); r.subdivision_type = 'SIMPLE'; r.levels = r.render_levels = 1
s = o.modifiers.new('liso', 'SMOOTH'); s.factor = .5; s.iterations = int(passadas)
fv, fn, ff = arrays(o)
a, b = np.concatenate([ff[:, [0, 1]], ff[:, [1, 2]], ff[:, [2, 0]]]).T
for _ in range(int(luz)):  # a luz escorre por cima das dobrinhas, sem mexer na forma
    m = fn.copy(); np.add.at(m, a, fn[b]); np.add.at(m, b, fn[a]); fn = m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
fina = objeto('fina', fv, ff); q = fina.modifiers.new('menos', 'DECIMATE'); q.ratio = min(1, int(tri) / len(ff)); q.use_collapse_triangulate = True
v, n, f = arrays(fina)
arv = BVHTree.FromPolygons([Vector(p) for p in fv], ff.tolist())
for i, p in enumerate(v):
    onde, _, k, _ = arv.find_nearest(Vector(p))
    if k is None: continue
    a = fv[ff[k]]; w = 1 / (np.linalg.norm(a - np.array(onde), axis=1) + 1e-6); m = (fn[ff[k]] * w[:, None]).sum(0); m /= np.linalg.norm(m) or 1
    if m @ n[i] > .3: n[i] = m
np.savez(saida, v=v, n=n, f=f); print('LISO', len(ff), '->', len(f))
