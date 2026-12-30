"""Pedidos de compra, destaque, preço médio, pacote de iniciante e visuais da temporada."""
import copy
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from bson import ObjectId

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from modules import market_manager as mercado
    from modules import market_orders as pedidos
    from modules import premium_store_manager as loja
    from modules.game_data import visuais_temporada as visuais
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)

ITEM = "essencia_luz"


class Colecao:
    """O pedaço do Mongo que o mercado usa, em memória."""

    def __init__(self, *docs):
        self.docs = {d["_id"]: copy.deepcopy(d) for d in docs}

    def _serve(self, doc, filtro):
        def ok(valor, regra):
            if not isinstance(regra, dict): return valor == regra
            return all({"$gte": lambda: valor is not None and valor >= alvo, "$gt": lambda: valor is not None and valor > alvo,
                        "$ne": lambda: alvo not in valor if isinstance(valor, list) else valor != alvo,
                        "$exists": lambda: (valor is not None) == alvo, "$in": lambda: valor in alvo}[op]() for op, alvo in regra.items())
        return all(ok(doc.get(campo), regra) for campo, regra in filtro.items())

    def find_one(self, filtro, *_, **__):
        return next((copy.deepcopy(d) for d in self.docs.values() if self._serve(d, filtro)), None)

    def count_documents(self, filtro, **_):
        return sum(self._serve(d, filtro) for d in self.docs.values())

    def insert_one(self, doc, **_):
        doc.setdefault("_id", ObjectId())
        self.docs[doc["_id"]] = copy.deepcopy(doc)

    def update_one(self, filtro, mudanca, **_):
        achou = next((d for d in self.docs.values() if self._serve(d, filtro)), None)
        if achou is not None:
            achou.update(copy.deepcopy(mudanca.get("$set", {})))
            for campo, valor in mudanca.get("$inc", {}).items(): achou[campo] = achou.get(campo, 0) + valor
            for campo, valor in mudanca.get("$addToSet", {}).items(): achou.setdefault(campo, []).append(valor)
        return type("R", (), {"modified_count": int(achou is not None), "matched_count": int(achou is not None)})()


