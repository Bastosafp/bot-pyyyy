"""Invasão do Reino: a força dos inimigos segue o nível e o número de heróis."""
import os
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

import test_invasao_necromante as base
from modules.combat.invasao_forca import ajustar


def frente(lacaios=3):
    return [{"id": "chefe", "is_boss": True, "hp": 1500, "max_hp": 1500, "attack": 20, "defense": 8}] + [
        {"id": f"m{i}", "hp": 50, "max_hp": 100, "attack": 3, "defense": 2} for i in range(lacaios)]


class ForcaTest(unittest.TestCase):
    def test_cresce_com_o_nivel_com_o_grupo_e_com_a_onda(self):
        chefe = lambda niveis, onda=1: ajustar(frente(), niveis, onda)[0]
        for fraco, forte in ((chefe([10]), chefe([60])), (chefe([30]), chefe([30] * 5)), (chefe([60]), chefe([60], 4))):
            self.assertLess(fraco["hp"], forte["hp"])
            self.assertLess(fraco["attack"], forte["attack"])
        self.assertEqual(chefe([10, 50]), chefe([30, 30]))

    def test_lacaio_ferido_no_mapa_entra_ferido_e_o_original_nao_muda(self):
        antes = frente()
        lacaio = ajustar(antes, [60], 1)[1]
        self.assertEqual(lacaio["hp"], lacaio["max_hp"] // 2)
        self.assertEqual(antes, frente())

    def test_lacaios_demais_nao_somam_mais_forca(self):
        soma = lambda n: sum(m["golpe_minimo"] for m in ajustar(frente(n), [30], 1)[1:])
        self.assertAlmostEqual(soma(9), soma(3))
        self.assertLess(soma(1), soma(3))


class GolpeTest(unittest.TestCase):
    setUp, _raid = base.InvasaoNecromanteTest.setUp, base.InvasaoNecromanteTest._raid
    _age, _dano = base.InvasaoNecromanteTest._age, base.InvasaoNecromanteTest._dano

    def test_chefe_fraco_nao_bate_mais_sessenta(self):
        self._raid()["monstros"]["chefe"]["attack"] = 12
        self.assertEqual(self._dano(self._age(), "ataque_inimigo"), [12])

    def test_golpe_tira_pelo_menos_a_parte_minima_da_vida(self):
        raid = self._raid()
        raid["monstros"]["chefe"].update(attack=12, golpe_minimo=0.035)
        self.assertEqual(self._dano(self._age(), "ataque_inimigo"), [3500])


if __name__ == "__main__":
    unittest.main()
