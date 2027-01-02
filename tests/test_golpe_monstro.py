"""Cada monstro com golpe próprio usa a skill dele no contra-ataque."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from modules.combat.golpe_monstro import cura_do_golpe, dano_do_golpe, sortear_golpe
from modules.game_data.monsters import GOLPE_PROPRIO, MONSTER_SKILLS_DB, MONSTERS_DATA


class Dado:
    def __init__(self, valor):
        self.valor = valor

    def random(self):
        return self.valor


class GolpeMonstroTest(unittest.TestCase):
    def test_todo_golpe_ligado_tem_dano_e_monstro_de_verdade(self):
        ids = {m["id"] for lista in MONSTERS_DATA.values() for m in lista}
        for monstro, golpe in GOLPE_PROPRIO.items():
            with self.subTest(monstro):
                self.assertIn(monstro, ids)
                self.assertIn("damage_mult", MONSTER_SKILLS_DB[golpe])

    def test_golpe_proprio_soma_no_maximo_um_quinto_no_dano_medio(self):
        for golpe in set(GOLPE_PROPRIO.values()):
            ficha = MONSTER_SKILLS_DB[golpe]
            self.assertLessEqual(ficha["chance"] * (ficha["damage_mult"] - 1), 0.2 + 1e-9, golpe)

    def test_sai_conforme_a_chance(self):
        self.assertEqual(sortear_golpe("slime_verde", Dado(0.0))["id"], "gosma_pegajosa")
        self.assertIsNone(sortear_golpe("slime_verde", Dado(0.99)))
        self.assertIsNone(sortear_golpe("lobo_que_nao_tem", Dado(0.0)))

    def test_dano(self):
        golpe = sortear_golpe("goblin_batedor", Dado(0.0))
        self.assertEqual(dano_do_golpe(10, golpe), 14)
        self.assertEqual(dano_do_golpe(0, golpe), 0)
        self.assertEqual(dano_do_golpe(1, MONSTER_SKILLS_DB["gosma_pegajosa"]), 1)
        self.assertEqual(dano_do_golpe(10, None), 10)

    def test_cura_so_quando_acerta_e_ate_a_vida_cheia(self):
        drena = sortear_golpe("slime_escuridao", Dado(0.0))
        self.assertEqual(cura_do_golpe(drena, 5, 30, 60), 6)
        self.assertEqual(cura_do_golpe(drena, 5, 58, 60), 2)
        self.assertEqual(cura_do_golpe(drena, 0, 30, 60), 0)
        self.assertEqual(cura_do_golpe(sortear_golpe("slime_terra", Dado(0.0)), 5, 30, 60), 0)


if __name__ == "__main__":
    unittest.main()
