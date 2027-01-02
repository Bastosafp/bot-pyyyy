"""Presente do dia: um por conta e por dia, sem zerar quem falta e sem perder prêmio."""
import copy
import os
import unittest
from unittest.mock import patch

from bson import ObjectId

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from modules import login_diario as login
    from modules import market_manager as mercado
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)
from tests.test_bau_familia import Colecao


class LoginDiario(unittest.TestCase):
    def setUp(self):
        self.a, self.b = ObjectId(), ObjectId()
        self.herois = Colecao(*({"_id": h, "gold": 0, "gems": 0, "inventory": {}} for h in (self.a, self.b)))
        self.dias = Colecao()
        self.hoje = "2027-01-02"

        def transacao(acao):
            antes = copy.deepcopy((self.herois.docs, self.dias.docs))
            try:
                return acao(None)
            except Exception:
                self.herois.docs, self.dias.docs = antes
                raise
        for alvo, nome, valor in ((mercado, "users_col", self.herois), (login, "dias_col", self.dias),
                                  (mercado, "_transaction", transacao), (login, "dia_de_treino", lambda: self.hoje)):
            troca = patch.object(alvo, nome, valor)
            troca.start()
            self.addCleanup(troca.stop)

    def test_um_por_dia_para_a_conta_toda(self):
        login.coletar(self.a, "conta")
        for heroi in (self.a, self.b):
            with self.assertRaises(mercado.MarketError):
                login.coletar(heroi, "conta")
        self.assertEqual((self.herois.docs[self.a]["gold"], self.herois.docs[self.b]["gold"]), (200, 0))
        self.assertTrue(login.ver("conta")["coletado_hoje"])
        login.coletar(self.b, "outra")

    def test_faltar_nao_zera_e_o_ciclo_recomeca(self):
        for i, dia in enumerate((2, 3, 9, 15, 16, 28, 30), 1):
            self.hoje = f"2027-01-{dia:02}"
            self.assertEqual(login.ver("conta")["feitos"], i - 1)
            login.coletar(self.a, "conta")
            self.assertEqual(login.ver("conta")["feitos"], i)
        heroi = self.herois.docs[self.a]
        self.assertEqual((heroi["gold"], heroi["gems"]), (1200, 10))
        self.assertEqual({k: v["quantity"] for k, v in heroi["inventory"].items()},
                         {"pocao_cura_media": 3, "pocao_xp_boost": 1, "pocao_mana_media": 3, "chave_masmorra": 1})
        self.hoje = "2027-02-01"
        self.assertEqual(login.ver("conta")["feitos"], 0)
        self.assertEqual(login.coletar(self.a, "conta"), login.PREMIOS[0])

    def test_mochila_cheia_nao_gasta_o_dia(self):
        login.coletar(self.a, "conta")
        self.hoje = "2027-01-03"
        with patch("modules.player.inventory.can_add_item", lambda *_: (False, "Mochila cheia.")):
            with self.assertRaises(mercado.MarketError):
                login.coletar(self.a, "conta")
        self.assertFalse(login.ver("conta")["coletado_hoje"])
        login.coletar(self.a, "conta")

    def test_todos_os_premios_existem_no_jogo(self):
        for premio in login.PREMIOS:
            for item in premio.get("itens", {}):
                self.assertIn(item, mercado.ITEMS_DATA)


if __name__ == "__main__":
    unittest.main()
