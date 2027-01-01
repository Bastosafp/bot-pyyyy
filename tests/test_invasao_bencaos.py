"""Invasão do Reino: votação de bênçãos entre as ondas e o efeito delas na luta."""
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

import test_invasao_necromante as base
import eventos_invasao
from modules.combat import combat_raid_engine as raid_engine, invasao_bencaos

HEROI = base.NECRO


class Soquete:
    def __init__(self):
        self.enviados = []

    def emit(self, nome, dados=None, to=None, **_):
        self.enviados.append((nome, dados, to))


class VotacaoTest(unittest.TestCase):
    def setUp(self):
        self.soquete = Soquete()
        self.g = eventos_invasao.GerenciadorInvasao(self.soquete)
        self.g.evento_ativo, self.g.geracao_invasao = True, 1
        na_capital = lambda cid: {"char_id": cid, "regiao": "capital_eldora"}
        self.g.jogadores_online_ref = {"s1": na_capital("a"), "s2": na_capital("b"), "s3": {"char_id": "c", "regiao": "pradaria_inicial"}, "s4": na_capital("d")}
        self.g.eliminados = ["d"]
        self.g.iniciar_onda = lambda onda: setattr(self, "onda", onda)
        p = patch.object(eventos_invasao.threading, "Timer")
        self.timer = p.start()
        self.addCleanup(p.stop)
        self.g._abrir_votacao(2)
        self.opcoes = self.g.votacao["opcoes"]

    def test_so_quem_defende_a_capital_recebe_e_vota(self):
        self.assertEqual({to for nome, _, to in self.soquete.enviados if nome == "votacaoInvasao"}, {"s1", "s2"})
        self.assertEqual(len(set(self.opcoes)), 3)
        self.assertEqual(self.timer.call_args.args[0], 20)
        for sid, quem, bencao in (("s3", "c", self.opcoes[0]), ("s4", "d", self.opcoes[0]), ("s1", "b", self.opcoes[0]), ("s1", "a", "inventada"), ("sx", "a", self.opcoes[0])):
            self.assertFalse(self.g.votar_bencao(sid, quem, bencao))
        self.assertEqual(self.g.votacao["votos"], {})

    def test_vence_a_mais_votada_trocar_de_voto_vale_e_a_onda_comeca(self):
        self.g.votar_bencao("s1", "a", self.opcoes[0])
        self.g.votar_bencao("s1", "a", self.opcoes[2])
        self.assertEqual(self.g.votacao["votos"], {"a": self.opcoes[2]})
        self.g._fechar_votacao(2, 1)
        self.assertEqual((self.g.bencaos, self.onda, self.g.votacao), ([self.opcoes[2]], 2, None))
        self.assertEqual(self.soquete.enviados[-1][1]["vencedora"], self.opcoes[2])
        self.assertFalse(self.g.votar_bencao("s1", "a", self.opcoes[0]))

    def test_sem_votos_sorteia_e_nao_repete_a_que_ja_veio(self):
        for onda in (2, 3, 4):
            self.g._fechar_votacao(onda, 1)
            self.g._abrir_votacao(onda + 1)
        self.assertEqual(len(set(self.g.bencaos)), 3)
        self.assertFalse(set(self.g.votacao["opcoes"]) & set(self.g.bencaos))

    def test_invasao_encerrada_nao_abre_outra_onda(self):
        self.onda = None
        self.g._fechar_votacao(2, 0)
        self.g.evento_ativo = False
        self.g._fechar_votacao(2, 1)
        self.assertIsNone(self.onda)


class EfeitoTest(unittest.TestCase):
    setUp, _raid = base.InvasaoNecromanteTest.setUp, base.InvasaoNecromanteTest._raid
    _age, _dano = base.InvasaoNecromanteTest._age, base.InvasaoNecromanteTest._dano

    def _com(self, *bencaos):
        raid = self._raid()
        raid["jogadores"][HEROI].update(votadas=bencaos)
        return raid

    def test_furia_aumenta_o_golpe_e_pele_dura_corta_o_recebido(self):
        self._com()
        normal = self._dano(self._age())[0]  # 500 de magia - 170 de defesa
        self._com("ataque", "reducao")
        pacote = self._age()
        self.assertEqual(self._dano(pacote)[0], normal + 75)
        self.assertEqual(self._dano(pacote, "ataque_inimigo"), [170])

    def test_roubo_devolve_oito_por_cento(self):
        raid = self._com("roubo")
        raid["jogadores"][HEROI]["hp"] = 50000
        dano = self._dano(self._age())[0]
        self.assertEqual(raid["jogadores"][HEROI]["hp"], 50000 + int(dano * 0.08) - 200)

    def test_critico_no_ataque_basico(self):
        self._com("critico")
        with patch.object(raid_engine.random, "random", lambda: 0.09):
            self.assertGreater(self._dano(self._age())[0], 330)

    def test_escudo_segura_e_acaba(self):
        raid = self._com("escudo")
        raid["jogadores"][HEROI]["escudo_votado"] = 250
        self.assertEqual([self._dano(self._age(), "ataque_inimigo")[0] for _ in range(3)], [0, 150, 200])

    def test_folego_e_escudo_entram_no_comeco_da_luta(self):
        heroi = {"hp": 500, "max_hp": 1000, "mp": 99, "max_mp": 100}
        novo = invasao_bencaos.entrar_na_luta(heroi, ["folego", "escudo"])
        self.assertEqual((novo["hp"], novo["mp"], novo["escudo_votado"]), (550, 100, 100))
        self.assertEqual(heroi["hp"], 500)


if __name__ == "__main__":
    unittest.main()
