"""Caça sozinho e em grupo: escudos, bônus e reflexo valem de verdade, e o grupo enxerga o dano do monstro."""
import asyncio
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from bson import ObjectId

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

from modules import player_manager
from modules.combat import criticals, golpe_monstro, group_combat_manager as gcm
from modules.player import stats

EU, ALIADO, CAIDO = (str(ObjectId()) for _ in range(3))
GOLPE = 100


class Colecao:
    def __init__(self):
        self.fichas = {}

    def find_one(self, filtro, *_, **__):
        ficha = self.fichas.get(str(filtro["_id"]))
        return dict(ficha) if ficha else None

    def update_one(self, filtro, mudanca, **_):
        self.fichas[str(filtro["_id"])].update(mudanca.get("$set", {}))


class Cacada:
    socketio = None

    def __init__(self, hp):
        self.mobs_vivos = {"r": {"s": {"monster_id": "mob_teste", "hp": hp, "hp_max": hp, "hp_atual": hp, "attack": GOLPE, "defense": 0, "name": "Mob"}}}

    atualizar_evento_corrupcao = salvar_hp_dungeon = lambda self, *_, **__: None


async def _stats(ficha, *_):
    return {"max_hp": 1000, "max_mana": 500, "attack": 100, "magic_attack": 200, "defense": 100, "initiative": 0, "luck": 0}


async def _nada(*_):
    pass


async def _golpear(attacker_stats, attacker_current_mp, skill_id, **_):
    dano = attacker_stats["attack"]
    return {"total_damage": dano, "num_hits": 1, "attacker_mp_left": attacker_current_mp - (10 if skill_id else 0), "log_messages": [f"causou {dano}"],
            "hits": [{"damage": dano, "log_index": 0, "hit_number": 1, "critical": False}]}


