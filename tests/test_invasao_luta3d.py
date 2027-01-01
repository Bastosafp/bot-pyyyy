"""Luta da Invasão em 3D: o servidor manda a roupa de cada herói e o ponto do portão."""
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

import eventos_invasao
from modules.combat import combat_raid_engine as raid_engine


class Banco:
    def find_one(self, *_a, **_k):
        return {"_id": "a" * 24, "level": 5, "current_hp": 50, "class": "mago",
                "equipment": {"arma": "u1", "peito": "u2"}, "inventory": {"u1": {"base_id": "cajado_aprendiz_mago"}, "u2": {"base_id": "tunica_seda_mago"}, "u3": {"base_id": "na_bolsa"}}}


class LutaEm3dTest(unittest.TestCase):
    def test_luta_leva_roupa_vestida_e_ponto_do_portao(self):
        self.addCleanup(raid_engine.RAIDS_ATIVAS.clear)
        g = eventos_invasao.GerenciadorInvasao(type("S", (), {"emit": lambda *a, **k: None})())
        g.evento_ativo = True
        g.monstros_vivos = {"rei": {"id": "rei", "nome": "Rei", "is_boss": True, "frente_id": "norte", "hp": 100, "hp_max": 100, "ataque": 10, "defesa": 3, "x": 1600, "y": 480}}
        online = {"s": {"char_id": "a" * 24, "regiao": "capital_eldora", "x": 1600, "y": 480, "skin": "mago_f"}}
        with patch("modules.combat.party_engine.obter_grupo_do_jogador", return_value=None):
            raid = g.iniciar_instancia_raid("rei", "a" * 24, Banco(), online)
        self.assertEqual(raid["metadata"]["palco"], [1600, 480])
        heroi = raid["jogadores"]["a" * 24]
        self.assertEqual((heroi["skin"], sorted(heroi["equip"])), ("mago_f", ["cajado_aprendiz_mago", "tunica_seda_mago"]))


if __name__ == "__main__":
    unittest.main()
