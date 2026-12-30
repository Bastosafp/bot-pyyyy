"""Essências e materiais ao acaso, tomos do próprio jogador (Catacumbas, Deserto e Fenda)."""
import copy
import os
import random
import sys
import unittest
from unittest.mock import patch

from bson import ObjectId

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

# Nenhum teste aqui toca o banco: a conexão aponta para uma porta fechada.
_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ["MONGO_CONNECTION_STRING"] = "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10"
try:
    from modules import evolution_drops as drops
    from modules.combat.loot_rolls import roll_loot
    from modules.events import dimensional_boss_engine as engine
    from modules.events import dimensional_boss_manager as dbm
    from modules.game_data.dungeon_mob_loot import catacumbas_loot
    from modules.game_data.items_evolution import EVOLUTION_ITEMS_DATA
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)
    else:
        os.environ["MONGO_CONNECTION_STRING"] = _mongo_env

SKILL_ID = "guerreiro_corte_perfurante"


def heroi(classe="guerreiro", nivel_skill=2):
    skill = {"unlocked": True, "level": nivel_skill, "rarity": "comum"}
    return {
        "_id": ObjectId(),
        "class": classe,
        "gold": 0,
        "inventory": {},
        "skills": {SKILL_ID: copy.deepcopy(skill)} if classe == "guerreiro" else {},
        "skills_desbloqueadas": {SKILL_ID: copy.deepcopy(skill)} if classe == "guerreiro" else {},
    }


class DesertoTests(unittest.TestCase):
    def test_todo_material_dos_niveis_80_e_100_cai_no_deserto(self):
        from modules.game_data.class_evolution import EVOLUTIONS
        from modules.game_data.items import ITEMS_DATA
        from modules.game_data.monsters import MONSTERS_DATA
        cai = {i for m in MONSTERS_DATA["deserto_ancestral"] for d in m["loot_table"] for i in d.get("pool", ())}
        for classe in EVOLUTIONS:
            precisa = set(drops.necessidades_da_classe(classe, 100)) - set(drops.necessidades_da_classe(classe))
            self.assertTrue(precisa, classe)
            self.assertLessEqual(precisa, cai, classe)
        self.assertLessEqual(cai, set(ITEMS_DATA))

    def test_catacumbas_continuam_sem_material_dos_niveis_finais(self):
        finais = set(drops.materiais_da_evolucao(80) + drops.materiais_da_evolucao(100))
        for d in catacumbas_loot(boss=True):
            self.assertFalse(finais & set(d.get("pool", ())))


class SorteioAoAcasoTests(unittest.TestCase):
    def setUp(self):
        self.pool = next(e["pool"] for e in catacumbas_loot() if e["item_id"] == drops.CLASS_EVOLUTION_MATERIAL_MARKER)

    def test_a_classe_de_quem_mata_nao_muda_o_sorteio(self):
        tabela = catacumbas_loot(elite=True)
        saidas = []
        for classe in ("guerreiro", "mago", ""):
            random.seed(5)
            saidas.append([roll_loot(tabela, player_data=heroi(classe)) for _ in range(500)])
        self.assertEqual(saidas[0], saidas[1])
        self.assertEqual(saidas[0], saidas[2])

    def test_essencia_atende_todas_as_classes_por_igual(self):
        from modules.game_data.class_evolution import EVOLUTIONS
        rng = random.Random(7)
        itens = [drops.sortear_essencia(rng) for _ in range(5000)]
        self.assertFalse([i for i in itens if "pura" in i or i.startswith("emblema_")])
        for classe in EVOLUTIONS:
            parte = sum(i in drops.necessidades_da_classe(classe) for i in itens) / 5000
            self.assertGreater(parte, 0.08, classe)

    def test_material_fica_na_lista_e_atende_todas_as_classes(self):
        from modules.game_data.class_evolution import EVOLUTIONS
        for pool in (self.pool, drops.materiais_da_evolucao(80), drops.materiais_da_evolucao(100)):
            rng = random.Random(7)
            itens = [drops.sortear_material(pool, rng) for _ in range(5000)]
            self.assertLessEqual(set(itens), set(pool))
            for classe in EVOLUTIONS:
                parte = sum(i in drops.necessidades_da_classe(classe, 100) for i in itens) / 5000
                self.assertGreater(parte, 0.08, classe)

    def test_todo_item_de_evolucao_pode_ser_anunciado(self):
        from modules import market_manager
        from modules.game_data.items import ITEMS_DATA
        for item_id in EVOLUTION_ITEMS_DATA:
            self.assertIs(ITEMS_DATA[item_id]["tradable"], True, item_id)
            self.assertEqual(ITEMS_DATA[item_id]["market_currency"], "gems", item_id)
            self.assertTrue(market_manager._listing_is_sellable({"item": {"type": "stack", "base_id": item_id, "qty": 1}}))