class CacaApoioTest(unittest.TestCase):
    def setUp(self):
        self.banco, self.cacada, self.sala = Colecao(), Cacada(100000), None
        self.defesas = []

        def golpe(_mob, alvo, *_):
            self.defesas.append(alvo["defense"])
            return GOLPE, False, False

        for alvo, nome, valor in (
            (stats, "users_collection", self.banco), (stats, "get_player_total_stats", _stats), (player_manager, "clear_player_cache", _nada),
            (criticals, "roll_damage", golpe), (golpe_monstro, "sortear_golpe", lambda *_: None),
        ):
            p = patch.object(alvo, nome, valor)
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(gcm.batalhas_grupo_ativas.clear)
        self._ficha(EU)

    def _ficha(self, uid, hp=500, **mais):
        self.banco.fichas[uid] = {"_id": ObjectId(uid), "character_name": uid[-3:], "class": "bardo", "level": 30, "current_hp": hp, "current_mp": 400,
                                  "max_hp": 1000, "inventory": {}, "skills": {}, "cooldowns": {}, **mais}

    def _grupo(self, *uids):
        herois = [{"char_id": u, "id": u, "nome": u[-3:], "current_hp": self.banco.fichas[u]["current_hp"], "max_hp": 1000, "max_mana": 500,
                   "current_mp": 400, "initiative": 50 - i} for i, u in enumerate(uids)]
        self.sala = gcm.criar_cacada_grupo(equipe_herois=herois, mob_vivo=self.mob, regiao="r", spawn_id="s", lider_id=uids[0])
        self.sala["estado"] = gcm.ESTADO_EM_ANDAMENTO

    @property
    def mob(self):
        return self.cacada.mobs_vivos["r"]["s"]

    def _age(self, skill=None, quem=EU):
        r = asyncio.run(stats.processar_turno_combate(
            quem, "magia" if skill else "atacar", "s", skill, self.cacada, {}, _golpear, sala_id=self.sala and self.sala["sala_id"]))
        self.assertNotIn("erro", r)
        return r

    def _hp(self, quem=EU):
        return self.banco.fichas[quem]["current_hp"]

    def _dano(self, r):
        return [log["dano"] for log in r["log"] if log.get("autor") == "mob"]

    def test_sem_magia_nada_muda(self):
        self.assertEqual(self._dano(self._age()), [GOLPE])
        self.assertEqual((self.mob["hp_atual"], self.defesas), (100000 - 100, [50]))
        self.assertNotIn("bencaos_combate", self.banco.fichas[EU])

    def test_pele_de_ferro_corta_dois_golpes_e_acaba(self):
        r = self._age("monge_active_iron_skin")
        self.assertIn("-30% de dano recebido (2 turnos)", r["log"][0]["texto"])
        self.assertEqual([self._dano(self._age()) for _ in range(3)], [[70], [70], [100]])
        self.assertIsNone(self.banco.fichas[EU]["bencaos_combate"])

    def test_bonus_de_ataque_e_de_defesa(self):
        self._age("bardo_active_song_of_valor")
        antes = self.mob["hp_atual"]
        self._age()
        self.assertEqual(antes - self.mob["hp_atual"], 115)
        self._age("samurai_active_banner_of_command")
        self._age()
        self.assertEqual(self.defesas[-1], 60)  # 120 de defesa; a caça usa metade

    def test_escudo_segura_o_golpe_inteiro(self):
        self._age("active_celestial_shield")  # 100% da defesa
        r = self._age()
        golpe = next(log for log in r["log"] if log["autor"] == "mob")
        self.assertEqual((golpe["dano"], golpe["defendeu"], self._hp()), (0, True, 500))
        self.assertIn("segurou todo o golpe (100)", golpe["texto"])
        self.assertEqual(self._dano(self._age()), [GOLPE])

    def test_bencao_nao_passa_para_outro_monstro(self):
        self._age("monge_active_iron_skin")
        self.banco.fichas[EU]["bencaos_combate"]["spawn_id"] = "outro"
        self.assertEqual(self._dano(self._age()), [GOLPE])

    def test_investida_bate_e_protege_so_no_mesmo_turno(self):
        r = self._age("berserker_investida_inquebravel")
        self.assertEqual((self._dano(r), self.mob["hp_atual"]), ([60], 99900))
        self.assertEqual(self._dano(self._age()), [GOLPE])

    def test_reflexo_devolve_sem_matar(self):
        self._age_evo("evo_aegis_avatar_incarnate")
        self.mob["hp_atual"] = 150
        r = self._age()  # 100 do golpe, 50 restantes; devolve até deixar 1
        self.assertEqual(self.mob["hp_atual"], 1)
        self.assertEqual([log["dano"] for log in r["log"] if log.get("tipo") == "reflexo"], [49])

    def _age_evo(self, skill, quem=EU):
        with patch("modules.skill_progression.is_evolution_skill", return_value=False):
            return self._age(skill, quem)

    def test_solo_sagrado_cura_nos_turnos_seguintes(self):
        self._age_evo("evo_priest_holy_ground")  # 0,4 x 200 por turno
        self.assertEqual(self._hp(), 500)
        for esperado in (480, 460, 440, 340):
            self._age()
            self.assertEqual(self._hp(), esperado)

    def test_em_grupo_a_protecao_vale_para_o_aliado_e_o_dano_chega_na_sala(self):
        self._ficha(ALIADO)
        self._grupo(EU, ALIADO)
        self._age("monge_active_iron_skin")
        r = self._age(quem=ALIADO)
        self.assertEqual(self._dano(r), [70])
        self.assertEqual((self._hp(ALIADO), self.sala["herois"][ALIADO]["current_hp"], r["player_hp"]), (430, 430, 430))

    def test_em_grupo_a_cura_parte_da_vida_real_do_aliado(self):
        self._ficha(ALIADO)
        self._grupo(ALIADO, EU)
        self._age(quem=ALIADO)
        self._age("bardo_melodia_restauradora")  # cura 200
        self.assertEqual((self._hp(ALIADO), self._hp()), (600, 700))

    def test_heroi_caido_sai_da_fila_e_volta_de_pe_no_fim(self):
        self._ficha(CAIDO, hp=50)
        self._ficha(ALIADO)
        self._grupo(CAIDO, ALIADO)
        r = self._age(quem=CAIDO)
        self.assertEqual((self._hp(CAIDO), r["turno_atual"], r["estado"]), (0, ALIADO, gcm.ESTADO_EM_ANDAMENTO))
        self.banco.fichas[ALIADO]["current_hp"] = 50
        r = self._age(quem=ALIADO)
        self.assertEqual(r["estado"], gcm.ESTADO_DERROTA)
        self.assertEqual((self._hp(CAIDO), self._hp(ALIADO)), (1000, 1000))

    def test_regeneracao_em_grupo_cura_o_aliado_no_banco(self):
        self._ficha(ALIADO)
        self._grupo(EU, ALIADO)
        self._age_evo("evo_priest_holy_ground")
        self._age(quem=ALIADO)
        self._age()
        self.assertEqual((self._hp(ALIADO), self._hp()), (480, 480))


if __name__ == "__main__":
    unittest.main()
