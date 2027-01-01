"""Torre: prêmios sem repetição, queda, descanso, bônus, chefe, grupo e a luta de verdade por stats.py."""
import asyncio
import copy
import os
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from bson import ObjectId

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

from modules import player_manager, torre
from modules.combat import criticals, golpe_monstro, group_combat_manager as gcm, party_engine
from modules.player import combat_stats, stats

EU, ALIADO = str(ObjectId()), str(ObjectId())
STATS = {"max_hp": 1000, "max_mana": 500, "attack": 100, "magic_attack": 200, "defense": 100, "initiative": 0, "luck": 0}


class Colecao:
    """O mínimo do Mongo que a Torre usa, com cópia na leitura e na escrita."""
    def __init__(self):
        self.fichas = {}

    @staticmethod
    def _ler(ficha, caminho):
        for parte in caminho.split("."):
            ficha = (ficha or {}).get(parte)
        return ficha

    def _acha(self, filtro):
        def serve(f):
            for chave, quer in filtro.items():
                tem = self._ler(f, chave)
                if isinstance(quer, dict) and "$in" in quer:
                    ok = tem in quer["$in"]
                elif isinstance(quer, dict) and "$ne" in quer:
                    ok = quer["$ne"] not in tem
                else:
                    ok = tem == quer
                if not ok:
                    return False
            return True
        return [f for f in self.fichas.values() if serve(f)]

    def find_one(self, filtro, *_, **__):
        return copy.deepcopy(next(iter(self._acha(filtro)), None))

    def update_many(self, filtro, mudanca, **_):
        achados = self._acha(filtro)
        for f in achados:
            for op, campos in mudanca.items():
                for caminho, valor in campos.items():
                    *pais, ultimo = caminho.split(".")
                    alvo = f
                    for p in pais:
                        alvo = alvo.setdefault(p, {})
                    if op == "$push":
                        alvo[ultimo].append(valor)
                    else:
                        alvo[ultimo] = copy.deepcopy(valor)
        return SimpleNamespace(matched_count=len(achados))

    update_one = update_many


class Cacada:
    socketio = None

    def __init__(self):
        self.mobs_vivos = {}

    atualizar_evento_corrupcao = salvar_hp_dungeon = lambda self, *_, **__: None


async def _stats(*_):
    return dict(STATS)


async def _nada(*_):
    pass


async def _golpear(attacker_stats, attacker_current_mp, **_):
    d = attacker_stats["attack"]
    return {"total_damage": d, "num_hits": 1, "attacker_mp_left": attacker_current_mp, "log_messages": [f"causou {d}"],
            "hits": [{"damage": d, "log_index": 0, "hit_number": 1, "critical": False}]}


