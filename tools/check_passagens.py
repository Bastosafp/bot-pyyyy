"""Confere as passagens entre mapas e os monstros: ninguém pode nascer em parede, longe da porta por onde entrou ou sem caminho até as saídas."""
import json
import math
import sys
from collections import deque
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
sys.stdout.reconfigure(encoding="utf-8")
import modules.map_movement as mm  # noqa: E402
from modules.game_data.map_spawns import MAP_SPAWNS  # noqa: E402

LONGE = 5  # blocos entre o ponto de chegada e a porta de volta
SEM_VOLTA_PERTO = {("pradaria_inicial", "dungeon_01")}  # a saída das Catacumbas fica do outro lado, de propósito


def zonas(regiao):
    mapa = json.loads((RAIZ / f"static/regions/{regiao}.tmj").read_text(encoding="utf-8"))
    for camada in mapa["layers"]:
        for obj in camada.get("objects", []) if camada["name"] == "Transicoes" else []:
            yield {p["name"]: p["value"] for p in obj.get("properties", [])}, (obj["x"], obj["y"], obj["width"], obj["height"])


def alcance(regiao, x, y):
    casa, linhas = mm._grid_3d(regiao)
    vistos, fila = {(int(y // casa), int(x // casa))}, deque([(int(y // casa), int(x // casa))])
    while fila:
        a, b = fila.popleft()
        for n in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
            if 0 <= n[0] < len(linhas) and 0 <= n[1] < len(linhas[0]) and n not in vistos and linhas[n[0]][n[1]] != "1":
                vistos.add(n)
                fila.append(n)
    return casa, vistos


def distancia(z, x, y):
    return math.hypot(max(z[0] - x, 0, x - z[0] - z[2]), max(z[1] - y, 0, y - z[1] - z[3])) / 32


def main():
    portas, erros, andavel = {r: list(zonas(r)) for r in mm.FILES_3D}, [], {}
    for origem, lista in portas.items():
        for prop, _ in lista:
            destino, x, y = prop["destino"], prop["nasce_x"] * 32, prop["nasce_y"] * 32
            nome = f"{origem} -> {destino}"
            if mm._collides(destino + mm.SUFFIX_3D, x, y):
                erros.append(f"{nome}: nasce na parede")
                continue
            casa, vistos = andavel[destino] = alcance(destino, x, y)
            volta = min((distancia(z, x, y) for p, z in portas[destino] if p["destino"] == origem), default=math.inf)
            if volta > LONGE and (origem, destino) not in SEM_VOLTA_PERTO:
                erros.append(f"{nome}: nasce a {volta:.0f} blocos da porta")
            for p, z in portas[destino]:
                if distancia(z, x, y) == 0:
                    erros.append(f"{nome}: nasce dentro da saída para {p['destino']}")
                if not any(z[0] <= (b + .5) * casa < z[0] + z[2] and z[1] <= (a + .5) * casa < z[1] + z[3] for a, b in vistos):
                    erros.append(f"{nome}: sem caminho até a saída para {p['destino']}")
    for regiao, (casa, vistos) in andavel.items():
        erros += [f"{m['spawn_id']}: nasce fora do chão" for m in MAP_SPAWNS.get(regiao, []) if (int(m["y"] // casa), int(m["x"] // casa)) not in vistos]
    print("\n".join(erros) or f"OK: {sum(map(len, portas.values()))} passagens e todos os monstros em lugar certo.")
    return bool(erros)


if __name__ == "__main__":
    sys.exit(main())
