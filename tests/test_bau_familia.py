"""Baú da família: nada se perde, nada se duplica, e só sai o que poderia ir ao mercado."""
import copy
import os
import unittest
from unittest.mock import patch

from bson import ObjectId

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from modules import bau_familia as bau
    from modules import market_manager as mercado
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)

ITEM = "essencia_luz"
ESPADA = next(k for k, v in mercado.ITEMS_DATA.items() if v.get("slot") and v.get("stackable") is False and v.get("tradable") is not False)
PRESO = next(k for k, v in mercado.ITEMS_DATA.items() if v.get("tradable") is False)


class Colecao:
    def __init__(self, *docs):
        self.docs = {d["_id"]: copy.deepcopy(d) for d in docs}

    def find_one(self, filtro, **_):
        return copy.deepcopy(self.docs.get(filtro["_id"]))

    def update_one(self, filtro, mudanca, upsert=False, **_):
        doc = self.docs.get(filtro["_id"])
        if doc is None and upsert:
            doc = self.docs[filtro["_id"]] = {"_id": filtro["_id"]}
        ok = doc is not None and ("gems" not in filtro or doc.get("gems", 0) >= filtro["gems"]["$gte"])
        if ok:
            doc.update(copy.deepcopy(mudanca.get("$set", {})))
            for campo, valor in mudanca.get("$inc", {}).items():
                doc[campo] = doc.get(campo, 0) + valor
        return type("R", (), {"modified_count": int(ok), "matched_count": int(ok)})()


class BauDaFamilia(unittest.TestCase):
    def setUp(self):
        self.a, self.b = ObjectId(), ObjectId()
        espada = {"base_id": ESPADA, "upgrade_level": 7, "rarity": "epico"}
        self.herois = Colecao(
            {"_id": self.a, "gems": 400, "equipment": {"weapon": "uid-em-uso"},
             "inventory": {ITEM: {"base_id": ITEM, "quantity": 10}, "uid-espada": espada, "uid-em-uso": espada, PRESO: 1}},
            {"_id": self.b, "gems": 0, "inventory": {ITEM: 2}})
        self.baus = Colecao()

        def transacao(acao):
            antes = copy.deepcopy((self.herois.docs, self.baus.docs))
            try:
                return acao(None)
            except Exception:
                self.herois.docs, self.baus.docs = antes
                raise
        for alvo, nome, valor in ((mercado, "users_col", self.herois), (bau, "baus_col", self.baus), (mercado, "_transaction", transacao)):
            troca = patch.object(alvo, nome, valor)
            troca.start()
            self.addCleanup(troca.stop)

    def mochila(self, quem):
        return self.herois.docs[quem]["inventory"]

    def test_um_heroi_guarda_e_o_outro_retira(self):
        bau.comprar(self.a, "conta", 1)
        bau.guardar(self.a, "conta", ITEM, 4)
        bau.guardar(self.a, "conta", "uid-espada", 1)
        bau.retirar(self.b, "conta", ITEM, 3)
        bau.retirar(self.b, "conta", "uid-espada", 1)
        self.assertEqual(mercado._quantity(self.mochila(self.a)[ITEM]), 6)
        self.assertEqual(mercado._quantity(self.mochila(self.b)[ITEM]), 5)
        self.assertEqual([v["upgrade_level"] for v in self.mochila(self.b).values() if isinstance(v, dict) and v["base_id"] == ESPADA], [7])
        self.assertEqual({k: mercado._quantity(v) for k, v in self.baus.docs["conta"]["itens"].items()}, {ITEM: 1})

    def test_peca_sem_marca_no_catalogo_mantem_os_dados(self):
        peca = next(k for k, v in mercado.ITEMS_DATA.items() if v.get("slot") and v.get("stackable") is None and v.get("tradable") is not False)
        self.herois.docs[self.a]["inventory"]["uid-peca"] = {"base_id": peca, "rarity": "raro", "attributes": {"forca": 3}}
        bau.comprar(self.a, "conta", 1)
        bau.guardar(self.a, "conta", "uid-peca", 1)
        bau.retirar(self.b, "conta", "uid-peca", 1)
        self.assertIn({"base_id": peca, "rarity": "raro", "attributes": {"forca": 3}}, list(self.mochila(self.b).values()))

    def test_recusas_nao_mexem_em_nada(self):
        with self.assertRaises(mercado.MarketError):
            bau.guardar(self.a, "conta", ITEM, 1)  # ainda não comprou
        bau.comprar(self.a, "conta", 1)
        bau.guardar(self.a, "conta", ITEM, 1)
        antes = copy.deepcopy((self.herois.docs, self.baus.docs))
        for acao, chave, quantidade in (("guardar", "uid-em-uso", 1), ("guardar", PRESO, 1), ("guardar", ITEM, 10), ("guardar", ITEM, 0), ("guardar", ITEM, -1),
                                        ("guardar", ITEM, None), ("guardar", "nada", 1), ("guardar", None, 1), ("guardar", ["x"], 1),
                                        ("retirar", ITEM, 2), ("retirar", "nada", 1), ("retirar", {"$ne": 1}, 1)):
            with self.subTest(acao=acao, chave=chave, quantidade=quantidade), self.assertRaises(mercado.MarketError):
                getattr(bau, acao)(self.a, "conta", chave, quantidade)
        with self.assertRaises(mercado.MarketError):
            bau.retirar(self.b, "outra_conta", ITEM, 1)
        self.assertEqual((self.herois.docs, self.baus.docs), antes)

    def test_compra_cobra_uma_vez_por_nivel(self):
        bau.comprar(self.a, "conta", 1)
        for nivel in (1, 3, None):  # toque repetido ou nível inventado
            with self.subTest(nivel), self.assertRaises(mercado.MarketError):
                bau.comprar(self.a, "conta", nivel)
        bau.comprar(self.a, "conta", 2)
        self.assertEqual(self.herois.docs[self.a]["gems"], 400 - 100 - 250)
        with self.assertRaises(mercado.MarketError):
            bau.comprar(self.a, "conta", 3)  # só restam 50
        self.assertEqual(self.baus.docs["conta"]["nivel"], 2)

    def test_bau_e_mochila_cheios(self):
        bau.comprar(self.a, "conta", 1)
        cheio = {f"uid{i}": {"base_id": ESPADA} for i in range(40)}
        self.baus.docs["conta"]["itens"] = copy.deepcopy(cheio)
        with self.assertRaises(mercado.MarketError):
            bau.guardar(self.a, "conta", ITEM, 1)
        self.herois.docs[self.b]["inventory"] = copy.deepcopy(cheio)
        with self.assertRaises(mercado.MarketError):
            bau.retirar(self.b, "conta", "uid0", 1)
        self.assertEqual(len(self.baus.docs["conta"]["itens"]), 40)

    def test_lista_so_mostra_o_que_pode_ser_guardado(self):
        self.assertEqual(set(bau.ver(self.herois.docs[self.a], "conta")["mochila"]), {ITEM, "uid-espada"})

    def test_mercado_tambem_recusa_peca_equipada(self):
        with self.assertRaises(mercado.InvalidListing):
            mercado.create_listing(seller_id=str(self.a), item_id="uid-em-uso", total_price=50, currency="gemas")


if __name__ == "__main__":
    unittest.main()
