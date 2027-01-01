"""Invasão do Reino: curas, escudos e bênçãos de verdade, e prêmio por participação."""
import os
import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

import test_invasao_necromante as base
import eventos_invasao
from modules.combat import combat_raid_engine as raid_engine, invasao_premio, raid_apoio
from modules.game_data.skills import SKILL_DATA
from modules.player.stats import _is_skill_suporte

CURANDEIRO, GUERREIRO = base.NECRO, base.ALIADO
RARIDADES = ("comum", "epica", "lendaria")


def skill_de(skill_id, raridade):
    return {**SKILL_DATA[skill_id], **SKILL_DATA[skill_id]["rarity_effects"][raridade]}


class ApoioTest(unittest.TestCase):
    setUp, _raid = base.InvasaoNecromanteTest.setUp, base.InvasaoNecromanteTest._raid
    _age, _dano = base.InvasaoNecromanteTest._age, base.InvasaoNecromanteTest._dano

    def _usa(self, skill, quem=CURANDEIRO):
        self.fichas[quem]["equipped_skills"] = {"1": skill}
        self.fichas[quem]["class"] = SKILL_DATA[skill]["allowed_classes"][0]
        with patch("modules.skill_progression.is_evolution_skill", return_value=False), \
                patch("modules.combat.legiao_necromante.eh_necromante", return_value=False):
            return self._age("magia", skill, quem)

    def test_cura_em_grupo_cura_os_dois_gasta_mana_e_nao_fere_o_chefe(self):
        raid = self._raid(aliado=True)
        for heroi in raid["jogadores"].values():
            heroi["hp"] = 50000
        vida_do_chefe = raid["monstros"]["chefe"]["hp"]
        pacote = self._usa("bardo_melodia_restauradora")  # 1,0 x 500 de ataque mágico
        self.assertEqual([h["hp"] for h in raid["jogadores"].values()], [50500, 50500])
        self.assertEqual(raid["monstros"]["chefe"]["hp"], vida_do_chefe)
        self.assertLess(pacote["novo_mp"], 500)
        self.assertEqual(raid["participacao"][CURANDEIRO]["cura"], 1000)
        log = next(l for l in pacote["log"] if l.get("tipo") == "apoio")
        self.assertEqual(log["vidas"], {CURANDEIRO: 50500, GUERREIRO: 50500})

    def test_cura_de_um_alvo_escolhe_o_mais_ferido_e_nao_passa_da_vida_maxima(self):
        raid = self._raid(aliado=True)
        raid["jogadores"][GUERREIRO]["hp"] = 99900
        self._usa("evo_cleric_divine_light")
        self.assertEqual(raid["jogadores"][GUERREIRO]["hp"], 100000)
        self.assertEqual(raid["participacao"][CURANDEIRO]["cura"], 100)

    def test_heroi_caido_nao_volta_com_a_cura(self):
        raid = self._raid(aliado=True)
        raid["jogadores"][GUERREIRO]["hp"] = 0
        self._usa("bardo_melodia_restauradora")
        self.assertEqual(raid["jogadores"][GUERREIRO]["hp"], 0)

    def test_pele_de_ferro_corta_trinta_por_cento_do_dano_do_grupo(self):
        raid = self._raid(aliado=True)
        self._usa("monge_active_iron_skin")
        self.assertEqual(self._dano(self._age(quem=GUERREIRO), "ataque_inimigo"), [140])
        self.assertEqual(raid["participacao"][CURANDEIRO]["protecao"], 60)
        for esperado in (140, 200):  # 2 turnos: na terceira rodada acabou
            self._age()
            self.assertEqual(self._dano(self._age(quem=GUERREIRO), "ataque_inimigo"), [esperado])

    def test_escudo_segura_ate_acabar(self):
        raid = self._raid()
        raid["jogadores"][CURANDEIRO]["bencaos"] = {"escudo": {"valor": 250, "turnos": 9, "autor": CURANDEIRO}}
        self.assertEqual(self._dano(self._age(), "ataque_inimigo"), [0])
        self.assertEqual(self._dano(self._age(), "ataque_inimigo"), [150])
        self.assertNotIn("escudo", raid["jogadores"][CURANDEIRO]["bencaos"])

    def test_cancao_do_valor_aumenta_o_ataque_dos_aliados(self):
        self._raid(aliado=True)
        self._usa("bardo_active_song_of_valor")
        self.assertEqual(self._dano(self._age(quem=GUERREIRO)), [345 - 170])  # 300 + 15%, menos a defesa do chefe

    def test_estandarte_aumenta_a_defesa(self):
        raid = self._raid(aliado=True)
        raid["jogadores"][CURANDEIRO]["defense"] = 100
        raid["jogadores"][GUERREIRO]["defense"] = 100
        self._usa("samurai_active_banner_of_command")
        self.assertEqual(self._dano(self._age(quem=GUERREIRO), "ataque_inimigo"), [134])  # 200 - 120 x 0,55
        self.assertEqual(raid["participacao"][CURANDEIRO]["protecao"], 11)

    def test_solo_sagrado_cura_quando_a_vez_volta_e_acaba_em_tres_turnos(self):
        raid = self._raid()
        raid["jogadores"][CURANDEIRO]["hp"] = 50000
        self._usa("evo_priest_holy_ground")  # 0,4 x 500 por turno; o chefe tira 200
        for _ in range(2):
            self._age()
        self.assertEqual(raid["jogadores"][CURANDEIRO]["hp"], 50000)
        self._age()
        self.assertEqual(raid["jogadores"][CURANDEIRO]["hp"], 49800)

    def test_reflexo_fere_mas_nao_mata_e_imortal_segura_a_queda(self):
        raid = self._raid(hp_chefe=1000)
        raid["jogadores"][CURANDEIRO].update(hp=10, bencaos={
            t: {"valor": 1.0, "turnos": 9, "autor": CURANDEIRO} for t in ("reflexo", "imortal")})
        raid["monstros"]["chefe"]["hp"] = 150 + 130
        self._age()  # tira 130 e recebe 150 de volta
        self.assertEqual(raid["monstros"]["chefe"]["hp"], 1)
        self.assertEqual(raid["jogadores"][CURANDEIRO]["hp"], 1)

    def test_bencao_acaba_quando_quem_lancou_cai(self):
        raid = self._raid(aliado=True)
        self._usa("monge_active_iron_skin")
        raid["jogadores"][CURANDEIRO]["hp"] = 1
        with patch.object(raid_engine.random, "choice", lambda lista: lista[0]):
            self._age(quem=GUERREIRO)
        self.assertEqual(raid["jogadores"][CURANDEIRO]["hp"], 0)
        self.assertEqual(raid["jogadores"][GUERREIRO]["bencaos"], {})

    def test_sem_mana_a_cura_e_recusada_e_a_vez_continua(self):
        raid = self._raid(mp=0)
        pacote = self._usa("bardo_melodia_restauradora")
        self.assertIn("Mana insuficiente", pacote["log"][0]["texto"])
        self.assertEqual((raid["turno_index"], raid["jogadores"][CURANDEIRO]["hp"]), (0, 100000))

    def test_investida_do_berserker_bate_e_protege(self):
        raid = self._raid()
        vida = raid["monstros"]["chefe"]["hp"]
        pacote = self._usa("berserker_investida_inquebravel")
        self.assertLess(raid["monstros"]["chefe"]["hp"], vida)
        self.assertEqual(self._dano(pacote, "ataque_inimigo"), [120])

    def test_toda_magia_de_apoio_faz_alguma_coisa_em_toda_raridade(self):
        for skill_id, dados in SKILL_DATA.items():
            for raridade in RARIDADES if dados.get("rarity_effects") else ():
                skill = skill_de(skill_id, raridade) if raridade in dados["rarity_effects"] else None
                if not skill or not _is_skill_suporte(skill):
                    continue
                with self.subTest(skill_id, raridade=raridade):
                    raid = self._raid()
                    heroi = raid["jogadores"][CURANDEIRO]
                    heroi.update(hp=1, mp=1, defense=100)
                    texto, extra = raid_apoio.usar(raid, heroi, skill, raridade)
                    self.assertTrue(heroi["hp"] > 1 or heroi["mp"] > 1 or heroi.get("bencaos"), texto)
                    self.assertEqual(extra["tipo"], "apoio")

    def test_ataque_automatico_nao_conta_como_turno_jogado(self):
        raid = self._raid()
        raid_engine._dar_prazo(raid, 0, 0)
        raid_engine.atacar_por_quem_demorou(agora=10 ** 6)
        self.assertEqual(invasao_premio.turnos_jogados(raid["participacao"][CURANDEIRO]), 0)
        self._age()
        self.assertEqual(invasao_premio.turnos_jogados(raid["participacao"][CURANDEIRO]), 1)


