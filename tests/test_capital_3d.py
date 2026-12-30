import json
import math
import re
import unittest
from pathlib import Path
from unittest.mock import patch

from modules import map_movement

ABERTA, FECHADA = "0", "1"
REGIOES = ("capital_eldora", "pradaria_inicial", "floresta_sombria", "pedreira_granito", "campos_linho", "pico_grifo", "mina_ferro", "mina_ferro_2", "mina_ferro_3", "dungeon_01", "pantano_maldito", "forja_abandonada", "ruinas_valdhar", "picos_gelados", "deserto_ancestral")


class Mapas3DTests(unittest.TestCase):
    """O servidor confere os passos dos mapas 3D pelas paredes deles, e não pelas do mapa 2D."""

    def setUp(self):
        for cache in (map_movement._grid_3d, map_movement.region_geometry):
            cache.cache_clear()
            self.addCleanup(cache.cache_clear)

    def estado(self, x, y, regiao, cidade3d=True):
        return {"regiao": regiao, "cidade3d": cidade3d, "x": x, "y": y}

    def centro(self, valor, regiao):
        cell, rows = map_movement._grid_3d(regiao)
        for row, line in enumerate(rows[20:], 20):
            column = line.find(valor, 1)  # a borda pode ser parede
            if column > 0:
                return (column + 0.5) * cell, (row + 0.5) * cell
        self.fail("casa não encontrada")

    def test_tabela_cobre_o_mapa_inteiro(self):
        for regiao in REGIOES:
            with self.subTest(regiao):
                self.assertEqual(map_movement.region_geometry(regiao + "_3d")[:2], map_movement.region_geometry(regiao)[:2])

    def test_so_mapa_3d_com_o_aviso_usa_as_paredes_3d(self):
        for regiao in REGIOES:
            with self.subTest(regiao):
                self.assertEqual(map_movement.movement_region(self.estado(0, 0, regiao)), regiao + "_3d")
                self.assertEqual(map_movement.movement_region(self.estado(0, 0, regiao, cidade3d=False)), regiao)
                self.assertEqual(map_movement.movement_region(self.estado(0, 0, regiao, cidade3d="sim")), regiao)
        self.assertEqual(map_movement.movement_region(self.estado(0, 0, "regiao_sem_3d")), "regiao_sem_3d")

    def test_nome_de_regiao_inventado_nao_derruba_o_servidor(self):
        for nome in ("regiao_sem_3d_3d", "_3d", "../x_3d"):
            with self.subTest(nome):
                estado = self.estado(50, 50, nome)
                self.assertEqual(map_movement.region_geometry(map_movement.movement_region(estado)), (0.0, 0.0, ()))

    def test_parede_3d_barra(self):
        for regiao in REGIOES:
            with self.subTest(regiao):
                self.assertTrue(map_movement._collides(regiao + "_3d", *self.centro(FECHADA, regiao)))

    def test_limite_de_velocidade_continua(self):
        for regiao, x, y in (("capital_eldora", 1600, 1536), ("pradaria_inicial", 800, 608), ("floresta_sombria", 928, 700), ("pedreira_granito", 960, 1088), ("campos_linho", 960, 1088), ("pico_grifo", 992, 1408), ("mina_ferro", 960, 1408), ("mina_ferro_2", 960, 1088), ("mina_ferro_3", 960, 1088), ("dungeon_01", 256, 260), ("pantano_maldito", 960, 1072), ("forja_abandonada", 960, 1200), ("ruinas_valdhar", 992, 1232), ("picos_gelados", 960, 1232), ("deserto_ancestral", 960, 1200)):
            with self.subTest(regiao):
                _, novo_y, corrigido = map_movement.authorize_move(self.estado(x, y, regiao), x, y + 1000, now=1.0)
                self.assertTrue(corrigido)
                self.assertLessEqual(novo_y - y, map_movement.MAX_BUDGET)

    def test_quem_chega_dentro_de_uma_parede_vai_para_o_lugar_livre_mais_perto(self):
        for regiao in REGIOES:
            with self.subTest(regiao):
                x, y = map_movement.safe_position(regiao + "_3d", *self.centro(FECHADA, regiao))
                self.assertFalse(map_movement._collides(regiao + "_3d", x, y))

    def alcancadas(self, regiao, x, y):
        """Todas as casas a que se chega andando a partir de um ponto."""
        cell, rows = map_movement._grid_3d(regiao)
        fila, vistas = [(int(x // cell), int(y // cell))], set()
        while fila:
            casa = fila.pop()
            x, y = casa
            if casa in vistas or not (0 <= y < len(rows) and 0 <= x < len(rows[0])) or rows[y][x] == FECHADA:
                continue
            vistas.add(casa)
            fila += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        return [((a + 0.5) * cell, (b + 0.5) * cell) for a, b in vistas]

    def test_quem_volta_para_a_pradaria_chega_na_estrada(self):
        for regiao in ("floresta_sombria", "pedreira_granito", "campos_linho"):
            with self.subTest(regiao):
                mapa = json.loads((map_movement.REGIONS_DIR / f"{regiao}.tmj").read_text(encoding="utf-8"))
                zonas = next(c for c in mapa["layers"] if c["name"] == "Transicoes")["objects"]
                saidas = [{p["name"]: p["value"] for p in z["properties"]} for z in zonas]
                ponto = next(s for s in saidas if s["destino"] == "pradaria_inicial")
                x, y = ponto["nasce_x"] * 32, ponto["nasce_y"] * 32
                self.assertEqual(map_movement.safe_position("pradaria_inicial_3d", x, y)[:2], (x, y))

    def test_quem_vem_das_regioes_vizinhas_chega_na_trilha_do_pico(self):
        for x, y in ((960, 1760), (992, 192)):  # Campos de Linho e Mina de Ferro
            with self.subTest((x, y)):
                self.assertEqual(map_movement.safe_position("pico_grifo_3d", x, y)[:2], (x, y))

    def test_quem_entra_em_cada_andar_da_mina_chega_no_ponto_do_mapa(self):
        for regiao, x, y in (("mina_ferro", 960, 1760), ("mina_ferro", 960, 224), ("mina_ferro_2", 960, 1376), ("mina_ferro_2", 960, 320), ("mina_ferro_3", 960, 1376)):
            with self.subTest((regiao, x, y)):
                self.assertEqual(map_movement.safe_position(regiao + "_3d", x, y)[:2], (x, y))

    def test_quem_entra_nas_catacumbas_chega_na_sala_do_guardiao(self):
        self.assertEqual(map_movement.safe_position("dungeon_01_3d", 256, 224)[:2], (256, 224))

    def test_regioes_vizinhas_levam_uma_a_outra(self):
        for origem, destino in (("floresta_sombria", "pantano_maldito"), ("pantano_maldito", "floresta_sombria"), ("mina_ferro_3", "forja_abandonada"), ("forja_abandonada", "mina_ferro_3"), ("pico_grifo", "ruinas_valdhar"), ("ruinas_valdhar", "pico_grifo"), ("pradaria_inicial", "picos_gelados"), ("picos_gelados", "pradaria_inicial"), ("picos_gelados", "deserto_ancestral"), ("pantano_maldito", "deserto_ancestral"), ("deserto_ancestral", "picos_gelados"), ("deserto_ancestral", "pantano_maldito")):
            with self.subTest(origem):
                mapas = [json.loads((map_movement.REGIONS_DIR / f"{r}.tmj").read_text(encoding="utf-8")) for r in (origem, destino)]
                zonas, volta = [next(c for c in mapa["layers"] if c["name"] == "Transicoes")["objects"] for mapa in mapas]
                ponto = next(p for p in ({q["name"]: q["value"] for q in z["properties"]} for z in zonas) if p["destino"] == destino)
                x, y = ponto["nasce_x"] * 32, ponto["nasce_y"] * 32
                self.assertEqual(map_movement.safe_position(destino + "_3d", x, y)[:2], (x, y))
                self.assertFalse(map_movement._collides(destino, x, y))
                self.assertFalse(any(z["x"] <= x <= z["x"] + z["width"] and z["y"] <= y <= z["y"] + z["height"] for z in volta))

    def test_mapa_geral_tem_todas_as_estradas_do_jogo_e_nenhuma_a_mais(self):
        fonte = (Path(__file__).parents[1] / "static/js/mapa_geral.js").read_text(encoding="utf-8")
        desenhadas = {frozenset(par) for par in re.findall(r"'(\w+)>(\w+)':", fonte)}
        andar = lambda r: re.sub(r"^mina_ferro_\d$", "mina_ferro", r)
        reais = set()
        for arquivo in map_movement.REGIONS_DIR.glob("*.tmj"):
            for camada in json.loads(arquivo.read_text(encoding="utf-8"))["layers"]:
                for zona in camada.get("objects", []):
                    destino = {p["name"]: p["value"] for p in zona.get("properties", [])}.get("destino")
                    if destino and andar(destino) != andar(arquivo.stem):
                        reais.add(frozenset((andar(arquivo.stem), andar(destino))))
        self.assertEqual(desenhadas, reais)

    def test_o_mapa_2d_que_nasce_no_3d_tem_as_mesmas_paredes(self):
        for regiao in ("pantano_maldito", "forja_abandonada", "ruinas_valdhar", "picos_gelados", "deserto_ancestral"):
            with self.subTest(regiao):
                cell, rows = map_movement._grid_3d(regiao)
                mapa = json.loads((map_movement.REGIONS_DIR / f"{regiao}.tmj").read_text(encoding="utf-8"))
                paredes = next(c for c in mapa["layers"] if c["name"] == "colisao")["objects"]
                casas = {(x, y) for p in paredes for x in range(int(p["x"] // cell), int((p["x"] + p["width"]) // cell)) for y in range(int(p["y"] // cell), int((p["y"] + p["height"]) // cell))}
                self.assertEqual(casas, {(x, y) for y, linha in enumerate(rows) for x, casa in enumerate(linha) if casa == FECHADA})

    def test_zona_de_caca_barra_quem_nao_tem_nivel(self):
        falta = map_movement.nivel_que_falta
        self.assertEqual(falta({"level": 84}, "picos_gelados"), 85)
        self.assertEqual(falta({}, "picos_gelados"), 85)
        self.assertEqual(falta({"level": 85}, "picos_gelados"), 0)
        self.assertEqual(falta({"level": 94}, "deserto_ancestral"), 95)
        self.assertEqual(falta({"level": 95}, "deserto_ancestral"), 0)
        self.assertEqual(falta({"level": 1}, "pradaria_inicial"), 0)

    def test_da_para_chegar_em_cada_monstro(self):
        from modules.game_data.map_spawns import MAP_SPAWNS
        from modules.game_data.monsters import MONSTERS_DATA
        for regiao, x in (("forja_abandonada", 960), ("picos_gelados", 960), ("deserto_ancestral", 1472)):
            vistas, lugares = self.alcancadas(regiao, x, 1760), MAP_SPAWNS[regiao]
            self.assertEqual({s["monster_id"] for s in lugares}, {m["id"] for m in MONSTERS_DATA[regiao]})
            for s in lugares:
                with self.subTest(s["spawn_id"]):
                    self.assertLess(min(math.hypot(a - s["x"], b - s["y"]) for a, b in vistas), 24)

    def test_todo_premio_das_regioes_novas_existe(self):
        from modules.game_data.items import ITEMS_DATA
        from modules.game_data.monsters import MONSTERS_DATA
        for m in MONSTERS_DATA["pantano_maldito"] + MONSTERS_DATA["forja_abandonada"] + MONSTERS_DATA["picos_gelados"] + MONSTERS_DATA["deserto_ancestral"]:
            for premio in m["loot_table"]:
                for item in premio.get("pool") or [premio["item_id"]]:
                    with self.subTest(m["id"], item=item):
                        self.assertIn(item, ITEMS_DATA)

    def test_da_para_chegar_em_cada_monstro_e_poca_do_pantano(self):
        from modules.game_data.map_spawns import MAP_SPAWNS
        vistas = self.alcancadas("pantano_maldito", 960, 1792)
        pontos = [(s["x"], s["y"]) for s in MAP_SPAWNS["pantano_maldito"]] + [(7 * 32, 29 * 32), (12 * 32, 26 * 32)]
        self.assertEqual(len(pontos), 32)
        for x, y in pontos:
            with self.subTest((x, y)):
                self.assertLess(min(math.hypot(a - x, b - y) for a, b in vistas), 24)

    def test_da_para_chegar_perto_de_cada_runa_e_bau_das_catacumbas(self):
        """O jogo só deixa mexer a menos de 80 px do meio da peça."""
        mapa = json.loads((map_movement.REGIONS_DIR / "dungeon_01.tmj").read_text(encoding="utf-8"))
        vistas = self.alcancadas("dungeon_01", 256, 224)
        pecas = [o for c in mapa["layers"] if c["name"] == "objetos_mapa" for o in c["objects"] if o["type"] in ("dungeon_light", "dungeon_chest", "dungeon_chest_common")]
        self.assertEqual(len(pecas), 11)
        for peca in pecas:
            with self.subTest(peca["name"]):
                x, y = peca["x"] + peca["width"] / 2, peca["y"] + peca["height"] / 2
                self.assertLess(min(math.hypot(a - x, b - y) for a, b in vistas), 70)

    def test_saidas_e_lugares_sao_alcancaveis(self):
        """Do ponto de chegada dá para ir andando até cada zona [x, y, largura, altura] do mapa."""
        casos = {
            ("pradaria_inicial", 800, 608): {
                "capital": (1881, 806, 38, 116), "floresta": (809, 3, 104, 38), "pedreira": (932, 1880, 112, 38),
                "linho": (2, 565, 37, 92), "catacumbas": (465, 237, 56, 35), "portal": (1435, 450, 106, 60)},
            ("floresta_sombria", 928, 1824): {
                "pradaria": (896, 1868, 126, 50), "bruxa": (980, 300, 100, 60), "portal": (732, 1790, 104, 50),
                "ruina": (1280, 1120, 160, 40), "pântano": (0, 1000, 54, 128), "ninho": (1600, 1230, 160, 50), "sylas": (1080, 450, 110, 40)},
            ("pedreira_granito", 896, 128): {
                "pradaria": (874, 0, 163, 86), "borin": (140, 590, 60, 60), "portal": (510, 235, 100, 50),
                "rocha": (1440, 430, 70, 60), "patamar do oeste": (300, 400, 100, 60), "fundo da cava": (900, 1050, 100, 80),
                "bacia do sul": (450, 1500, 100, 80)},
            ("campos_linho", 1824, 944): {
                "pradaria": (1875, 880, 45, 109), "pico": (896, 0, 128, 64), "portal": (1030, 630, 104, 60),
                "linho do noroeste": (400, 250, 60, 50), "linho do nordeste": (1510, 220, 80, 50), "linho do sudeste": (1380, 1375, 80, 50),
                "linho do sudoeste": (290, 1535, 80, 50), "clareira": (1760, 1810, 90, 60), "urso": (1820, 1700, 60, 50)},
            ("pico_grifo", 960, 1760): {
                "linho": (896, 1856, 128, 64), "mina e ninho": (960, 64, 128, 64), "portal": (1140, 1850, 110, 60),
                "planalto": (900, 740, 100, 60), "mirante do leste": (1420, 1000, 60, 50), "terreiro do oeste": (500, 960, 60, 50),
                "margem do rio": (1700, 1390, 60, 60), "estrada de valdhar": (1850, 1523, 60, 64), "bosque do sudoeste": (310, 1780, 60, 50)},
            ("mina_ferro", 960, 1760): {
                "pico": (864, 1856, 224, 64), "andar 2": (896, 96, 192, 48), "portal": (1050, 1385, 110, 50),
                "ponte de corda": (944, 760, 80, 60), "galeria desabada": (260, 380, 60, 50), "cratera": (1520, 560, 60, 50),
                "ferro do leste": (1460, 1530, 90, 80), "ferro do norte": (1370, 560, 90, 90), "lago": (380, 1310, 80, 60)},
            ("mina_ferro_2", 960, 1376): {
                "andar 1": (864, 1472, 224, 32), "andar 3": (864, 256, 224, 32), "ferro 1": (1490, 1240, 90, 80), "ferro 2": (1620, 1240, 90, 80),
                "acampamento": (360, 1260, 60, 50), "carga do nordeste": (1510, 370, 80, 50)},
            ("mina_ferro_3", 960, 1376): {
                "andar 2": (864, 1440, 224, 32), "templo": (930, 740, 60, 50), "cemitério": (430, 910, 60, 60), "covil": (1450, 1010, 60, 60)},
            ("dungeon_01", 256, 224): {
                "saída": (901, 1868, 53, 43), "altar": (440, 600, 60, 40), "salão do rei": (880, 790, 40, 40), "salão do sul": (880, 1370, 60, 40),
                "sala redonda": (1380, 1580, 40, 40), "caverna": (190, 1600, 40, 40)},
            ("pantano_maldito", 960, 1792): {
                "floresta": (896, 1868, 128, 52), "portal": (1068, 1790, 104, 60), "runas": (930, 1040, 60, 60), "cemitério": (930, 250, 60, 60),
                "caminho da forja": (1720, 860, 60, 60), "deserto": (3, 300, 48, 104)},
            ("forja_abandonada", 960, 1760): {
                "mina": (896, 1850, 128, 38), "portal": (1058, 1770, 104, 60), "bigorna": (930, 1110, 60, 40), "cofre": (930, 440, 60, 40),
                "fornalhas": (300, 900, 60, 60), "canil": (1600, 900, 60, 60), "golens": (380, 1540, 60, 60), "autômatos": (1540, 1540, 60, 60), "caminho do pântano": (190, 320, 60, 40)},
            ("ruinas_valdhar", 992, 1760): {
                "pico": (928, 1868, 128, 44), "portal": (1087, 1690, 104, 60), "pátio dos guardas": (1550, 1540, 60, 60), "bairro": (880, 1240, 60, 60),
                "fonte": (960, 1010, 60, 40), "jardins": (1560, 1000, 60, 60), "trono": (1080, 240, 50, 40), "cais": (460, 300, 60, 60), "píer do navio": (180, 1260, 60, 60), "píer do farol": (200, 800, 60, 60)},
            ("picos_gelados", 960, 1760): {
                "pradaria": (896, 1868, 128, 44), "portal": (1074, 1690, 104, 60), "lebres": (340, 1540, 60, 60), "ursos": (1540, 1540, 60, 60), "lago": (930, 1090, 60, 60),
                "cristais": (290, 930, 60, 60), "caverna": (1570, 880, 60, 60), "gigante": (930, 600, 60, 60), "altar": (930, 330, 60, 40), "deserto": (64, 3, 128, 56)},
            ("deserto_ancestral", 1472, 1760): {
                "picos": (1424, 1868, 128, 44), "pântano": (336, 1868, 128, 44), "portal": (1599, 1700, 104, 60), "oásis": (930, 1180, 60, 50), "tenda das runas": (370, 1720, 60, 60), "escorpiões": (1590, 1200, 60, 60),
                "cobras": (290, 1150, 60, 60), "mar de areia": (1570, 620, 60, 60), "necrópole": (290, 560, 60, 60), "avenida": (930, 760, 60, 60), "porta da pirâmide": (930, 350, 60, 40)},
        }
        for (regiao, x, y), zonas in casos.items():
            vistas = self.alcancadas(regiao, x, y)
            for nome, (zx, zy, largura, altura) in zonas.items():
                with self.subTest(f"{regiao}: {nome}"):
                    self.assertTrue(any(zx <= a <= zx + largura and zy <= b <= zy + altura for a, b in vistas))

    def test_sem_a_tabela_volta_para_o_mapa_2d(self):
        with patch.object(map_movement, "CITY_3D_DIR", Path("nao_existe")):
            self.assertEqual(map_movement.movement_region(self.estado(0, 0, "capital_eldora")), "capital_eldora")


if __name__ == "__main__":
    unittest.main()
