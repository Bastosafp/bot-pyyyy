"""Luta em grupo da Invasão do Reino: magias do Necromante, recarga, relógio do turno e golpe especial do chefe."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from bson import ObjectId

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import modules.player.combat_stats as combat_stats
import modules.player.core as core
from modules.combat import combat_raid_engine as raid_engine

MALDICAO = "necromante_maldicao_decadencia"
ARMADURA = "necromante_armadura_ossos"
PRAGA = "evo_necro_praga_necrotica"
NECRO, ALIADO = str(ObjectId()), str(ObjectId())


class Colecao:
    def __init__(self, fichas):
        self.fichas = fichas

    def find_one(self, filtro, *_):
        return dict(self.fichas[str(filtro["_id"])])

    def update_one(self, *_, **__):
        pass


async def _stats(_):
    return {"attack": 300, "magic_attack": 500, "defense": 50, "max_hp": 1000, "initiative": 0, "luck": 0}


async def _nada(*_):
    pass


class InvasaoNecromanteTest(unittest.TestCase):
    def setUp(self):
        self.raridade = "comum"
        self.fichas = {
            uid: {"_id": ObjectId(uid), "class": "necromante", "level": 40, "inventory": {}, "legiao_necro": [],
                  "equipped_skills": {"1": MALDICAO, "2": ARMADURA, "3": PRAGA}}
            for uid in (NECRO, ALIADO)
        }
        for alvo, nome, valor in (
            (core, "users_collection", Colecao(self.fichas)), (core, "clear_player_cache", _nada),
            (combat_stats, "get_combat_stats", _stats),
            (raid_engine, "TURNOS_ATE_O_AVISO", 10**6),
            (raid_engine.random, "uniform", lambda a, b: 1.0), (raid_engine.random, "random", lambda: 0.99),
        ):
            p = patch.object(alvo, nome, valor)
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(raid_engine.RAIDS_ATIVAS.clear)

    def _raid(self, aliado=False, lacaio=False, hp_chefe=90000, mp=500):
        heroi = lambda uid: {"id": uid, "sid": uid, "nome": uid[-3:], "hp": 1000, "max_hp": 1000, "mp": mp, "max_mp": 500,
                             "initiative": 0, "attack": 300, "defense": 0, "magic_attack": 500, "classe": "necromante" if uid == NECRO else "guerreiro", "tipo": "player"}
        mob = lambda mid, hp, chefe: {"id": mid, "nome": mid, "hp": hp, "max_hp": hp, "attack": 200, "defense": 200, "is_boss": chefe, "golpe_especial": "Esmagamento Real", "tipo": "mob"}
        herois = [NECRO] + [ALIADO] * aliado
        monstros = {"chefe": mob("chefe", hp_chefe, True), **({"lacaio": mob("lacaio", 90000, False)} if lacaio else {})}
        self.raid = raid_engine.RAIDS_ATIVAS["r"] = {
            "raid_id": "r", "jogadores": {h: heroi(h) for h in herois}, "monstros": monstros, "ordem_turnos": [*herois, *monstros],
            "turno_index": 0, "ativa": True, "metadata": {}, "cooldowns_raid": {}, "participacao": {}, "legioes": {},
        }
        for h in self.raid["jogadores"].values():
            h["hp"] = h["max_hp"] = 100000
        return self.raid

    def _age(self, acao="atacar", skill=None, quem=NECRO, alvo="chefe"):
        skill_base = raid_engine_skill(skill, self.raridade) if skill else None
        with patch("modules.game_data.skills.get_skill_data_with_rarity", lambda *_: skill_base or {}):
            return raid_engine.processar_turno_raid("r", quem, acao, alvo, skill)

    def _dano(self, pacote, acao="atacar"):
        return [log["dano"] for log in pacote["log"] if log.get("acao") == acao]

    def test_maldicao_baixa_a_defesa_para_todo_o_grupo_por_tres_turnos(self):
        raid = self._raid(aliado=True)
        pacote = self._age("magia", MALDICAO)
        log = pacote["log"][0]
        self.assertEqual((log["tipo"], log["necro"], log["anim_effect"], log["dano"]), ("necro_efeito", "maldicao", "maldicao_decadencia", 0))
        self.assertEqual(raid["monstros"]["chefe"]["hp"], 90000)
        self.assertEqual(raid["jogadores"][NECRO]["mp"], 485)
        normal, amaldicoado = 300 - 200 * 0.85, 300 - 170 * 0.85
        self.assertEqual(self._dano(self._age(quem=ALIADO)), [int(amaldicoado)])
        for esperado in (amaldicoado, amaldicoado, amaldicoado, normal):
            self.assertEqual(self._dano(self._age()), [int(esperado) + 200])  # o Necromante bate com os 500 de magia
            self._age(quem=ALIADO)

    def test_maldicao_lendaria_baixa_tambem_o_ataque_do_chefe(self):
        self._raid()
        self.assertEqual(self._dano(self._age(), "ataque_inimigo"), [200])
        self.raridade = "lendaria"
        self.assertEqual(self._dano(self._age("magia", MALDICAO), "ataque_inimigo"), [180])

    def test_queda_do_necromante_encerra_a_maldicao_dele(self):
        raid = self._raid(aliado=True)
        self._age("magia", MALDICAO)
        raid["jogadores"][NECRO]["hp"] = 1
        with patch.object(raid_engine.random, "choice", lambda _: raid["jogadores"][NECRO]):
            self._age(quem=ALIADO)
        self.assertNotIn("maldicao_necro", raid["monstros"]["chefe"])

    def test_armadura_segura_o_golpe_e_acaba(self):
        raid = self._raid()
        pacote = self._age("magia", ARMADURA)
        self.assertEqual(pacote["log"][0]["escudo"], 15000)
        self.assertEqual(raid["monstros"]["chefe"]["hp"], 90000)
        self.assertEqual(raid["jogadores"][NECRO]["hp"], 100000)
        self.assertEqual([log["absorvido"] for log in pacote["log"] if log.get("necro") == "absorveu"], [200])
        vidas = []
        for _ in range(3):
            self._age()
            vidas.append(raid["jogadores"][NECRO]["hp"])
        self.assertEqual(vidas, [100000, 100000, 99800])

    def test_armadura_lendaria_protege_o_aliado(self):
        raid = self._raid(aliado=True)
        self.raridade = "lendaria"
        self._age("magia", ARMADURA)
        with patch.object(raid_engine.random, "choice", lambda _: raid["jogadores"][ALIADO]):
            self._age(quem=ALIADO)
        self.assertEqual(raid["jogadores"][ALIADO]["hp"], 100000)

    def test_praga_fere_por_quatro_turnos_mesmo_trocando_de_alvo(self):
        raid = self._raid(lacaio=True)
        self.fichas[NECRO]["class"] = self._classe_da_praga()
        self._age("magia", PRAGA)
        self.assertEqual(raid["monstros"]["chefe"]["hp"], 90000 - 60)
        for _ in range(4):
            self._age(alvo="lacaio")
        self.assertEqual(raid["monstros"]["chefe"]["hp"], 90000 - 240)
        self.assertEqual(raid["participacao"][NECRO]["dano"], 240 + 4 * 330)

    def test_praga_que_derruba_o_chefe_defende_a_frente(self):
        self._raid(lacaio=True, hp_chefe=100)
        self.fichas[NECRO]["class"] = self._classe_da_praga()
        self._age("magia", PRAGA)
        pacote = self._age(alvo="lacaio")
        self.assertEqual((pacote["raid_encerrada"], pacote["resultado"]), (True, "vitoria"))

    def test_sem_mana_ou_sem_a_evolucao_nao_gasta_nada(self):
        raid = self._raid(mp=5)
        self.assertIn("Mana insuficiente", self._age("magia", MALDICAO)["log"][0]["texto"])
        self._raid()
        self.assertIn("evolução", self._age("magia", PRAGA)["log"][0]["texto"])
        self.assertEqual((raid["jogadores"][NECRO]["mp"], self.raid["jogadores"][NECRO]["mp"], self.raid["turno_index"]), (5, 500, 0))

    def test_tocar_em_magia_recarregando_nao_encurta_a_espera(self):
        raid = self._raid()
        self._age("magia", MALDICAO)
        recarga = lambda: raid["cooldowns_raid"][NECRO].get(MALDICAO, 0)
        cheia = recarga()
        for _ in range(6):
            self.assertIn("Aguarde", self._age("magia", MALDICAO)["log"][-1]["texto"])
        self.assertEqual((recarga(), raid["participacao"][NECRO]["turnos"]), (cheia - 1, 2))
        self._age("item")
        self._age()
        self.assertEqual((recarga(), raid["participacao"][NECRO]["turnos"]), (cheia - 1, 2))
        self._age()
        self.assertEqual((recarga(), raid["participacao"][NECRO]["turnos"]), (cheia - 2, 3))

    def test_quem_passa_do_tempo_ataca_o_chefe_sozinho(self):
        raid = self._raid(aliado=True, lacaio=True)
        raid["prazo_turno"] = 100
        self.assertEqual(raid_engine.atacar_por_quem_demorou(99.9), [])
        ((_, _, pacote),) = raid_engine.atacar_por_quem_demorou(100)
        self.assertIn("ataque automático", pacote["log"][0]["texto"])
        self.assertEqual((pacote["atacante_id"], pacote["proximo_turno_id"]), (NECRO, ALIADO))
        self.assertEqual((raid["monstros"]["chefe"]["hp"], raid["monstros"]["lacaio"]["hp"]), (90000 - 330, 90000))
        self.assertGreaterEqual(pacote["segundos_turno"], raid_engine.SEGUNDOS_POR_TURNO)
        self.assertEqual(raid_engine.atacar_por_quem_demorou(101), [])

    def test_acao_recusada_nao_ganha_mais_tempo(self):
        raid = self._raid(mp=5)
        raid["prazo_turno"] = 121
        pacote = raid_engine.agir_na_raid("r", NECRO, "item", "chefe", agora=110)
        self.assertEqual((raid["prazo_turno"], pacote["segundos_turno"]), (121, 10))
        raid_engine.agir_na_raid("r", NECRO, "atacar", "chefe", agora=110)
        self.assertGreater(raid["prazo_turno"], 130)

    def test_luta_encerrada_para_o_relogio(self):
        raid = self._raid(hp_chefe=10)
        raid["prazo_turno"] = 100
        ((_, _, pacote),) = raid_engine.atacar_por_quem_demorou(100)
        self.assertEqual(pacote["resultado"], "vitoria")
        self.assertEqual(raid_engine.atacar_por_quem_demorou(9999), [])

    def test_chefe_avisa_no_quarto_turno_e_acerta_o_grupo_todo_no_quinto(self):
        raid = self._raid(aliado=True)
        with patch.object(raid_engine, "TURNOS_ATE_O_AVISO", 4), patch.object(raid_engine.random, "choice", lambda lista: lista[0]):
            self.assertIn("só serve", self._age("defender")["log"][0]["texto"])
            self.assertEqual(raid["turno_index"], 0)
            for turno in range(1, 5):
                self._age()
                pacote = self._age(quem=ALIADO)
                self.assertEqual(pacote["chefe_preparando"], "Esmagamento Real" if turno == 4 else None)
            self.assertEqual(self._dano(pacote, "ataque_inimigo"), [])
            self.assertEqual(pacote["log"][-1]["tipo"], "chefe_aviso")

            antes = {h: raid["jogadores"][h]["hp"] for h in (NECRO, ALIADO)}
            vida_do_chefe = raid["monstros"]["chefe"]["hp"]
            self._age("defender")
            self.assertEqual(raid["monstros"]["chefe"]["hp"], vida_do_chefe)
            pacote = self._age(quem=ALIADO)
            self.assertEqual({h: antes[h] - raid["jogadores"][h]["hp"] for h in antes}, {NECRO: 150, ALIADO: 300})
            self.assertIsNone(pacote["chefe_preparando"])
            self.assertNotIn("defendendo", raid["jogadores"][NECRO])
            self.assertEqual([log.get("golpe_nome") for log in pacote["log"] if log["is_inimigo"]], ["Esmagamento Real", None])

            self._age()
            self.assertEqual(self._dano(self._age(quem=ALIADO), "ataque_inimigo"), [200])

    def test_especial_que_derruba_todos_termina_em_derrota(self):
        raid = self._raid(aliado=True)
        raid["monstros"]["chefe"]["preparando"] = True
        for heroi in raid["jogadores"].values():
            heroi["hp"] = 1
        self._age()
        pacote = self._age(quem=ALIADO)
        self.assertEqual((pacote["raid_encerrada"], pacote["resultado"]), (True, "derrota"))

    def test_os_quatro_chefes_levam_o_proprio_golpe_para_a_luta(self):
        from modules.game_data.data import WAVE_DEFINITIONS

        nomes = set()
        for onda in WAVE_DEFINITIONS.values():
            mob = {"id": "b", "hp": 9, "is_boss": True, "special_attack": onda["special_attack"]}
            nomes.add(raid_engine.criar_sala_raid("s", [], [mob], None)["monstros"]["b"]["golpe_especial"])
        tela = (Path(raid_engine.__file__).parents[2] / "static/js/combate.js").read_text(encoding="utf-8")
        self.assertEqual(len(nomes), 4)
        for nome in nomes:
            self.assertIn(f'"{nome}": "', tela)

    def _classe_da_praga(self):
        from modules.game_data.class_evolution import EVOLUTIONS
        from modules.skill_progression import skill_is_available_to_class

        return next(e["to"] for lista in EVOLUTIONS.values() for e in lista if skill_is_available_to_class(e["to"], PRAGA))


def raid_engine_skill(skill_id, raridade):
    from modules.game_data.skills import SKILL_DATA

    base = SKILL_DATA[skill_id]
    return {**base, **base["rarity_effects"][raridade]}


if __name__ == "__main__":
    unittest.main()
