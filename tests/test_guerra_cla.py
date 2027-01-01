import copy
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from bson import BSON, ObjectId

from modules.clan import clan_war_luta as luta
from modules.clan import clan_war_manager as guerras
from modules.combat import criticals

AGORA = datetime(2027, 1, 3, 23, tzinfo=timezone.utc)
SKILLS = ("guerreiro_bencao_sagrada", "monge_active_iron_skin", "necromante_maldicao_decadencia", "evo_necro_praga_necrotica", "monge_active_thunder_palm")
CLAS = {"a": ObjectId(), "b": ObjectId()}


def combatente(nome, lado, classe="aventureiro"):
    return {"user_id": ObjectId(), "clan_id": CLAS[lado], "lado": lado, "nome": nome, "nivel": 60, "classe": classe, "skin": None, "equip": [],
            "stats": {"max_hp": 1000, "max_mana": 200, "attack": 100, "magic_attack": 100, "defense": 50, "initiative": 0, "luck": 0},
            "hp_atual": 500, "mp_atual": 200, "vivo": True, "derrotado_em": None, "cooldowns": {}}


class LutaDaGuerraTest(unittest.TestCase):
    """Dois contra dois, na ordem a1, b1, a2, b2. Golpe fixo de 400, que aqui vira 120."""

    def setUp(self):
        for p in (patch.object(criticals, "roll_damage", lambda *a: (400, False, False)), patch("modules.skill_progression.is_evolution_skill", return_value=False)):
            p.start()
            self.addCleanup(p.stop)
        self.time = {n: combatente(n, n[0]) for n in ("a1", "b1", "a2", "b2")}
        todos = list(self.time.values())
        self.batalha = {"estado": "preparada", "rodada": 1, "turno_indice": 0, "turno_user_id": todos[0]["user_id"], "versao": 0, "log": [],
                        "ordem_turnos": [{"user_id": c["user_id"], "clan_id": c["clan_id"]} for c in todos], "combatentes": todos}
        self.fichas = {str(c["user_id"]): {"class": c["classe"], "level": 60, "skills": {s: {"rarity": "comum", "level": 1} for s in SKILLS},
                                           "equipped_skills": dict(enumerate(SKILLS))} for c in todos}

    def quem(self, nome):
        return next(c for c in self.batalha["combatentes"] if c["nome"] == nome)

    def joga(self, nome, alvo=None, skill=None):
        """Grava e relê como o banco faz: nada pode depender de objeto compartilhado entre turnos."""
        self.assertEqual(self.batalha["turno_user_id"], self.quem(nome)["user_id"])
        evento, erro = luta.jogar(self.batalha, self.fichas, str(self.quem(nome)["user_id"]), "magia" if skill else "atacar",
                                  alvo and str(self.quem(alvo)["user_id"]), skill, AGORA)
        self.batalha = BSON.encode(self.batalha).decode()
        return erro or evento["linhas"]

    def test_golpe_com_dano_do_duelo_passa_a_vez_e_o_relogio(self):
        linhas = self.joga("a1", "b2")
        self.assertEqual((self.quem("b2")["hp_atual"], self.quem("a1")["dano_causado"], self.batalha["versao"]), (380, 120, 1))
        self.assertEqual((linhas[0]["autor_sid"], linhas[0]["alvo_sid"]), (str(self.quem("a1")["user_id"]), str(self.quem("b2")["user_id"])))
        self.assertEqual(self.batalha["turno_user_id"], self.quem("b1")["user_id"])
        prazo = self.batalha["prazo_turno"].replace(tzinfo=timezone.utc) - AGORA
        self.assertGreater(prazo, timedelta(seconds=luta.PRAZO_DO_TURNO))
        self.assertLess(prazo, timedelta(seconds=luta.PRAZO_DO_TURNO + 5))

    def test_sem_alvo_escolhe_o_mais_fraco_e_recusa_aliado_ou_caido(self):
        self.quem("b2")["hp_atual"] = 300
        self.joga("a1")
        self.assertEqual(self.quem("b2")["hp_atual"], 180)
        self.quem("a2").update(hp_atual=0, vivo=False)
        self.assertIn("aliado", self.joga("b1", "b2"))
        self.assertIn("derrotado", self.joga("b1", "a2"))

    def test_cura_cai_no_time_e_nao_no_rival_nem_em_quem_caiu(self):
        self.batalha["combatentes"].append({**combatente("a3", "a"), "hp_atual": 0, "vivo": False})
        self.joga("a1", skill="guerreiro_bencao_sagrada")
        self.assertEqual([self.quem(n)["hp_atual"] for n in ("a1", "a2", "b1", "b2", "a3")], [600, 600, 500, 500, 0])

    def test_maldicao_e_praga_seguem_o_alvo_certo_depois_de_gravar(self):
        self.joga("a1", "b2", "evo_necro_praga_necrotica")  # 12% de 100 de magia, pela regra do duelo
        praga = 500 - self.quem("b2")["hp_atual"]
        self.assertGreater(praga, 0)
        self.assertEqual(self.quem("b1")["hp_atual"], 500)
        for nome, alvo in (("b1", "a2"), ("a2", "b1"), ("b2", "a2")):
            self.joga(nome, alvo)
        self.joga("a1", "b1", "necromante_maldicao_decadencia")  # troca de alvo: a praga continua no b2
        self.assertEqual(500 - self.quem("b2")["hp_atual"], 2 * praga)
        self.joga("b1", "a2", "guerreiro_bencao_sagrada")
        self.assertEqual(self.quem("b2")["hp_atual"], 500 - 2 * praga + 100)
        self.assertEqual(self.quem("b1")["hp_atual"], 380 + 85)  # a maldição leva 15% só da cura do b1

    def test_atordoado_perde_a_vez(self):
        with patch("modules.combat.duelo.random.random", return_value=0):
            linhas = self.joga("a1", "b1", "monge_active_thunder_palm")
        self.assertTrue(any(l.get("atordoado") == str(self.quem("b1")["user_id"]) for l in linhas))
        self.assertEqual(self.batalha["turno_user_id"], self.quem("a2")["user_id"])

    def test_quem_cai_sai_da_ordem_e_o_ultimo_golpe_da_a_vitoria(self):
        self.quem("b1")["hp_atual"] = self.quem("b2")["hp_atual"] = 100
        linhas = self.joga("a1", "b1")
        self.assertEqual(linhas[-1]["caiu"], str(self.quem("b1")["user_id"]))
        self.assertEqual(self.batalha["turno_user_id"], self.quem("a2")["user_id"])
        self.joga("a2", "b2")
        self.assertEqual((self.batalha["estado"], self.batalha["vencedor_clan_id"], self.batalha["turno_user_id"]), ("finalizada", CLAS["a"], None))

    def test_depois_da_ultima_rodada_vence_quem_esta_melhor(self):
        self.batalha.update(rodada=luta.ULTIMA_RODADA, turno_indice=3, turno_user_id=self.quem("b2")["user_id"])
        self.quem("a1")["hp_atual"] = 400
        self.joga("b2", "a1")
        self.assertEqual((self.batalha["estado"], self.batalha["vencedor_clan_id"]), ("finalizada", CLAS["b"]))

    def test_desempate_sobreviventes_vida_e_dano(self):
        self.assertIsNone(luta.quem_esta_melhor([self.batalha]))
        self.quem("b1")["dano_causado"] = 1
        self.assertEqual(luta.quem_esta_melhor([self.batalha]), "b")
        self.quem("a1")["hp_atual"] = 600
        self.assertEqual(luta.quem_esta_melhor([self.batalha]), "a")
        self.quem("a2")["hp_atual"] = 0
        self.assertEqual(luta.quem_esta_melhor([self.batalha, None]), "b")

    def test_a_tela_nao_recebe_os_atributos_do_rival(self):
        self.joga("a1", "b1")
        tela = luta.para_tela(copy.deepcopy(self.batalha), AGORA)
        self.assertEqual(set(tela["combatentes"][0]["stats"]), {"max_hp", "max_mana"})
        self.assertGreater(tela["segundos"], luta.PRAZO_DO_TURNO)
        self.assertEqual(len(tela["log"]), 1)