class PedidosTests(unittest.TestCase):
    def setUp(self):
        self.quer, self.tem = ObjectId(), ObjectId()
        self.herois = Colecao({"_id": self.quer, "gems": 200, "inventory": {}},
                              {"_id": self.tem, "gems": 0, "inventory": {"a": {"base_id": ITEM, "quantity": 3}, ITEM: 4}})
        self.vendas = Colecao()

        def transacao(acao):
            """Como no Mongo: se a ação falha, nada muda."""
            colecoes = (self.herois, pedidos.orders_col, self.vendas)
            antes = [copy.deepcopy(c.docs) for c in colecoes]
            try:
                return acao(None)
            except Exception:
                for colecao, docs in zip(colecoes, antes): colecao.docs = docs
                raise
        for alvo, nome, valor in ((mercado, "users_col", self.herois), (mercado, "sales_col", self.vendas),
                                  (pedidos, "orders_col", Colecao()), (mercado, "_transaction", transacao)):
            troca = patch.object(alvo, nome, valor)
            troca.start()
            self.addCleanup(troca.stop)

    def gemas(self, quem):
        return self.herois.docs[quem]["gems"]

    def pedir(self, quantidade=10, preco=7, item=ITEM):
        return pedidos.criar(buyer_id=str(self.quer), base_id=item, quantity=quantidade, unit_price=preco)

    def atender(self, pedido, quantidade, quem=None):
        return pedidos.atender(seller_id=str(quem or self.tem), order_id=str(pedido["_id"]), quantity=quantidade)

    def test_entrega_aos_poucos_paga_a_mesma_taxa_e_conserva_as_gemas(self):
        pedido = self.pedir(quantidade=7, preco=9)
        self.assertEqual(self.gemas(self.quer), 200 - 63)
        for _ in range(7):
            self.atender(pedido, 1)
        self.assertEqual(self.gemas(self.tem), 63 - 6)
        self.assertEqual(self.herois.docs[self.tem]["inventory"], {})
        self.assertEqual(self.herois.docs[self.quer]["inventory"][ITEM]["quantity"], 7)
        self.assertEqual(sum(v["quantity"] for v in self.vendas.docs.values()), 7)
        with self.assertRaises(mercado.InvalidPurchase):
            self.atender(pedido, 1)

    def test_cancelar_devolve_so_o_que_falta_e_uma_vez(self):
        pedido = self.pedir(quantidade=10, preco=7)
        self.atender(pedido, 4)
        with self.assertRaises(mercado.PermissionDenied):
            pedidos.cancelar(buyer_id=str(self.tem), order_id=str(pedido["_id"]))
        pedidos.cancelar(buyer_id=str(self.quer), order_id=str(pedido["_id"]))
        self.assertEqual(self.gemas(self.quer), 200 - 28)
        with self.assertRaises(mercado.InvalidPurchase):
            pedidos.cancelar(buyer_id=str(self.quer), order_id=str(pedido["_id"]))

    def test_recusas_nao_mexem_em_nada(self):
        for caso in (dict(quantidade=1, preco=29), dict(quantidade=30, preco=7), dict(quantidade=501, preco=1), dict(quantidade=-1), dict(preco=0),
                     dict(item="gems"), dict(item="nao_existe"), dict(item=None)):
            with self.subTest(caso), self.assertRaises(mercado.MarketError):
                self.pedir(**caso)
        self.assertEqual(self.gemas(self.quer), 200)
        pedido = self.pedir()
        antes = copy.deepcopy(self.herois.docs)
        for quem, quantidade in ((self.quer, 1), (self.tem, 8), (self.tem, 11), (self.tem, 0)):
            with self.subTest(quantidade), self.assertRaises(mercado.MarketError):
                self.atender(pedido, quantidade, quem)
        self.assertEqual(self.herois.docs, antes)

    def test_limite_de_pedidos_abertos(self):
        for _ in range(pedidos.MAX_PEDIDOS_ABERTOS):
            self.pedir(quantidade=1, preco=30)
        self.assertEqual(self.gemas(self.quer), 50)
        with self.assertRaises(mercado.InvalidListing):
            self.pedir(quantidade=1, preco=30)
        self.assertEqual(self.gemas(self.quer), 50)

    def test_itens_de_evolucao_podem_ser_pedidos_e_equipamentos_nao(self):
        from modules.game_data.items import ITEMS_DATA
        from modules.game_data.items_evolution import EVOLUTION_ITEMS_DATA
        self.assertTrue(all(pedidos.pode_pedir(i) for i in EVOLUTION_ITEMS_DATA))
        from modules.game_data.items_equipments import EQUIPMENTS_DATA
        from modules.game_data.items_tools import TOOLS_DATA
        self.assertEqual([i for i in (*EQUIPMENTS_DATA, *TOOLS_DATA) if pedidos.pode_pedir(i)], [])
        self.assertTrue(any(pedidos.pode_pedir(i) for i in ITEMS_DATA if i not in EVOLUTION_ITEMS_DATA))

    def test_destaque_cobra_uma_vez_e_so_do_dono(self):
        anuncio = {"_id": ObjectId(), "seller_id": str(self.quer), "active": True, "quantity": 1, "item": {"type": "stack", "base_id": ITEM, "qty": 1}}
        with patch.object(mercado, "market_col", Colecao(anuncio)):
            with self.assertRaises(mercado.PermissionDenied):
                mercado.highlight_listing(str(anuncio["_id"]), seller_id=str(self.tem))
            mercado.highlight_listing(str(anuncio["_id"]), seller_id=str(self.quer))
            with self.assertRaises(mercado.InvalidListing):
                mercado.highlight_listing(str(anuncio["_id"]), seller_id=str(self.quer))
        self.assertEqual(self.gemas(self.quer), 200 - mercado.DESTAQUE_GEMAS)


