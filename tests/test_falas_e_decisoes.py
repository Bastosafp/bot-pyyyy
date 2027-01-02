"""Falas em balões e decisão tomada depois do acontecimento, em qualquer missão."""
import unittest
from unittest import mock

from bson import ObjectId

from modules import historia_falas, missoes

OID = str(ObjectId())
MISSAO = {
    "titulo": "Teste", "npc": "varek", "level_req": 1, "pre_req": None, "objetivo": "x",
    "req_itens": {}, "req_abates": {"slime_verde": 1}, "nomes_abates": {"slime_verde": "Slime"},
    "recompensas": {"gold": 10},
    "decisao_final": {
        "titulo": "A escolha", "pergunta": "E agora?",
        "escolhas": [
            {"id": "a", "titulo": "A", "descricao": "", "sinais": {"compaixao": 1}},
            {"id": "b", "titulo": "B", "descricao": "", "sinais": {}},
        ],
    },
}
FALAS = {
    "resumo": "r",
    "aceite": [("Varek", "Vá."), ("???", "Cuidado.")],
    "antes_de_decidir": [("", "Algo acontece.")],
    "decisao:a": [("Selene", "Obrigada.")],
    "conclusao": [("Varek", "Lembro de A.", lambda q: q["qt"].get("decisao") == "a"),
                  ("Varek", "Lembro de B.", lambda q: q["qt"].get("decisao") == "b")],
}


def jogador(abates=1, **quest):
    return {"_id": ObjectId(OID), "level": 5, "inventory": {}, "bestiario": {"slime_verde": abates},
            "quests": {"qt": {"status": "ativa", "abates_inicio": {"slime_verde": 0}, **quest}}}


class FalasEDecisoes(unittest.TestCase):
    def setUp(self):
        for alvo in (mock.patch.dict(historia_falas.FALAS, {"qt": FALAS}),
                     mock.patch.dict(missoes.QUESTS_DATA, {"qt": MISSAO}, clear=True),
                     mock.patch.object(missoes, "users_collection")):
            obj = alvo.start()
            self.addCleanup(alvo.stop)
        self.col = obj
        self.col.update_one.return_value.modified_count = 1

    def test_decisao_so_aparece_depois_do_objetivo(self):
        antes = missoes.obter_status_npc(jogador(0), "varek")["em_andamento"][0]
        self.assertNotIn("decisao_ativa", antes["data"])
        depois = missoes.obter_status_npc(jogador(1), "varek")
        self.assertEqual(depois["prontas_para_entrega"], [])
        decisao = depois["em_andamento"][0]["data"]["decisao_ativa"]
        self.assertEqual(decisao["etapa"], "qt")
        self.assertEqual(decisao["falas"], [["", "Algo acontece."]])

    def test_sem_decidir_nao_entrega(self):
        r = missoes.entregar_missao(OID, jogador(1), "qt")
        self.assertFalse(r["success"])
        self.col.update_one.assert_not_called()

    def test_decidir_cedo_demais_ou_duas_vezes_e_recusado(self):
        for p in (jogador(0), jogador(1, decisao="b")):
            self.col.find_one.return_value = p
            self.assertFalse(missoes.registrar_decisao_jornada(OID, "qt", "a")["success"])
        self.col.find_one.return_value = jogador(1)
        self.assertFalse(missoes.registrar_decisao_jornada(OID, "qt", "inventada")["success"])
        self.col.update_one.assert_not_called()

    def test_decidir_guarda_escolha_e_sinais(self):
        self.col.find_one.return_value = jogador(1)
        r = missoes.registrar_decisao_jornada(OID, "qt", "a")
        self.assertTrue(r["success"])
        self.assertEqual(r["falas"], [["Selene", "Obrigada."]])
        filtro, mudanca = self.col.update_one.call_args[0]
        self.assertIsNone(filtro["quests.qt.decisao"])
        self.assertEqual(mudanca["$set"], {"quests.qt.decisao": "a"})
        self.assertEqual(mudanca["$inc"], {"jornada.sinais.compaixao": 1})

    def test_entrega_e_aceite_devolvem_falas(self):
        r = missoes.entregar_missao(OID, jogador(1, decisao="a"), "qt")
        self.assertEqual(r["falas"], [["Varek", "Lembro de A."]])
        self.col.find_one.return_value = {**jogador(), "quests": {}}
        self.assertEqual(missoes.aceitar_missao(OID, "qt")["falas"], [["Varek", "Vá."], ["???", "Cuidado."]])


class TextoDaHistoria(unittest.TestCase):
    def test_baloes_curtos_e_sem_monologo(self):
        for quest_id, momentos in historia_falas.FALAS.items():
            if quest_id.startswith("q"):  # as missões dos moradores ficam fora do resumo da história
                self.assertTrue(0 < len(momentos["resumo"]) <= 90, quest_id)
            for momento, lista in momentos.items():
                if momento == "resumo":
                    continue
                seguidas, ultimo = 0, None
                for fala in lista:
                    self.assertLessEqual(len(fala[1]), 140, f"{quest_id}/{momento}: {fala[1]}")
                    seguidas = seguidas + 1 if fala[0] == ultimo else 1
                    ultimo = fala[0]
                    self.assertLessEqual(seguidas, 5 if quest_id.startswith("q11_") else 4, f"{quest_id}/{momento}")

    def test_toda_missao_e_toda_escolha_tem_fala(self):
        self.assertEqual(set(historia_falas.FALAS), set(missoes.QUESTS_DATA))
        for quest_id, dados in missoes.QUESTS_DATA.items():
            momentos = historia_falas.FALAS[quest_id]
            if quest_id != "q4_selene_classe":  # o despertar tem tela própria
                self.assertTrue(momentos.get("aceite") and momentos.get("conclusao"), quest_id)
            for escolha in (dados.get("decisao_final") or {}).get("escolhas", []):
                self.assertTrue(momentos.get(f"decisao:{escolha['id']}"), f"{quest_id}/{escolha['id']}")

    def test_bento_lembra_da_caravana(self):
        def bento(**caravana):
            lista = historia_falas.falas("q14_selene_o_que_ela_guardava", "antes_de_decidir",
                                         {"q3_varek_provacao": caravana})
            return [texto for quem, texto in lista if quem == "Bento"]
        self.assertEqual(bento(decisao_alma="ignorar")[0], "Bento. Ninguém tinha perguntado.")
        self.assertIn("me deixou ir", bento(decisao_alma="libertar")[0])
        for alma in ("ignorar", "libertar"):  # o pedido para Anselmo vem sempre
            self.assertIn("meu pai", bento(decisao_alma=alma)[-1])

    def test_resumo_so_conta_o_que_ja_aconteceu(self):
        r = historia_falas.historia_ate_aqui(
            {"q1_varek_recruta": {"status": "resgatada"}, "q2_varek_defesas": {"status": "ativa"}}, missoes.QUESTS_DATA)
        self.assertEqual([x["titulo"] for x in r], ["O Primeiro Dever"])


if __name__ == "__main__":
    unittest.main()
