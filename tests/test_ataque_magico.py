import asyncio
import unittest
from unittest.mock import MagicMock, patch

from modules.combat import ataque_magico, combat_engine, combat_raid_engine
from modules.events import dimensional_boss_engine as fenda
from modules.player.stats import _compute_class_baseline_for_level

MAGOS = ("mago", "necromante", "curandeiro", "bardo", "arquimago")
STATS = {"attack": 20, "magic_attack": 200, "max_mana": 100, "initiative": 0, "luck": 0}
ALVO = {"hp": 9999, "max_hp": 9999, "defense": 0, "initiative": 0}


def golpe(classe, stats=STATS, mp=10):
    return asyncio.run(combat_engine.processar_acao_combate({"class": classe}, stats, ALVO, None, 100, mp))


class AtaqueMagicoTest(unittest.TestCase):
    def test_classe_magica_bate_com_a_magia_e_recupera_mana(self):
        for classe in MAGOS:
            with self.subTest(classe):
                r = golpe(classe)
                self.assertGreater(r["total_damage"], 100)
                self.assertEqual(r["attacker_mp_left"], 18)

    def test_outras_classes_nao_mudam(self):
        for classe in ("guerreiro", "assassino", "berserker", "cacador", "samurai", "monge", "aventureiro"):
            with self.subTest(classe):
                r = golpe(classe)
                self.assertLess(r["total_damage"], 100)
                self.assertEqual(r["attacker_mp_left"], 10)

    def test_forca_maior_que_a_magia_continua_valendo(self):
        self.assertEqual(ataque_magico.forca_basica("mago", {"attack": 90, "magic_attack": 30}), 90)

    def test_mana_nao_passa_do_maximo_nem_diminui(self):
        self.assertEqual(ataque_magico.mana_depois_do_golpe("mago", 97, 100), 100)
        self.assertEqual(ataque_magico.mana_depois_do_golpe("mago", 120, 100), 120)

    def test_nao_altera_os_atributos_recebidos(self):
        antes = dict(STATS)
        golpe("mago")
        self.assertEqual(STATS, antes)

    def test_defesa_do_mago_cresce_por_nivel(self):
        self.assertEqual(_compute_class_baseline_for_level("mago", 30)["defense"], 31)

    def test_fenda(self):
        def atacar(classe):
            heroi = {"id": "1", "nome": "H", "classe": classe, "hp": 10, "vivo": True, "mp": 10, "mp_max": 100, "attack": 20, "magic_attack": 200}
            mob = {"id": "m", "nome": "M", "tipo": "lacaio", "hp": 9999, "hp_max": 9999, "defense": 0, "vivo": True}
            evento = {"jogadores": {"1": heroi}, "inimigos": {"m": mob}}
            fenda.aplicar_ataque_jogador_na_rodada(evento, {"ator_id": "1", "alvo_id": "m"})
            return 9999 - mob["hp"], heroi["mp"]

        dano, mana = atacar("mago")
        self.assertGreater(dano, 100)
        self.assertEqual(mana, 18)
        dano, mana = atacar("guerreiro")
        self.assertLess(dano, 100)
        self.assertEqual(mana, 10)

    def test_invasao(self):
        def atacar(classe):
            rid = f"teste_{classe}"
            heroi = {"id": "1", "sid": "s1", "nome": "H", "class": classe, "current_hp": 500, "max_hp": 500, "current_mp": 10, "max_mana": 100, "attack": 20, "magic_attack": 200, "defense": 5, "initiative": 0}
            mob = {"id": "m", "nome": "M", "hp": 9999, "max_hp": 9999, "attack": 1, "defense": 0}
            with patch.object(combat_raid_engine, "_normalizar_jogador_para_raid", lambda j: j):
                combat_raid_engine.criar_sala_raid(rid, [heroi], [mob], MagicMock())
                r = combat_raid_engine.processar_turno_raid(rid, "s1", "atacar", "m")
            return 9999 - combat_raid_engine.RAIDS_ATIVAS[rid]["monstros"]["m"]["hp"], r["novo_mp"]

        dano, mana = atacar("bardo")
        self.assertGreater(dano, 100)
        self.assertEqual(mana, 18)
        dano, mana = atacar("guerreiro")
        self.assertLess(dano, 100)
        self.assertEqual(mana, 10)


if __name__ == "__main__":
    unittest.main()
