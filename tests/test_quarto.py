"""Decoração do quarto: cobra certo, é da conta toda e ninguém usa o que não comprou."""
import copy
import os
import unittest
from unittest.mock import patch

from bson import ObjectId

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from modules import market_manager as mercado
    from modules import quarto
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)


class Colecao:
    def __init__(self, *docs):
        self.docs = {d["_id"]: copy.deepcopy(d) for d in docs}

    def find_one(self, filtro, **_):
        return copy.deepcopy(self.docs.get(filtro["_id"]))

    def update_one(self, filtro, mudanca, upsert=False, **_):
        if upsert:
            self.docs.setdefault(filtro["_id"], {"_id": filtro["_id"]})
        doc = self.docs.get(filtro["_id"])
        ok = doc is not None and all(doc.get(c) != r["$ne"] if "$ne" in r else doc.get(c, 0) >= r["$gte"] for c, r in filtro.items() if c != "_id")
        if ok:
            doc.update(copy.deepcopy(mudanca.get("$set", {})))
            for campo, valor in mudanca.get("$inc", {}).items():
                doc[campo] = doc.get(campo, 0) + valor
        return type("R", (), {"modified_count": int(ok)})()


class QuartoTests(unittest.TestCase):
    def setUp(self):
        self.a = ObjectId()
        self.herois, self.quartos = Colecao({"_id": self.a, "gold": 4000, "gems": 200}), Colecao()
        for alvo, nome, valor in ((mercado, "users_col", self.herois), (quarto, "quartos_col", self.quartos),
                                  (mercado, "_transaction", lambda acao: acao(None))):
            troca = patch.object(alvo, nome, valor)
            troca.start()
            self.addCleanup(troca.stop)

    def saldo(self):
        return self.herois.docs[self.a]["gold"], self.herois.docs[self.a]["gems"]

    def em_uso(self):
        return quarto.ver(self.herois.docs[self.a], "conta", [])["em_uso"]

    def recusa(self, fn, *args):
        antes = copy.deepcopy((self.herois.docs, self.quartos.docs))
        with self.assertRaises(mercado.MarketError):
            fn(*args)
        self.assertEqual((self.herois.docs, self.quartos.docs), antes)

    def test_precos_combinados(self):
        temas = {t["id"]: t for t in quarto.ver({}, "conta", [])["temas"]}
        self.assertEqual((temas["aconchego"]["completo"], temas["bosque"]["completo"], temas["real"]["completo"]), (4000, 150, 150))
        self.assertEqual(temas["bosque"]["precos"], {"tapete": 30, "canto": 30, "luz": 40, "parede": 40, "cama": 60})

    def test_peca_cobra_uma_vez_e_o_resto_do_tema_sai_com_desconto(self):
        quarto.comprar(self.a, "conta", "bosque", "cama", 60)
        self.assertEqual((self.saldo(), self.em_uso()), ((4000, 140), {"cama": "bosque"}))
        self.recusa(quarto.comprar, self.a, "conta", "bosque", "cama", 60)
        self.recusa(quarto.comprar, self.a, "conta", "bosque", None, 150)  # preço velho na tela
        quarto.comprar(self.a, "conta", "bosque", None, 105)
        self.assertEqual((self.saldo(), len(self.em_uso())), ((4000, 35), 5))
        self.recusa(quarto.comprar, self.a, "conta", "bosque", None, 0)
        self.recusa(quarto.comprar, self.a, "conta", "real", None, 150)  # faltam gemas

    def test_tema_de_ouro(self):
        quarto.comprar(self.a, "conta", "aconchego", None, 4000)
        self.assertEqual(self.saldo(), (0, 200))

    def test_so_usa_o_que_tem_e_volta_ao_original(self):
        self.recusa(quarto.usar, "conta", {"cama": "real"})
        for invalida in ({}, None, {"teto": "real"}, {"cama": "xyz"}):
            self.recusa(quarto.usar, "conta", invalida)
        for tema, peca in (("xyz", "cama"), ("real", "teto")):
            self.recusa(quarto.comprar, self.a, "conta", tema, peca, 60)
        quarto.comprar(self.a, "conta", "real", "cama", 60)
        quarto.usar("conta", {"cama": None})
        self.assertEqual(self.em_uso(), {})
        quarto.usar("conta", {"cama": "real"})
        self.assertEqual(self.em_uso(), {"cama": "real"})
        self.recusa(quarto.usar, "outra", {"cama": "real"})

    def test_descanso_enche_uma_vez_por_dia_e_nao_se_gasta_a_toa(self):
        heroi = lambda: self.herois.docs[self.a]
        heroi().update(current_hp=10, current_mp=5)
        with patch.object(quarto, "dia_de_treino", lambda: "2027-01-02"):
            quarto.descansar(heroi(), 300, 80)
            self.assertEqual((heroi()["current_hp"], heroi()["current_mp"]), (300, 80))
            self.recusa(quarto.descansar, heroi(), 300, 80)  # já está cheio
            heroi()["current_hp"] = 1
            self.recusa(quarto.descansar, heroi(), 300, 80)  # já descansou hoje
        with patch.object(quarto, "dia_de_treino", lambda: "2027-01-03"):
            self.recusa(quarto.descansar, {**heroi(), "current_hp": 300}, 300, 80)
            quarto.descansar(heroi(), 300, 80)
        self.assertEqual(heroi()["current_hp"], 300)

    def test_trofeus_somam_os_herois_da_conta(self):
        herois = [{"torre": {"solo": {"recorde": 12}, "grupo": {"recorde": 31}}, "bestiario": {"slime": 50, "lobo": 49}},
                  {"bestiario": {"slime": 90, "javali": 51}}, {"torre": None, "bestiario": None}]
        self.assertEqual(quarto.trofeus(herois), {"torre": 31, "bestiario": 2})


if __name__ == "__main__":
    unittest.main()
