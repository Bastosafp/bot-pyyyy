import unittest
from unittest.mock import patch

from modules.combat import criticals, duelo

SKILLS = ("active_divine_touch", "evo_hierophant_divine_aegis", "monge_active_iron_skin", "necromante_armadura_ossos",
          "evo_inner_dragon_unleashed", "evo_aegis_avatar_incarnate", "guerreiro_corte_perfurante")


def lutador(sid, classe="aventureiro", **stats):
    return {"sid": sid, "hp": 500, "mp": 200,
            "stats": {"max_hp": 1000, "max_mana": 200, "attack": 100, "magic_attack": 100, "defense": 50, "initiative": 0, "luck": 0, **stats},
            "db": {"character_name": sid, "class": classe, "level": 60, "cooldowns": {}, "inventory": {"pocao_cura_leve": 1},
                   "skills": {s: {"rarity": "comum", "level": 1} for s in SKILLS}, "equipped_skills": dict(enumerate(SKILLS))}}


class DueloTest(unittest.TestCase):
    """Golpe fixo de 400: no duelo vira 120 para quem não tem ajuste de classe."""

    def setUp(self):
        self.golpe, self.forcas = 400, []

        def rolar(atacante, alvo, opcoes=None):
            self.forcas.append(opcoes["damage_multiplier"])
            return self.golpe, False, False

        for p in (patch.object(criticals, "roll_damage", rolar), patch("modules.skill_progression.is_evolution_skill", return_value=False)):
            p.start()
            self.addCleanup(p.stop)
        self.a, self.b = lutador("a"), lutador("b")

    def joga(self, a, b, skill=None):
        return duelo.comecar_vez(a) + duelo.agir(a, b, "magia" if skill else "atacar", skill)

    def test_dano_reduzido_e_o_numero_da_tela_e_o_dano_de_verdade(self):
        log = self.joga(self.a, self.b)
        self.assertEqual((self.a["hp"], self.b["hp"]), (500, 380))
        self.assertEqual((log[-1]["dano"], log[-1]["texto"], log[-1]["vidas"]), (120, "120 de dano.", {"a": 500, "b": 380}))

    def test_ajuste_por_classe_vale_tambem_na_evolucao(self):
        for classe, esperado in (("assassino", 54), ("mago", 222), ("arquimago", 222), ("guerreiro", 198)):
            with self.subTest(classe):
                b = lutador("b")
                self.joga(lutador("a", classe), b)
                self.assertEqual(500 - b["hp"], esperado)

    def test_cura_vale_metade_cai_so_em_quem_lanca_e_o_texto_bate(self):
        log = self.joga(self.a, self.b, "active_divine_touch")  # 25% de 1000, pela metade
        self.assertEqual((self.a["hp"], self.b["hp"], self.a["mp"]), (625, 500, 180))
        self.assertIn("curou 125 HP", log[-1]["texto"])
        self.assertEqual((log[-1]["tipo_skill"], log[-1]["vidas"]), ("support", {"a": 625}))

    def test_escudo_segura_ate_gastar(self):
        self.joga(self.a, self.b, "evo_hierophant_divine_aegis")  # 15% de 1000
        log = self.joga(self.b, self.a)
        self.assertEqual((self.a["hp"], log[-1]["dano"], log[-1]["defendeu"]), (500, 0, True))
        self.joga(self.a, self.b)
        self.joga(self.b, self.a)
        self.assertEqual(self.a["hp"], 410)

    def test_reducao_dura_dois_turnos_do_rival(self):
        self.joga(self.a, self.b, "monge_active_iron_skin")
        vidas = []
        for _ in range(3):
            self.joga(self.b, self.a)
            vidas.append(self.a["hp"])
            self.joga(self.a, self.b)
        self.assertEqual(vidas, [416, 332, 212])

    def test_reflexo_devolve_mas_nao_derruba(self):
        self.joga(self.a, self.b, "evo_aegis_avatar_incarnate")
        self.b["hp"] = 50
        self.joga(self.b, self.a)
        self.assertEqual((self.a["hp"], self.b["hp"]), (380, 1))

    def test_armadura_de_ossos_vira_escudo(self):
        self.joga(self.a, self.b, "necromante_armadura_ossos")
        self.joga(self.b, self.a)
        self.assertEqual(self.a["hp"], 500)

    def test_sopro_do_dragao_dura_tres_ataques(self):
        self.golpe = 4
        self.joga(self.a, self.b, "evo_inner_dragon_unleashed")
        self.forcas.clear()
        for _ in range(4):
            self.joga(self.a, self.b)
        self.assertEqual(self.forcas, [1.2, 1.2, 1.2, 1.0])

    def test_roubo_de_vida_vale_metade(self):
        self.a["stats"]["lifesteal_flat"] = 0.5
        self.joga(self.a, self.b)
        self.assertEqual(self.a["hp"], 530)

    def test_magia_recusada_nao_fere_nem_cura(self):
        self.a["mp"] = 5
        for skill in ("active_divine_touch", "guerreiro_corte_perfurante", "evo_celestial_oracle_preservation"):
            with self.subTest(skill):
                log = self.joga(self.a, self.b, skill)
                self.assertEqual((self.a["hp"], self.b["hp"], self.a["mp"], log[-1]["tipo_skill"]), (500, 500, 5, "erro"))

    def test_pocao_cura_metade_e_nao_passa_do_que_se_tem(self):
        from modules.game_data.items_consumables import CONSUMABLES_DATA
        pocao = CONSUMABLES_DATA["pocao_cura_leve"]
        vidas = []
        for item in ("pocao_cura_leve", "pocao_cura_leve", "pocao_cura_grande"):
            duelo.usar_item(self.a, item, pocao)
            vidas.append(self.a["hp"])
        self.assertEqual(vidas, [550, 550, 550])


if __name__ == "__main__":
    unittest.main()
