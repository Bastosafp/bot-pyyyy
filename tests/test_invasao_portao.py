"""Invasão do Reino: portão com vida, lacaios durante a luta do chefe e prêmio do portão firme."""
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

for nome, valor in (("TELEGRAM_TOKEN", "teste"), ("ADMIN_ID", "1"), ("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300")):
    os.environ.setdefault(nome, valor)  # config.py exige; nada aqui usa o banco

import eventos_invasao
from modules.combat import combat_raid_engine as raid_engine, invasao_premio
from test_invasao_bencaos import Soquete

SUL = eventos_invasao.FRENTES_INVASAO[0]


class PortaoTest(unittest.TestCase):
    def setUp(self):
        self.soquete = Soquete()
        self.g = eventos_invasao.GerenciadorInvasao(self.soquete)
        longe = {"regiao": "capital_eldora", "x": 1600, "y": 1600}
        self.g.evento_ativo, self.g.tempo_final_evento = True, 9e12
        self.g.jogadores_online_ref = {f"s{i}": {"char_id": str(i), **longe} for i in range(6)}
        p = patch.object(eventos_invasao.threading, "Timer")
        p.start()
        self.addCleanup(p.stop)
        self.addCleanup(raid_engine.RAIDS_ATIVAS.clear)
        self.g._preparar_escalonamento_invasao(self.g.jogadores_online_ref)
        self.g.iniciar_onda(1)
        self._lacaios(3)

    def _lacaios(self, quantos):
        self.g.monstros_vivos = {f"m{i}": {"id": f"m{i}", "is_boss": False, "frente_id": "sul"} for i in range(quantos)}
        self.g.monstros_vivos["chefe"] = {"id": "chefe", "is_boss": True, "frente_id": "sul"}

    def _status(self):
        return next(d for n, d, _ in reversed(self.soquete.enviados) if n == "statusInvasaoFrentes")["frentes"]

    def test_cada_lacaio_tira_um_por_cento_so_do_proprio_portao(self):
        self.g._atacar_portoes()
        self.assertEqual([f["portao"] for f in self._status()], [97, 100])

    def test_no_maximo_tres_lacaios_batem_por_vez(self):
        self._lacaios(8)
        self.g._atacar_portoes()
        self.assertEqual(self.g.portoes["sul"], 97)

    def test_portao_derrubado_perde_a_frente_sem_eliminar_ninguem(self):
        self.g.portoes["sul"] = 2
        self.g._atacar_portoes()
        self.assertEqual((self.g.frentes_perdidas, self.g.eliminados, self.g.evento_ativo), ({"sul"}, [], True))
        self.assertEqual(self.g.monstros_vivos, {})
        self.g._atacar_portoes()
        self.assertEqual(self.g.frentes_perdidas_total, 1)

    def _em_luta(self):
        self.g.frentes_em_raid = {"sul"}
        self.g.monstros_vivos.pop("chefe")
        raid_engine.RAIDS_ATIVAS["r"] = {"raid_id": "r", "jogadores": {"0": {"sid": "s0"}}, "monstros": {}, "participacao": {},
                                         "metadata": {"tipo_evento": "invasao_reino", "frente_id": "sul", "frente_nome": "Portão Sul", "onda": 1}}
        self.g.raids_invasao = {"r": {"frente_id": "sul"}}

    def test_com_todos_no_chefe_o_portao_nao_sofre_e_nao_nasce_lacaio(self):
        self._em_luta()
        self.g.jogadores_online_ref["s0"].update(x=SUL["x"], y=SUL["y"], em_combate=True)
        for _ in range(4):
            self.g._atacar_portoes()
        self.assertEqual((self.g.portoes["sul"], len(self.g.monstros_vivos)), (100, 3))

    def test_com_alguem_de_fora_nasce_um_lacaio_a_cada_vinte_segundos(self):
        self._em_luta()
        self.g.monstros_vivos = {}
        self.g.jogadores_online_ref["s1"].update(x=SUL["x"], y=SUL["y"])
        quantos = []
        for _ in range(4):
            self.g._atacar_portoes()
            quantos.append((len(self.g.monstros_vivos), self.g.portoes["sul"]))
        self.assertEqual(quantos, [(0, 100), (1, 100), (1, 99), (2, 98)])
        self.g.eliminados = ["1"]
        self.g._atacar_portoes()
        self.assertEqual(self.g.portoes["sul"], 98)

    def test_portao_que_cai_no_meio_da_luta_encerra_a_luta(self):
        self._em_luta()
        self.g.jogadores_online_ref["s1"].update(x=SUL["x"], y=SUL["y"])
        self.g.portoes["sul"] = 1
        self.g._atacar_portoes()
        self.assertEqual((raid_engine.RAIDS_ATIVAS, self.g.frentes_perdidas, self.g.eliminados), ({}, {"sul"}, ["0"]))

    def test_portao_volta_cheio_na_onda_seguinte(self):
        self.g.portoes["sul"] = 10
        self.g.iniciar_onda(2)
        self.assertEqual(set(self.g.portoes.values()), {100})

    def test_portao_firme_da_vinte_por_cento_de_xp_e_ouro(self):
        jogou = {"turnos": 4}
        normal, firme = (invasao_premio.premio_chefe(2, jogou, False, f) for f in (False, True))
        self.assertEqual((normal["xp"], normal["ouro"]), (160, 70))
        self.assertEqual((firme["xp"], firme["ouro"], firme["fragmentos"]), (192, 84, normal["fragmentos"]))

    def test_entrega_usa_a_vida_do_portao_da_frente(self):
        for vida, ouro in ((70, 42), (69, 35)):
            self.g.portoes["sul"], pago = vida, {}
            self.g._aplicar_recompensa_direta_invasao = lambda **k: (pago.update(k) or True, None)
            self.g._entregar_recompensa_raid_invasao(
                {"raid_id": f"r{vida}", "metadata": {"frente_id": "sul", "onda": 1}, "jogadores": {"0": {}}, "participacao": {"0": {"turnos": 3}}}, {"resultado": "vitoria"})
            self.assertEqual(pago["ouro_ganho"], ouro)


if __name__ == "__main__":
    unittest.main()