class TomoProprioTests(unittest.TestCase):
    def test_tomo_de_habilidade_aprendida(self):
        self.assertEqual(drops.resolver_tomo_proprio(heroi("guerreiro")), f"tomo_{SKILL_ID}")

    def test_habilidade_no_maximo_nao_gera_tomo(self):
        self.assertIsNone(drops.resolver_tomo_proprio(heroi("guerreiro", nivel_skill=10)))

    def test_sem_habilidade_aprimoravel_nao_gera_tomo(self):
        self.assertIsNone(drops.resolver_tomo_proprio(heroi("mago")))


class CatacumbasTests(unittest.TestCase):
    def test_tabela_tem_os_marcadores_com_as_chances(self):
        comum = {e["item_id"]: e["drop_chance"] for e in catacumbas_loot()}
        elite = {e["item_id"]: e["drop_chance"] for e in catacumbas_loot(elite=True)}
        self.assertEqual(comum[drops.CLASS_EVOLUTION_ESSENCE_MARKER], 10)
        self.assertEqual(comum[drops.CLASS_EVOLUTION_MATERIAL_MARKER], 12)
        self.assertEqual(elite[drops.CLASS_EVOLUTION_ESSENCE_MARKER], 20)
        self.assertEqual(elite[drops.CLASS_EVOLUTION_MATERIAL_MARKER], 20)
        self.assertNotIn(drops.OWN_SKILL_TOME_MARKER, comum)

    def test_chefe_da_duas_essencias_e_um_material(self):
        p = heroi("guerreiro", nivel_skill=10)
        for _ in range(30):
            itens = roll_loot(catacumbas_loot(boss=True), player_data=p)
            evolucao = [i for i in itens if i in EVOLUTION_ITEMS_DATA]
            self.assertEqual(len(evolucao), 3)
            self.assertNotIn(drops.CLASS_EVOLUTION_ESSENCE_MARKER, itens)
            self.assertNotIn(drops.CLASS_EVOLUTION_MATERIAL_MARKER, itens)
            self.assertNotIn(drops.OWN_SKILL_TOME_MARKER, itens)

    def test_chefe_pode_dar_tomo_proprio(self):
        p = heroi("guerreiro")
        random.seed(3)
        tomos = sum(f"tomo_{SKILL_ID}" in roll_loot(catacumbas_loot(boss=True), player_data=p) for _ in range(800))
        self.assertGreater(tomos, 140)
        self.assertLess(tomos, 260)

    def test_monstro_comum_taxa_de_essencia(self):
        p = heroi("guerreiro")
        random.seed(11)
        so_essencia = [e for e in catacumbas_loot() if e["item_id"] == drops.CLASS_EVOLUTION_ESSENCE_MARKER]
        n = sum(bool(roll_loot(so_essencia, player_data=p))
                for _ in range(5000))
        self.assertGreater(n / 5000, 0.08)
        self.assertLess(n / 5000, 0.12)

    def test_marcador_nunca_vai_para_a_mochila_sem_classe(self):
        for _ in range(30):
            itens = roll_loot(catacumbas_loot(boss=True), player_data={})
            self.assertNotIn(drops.CLASS_EVOLUTION_ESSENCE_MARKER, itens)
            self.assertNotIn(drops.OWN_SKILL_TOME_MARKER, itens)


def _jogador(uid, nome):
    return {
        "user_id": uid, "id": uid, "char_id": uid, "_id": uid, "nome": nome,
        "classe": "guerreiro", "level": 30, "hp": 500, "hp_max": 500, "mp": 100, "mp_max": 100,
        "attack": 80, "defense": 40, "initiative": 10, "luck": 5, "magic_attack": 0,
        "vivo": True, "acao_enviada": False,
    }