class PremioTest(unittest.TestCase):
    def test_valores_por_participacao(self):
        joga, metade, pouco, nada = ({"turnos": 4, "automaticos": a} for a in (0, 2, 3, 4))
        self.assertEqual([invasao_premio.fator_chefe(p) for p in (joga, metade, pouco, nada, None)], [1, 1, .5, .25, .25])
        total = lambda parte, destaque=False: [sum(invasao_premio.premio_chefe(o, parte, destaque)[k] for o in range(1, 5)) for k in ("xp", "ouro", "fragmentos")]
        self.assertEqual(total(joga), [800, 350, 40])
        self.assertEqual(total(joga, True), [1000, 436, 50])
        self.assertEqual(total(nada), [200, 86, 0])

    def test_destaques_um_por_pessoa_e_so_em_grupo(self):
        parte = {"a": {"turnos": 2, "dano": 90, "cura": 5}, "b": {"turnos": 2, "dano": 50, "protecao": 9},
                 "c": {"turnos": 2, "automaticos": 2, "dano": 999}, "d": {"turnos": 2, "dano": 10}}
        self.assertEqual(invasao_premio.destaques(parte, parte), {"a": "quem mais curou", "b": "quem mais protegeu"})
        self.assertEqual(invasao_premio.destaques(parte, ["a"]), {})

    def _evento(self):
        class Tela:
            def __init__(self): self.avisos = []
            def emit(self, nome, dados=None, **_): self.avisos.append((nome, dados))
        evento = eventos_invasao.GerenciadorInvasao(Tela())
        evento.evento_ativo, evento.pagos = True, {}
        evento._aplicar_recompensa_direta_invasao = lambda player_id, users_collection, **p: (evento.pagos.setdefault(player_id, []).append(p) or True, None)
        return evento

    def test_bau_paga_por_onda_e_mantem_os_cortes(self):
        evento = self._evento()
        for onda in (1, 2, 3, 4):
            evento._contar_onda("sempre", onda)
            evento._contar_onda("caiu", onda)
        evento._contar_onda("uma", 2)
        evento._contar_onda("uma", 2)
        evento.eliminados = ["caiu"]
        evento.finalizar_invasao_vitoria()
        self.assertEqual({p: (v[0]["xp_ganho"], v[0]["ouro_ganho"], v[0]["fragmentos"]) for p, v in evento.pagos.items()},
                         {"sempre": (400, 250, 25), "caiu": (200, 125, 12), "uma": (100, 62, 6)})
        self.assertEqual(sum(n == "lootRecebido" for n, _ in evento.socketio.avisos), 3)

    def test_tres_lacaios_contam_a_onda(self):
        evento = self._evento()
        for i in range(3):
            self.assertEqual(evento.ondas_jogadas, {})
            evento.monstros_vivos[f"m{i}"] = {"nome": "Slime"}
            evento._monstro_morreu(f"m{i}", "x", "X", None)
        self.assertEqual(evento.ondas_jogadas, {"x": {1}})

    def test_luta_perdida_conta_a_onda_so_para_quem_jogou(self):
        evento = self._evento()
        raid = {"raid_id": "r", "metadata": {"tipo_evento": "invasao_reino", "onda": 2, "frente_id": "sul"}, "jogadores": {"a": {}, "b": {}},
                "participacao": {"a": {"turnos": 3}, "b": {"turnos": 3, "automaticos": 3}}}
        with patch.object(threading, "Timer"):
            evento.registrar_resultado_raid(raid, {"resultado": "derrota", "log": []})
        self.assertEqual(evento.ondas_jogadas, {"a": {2}})


if __name__ == "__main__":
    unittest.main()
