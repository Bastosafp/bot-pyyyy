"""Eldora Premium: bônus de caça, oficina e loja valem só com o plano em dia, e nunca dão força."""
import os
import unittest
from datetime import datetime, timedelta, timezone

_mongo_env = os.environ.get("MONGO_CONNECTION_STRING")
os.environ.setdefault("MONGO_CONNECTION_STRING", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=10")
try:
    from modules import player_manager
    from modules.player.premium import PremiumManager, bonus_de_caca
    from modules.premium_store_registry import obter_eldora_premium
    from modules.profession_engine import calculate_profession_work_duration
finally:
    if _mongo_env is None:
        os.environ.pop("MONGO_CONNECTION_STRING", None)


def heroi(dias, **campos):
    return {"eldora_premium": {"expires_at": datetime.now(timezone.utc) + timedelta(days=dias)}, **campos}


class BonusPremium(unittest.TestCase):
    def test_caca_so_com_o_plano_em_dia(self):
        self.assertEqual(bonus_de_caca(heroi(5), 400, 200)[0], 500)
        self.assertIn(bonus_de_caca(heroi(5), 400, 200)[1], (220, 221))
        for sem in ({}, heroi(-1), {"eldora_premium": None}, {"eldora_premium": {"expires_at": "lixo"}}):
            self.assertEqual(bonus_de_caca(sem, 400, 200), (400, 200))
        self.assertEqual(bonus_de_caca(heroi(5), 0, 0), (0, 0))

    def test_ouro_pequeno_rende_os_dez_por_cento_na_media(self):
        total = sum(bonus_de_caca(heroi(5), 0, 3)[1] for _ in range(4000))
        self.assertAlmostEqual(total / 4000, 3.3, delta=0.06)

    def test_data_sem_fuso_do_banco(self):
        sem_fuso = (datetime.now(timezone.utc) + timedelta(hours=1)).replace(tzinfo=None)
        self.assertTrue(PremiumManager({"eldora_premium": {"expires_at": sem_fuso}}).is_premium())

    def test_sem_ataque_defesa_ou_sorte(self):
        plano = PremiumManager(heroi(5))
        self.assertEqual((plano.get_perk_value("all_stats_percent"), plano.get_perk_value("bonus_luck")), (0, 0))

    def test_oficina_mais_rapida(self):
        self.assertEqual(player_manager.get_perk_value(heroi(5), "craft_speed_multiplier", 1.0, cast=float), 1.25)
        self.assertEqual(player_manager.get_perk_value(heroi(-1), "craft_speed_multiplier", 1.0, cast=float), 1.0)
        normal, premium = (calculate_profession_work_duration(h, 1000, "ferreiro")["duration_seconds"] for h in (heroi(-1), heroi(5)))
        self.assertEqual(premium, int(normal / 1.25))

    def test_loja_mostra_os_numeros_que_valem(self):
        self.assertEqual(obter_eldora_premium()["bonus"], {"xp": 25, "ouro": 10, "velocidade": 25, "gemas_por_dia": 10})