class TorreTest(unittest.TestCase):
    def setUp(self):
        self.banco, self.cacada, self.golpe_do_mob, self.grupo = Colecao(), Cacada(), 1, None
        for alvo, nome, valor in (
            (stats, "users_collection", self.banco), (stats, "get_player_total_stats", _stats), (player_manager, "clear_player_cache", _nada),
            (criticals, "roll_damage", lambda *_: (self.golpe_do_mob, False, False)), (golpe_monstro, "sortear_golpe", lambda *_: None),
            (combat_stats, "get_combat_stats_sync", lambda *_: dict(STATS)), (party_engine, "obter_grupo_do_jogador", lambda _: self.grupo),
        ):
            p = patch.object(alvo, nome, valor)
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(gcm.batalhas_grupo_ativas.clear)
        self._ficha(EU)

    def _ficha(self, uid, **mais):
        self.banco.fichas[uid] = {"_id": ObjectId(uid), "character_name": uid[-3:], "class": "bardo", "level": 90, "xp": 0, "gold": 0, "current_hp": 1000,
                                  "current_mp": 500, "max_hp": 1000, "inventory": {}, "skills": {}, "cooldowns": {}, **mais}

    def _eu(self, uid=EU):
        return self.banco.fichas[uid]

    def _f(self, modo="solo", uid=EU):
        return torre.ficha(self._eu(uid), modo)

    def _pede(self, acao, *args, modo="solo", uid=EU):
        return getattr(torre, acao)(self.banco, copy.deepcopy(self._eu(uid)), modo, *args)

    def _comecar(self, andar=1, modo="solo"):
        return self._pede("comecar", andar, self.cacada, modo=modo)

    def _bonus(self, modo="solo", qual=None):
        opcoes = self._f(modo)["corrida"]["opcoes"]
        if opcoes:
            self.assertEqual(self._pede("escolher_bonus", qual or opcoes[0], modo=modo), {"sucesso": True})

    def _no_andar(self, andar, modo="solo", **corrida):
        """Coloca a subida direto num andar, sem bônus esperando."""
        for uid in [EU] if modo == "solo" else [EU, ALIADO]:
            c = self._eu(uid)["torre"][modo]["corrida"]
            c.update({"andar": andar, "opcoes": [], **corrida})

    def _luta(self, modo="solo"):
        r = self._pede("lutar", self.cacada, modo=modo)
        self.assertNotIn("erro", r)
        self.spawn = r["spawn_id"]
        return self.cacada.mobs_vivos[torre.REGIAO_TORRE][self.spawn]

    def _age(self, uid=EU, sala=None):
        r = asyncio.run(stats.processar_turno_combate(uid, "atacar", self.spawn, None, self.cacada, {}, _golpear, sala_id=sala))
        self.assertNotIn("erro", r)
        return r

    def _vence(self, modo="solo"):
        self._bonus(modo)
        self._luta(modo)["hp_atual"] = 1
        return self._age()["torre"][EU]

    # ---------- contas ----------
    def test_numeros_aprovados(self):
        for andar, comum in ((30, (577.5, 29, 15)), (60, (1575, 53, 30)), (100, (3605, 85, 50)), (10, (162.5, 13, 5))):
            vida, ataque, defesa = comum
            self.assertEqual(torre.forca_do_andar(andar), {"hp": round(vida * 2), "attack": round((5 + 0.8 * andar) * 1.3), "defense": defesa})
        self.assertEqual(torre.forca_do_andar(59), {"hp": 1534, "attack": 52, "defense": 30})
        self.assertEqual(torre.forca_do_andar(59, 3)["hp"], round(620 * 2.475 * 3 * 1.15))

    def test_monstros_acompanham_o_nivel_e_todos_aparecem(self):
        from modules.game_data.monsters import MONSTERS_DATA
        todos = {m["id"] for r in torre.REGIOES for m in MONSTERS_DATA[r]}
        vistos = {torre.monstro_do_andar(a, f"2027-S{s:02d}")["id"] for s in range(1, 53) for a in range(1, 101)}
        self.assertEqual(todos - vistos, set())
        self.assertGreaterEqual(len({torre.monstro_do_andar(a)["id"] for a in range(1, 10)}), 5)
        self.assertEqual(torre.monstro_do_andar(33, "a"), torre.monstro_do_andar(33, "a"))

    def test_semana_vira_segunda_em_sao_paulo(self):
        domingo, segunda = datetime(2027, 1, 4, 2, 59, tzinfo=timezone.utc), datetime(2027, 1, 4, 3, 0, tzinfo=timezone.utc)
        self.assertNotEqual(torre.semana_atual(domingo), torre.semana_atual(segunda))

    # ---------- subida ----------
    def test_primeira_vez_semana_e_sem_repetir(self):
        self._comecar()
        r = self._vence()
        self.assertEqual((r["xp"], r["gold"], self._f()["corrida"]["bau"]), (20, 10, {"xp": 20, "gold": 10}))
        self.assertEqual(self._eu()["gold"], 0)  # ainda está no baú
        self._comecar()  # abandonar vale como queda: metade na mão, metade na Torre
        self.assertEqual((self._eu()["gold"], self._f()["deixado"]), (5, {"xp": 10, "gold": 5, "andar": 2}))
        self.assertEqual(self._vence()["xp"], 0)  # mesma semana: nada de novo
        self._eu()["torre"]["solo"]["semana"]["id"] = "velha"
        self._comecar()
        r = self._vence()
        self.assertEqual((r["xp"], r["gold"]), (5, 2))

    def test_sobe_dez_andares_e_recebe_no_chefe(self):
        self._comecar()
        for _ in range(9):
            self.assertNotIn("entregue", self._vence())
        r = self._vence()
        self.assertEqual((r["entregue"]["xp"], r["entregue"]["gold"]), (20 * 55, 10 * 55))
        self.assertEqual(len(r["entregue"]["itens"]), 1)
        self.assertEqual(self._eu()["gold"], 550)
        self.assertEqual(len(self._eu()["inventory"]), 1)
        c = self._f()["corrida"]
        self.assertEqual((c["andar"], c["vida"], c["bencaos"], len(c["opcoes"]), c["bau"]), (11, 1, [], 3, {"xp": 0, "gold": 0}))
        self.assertIn("erro", self._comecar(21))
        self.assertEqual(self._comecar(11), {"sucesso": True, "abandonou": {"xp": 0, "gold": 0, "itens": []}})

    def test_queda_deixa_metade_e_a_proxima_subida_recupera(self):
        self._comecar()
        for _ in range(3):
            self._vence()
        self.golpe_do_mob = 5000
        self._luta()["hp_atual"] = 9999
        r = self._age()
        self.assertTrue(r["derrota"])
        self.assertEqual(r["torre"][EU]["entregue"]["gold"], 30)
        self.assertEqual((self._eu()["gold"], self._eu()["xp"], self._f()["corrida"]), (30, 60, None))
        self.assertEqual(self._f()["deixado"], {"xp": 60, "gold": 30, "andar": 4})
        self.assertEqual(self._eu()["current_hp"], 1000)
        self.assertEqual(self.cacada.mobs_vivos[torre.REGIAO_TORRE], {})
        self.golpe_do_mob = 1
        self._comecar()
        for _ in range(3):
            self.assertNotIn("recuperado", self._vence())
        self.assertEqual(self._vence()["recuperado"], {"xp": 60, "gold": 30})
        self.assertIsNone(self._f()["deixado"])

    def test_descanso_e_vida_da_torre(self):
        self._comecar()
        self._no_andar(2, vida=0.3, mana=0.1)
        self._eu().update(current_hp=1000)  # curou fora da Torre: não conta
        self._luta()["hp_max"] = 9999
        self.cacada.mobs_vivos[torre.REGIAO_TORRE][self.spawn]["hp_atual"] = 9999
        self.assertEqual((self._eu()["current_hp"], self._eu()["current_mp"]), (300, 50))
        self._age()
        ficou = self._eu()["current_hp"]
        self._eu().update(current_hp=1000)  # fugiu, curou e voltou para a mesma luta
        mob = self._luta()
        self.assertEqual((self._eu()["current_hp"], mob["hp_atual"] < mob["hp_max"]), (ficou, True))
        mob["hp_atual"] = 1
        self._age()
        self.assertAlmostEqual(self._f()["corrida"]["vida"], ficou / 1000 + 0.25, delta=0.02)

    def test_bonus_escolhido_entre_os_oferecidos(self):
        self._comecar()
        self.assertIn("erro", self._pede("lutar", self.cacada))
        fora = next(b for b in torre.BONUS if b not in self._f()["corrida"]["opcoes"])
        self.assertIn("erro", self._pede("escolher_bonus", fora))
        for _ in range(4):
            self._vence()
        c = self._f()["corrida"]
        self.assertEqual((c["andar"], len(c["bencaos"]), len(c["opcoes"])), (5, 1, 3))
        self.assertNotIn(c["bencaos"][0], c["opcoes"])

    def test_dois_toques_nao_dobram_nada(self):
        self._comecar()
        mob = self._luta() if self._bonus() else self._luta()
        mob["hp_atual"] = 1
        copia = copy.deepcopy(mob)
        self._age()
        antes = copy.deepcopy(self._eu())
        self.assertIsNone(torre.concluir(self._eu(), copia, True, 1, 1))
        self.assertEqual(self._eu(), antes)
        velho = copy.deepcopy(self._eu())
        self._comecar()
        depois = copy.deepcopy(self._eu())
        self.assertIn("erro", torre.comecar(self.banco, velho, "solo", 1, self.cacada))
        self.assertEqual(self._eu(), depois)

    def test_andar_100_termina_com_titulo_uma_vez(self):
        self._comecar()
        for andar, titulo in ((50, "Veterano da Torre"), (100, "Conquistador da Torre")):
            self._eu()["torre"]["solo"]["recorde"] = andar - 1
            self._no_andar(andar)
            self.assertEqual(self._vence()["titulo"], titulo)
        self.assertEqual((self._eu()["titulos"], self._f()["corrida"]), (["Veterano da Torre", "Conquistador da Torre"], None))
        self.assertEqual(self._comecar(91)["sucesso"], True)

    def test_nivel_minimo(self):
        self._eu()["level"] = 4
        self.assertIn("nível 5", self._comecar()["erro"])

    def test_mochila_cheia_guarda_o_item(self):
        self._comecar()
        self._no_andar(10)
        with patch("modules.player.inventory.try_add_item_to_inventory", lambda *_: False):
            self.assertEqual(self._vence()["entregue"]["itens"], [])
        self.assertEqual(len(self._f()["itens_guardados"]), 1)
        self._comecar()
        self.assertEqual((self._f()["itens_guardados"], len(self._eu()["inventory"])), ([], 1))

    # ---------- luta ----------
    def test_golpe_minimo_especial_e_bonus(self):
        self._comecar()
        self._no_andar(10)
        mob = self._luta()
        mob["hp_atual"] = 10 ** 6
        vidas, logs = [1000], []
        for _ in range(4):
            r = self._age()
            vidas.append(r["player_hp"])
            logs.append(" ".join(l["texto"] for l in r["log"]))
        self.assertEqual([a - b for a, b in zip(vidas, vidas[1:])], [50, 50, 50, 75])
        self.assertIn("prepara um Golpe Devastador", logs[2])
        self.assertIn("💥 Golpe Devastador", logs[3])
        self.golpe_do_mob = 0  # esquiva continua sendo esquiva
        self.assertEqual(self._age()["player_hp"], vidas[-1])

    def test_bonus_de_defesa_e_ataque(self):
        self._comecar()
        self._no_andar(2, bencaos=["reducao", "escudo", "ataque", "critico", "roubo"])
        mob = self._luta()
        mob["hp_atual"] = 1000
        self.golpe_do_mob = 200
        r = self._age()
        self.assertEqual((r["mob_hp_atual"], r["player_hp"]), (885, 930))  # 200 − 15% − 100 de escudo
        forte = torre.atributos(mob, dict(STATS))
        self.assertEqual((forte["attack"], forte["magic_attack"], forte["crit_chance_flat"], forte["lifesteal_flat"]), (115, 230, 10, 0.08))

    # ---------- grupo ----------
    def _sala(self):
        mob = self._luta("grupo")
        herois = [{"char_id": u, "nome": u[-3:], "current_hp": self._eu(u)["current_hp"], "max_hp": 1000, "max_mana": 500, "current_mp": 500, "initiative": 50 - i}
                  for i, u in enumerate((EU, ALIADO))]
        sala = gcm.criar_cacada_grupo(equipe_herois=herois, mob_vivo=mob, regiao=torre.REGIAO_TORRE, spawn_id=self.spawn, lider_id=EU)
        sala["estado"] = gcm.ESTADO_EM_ANDAMENTO
        return mob, sala["sala_id"]

    def _formar(self, **aliado):
        self._ficha(ALIADO, **aliado)
        self.grupo = {"lider": EU, "membros": [EU, ALIADO]}

    def test_grupo_ganha_junto_e_separado_do_solo(self):
        self.assertIn("grupo", self._comecar(modo="grupo")["erro"])
        self._formar()
        self.assertIn("líder", self._pede("comecar", 1, self.cacada, modo="grupo", uid=ALIADO)["erro"])
        self._comecar(modo="grupo")
        self._bonus("grupo")
        self.assertEqual(self._f("grupo")["corrida"]["bencaos"], self._f("grupo", ALIADO)["corrida"]["bencaos"])
        mob, sala = self._sala()
        self.assertEqual(mob["hp_max"], round(41 * 2 * 1.15))
        mob["hp_atual"] = 1
        r = self._age(sala=sala)
        self.assertEqual(set(r["torre"]), {EU, ALIADO})
        for uid in (EU, ALIADO):
            self.assertEqual((self._f("grupo", uid)["recorde"], self._f("grupo", uid)["corrida"]["andar"], self._f("solo", uid)["recorde"]), (1, 2, 0))

    def test_grupo_cai_junto_sem_perder_recorde(self):
        self._formar()
        self._comecar(modo="grupo")
        self._no_andar(3, "grupo", bau={"xp": 100, "gold": 50})
        mob, sala = self._sala()
        mob["hp_atual"] = 99999
        self.golpe_do_mob = 5000
        self.assertIsNone(self._age(sala=sala)["torre"])  # um caiu, a luta continua
        r = self._age(ALIADO, sala)
        self.assertEqual((r["estado"], set(r["torre"])), ("derrota", {EU, ALIADO}))
        for uid in (EU, ALIADO):
            self.assertEqual((self._eu(uid)["gold"], self._f("grupo", uid)["corrida"], self._f("grupo", uid)["deixado"]["gold"]), (25, None, 25))

    def test_grupo_que_mudou_precisa_recomecar(self):
        self._formar()
        self._comecar(modo="grupo")
        self._bonus("grupo")
        outro = str(ObjectId())
        self._ficha(outro)
        self.grupo["membros"] = [EU, outro]
        self.assertIn("grupo mudou", self._pede("lutar", self.cacada, modo="grupo")["erro"])

    def test_ponto_do_grupo_e_o_do_mais_baixo(self):
        self._formar()
        self._eu()["torre"] = {"grupo": {"recorde": 30}}
        self.assertIn("erro", self._comecar(31, "grupo"))
        self.assertTrue(self._comecar(1, "grupo")["sucesso"])

    def test_painel(self):
        self._comecar()
        self._eu()["torre"]["solo"]["recorde"] = 27
        with patch.object(torre, "_ranking", lambda *_: []):
            p = torre.painel(self.banco, self._eu())
        solo = p["modos"]["solo"]
        self.assertEqual((solo["inicios"], len(solo["corrida"]["opcoes"]), solo["corrida"]["monstro"]["hp"]), ([1, 11, 21], 3, 41))
        self.assertTrue(p["modos"]["grupo"]["aviso"])


if __name__ == "__main__":
    unittest.main()
