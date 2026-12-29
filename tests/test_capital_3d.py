import unittest
from unittest.mock import patch

from modules import map_movement

ABERTA, FECHADA = "0", "1"


class Capital3DTests(unittest.TestCase):
    """O servidor confere os passos da Capital 3D pelas paredes dela, e não pelas do mapa 2D."""

    def setUp(self):
        map_movement._city_3d_grid.cache_clear()
        map_movement.region_geometry.cache_clear()
        self.addCleanup(map_movement._city_3d_grid.cache_clear)
        self.addCleanup(map_movement.region_geometry.cache_clear)

    def estado(self, x, y, cidade3d=True, regiao="capital_eldora"):
        return {"regiao": regiao, "cidade3d": cidade3d, "x": x, "y": y}

    def centro(self, valor):
        cell, rows = map_movement._city_3d_grid()
        for row, line in enumerate(rows[20:], 20):
            column = line.find(valor)
            if column > 0:
                return (column + 0.5) * cell, (row + 0.5) * cell
        self.fail("casa não encontrada")

    def test_tabela_cobre_o_mapa_inteiro(self):
        largura, altura, _ = map_movement.region_geometry(map_movement.CITY_3D_REGION)
        self.assertEqual((largura, altura), map_movement.region_geometry("capital_eldora")[:2])

    def test_so_a_capital_com_o_aviso_usa_as_paredes_3d(self):
        regiao = map_movement.movement_region
        self.assertEqual(regiao(self.estado(0, 0)), map_movement.CITY_3D_REGION)
        self.assertEqual(regiao(self.estado(0, 0, cidade3d=False)), "capital_eldora")
        self.assertEqual(regiao(self.estado(0, 0, cidade3d="sim")), "capital_eldora")
        self.assertEqual(regiao(self.estado(0, 0, regiao="pradaria_inicial")), "pradaria_inicial")

    def test_parede_3d_barra_e_limite_de_velocidade_continua(self):
        x, y = self.centro(FECHADA)
        self.assertTrue(map_movement._collides(map_movement.CITY_3D_REGION, x, y))
        praca = self.estado(1600, 1536)
        novo_x, novo_y, corrigido = map_movement.authorize_move(praca, 1600, 2600, now=1.0)
        self.assertTrue(corrigido)
        self.assertLessEqual(novo_y - 1536, map_movement.MAX_BUDGET)

    def test_quem_chega_dentro_de_uma_casa_vai_para_a_rua_mais_perto(self):
        x, y = map_movement.safe_position(map_movement.CITY_3D_REGION, *self.centro(FECHADA))
        self.assertFalse(map_movement._collides(map_movement.CITY_3D_REGION, x, y))

    def test_sem_a_tabela_volta_para_o_mapa_2d(self):
        with patch.object(map_movement, "CITY_3D_FILE", map_movement.REGIONS_DIR / "nao_existe.json"):
            self.assertEqual(map_movement.movement_region(self.estado(0, 0)), "capital_eldora")


if __name__ == "__main__":
    unittest.main()
