"""Escreve o .tmj das regiões em que o 3D é o original (Pântano, Forja, Valdhar, Picos Gelados e Deserto), a partir das paredes do 3D.

Mudou a região? Gere de novo o colisoes_*.json dela (docs/capital-3d.md) e rode este script.
Uso: python tools/gerar_mapa_3d.py
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
FECHADA = "1"
# portal: canto da área de toque; saidas: nome, x, y, largura, altura, destino e chegada em blocos
REGIOES = {
    "pantano_maldito": {
        "tabela": "colisoes_pantano.json", "portal": ("Portal do Pântano", 1068, 1771),
        "saidas": [("Volta à Floresta Sombria", 896, 1868, 128, 52, "floresta_sombria", 4, 33), ("Passarela para o Deserto", 3, 300, 48, 104, "deserto_ancestral", 12, 55)],
    },
    "forja_abandonada": {
        "tabela": "colisoes_forja.json", "portal": ("Portal da Forja", 1058, 1749),
        "saidas": [("Volta à Mina de Ferro", 896, 1850, 128, 38, "mina_ferro_3", 30, 8)],
    },
    "ruinas_valdhar": {
        "tabela": "colisoes_valdhar.json", "portal": ("Portal de Valdhar", 1087, 1667),
        "saidas": [("Volta ao Pico do Grifo", 928, 1868, 128, 44, "pico_grifo", 55, 49)],
    },
    "picos_gelados": {
        "tabela": "colisoes_picos.json", "portal": ("Portal dos Picos", 1074, 1667),
        "saidas": [("Volta à Pradaria", 896, 1868, 128, 44, "pradaria_inicial", 38, 4), ("Descida para o Deserto", 64, 3, 128, 56, "deserto_ancestral", 46, 55)],
    },
    "deserto_ancestral": {
        "tabela": "colisoes_deserto.json", "portal": ("Portal do Deserto", 1599, 1680),
        "saidas": [("Volta aos Picos Gelados", 1424, 1868, 128, 44, "picos_gelados", 4, 4), ("Volta ao Pântano", 336, 1868, 128, 44, "pantano_maldito", 4, 11)],
    },
}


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


def mapa(regiao, dados, tabela):
    paredes = [objeto(i, "", *r) for i, r in enumerate(retangulos(tabela["linhas"], tabela["celula"]), 1)]
    n = len(paredes)
    portal = objeto(n + 1, *dados["portal"], 103.333, 106, propriedades(portal_id=regiao, spawn_offset_x=0, spawn_offset_y=-20, tipo="portal_regiao"))
    saidas = [objeto(n + 1 + i, *s[:5], propriedades(destino=s[5], nasce_x=s[6], nasce_y=s[7])) for i, s in enumerate(dados["saidas"], 1)]
    chao = {"data": list(range(1, 3601)), "height": 60, "id": 1, "name": "Chao", "opacity": 1, "type": "tilelayer", "visible": True, "width": 60, "x": 0, "y": 0}
    imagem = {"columns": 60, "firstgid": 1, "image": f"../images/tilesets/{regiao}_base.jpg", "imageheight": 1920, "imagewidth": 1920, "margin": 0, "name": "chao", "spacing": 0, "tilecount": 3600, "tileheight": 32, "tilewidth": 32}
    return {
        "compressionlevel": -1, "height": 60, "infinite": False, "nextlayerid": 5, "nextobjectid": n + 2 + len(saidas), "orientation": "orthogonal", "renderorder": "right-down",
        "tiledversion": "1.12.2", "tileheight": 32, "tilewidth": 32, "type": "map", "version": "1.10", "width": 60, "tilesets": [imagem],
        "layers": [chao, camada(2, "Portais", [portal]), camada(3, "colisao", paredes), camada(4, "Transicoes", saidas)],
    }


if __name__ == "__main__":
    for regiao, dados in REGIOES.items():
        tabela = json.loads((RAIZ / "static/capital3d" / dados["tabela"]).read_text(encoding="utf-8"))
        resultado = mapa(regiao, dados, tabela)
        (RAIZ / f"static/regions/{regiao}.tmj").write_text(json.dumps(resultado, ensure_ascii=False, indent=1), encoding="utf-8")
        print(regiao, len(resultado["layers"][2]["objects"]), "paredes")
