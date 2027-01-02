"""Tesouro de Eldora: entrega de Gemas registrada, sem dobrar e sem deixar saldo negativo; login trava depois de errar demais."""
import copy
import os
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from bson import ObjectId

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from flask import Flask
    from werkzeug.security import generate_password_hash
    from modules import market_manager as mercado
    from modules import tesouro
    from rotas import admin
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)
from tests.test_bau_familia import Colecao as Base

CHAVE = "11111111-2222-3333-4444-{:012}"


class Colecao(Base):
    def insert_one(self, doc, **_):
        self.docs[doc["_id"]] = copy.deepcopy(doc)

    def find(self, filtro, *_):
        (campo, faixa), = [(c, f) for c, f in filtro.items() if isinstance(f, dict)]
        return [d for d in self.docs.values() if faixa["$gte"] <= d[campo] < faixa["$lt"]]


class Tesouro(unittest.TestCase):
    def setUp(self):
        self.a = ObjectId()
        self.herois, self.extrato = Colecao({"_id": self.a, "character_name": "Ana", "gems": 40}), Colecao()
        for alvo, nome, valor in ((mercado, "users_col", self.herois), (tesouro, "extrato_col", self.extrato),
                                  (mercado, "_transaction", lambda acao: acao(None))):
            troca = patch.object(alvo, nome, valor)
            troca.start()
            self.addCleanup(troca.stop)
        admin._erros_login.clear()

    def dar(self, n, motivo="Prêmio", chave=1, quem="dono"):
        return tesouro.dar_gemas(str(self.a), n, motivo, CHAVE.format(chave), quem)

    def test_entrega_registra_e_toque_repetido_nao_dobra(self):
        for _ in range(3):
            self.assertEqual(self.dar(100), {"nome": "Ana", "gemas": 100, "saldo": 140})
        self.assertEqual(self.herois.docs[self.a]["gems"], 140)
        linha, = self.extrato.docs.values()
        self.assertEqual((linha["motivo"], linha["quem"], linha["saldo"]), ("Prêmio", "dono", 140))

    def test_retirada_nunca_deixa_negativo(self):
        self.assertEqual(self.dar(-30)["saldo"], 10)
        with self.assertRaises(mercado.MarketError):
            self.dar(-11, chave=2)
        self.assertEqual((self.herois.docs[self.a]["gems"], len(self.extrato.docs)), (10, 1))

    def test_recusa_envio_invalido(self):
        for n, motivo in ((0, "Prêmio"), (10001, "Prêmio"), ("50", "Prêmio"), (True, "Prêmio"), (1.5, "Prêmio"), (5, " ")):
            with self.assertRaises(mercado.MarketError):
                self.dar(n, motivo)
        with self.assertRaises(mercado.MarketError):
            tesouro.dar_gemas(str(self.a), 5, "Prêmio", {"$ne": 1}, "dono")
        self.assertEqual((self.herois.docs[self.a]["gems"], self.extrato.docs), (40, {}))

    def test_historico_soma_o_mes_de_brasilia(self):
        pedidos = Colecao(*({"_id": i, "aprovado_em": quando, "valor_centavos": 500, "gemas": 100, "personagem_nome": "Ana"} for i, quando in enumerate((
            datetime(2027, 1, 1, 2, 59, tzinfo=timezone.utc), datetime(2027, 1, 1, 3, tzinfo=timezone.utc), datetime(2027, 2, 1, 2, 59, tzinfo=timezone.utc), datetime(2027, 2, 1, 3, tzinfo=timezone.utc)))))
        with patch.object(tesouro.loja, "premium_orders_col", pedidos):
            mes = tesouro.historico("2027-01")
            self.assertEqual((mes["vendas"], mes["total_centavos"]), (2, 1000))
            with self.assertRaises(mercado.MarketError):
                tesouro.historico("janeiro")

    def cliente(self):
        app = Flask(__name__, root_path=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        app.secret_key = "teste"
        app.register_blueprint(admin.admin_bp)
        return app.test_client()

    def test_sem_login_nada_abre(self):
        c = self.cliente()
        self.assertIn("/admin/login?ir=tesouro", c.get("/admin/tesouro").headers["Location"])
        for acao in ("buscar", "dar", "historico"):
            self.assertEqual(c.post("/admin/api/tesouro/" + acao, json={}).status_code, 401)
        self.assertEqual(c.get("/admin/add_gems/Ana/100").status_code, 404)

    def test_login_leva_ao_tesouro_e_trava_depois_de_dez_erros(self):
        with patch.object(admin, "ADMIN_USERNAME", "dono"), patch.object(admin, "ADMIN_PASSWORD_HASH", generate_password_hash("certa")):
            c, certo = self.cliente(), {"usuario": "dono", "senha": "certa"}
            self.assertEqual(c.post("/admin/login?ir=tesouro", data=certo).headers["Location"], "/admin/tesouro")
            self.assertEqual(c.get("/admin/tesouro").status_code, 200)
            outro = self.cliente()
            for _ in range(10):
                outro.post("/admin/login", data={"usuario": "dono", "senha": "errada"})
            self.assertIn("Muitas tentativas", outro.post("/admin/login", data=certo).get_data(as_text=True))
            self.assertEqual(c.get("/admin/tesouro").status_code, 200)  # quem já entrou continua


if __name__ == "__main__":
    unittest.main()
