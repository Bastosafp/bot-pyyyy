"""Golpes Impiedosos (Berserker), Dragão Interior (Monge) e Sobrecarga (Mago) na caça e na Invasão."""
import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_caca_apoio as caca  # noqa: E402  (ajusta o ambiente antes dos módulos do jogo)
import test_invasao_necromante as invasao  # noqa: E402
from modules.combat import criticals  # noqa: E402
from modules.combat.combat_engine import processar_acao_combate  # noqa: E402
from modules.game_data.skills import SKILL_DATA  # noqa: E402

IMPIEDOSOS, DRAGAO, SOBRECARGA = "evo_savage_reckless_blows", "evo_inner_dragon_unleashed", "evo_arcanist_overcharge"
HEROI = invasao.NECRO
MAGIA_DO_MAGO = "mago_bola_de_fogo" if "mago_bola_de_fogo" in SKILL_DATA else next(
    k for k, v in SKILL_DATA.items() if v.get("allowed_classes") == ["mago"] and v.get("type") == "active" and not k.startswith("evo_")
    and v["rarity_effects"]["comum"].get("mana_cost") and (v["rarity_effects"]["comum"].get("effects") or {}).get("damage_type") == "magic")


class CacaTest(unittest.TestCase):
    """Motor de dano de verdade; só o sorteio é fixo: dano = ataque x multiplicador - defesa."""
    _ficha, mob = caca.CacaApoioTest._ficha, caca.CacaApoioTest.mob

    def setUp(self):
        caca.CacaApoioTest.setUp(self)
        self.mob["defense"] = 40
        self.banco.fichas[caca.EU]["class"] = "berserker"
        self.opcoes = []

        def rolar(atacante, alvo, opcoes=None):
            opcoes = opcoes or {}
            if "attack" in alvo and "max_mana" in alvo:  # golpe do monstro no herói
                self.defesas.append(alvo["defense"])
                return caca.GOLPE, False, False
            self.opcoes.append((opcoes, alvo, atacante))
            if opcoes.get("is_magic"):
                return int(atacante["magic_attack"] * opcoes["damage_multiplier"]), False, False
            return max(1, int(round(atacante["attack"] * opcoes["damage_multiplier"], 4)) - alvo["defense"]), False, False

        for p in (patch.object(criticals, "roll_damage", rolar), patch("modules.skill_progression.is_evolution_skill", return_value=False)):
            p.start()
            self.addCleanup(p.stop)

    def _age(self, skill=None, raridade="comum"):
        from modules.player import stats
        ficha = self.banco.fichas[caca.EU]
        if skill:
            ficha["skills"] = {**ficha["skills"], skill: {"rarity": raridade, "level": 1}}
        antes = self.mob["hp_atual"]
        r = asyncio.run(stats.processar_turno_combate(caca.EU, "magia" if skill else "atacar", "s", skill, self.cacada, {}, processar_acao_combate))
        self.assertNotIn("erro", r)
        return r, antes - self.mob["hp_atual"]

    def test_golpes_impiedosos_tres_golpes_mais_fortes_com_metade_da_defesa(self):
        r, dano = self._age(IMPIEDOSOS)
        self.assertEqual(dano, 60)  # quem lança ainda dá o golpe comum: 100 - 40
        self.assertTrue(any("+30% de ataque, -50% de defesa (3 turnos)" in l["texto"] for l in r["log"]))
        self.assertEqual([self._age()[1] for _ in range(4)], [90, 90, 90, 60])
        self.assertEqual(self.defesas, [25, 25, 25, 25, 50])  # a caça usa metade dos 100 de defesa

    def test_golpes_impiedosos_lendario_rouba_vida_e_da_critico(self):
        self._age(IMPIEDOSOS, "lendaria")
        hp = self.banco.fichas[caca.EU]["current_hp"]
        _, dano = self._age()
        self.assertEqual(dano, 110)
        self.assertEqual(self.banco.fichas[caca.EU]["current_hp"], hp + 11 - caca.GOLPE)
        self.assertEqual(self.opcoes[-1][2]["crit_chance_flat"], 15)

    def test_sopro_ignora_a_defesa_e_so_vale_no_ataque_basico(self):
        self._age(DRAGAO)
        self.assertEqual([self._age()[1] for _ in range(4)], [120, 120, 120, 60])

    def test_queimadura_de_ki_nao_acumula_e_dura_tres_turnos_depois_do_ultimo_sopro(self):
        self.banco.fichas[caca.EU]["current_hp"] = 1000
        self._age(DRAGAO, "epica")
        self.assertEqual([self._age()[1] for _ in range(8)], [150, 180, 180, 180, 90, 90, 90, 60])

    def test_queimadura_pode_matar(self):
        self._age(DRAGAO, "epica")
        self._age()
        self.mob["hp_atual"] = 170
        with patch.object(self.cacada, "processar_morte", lambda *_: {}, create=True), patch("modules.player.stats.ObjectId", caca.ObjectId):
            try:
                self._age()
            except AssertionError:
                raise
            except Exception:
                pass  # a entrega do prêmio usa o banco de verdade; aqui só interessa a vida do monstro
        self.assertEqual(self.mob["hp_atual"], 0)

    def test_sobrecarga_troca_mana_por_vida_e_o_golpe_dela_usa_o_ataque_magico(self):
        mp = self.banco.fichas[caca.EU]["current_mp"]
        r, dano = self._age(SOBRECARGA)
        self.assertEqual((dano, r["mana_livre"]), (200, True))
        hp = self.banco.fichas[caca.EU]["current_hp"]
        self._age(MAGIA_DO_MAGO)
        self.assertEqual(self.banco.fichas[caca.EU]["current_mp"], mp)
        self.assertEqual(self.banco.fichas[caca.EU]["current_hp"], hp - 50 - caca.GOLPE)

    def test_sobrecarga_vale_para_magia_de_cura(self):
        self._age(SOBRECARGA)
        self.banco.fichas[caca.EU].update(current_mp=0, current_hp=100)
        r, _ = self._age("bardo_melodia_restauradora")  # cura 200, custa 50
        self.assertEqual(self.banco.fichas[caca.EU]["current_hp"], 250)
        self.assertIn("custou 50 de vida", r["log"][0]["texto"])

    def test_custo_em_vida_nunca_derruba(self):
        from modules.combat import raid_apoio
        heroi = {"id": "h", "max_hp": 1000, "bencaos": {"postura": {"efeito": {"vida": 0.05}}}}
        self.assertEqual([raid_apoio.custo_em_vida(heroi, hp) for hp in (900, 30, 1)], [50, 29, 0])

    def test_lendaria_corta_a_resistencia_magica_e_aumenta_so_a_magia(self):
        self.mob["resistance"] = {"magic": 0.4}
        self.banco.fichas[caca.EU]["class"] = "mago"
        self._age(SOBRECARGA, "lendaria")
        with patch("modules.combat.necromante_habilidades.mob_amaldicoado", lambda alvo, *_: {**alvo, "resistance": {"magic": 0.4}}):
            self._age()
        _, alvo, atacante = self.opcoes[-1]
        self.assertAlmostEqual(alvo["resistance"]["magic"], 0.3)
        self.assertEqual((atacante["attack"], atacante["magic_attack"]), (260, 260))  # o básico do Mago usa a magia


