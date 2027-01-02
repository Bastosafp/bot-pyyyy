"""Versão de longe dos monstros de gelatina: `python longe.py modelos/mob_x.json ...` grava `idx_longe`, uma lista curta de triângulos que usa
os mesmos pontos e a mesma pintura. Junta cada ponto num vizinho (nunca cria ponto novo), sempre o que menos estraga a forma."""
import base64, heapq, json, sys
import numpy as np

TRI = 900

def reduzir(pos, idx, alvo=TRI):
    _, lugar = np.unique(pos.round(5), axis=0, return_inverse=True); lugar = lugar.ravel(); P = np.zeros((lugar.max() + 1, 3)); P[lugar] = pos
    faces = [list(map(int, f)) for f in idx.reshape(-1, 3) if len({lugar[i] for i in f}) == 3]; vivas = set(range(len(faces))); de = [set() for _ in P]; Q = np.zeros((len(P), 4, 4))
    def normal(a, b, c): return np.cross(b - a, c - a)
    for k, f in enumerate(faces):
        q = [lugar[i] for i in f]; n = normal(*P[q]); l = np.linalg.norm(n) or 1; pl = np.append(n / l, -(n / l) @ P[q[0]]); m = np.outer(pl, pl) * l
        for i in q: de[i].add(k); Q[i] += m
    lados = {}
    for f in faces:
        for i in range(3): e = tuple(sorted((lugar[f[i]], lugar[f[i - 1]]))); lados[e] = lados.get(e, 0) + 1
    beira = {i for e, n in lados.items() if n != 2 for i in e}  # a borda de um buraco não se mexe: encolheria
    def viz(a): return {lugar[i] for k in de[a] for i in faces[k]} - {a}
    def custo(a, b): h = np.append(P[b], 1); return h @ (Q[a] + Q[b]) @ h + 1e-7 * ((P[a] - P[b]) ** 2).sum()
    def troca(a, b):
        """Para cada ponto da pintura em `a`, o que ele vira em `b` sem sair do mesmo recorte; None se algum não tem para onde ir."""
        para = {}
        for k in de[a]:
            f = faces[k]; w = [i for i in f if lugar[i] == b]
            if w: para.setdefault(next(i for i in f if lugar[i] == a), w[0])
        return para if all(i in para for k in de[a] for i in faces[k] if lugar[i] == a) else None
    fila = [(custo(a, b), a, b) for a in range(len(P)) if a not in beira for b in viz(a)]; heapq.heapify(fila)
    while len(vivas) > alvo and fila:
        c, a, b = heapq.heappop(fila)
        if not de[a] or not de[b] or b not in viz(a): continue
        novo = custo(a, b)
        if novo > c * 1.0001 + 1e-15: heapq.heappush(fila, (novo, a, b)); continue
        para = troca(a, b)
        if para is None or len(viz(a) & viz(b)) != 2: continue
        ficam = [k for k in de[a] if b not in [lugar[i] for i in faces[k]]]; ruim = False
        for k in ficam:
            q = [lugar[i] for i in faces[k]]; r = [b if i == a else i for i in q]; n, m = normal(*P[q]), normal(*P[r])
            if n @ m < .3 * np.linalg.norm(n) * np.linalg.norm(m) or np.linalg.norm(m) < 1e-9: ruim = True; break
        if ruim: continue
        for k in list(de[a]):
            if k in ficam: faces[k] = [para[i] if lugar[i] == a else i for i in faces[k]]; de[b].add(k)
            else:
                vivas.discard(k)
                for i in faces[k]: de[lugar[i]].discard(k)
        de[a] = set(); Q[b] += Q[a]
        for v in viz(b):
            for x, y in ((b, v), (v, b)):
                if x not in beira: heapq.heappush(fila, (custo(x, y), x, y))
    return np.array([faces[k] for k in sorted(vivas)], np.uint16).ravel()

def aplicar(arq):
    d = json.load(open(arq)); ler = lambda c, t: np.frombuffer(base64.b64decode(d[c]), t); idx = ler('idx', np.uint16); novo = reduzir(ler('pos', np.float32).reshape(-1, 3).astype(float), idx)
    d['idx_longe'] = base64.b64encode(novo.tobytes()).decode(); json.dump(d, open(arq, 'w')); print(arq.split('mob_')[-1], len(idx) // 3, '->', len(novo) // 3, 'pontos', len(np.unique(novo)), flush=True)

if __name__ == '__main__':
    t = np.stack(np.meshgrid(np.arange(9.), np.arange(9.)), -1).reshape(-1, 2); q = np.array([[j * 9 + i, j * 9 + i + 1, j * 9 + i + 9, j * 9 + i + 1, j * 9 + i + 10, j * 9 + i + 9] for j in range(8) for i in range(8)])
    r = reduzir(np.c_[t, np.zeros(81)], q.ravel(), 20).reshape(-1, 3); A, B = t[r[:, 1]] - t[r[:, 0]], t[r[:, 2]] - t[r[:, 0]]; a = A[:, 0] * B[:, 1] - A[:, 1] * B[:, 0]; assert len(r) < 128 and abs(a.sum() / 2 - 64) < 1e-6 and (a > 0).all()  # chapa lisa: menos triângulos, sem virar do avesso
    for arq in sys.argv[1:]: aplicar(arq)