class SobrasDoPareamentoTest(unittest.TestCase):
    def juntar(self, *tamanhos):
        grupos = {}
        for n, tamanho in enumerate(tamanhos):
            jogadores = [{"user_id": i, "nivel": i, "funcao_guerra": "titular"} for i in range(tamanho)]
            grupos.setdefault(tamanho, []).append({"rating": 1000 - n, "inscricao": {"_id": n, "clan_id": n, "escalacao": {"jogadores": jogadores, "reservas": [{"user_id": "r"}]}}})
        with patch.object(guerras, "clan_wars_collection"):
            return guerras._juntar_sobras(grupos)

    def test_cla_maior_sem_par_luta_com_os_mais_fortes_no_tamanho_do_menor(self):
        grupos = self.juntar(10, 5)
        self.assertEqual({c: len(i) for c, i in grupos.items()}, {10: 0, 5: 2})
        escalacao = grupos[5][-1]["inscricao"]["escalacao"]
        self.assertEqual([j["nivel"] for j in escalacao["jogadores"]], [9, 8, 7, 6, 5])
        self.assertEqual((escalacao["categoria"], escalacao["titulares_total"], escalacao["reservas_total"]), (5, 5, 6))
        self.assertEqual(escalacao["reservas"][0]["funcao_guerra"], "reserva")

    def test_quem_tem_par_do_mesmo_tamanho_nao_muda(self):
        self.assertEqual({c: len(i) for c, i in self.juntar(10, 10, 5, 5).items()}, {10: 2, 5: 2})
        self.assertEqual({c: len(i) for c, i in self.juntar(10, 10, 10, 5).items()}, {10: 2, 5: 2})

    def test_junta_os_tamanhos_mais_proximos_e_so_um_pode_sobrar(self):
        self.assertEqual({c: len(i) for c, i in self.juntar(25, 20, 5).items()}, {25: 0, 20: 2, 5: 1})


if __name__ == "__main__":
    unittest.main()
