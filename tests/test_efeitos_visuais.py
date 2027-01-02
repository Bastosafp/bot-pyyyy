"""Compra e uso de aura, brilho na arma e rastro. Tudo é conferido no servidor."""
import copy
import os
import re
import unittest
from pathlib import Path
from unittest.mock import patch

from bson import ObjectId
from flask import Flask

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from modules.game_data import efeitos_visuais as efeitos
    from rotas import passe
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)

RAIZ = Path(__file__).resolve().parent.parent


class Herois:
    """O pedaço do Mongo que a loja usa, com um herói só."""

    def __init__(self, doc):
        self.doc = doc

    def _valor(self, campo):
        v = self.doc
        for parte in campo.split("."):
            v = v.get(parte) if isinstance(v, dict) else None
        return v

    def _serve(self, campo, regra):
        v = self._valor(campo)
        if isinstance(regra, dict):
            return all((v or 0) >= alvo if op == "$gte" else alvo not in (v or []) for op, alvo in regra.items())
        return regra in v if isinstance(v, list) else v == regra

    def find_one(self, *_):
        return copy.deepcopy(self.doc)

    def update_one(self, filtro, mudanca):
        ok = all(self._serve(c, r) for c, r in filtro.items())
        if ok:
            for c, v in mudanca.get("$inc", {}).items(): self.doc[c] = self.doc.get(c, 0) + v
            for c, v in mudanca.get("$addToSet", {}).items(): self.doc.setdefault(c, []).append(v)
            for c, v in mudanca.get("$set", {}).items():
                pai, filho = c.split("."); self.doc.setdefault(pai, {})[filho] = v
            for c in mudanca.get("$unset", {}):
                pai, filho = c.split("."); self.doc.get(pai, {}).pop(filho, None)
        return type("R", (), {"modified_count": int(ok), "matched_count": int(ok)})()


class EfeitosTests(unittest.TestCase):
    def setUp(self):
        self.herois = Herois({"_id": ObjectId(), "gems": 300, "gender": "feminino"})
        for alvo, nome, valor in ((passe, "users_collection", self.herois), (passe, "_clear_pass_player_cache", lambda _: None),
                                  (passe, "_jogador_da_sessao", lambda *_, **__: (self.herois.find_one(), None))):
            troca = patch.object(alvo, nome, valor)
            troca.start()
            self.addCleanup(troca.stop)
        app = Flask(__name__)
        app.register_blueprint(passe.passe_bp)
        self.web = app.test_client()

    def comprar(self, efeito):
        return self.web.post("/api/loja-skins/comprar", json={"visual_id": efeito})

    def usar(self, efeito, usar=True):
        return self.web.post("/api/loja-skins/efeito", json={"visual_id": efeito, "usar": usar})

    def test_compra_cobra_uma_vez_e_ja_sai_em_uso(self):
        self.assertEqual(self.comprar("aura_luz_real").status_code, 200)
        self.assertEqual(self.herois.doc["gems"], 100)
        self.assertEqual(efeitos.em_uso(self.herois.doc), {"aura": "aura_luz_real"})
        self.assertEqual(self.comprar("aura_luz_real").status_code, 400)
        self.assertEqual(self.herois.doc["gems"], 100)

    def test_sem_gemas_nao_compra_nem_usa(self):
        self.herois.doc["gems"] = 79
        self.assertEqual(self.comprar("rastro_gelo").status_code, 400)
        self.assertEqual((self.herois.doc["gems"], efeitos.em_uso(self.herois.doc)), (79, {}))

    def test_so_usa_o_que_tem_e_pode_tirar(self):
        self.assertEqual(self.usar("arma_fogo").status_code, 400)
        self.assertEqual(self.usar("nao_existe").status_code, 404)
        self.comprar("arma_fogo"); self.comprar("rastro_gelo")
        self.assertEqual(efeitos.em_uso(self.herois.doc), {"arma": "arma_fogo", "rastro": "rastro_gelo"})
        self.assertEqual(self.usar("arma_fogo", False).status_code, 200)
        self.assertEqual(efeitos.em_uso(self.herois.doc), {"rastro": "rastro_gelo"})
        self.assertEqual(self.usar("arma_fogo").status_code, 200)

    def test_valor_forjado_no_banco_nao_aparece_para_os_outros(self):
        heroi = {"unlocked_efeitos": ["arma_fogo"], "efeitos": {"aura": "aura_luz_real", "rastro": "arma_fogo", "arma": "arma_fogo"}}
        self.assertEqual(efeitos.em_uso(heroi), {"arma": "arma_fogo"})
        self.assertEqual(efeitos.em_uso({"efeitos": "x"}), {})

    def test_status_lista_os_doze_com_imagem_e_desenho(self):
        self.comprar("aura_chama_mana")
        lista = self.web.get("/api/loja-skins/status/1").get_json()["efeitos"]
        self.assertEqual([(e["id"], e["em_uso"]) for e in lista if e["possui"]], [("aura_chama_mana", True)])
        self.assertEqual(sorted({(e["parte"], e["gemas"]) for e in lista}), [("arma", 120), ("aura", 200), ("rastro", 80)])
        desenho = (RAIZ / "static/capital3d/visuais.js").read_text(encoding="utf-8")
        for e in lista:
            self.assertTrue((RAIZ / e["imagem"].lstrip("/")).is_file(), e["id"])
            self.assertRegex(desenho, rf"\b{re.escape(e['id'].split('_', 1)[1])}: {{ nome: '")
        self.assertEqual(len(lista), 12)


if __name__ == "__main__":
    unittest.main()
