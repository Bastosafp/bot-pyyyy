import unittest
from pathlib import Path
from unittest.mock import patch

from modules import map_movement

ABERTA, FECHADA = "0", "1"
REGIOES = ("capital_eldora", "pradaria_inicial")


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
            column = line.find(valor)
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
        self.assertEqual(map_movement.movement_region(self.estado(0, 0, "floresta_sombria")), "floresta_sombria")

    def test_nome_de_regiao_inventado_nao_derruba_o_servidor(self):
        for nome in ("floresta_sombria_3d", "_3d", "../x_3d"):
            with self.subTest(nome):
                estado = self.estado(50, 50, nome)
                self.assertEqual(map_movement.region_geometry(map_movement.movement_region(estado)), (0.0, 0.0, ()))

    def test_parede_3d_barra(self):
        for regiao in REGIOES:
            with self.subTest(regiao):
                self.assertTrue(map_movement._collides(regiao + "_3d", *self.centro(FECHADA, regiao)))

    def test_limite_de_velocidade_continua(self):
        for regiao, x, y in (("capital_eldora", 1600, 1536), ("pradaria_inicial", 800, 608)):
            with self.subTest(regiao):
                _, novo_y, corrigido = map_movement.authorize_move(self.estado(x, y, regiao), x, y + 1000, now=1.0)
                self.assertTrue(corrigido)
                self.assertLessEqual(novo_y - y, map_movement.MAX_BUDGET)

    def test_quem_chega_dentro_de_uma_parede_vai_para_o_lugar_livre_mais_perto(self):
        for regiao in REGIOES:
            with self.subTest(regiao):
                x, y = map_movement.safe_position(regiao + "_3d", *self.centro(FECHADA, regiao))
                self.assertFalse(map_movement._collides(regiao + "_3d", x, y))

    def test_todas_as_saidas_da_pradaria_sao_alcancaveis(self):
        """Do meio da estrada dá para ir andando até cada saída, à tumba, ao portal e às casas."""
        cell, rows = map_movement._grid_3d("pradaria_inicial")
        fila, vistas = [(int(800 // cell), int(608 // cell))], set()
        while fila:
            casa = fila.pop()
            x, y = casa
            if casa in vistas or not (0 <= y < len(rows) and 0 <= x < len(rows[0])) or rows[y][x] == FECHADA:
                continue
            vistas.add(casa)
            fila += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        zonas = {"capital": (1881, 806, 38, 116), "floresta": (809, 3, 104, 38), "pedreira": (932, 1880, 112, 38),
                 "linho": (2, 565, 37, 92), "catacumbas": (465, 237, 56, 35), "portal": (1435, 450, 106, 60)}
        for nome, (x, y, largura, altura) in zonas.items():
            with self.subTest(nome):
                self.assertTrue(any(x <= (a + 0.5) * cell <= x + largura and y <= (b + 0.5) * cell <= y + altura for a, b in vistas))

    def test_sem_a_tabela_volta_para_o_mapa_2d(self):
        with patch.object(map_movement, "CITY_3D_DIR", Path("nao_existe")):
            self.assertEqual(map_movement.movement_region(self.estado(0, 0, "capital_eldora")), "capital_eldora")


if __name__ == "__main__":
    unittest.main()