class InvasaoTest(unittest.TestCase):
    setUp, _dano = invasao.InvasaoNecromanteTest.setUp, invasao.InvasaoNecromanteTest._dano

    def _raid(self, **opcoes):
        raid = invasao.InvasaoNecromanteTest._raid(self, **opcoes)
        raid["jogadores"][HEROI]["classe"] = "berserker"
        return raid

    def _age(self, skill=None, raridade="comum"):
        self.raridade = raridade
        if skill:
            self.fichas[HEROI].update(equipped_skills={"1": skill}, skills={skill: {"rarity": raridade, "level": 1}})
        with patch("modules.skill_progression.is_evolution_skill", return_value=False), \
                patch("modules.combat.legiao_necromante.eh_necromante", return_value=False):
            return invasao.InvasaoNecromanteTest._age(self, "magia" if skill else "atacar", skill)

    def test_golpes_impiedosos(self):
        raid = self._raid()
        raid["jogadores"][HEROI]["defense"] = 100
        self._age(IMPIEDOSOS)
        pacotes = [self._age() for _ in range(4)]
        self.assertEqual([self._dano(p)[0] for p in pacotes], [220, 220, 220, 130])  # 390 - 170 e 300 - 170
        self.assertEqual([self._dano(p, "ataque_inimigo")[0] for p in pacotes], [172, 172, 172, 145])

    def test_critico_e_roubo_da_lendaria(self):
        raid = self._raid()
        self._age(IMPIEDOSOS, "lendaria")
        raid["jogadores"][HEROI]["hp"] = 50000
        with patch.object(invasao.raid_engine.random, "random", lambda: 0.10):
            self.assertEqual(self._dano(self._age()), [550])  # 450 x 1,6 - 170
        self.assertEqual(raid["jogadores"][HEROI]["hp"], 50000 + 55 - 200)

    def test_sopro_pega_todos_e_derruba_o_lacaio(self):
        raid = self._raid(lacaio=True)
        self._age(DRAGAO)
        raid["monstros"]["lacaio"]["hp"] = 100
        pacote = self._age()
        self.assertEqual(self._dano(pacote), [360, 100])
        self.assertNotIn("lacaio", raid["monstros"])
        self.assertFalse(pacote["raid_encerrada"])

    def test_queimadura_em_todos(self):
        raid = self._raid(lacaio=True)
        self._age(DRAGAO, "epica")
        self._age()
        antes = {k: m["hp"] for k, m in raid["monstros"].items()}
        self._age()
        self.assertEqual({k: antes[k] - m["hp"] for k, m in raid["monstros"].items()}, {"chefe": 540, "lacaio": 540})  # 450 + 90

    def test_sobrecarga(self):
        raid = self._raid()
        pacote = self._age(SOBRECARGA)
        self.assertEqual(pacote["mana_livre"], [HEROI])
        heroi = raid["jogadores"][HEROI]
        heroi.update(mp=0, hp=50000)
        pacote = self._age(MAGIA_DO_MAGO)
        self.assertGreater(self._dano(pacote, "magia")[0], 0)
        self.assertEqual((heroi["mp"], heroi["hp"]), (0, 50000 - 5000 - 200))


if __name__ == "__main__":
    unittest.main()
