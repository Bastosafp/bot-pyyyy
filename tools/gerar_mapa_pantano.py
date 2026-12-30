"""Escreve static/regions/pantano_maldito.tmj a partir das paredes do Pântano 3D.

Aqui o 3D é o original: mudou static/capital3d/pantano.js, gere de novo colisoes_pantano.json
(docs/capital-3d.md) e rode este script. Uso: python tools/gerar_mapa_pantano.py
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
FECHADA = "1"


def retangulos(linhas, lado):
    """Junta as casas fechadas em retângulos: primeiro na linha, depois as linhas iguais embaixo."""
    prontos, abertos = [], {}
    for y, linha in enumerate(linhas + ["0" * len(linhas[0])]):
        trechos, x = set(), 0
        while x < len(linha):
            fim = x
            while fim < len(linha) and linha[fim] == FECHADA:
                fim += 1
            if fim > x:
                trechos.add((x, fim))
            x = max(fim, x + 1)
        for trecho in [t for t in abertos if t not in trechos]:
            topo = abertos.pop(trecho)
            prontos.append((trecho[0] * lado, topo * lado, (trecho[1] - trecho[0]) * lado, (y - topo) * lado))
        for trecho in trechos:
            abertos.setdefault(trecho, y)
    return prontos


def propriedades(**valores):
    return [{"name": n, "type": "int" if isinstance(v, int) else "string", "value": v} for n, v in valores.items()]


def objeto(numero, nome, x, y, largura, altura, props=None):
    dados = {"id": numero, "name": nome, "opacity": 1, "rotation": 0, "type": "", "visible": True, "x": x, "y": y, "width": largura, "height": altura}
    return {**dados, "properties": props} if props else dados


def camada(numero, nome, objetos):
    return {"draworder": "topdown", "id": numero, "name": nome, "objects": objetos, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0}


def mapa(tabela):
    paredes = [objeto(i, "", *r) for i, r in enumerate(retangulos(tabela["linhas"], tabela["celula"]), 1)]
    n = len(paredes)
    portal = objeto(n + 1, "Portal do Pântano", 1068, 1771, 103.333, 106, propriedades(portal_id="pantano_maldito", spawn_offset_x=0, spawn_offset_y=-20, tipo="portal_regiao"))
    volta = objeto(n + 2, "Volta à Floresta Sombria", 896, 1868, 128, 52, propriedades(destino="floresta_sombria", nasce_x=4, nasce_y=33))
    chao = {"data": list(range(1, 3601)), "height": 60, "id": 1, "name": "Chao", "opacity": 1, "type": "tilelayer", "visible": True, "width": 60, "x": 0, "y": 0}
    imagem = {"columns": 60, "firstgid": 1, "image": "../images/tilesets/pantano_maldito_base.jpg", "imageheight": 1920, "imagewidth": 1920, "margin": 0, "name": "chao", "spacing": 0, "tilecount": 3600, "tileheight": 32, "tilewidth": 32}
    return {
        "compressionlevel": -1, "height": 60, "infinite": False, "nextlayerid": 5, "nextobjectid": n + 3, "orientation": "orthogonal", "renderorder": "right-down",
        "tiledversion": "1.12.2", "tileheight": 32, "tilewidth": 32, "type": "map", "version": "1.10", "width": 60, "tilesets": [imagem],
        "layers": [chao, camada(2, "Portais", [portal]), camada(3, "colisao", paredes), camada(4, "Transicoes", [volta])],
    }


if __name__ == "__main__":
    tabela = json.loads((RAIZ / "static/capital3d/colisoes_pantano.json").read_text(encoding="utf-8"))
    resultado = mapa(tabela)
    (RAIZ / "static/regions/pantano_maldito.tmj").write_text(json.dumps(resultado, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(resultado["layers"][2]["objects"]), "paredes")
