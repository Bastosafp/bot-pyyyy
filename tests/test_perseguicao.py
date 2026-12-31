"""Monstros que perseguem: quais são e até onde o servidor aceita a luta."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from modules.game_data.map_spawns import MAP_SPAWNS
from modules.map_movement import ALCANCE_PERSEGUIDOR, fora_do_alcance

import unittest


class PerseguicaoTest(unittest.TestCase):
    def test_so_o_goblin_da_capital_persegue(self):
        marcados = {(r, s["monster_id"]) for r, lista in MAP_SPAWNS.items() for s in lista if s.get("persegue")}
        self.assertEqual(marcados, {("capital_eldora", "goblin_batedor")})

    def test_luta_so_abre_perto_do_ponto_dele(self):
        goblin = {"persegue": True, "x": 2560, "y": 2944}
        self.assertFalse(fora_do_alcance(goblin, {"x": 2560, "y": 2944 + ALCANCE_PERSEGUIDOR - 1}))
        self.assertTrue(fora_do_alcance(goblin, {"x": 2560 - ALCANCE_PERSEGUIDOR - 1, "y": 2944}))

    def test_demais_monstros_e_quem_nao_esta_online_seguem_como_antes(self):
        self.assertFalse(fora_do_alcance({"x": 0, "y": 0}, {"x": 9999, "y": 9999}))
        self.assertFalse(fora_do_alcance({"persegue": True, "x": 0, "y": 0}, None))
        self.assertFalse(fora_do_alcance(None, {"x": 1, "y": 1}))


if __name__ == "__main__":
    unittest.main()
