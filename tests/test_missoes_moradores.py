"""Missões dos moradores: níveis combinados, sem travar a história e sem pagar duas vezes."""
import unittest
from unittest import mock

from bson import ObjectId

from modules import missoes
from modules.missoes_moradores import FALAS_MORADORES, MISSOES_MORADORES

OID = str(ObjectId())


class MissoesDosMoradores(unittest.TestCase):
    def test_niveis_de_tres_em_tres_ate_25_e_depois_mais_longe(self):
        niveis = [m["level_req"] for m in MISSOES_MORADORES.values()]
        self.assertEqual(niveis, [4, 7, 10, 13, 16, 19, 22, 25, 29, 33, 38, 43, 49, 55, 62])

    def test_nao_entram_na_conta_nem_no_resumo_da_historia(self):
        quests = {q: {"status": "resgatada"} for q in MISSOES_MORADORES}
        diario = missoes.diario_jornada({"level": 65, "quests": quests})
        self.assertEqual(diario["historia"]["concluidas"], 0)
        self.assertEqual(diario["ate_aqui"], [])

    def test_id_diz_de_quem_e_a_missao(self):
        for quest_id, dados in MISSOES_MORADORES.items():
            self.assertEqual(quest_id.split("_")[1], dados["npc"])
            self.assertEqual(quest_id.split("_")[0], f"m{dados['level_req']:02d}")
            self.assertIn(dados["npc"], missoes.NOMES_NPC_DIARIO)
            self.assertIn(quest_id, FALAS_MORADORES)

    def test_marcador_so_no_nivel_certo(self):
        self.assertNotIn("flora", missoes.marcadores_npc({"level": 3, "quests": {}}))
        self.assertEqual(missoes.marcadores_npc({"level": 4, "quests": {}})["flora"], "!")

    def test_entrega_paga_uma_vez_so(self):
        jogador = {"_id": ObjectId(OID), "level": 4, "inventory": {}, "bestiario": {"slime_terra": 6},
                   "quests": {"m04_flora_canteiro": {"status": "ativa", "abates_inicio": {"slime_terra": 0}}}}
        with mock.patch.object(missoes, "users_collection") as col:
            col.update_one.return_value.modified_count = 1
            r = missoes.entregar_missao(OID, jogador, "m04_flora_canteiro")
            self.assertTrue(r["success"])
            self.assertEqual(r["recompensas_entregues"], {"itens": {"pocao_cura_leve": 3}, "xp": 150, "gold": 120})
            filtro = col.update_one.call_args[0][0]
            self.assertEqual(filtro["quests.m04_flora_canteiro.status"], {"$in": ["ativa", "em_andamento"]})
            col.update_one.return_value.modified_count = 0  # outro pedido igual chegou primeiro
            self.assertFalse(missoes.entregar_missao(OID, jogador, "m04_flora_canteiro")["success"])


if __name__ == "__main__":
    unittest.main()