class _Users:
    def __init__(self):
        self.salvos = []

    def update_one(self, query, update):
        self.salvos.append((query, copy.deepcopy(update)))


class PremioFendaTests(unittest.TestCase):
    def setUp(self):
        self.t = [2_000_000.0]
        self.users = _Users()
        self.players = {"a": heroi("guerreiro"), "b": heroi("mago"), "c": heroi("guerreiro")}
        agora = lambda: self.t[0]
        self.patches = [
            patch.object(dbm, "_agora", agora),
            patch.object(engine, "_agora", agora),
            patch.object(dbm, "_persistir_evento_dimensional", lambda evento: True),
            patch.object(dbm, "_remover_evento_dimensional_persistido", lambda evento_id=None: None),
            patch.object(dbm, "_aplicar_desgaste_evento_dimensional", lambda evento, player_ids=None: None),
            patch.object(dbm, "_colecao_estado_dimensional", lambda: None),
            patch.object(dbm, "_buscar_player", lambda uid: self.players.get(uid)),
            patch.object(dbm, "_socketio_atual", lambda: None),
            patch.object(dbm, "users_collection", self.users),
        ]
        for p in self.patches:
            p.start()
        dbm._evento_dimensional_ativo = None

    def tearDown(self):
        for p in self.patches:
            p.stop()
        dbm._evento_dimensional_ativo = None

    def _fenda(self, *ids):
        dbm.criar_evento_debug("capital_eldora")
        evento = dbm._evento_dimensional_ativo
        for uid in ids:
            evento["jogadores"][uid] = _jogador(uid, uid.upper())
        engine.iniciar_batalha_evento(evento)
        return evento

    def test_vitoria_da_tomo_e_tres_essencias_so_para_quem_agiu(self):
        evento = self._fenda("a", "b", "c")
        evento["agiram"] = ["a", "b"]
        evento["status"] = "vitoria"
        dbm.obter_evento_ativo()
        inv_a = self.players["a"]["inventory"]
        self.assertIn(f"tomo_{SKILL_ID}", inv_a)
        essencias_a = sum(
            int((v or {}).get("quantity", v) if isinstance(v, dict) else v)
            for k, v in inv_a.items() if k in EVOLUTION_ITEMS_DATA
        )
        self.assertEqual(essencias_a, 3)
        # O mago agiu, mas não tem habilidade aprimorável: só as essências.
        self.assertEqual(len(evento["premios"]["b"]), 3)
        self.assertTrue(all(p["item_id"] in EVOLUTION_ITEMS_DATA for p in evento["premios"]["b"]))
        # Quem não agiu não recebe.
        self.assertEqual(self.players["c"]["inventory"], {})
        self.assertNotIn("c", evento["premios"])
        self.assertTrue(all(p.get("nome") for p in evento["premios"]["a"]))

    def test_derrota_da_uma_essencia(self):
        evento = self._fenda("a")
        evento["agiram"] = ["a"]
        evento["status"] = "derrota"
        dbm.obter_evento_ativo()
        self.assertEqual(len(evento["premios"]["a"]), 1)
        self.assertNotIn(f"tomo_{SKILL_ID}", self.players["a"]["inventory"])

    def test_premio_entregue_uma_vez_so(self):
        evento = self._fenda("a")
        evento["agiram"] = ["a"]
        evento["status"] = "vitoria"
        dbm.obter_evento_ativo()
        salvos = len(self.users.salvos)
        dbm._entregar_premios_fenda(evento)
        dbm.obter_evento_ativo()
        self.assertEqual(len(self.users.salvos), salvos)

    def test_acao_registra_quem_agiu(self):
        evento = self._fenda("a", "b")
        r = dbm.executar_acao("a", "lacaio_guardiao_fenda", "ataque_basico")
        self.assertTrue(r.get("success"), r)
        self.assertEqual(evento.get("agiram"), ["a"])

    def test_falha_de_um_jogador_nao_impede_os_outros(self):
        evento = self._fenda("a", "b")
        evento["agiram"] = ["a", "b"]
        evento["status"] = "vitoria"
        original = self.players["a"]
        self.players["a"] = {"_id": "x", "class": "guerreiro", "inventory": "quebrado"}
        dbm.obter_evento_ativo()
        self.assertIn("b", evento["premios"])
        self.players["a"] = original


if __name__ == "__main__":
    unittest.main()