class IniciantePacoteTests(unittest.TestCase):
    def aprovar(self, heroi, codigo="p1", vezes=1):
        pedido = {"_id": ObjectId(), "codigo": codigo, "user_id": heroi["_id"], "tipo_produto": "pacote_iniciante", "gemas": 100, "status": loja.STATUS_EM_ANALISE}
        herois, lista = Colecao(heroi), Colecao(pedido)
        with patch.object(loja, "users_col", herois), patch.object(loja, "premium_orders_col", lista):
            respostas = [loja.aprovar_pedido_manual(codigo) for _ in range(vezes)]
        return respostas, herois.docs[heroi["_id"]], lista.docs[pedido["_id"]]

    def test_entrega_tudo_uma_vez(self):
        respostas, heroi, pedido = self.aprovar({"_id": ObjectId(), "gems": 5}, vezes=2)
        self.assertTrue(all(r["success"] for r in respostas), respostas)
        self.assertEqual((heroi["gems"], heroi["backpack_tier"], heroi["unlocked_banners"]), (105, 2, ["capital_entardecer"]))
        self.assertEqual(pedido["status"], loja.STATUS_APROVADO)

    def test_quem_ja_tem_mochila_maior_nao_perde_espaco(self):
        _, heroi, _ = self.aprovar({"_id": ObjectId(), "gems": 0, "backpack_tier": 3})
        self.assertEqual((heroi["gems"], heroi["backpack_tier"]), (200, 3))

    def test_segundo_pacote_e_recusado_e_o_pedido_continua_aberto(self):
        respostas, heroi, pedido = self.aprovar({"_id": ObjectId(), "gems": 0, "pacote_iniciante": True})
        self.assertFalse(respostas[0]["success"])
        self.assertEqual((heroi["gems"], pedido["status"]), (0, loja.STATUS_EM_ANALISE))

    def test_so_e_oferecido_a_quem_nunca_comprou(self):
        heroi = {"_id": ObjectId()}
        with patch.object(loja, "premium_orders_col", Colecao()):
            self.assertTrue(loja._pode_comprar_iniciante(heroi))
            self.assertFalse(loja._pode_comprar_iniciante({**heroi, "pacote_iniciante": True}))
        for status, pode in ((loja.STATUS_EM_ANALISE, False), (loja.STATUS_APROVADO, False), (loja.STATUS_EXPIRADO, True), (loja.STATUS_RECUSADO, True)):
            with self.subTest(status), patch.object(loja, "premium_orders_col", Colecao({"_id": 1, "user_id": heroi["_id"], "tipo_produto": "pacote_iniciante", "status": status})):
                self.assertEqual(loja._pode_comprar_iniciante(heroi), pode)


class VisuaisTests(unittest.TestCase):
    def test_a_loja_abre_e_fecha_nas_datas(self):
        inicio, fim = visuais.TEMPORADA["inicio"], visuais.TEMPORADA["fim"]
        self.assertEqual(visuais.itens_da_temporada("masculino", inicio - timedelta(seconds=1)), {})
        self.assertIn("rinoceronte_m", visuais.itens_da_temporada("masculino", inicio))
        self.assertNotIn("rinoceronte_m", visuais.itens_da_temporada("feminino", inicio))
        self.assertEqual(visuais.itens_da_temporada("feminino", fim), {})

    def test_todo_banner_tem_imagem(self):
        raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for banner in visuais.BANNERS_ESPECIAIS.values():
            self.assertTrue(os.path.exists(raiz + banner["path"]), banner["path"])

    def test_so_veste_o_que_e_seu(self):
        heroi = {"class": "necromante", "gender": "feminino", "equipped_skin": "mago_f", "unlocked_skins": ["skin_x_f"], "unlocked_banners": ["cais_valdhar"]}
        for visual in ({"skin": "necromante_f"}, {"skin": None}, {"skin": "padrao"}, {"skin": "mago_f"}, {"skin": "skin_x_f"}, {"skin": "aventureiro_feminino"},
                       {"banner": "azul"}, {"banner": "cais_valdhar"}, {}):
            self.assertTrue(visuais.pode_vestir(heroi, **visual), visual)
        for visual in ({"skin": "rinoceronte_m"}, {"skin": "monge_f"}, {"banner": "picos_gelados"}):
            self.assertFalse(visuais.pode_vestir(heroi, **visual), visual)


if __name__ == "__main__":
    unittest.main()
