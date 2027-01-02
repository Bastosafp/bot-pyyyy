"""Presente do dia: sete prêmios, um por dia e por conta. Quem falta continua de onde parou.

O herói com Eldora Premium recebe junto as Gemas do plano, uma vez por dia e por herói.
"""
from modules import market_manager as mercado
from modules.market_manager import InvalidPurchase
from modules.player.premium import PremiumManager
from modules.skill_progression import dia_de_treino

PREMIOS = (
    {"gold": 200},
    {"itens": {"pocao_cura_media": 3}},
    {"itens": {"pocao_xp_boost": 1}},
    {"gold": 400},
    {"itens": {"pocao_mana_media": 3}},
    {"itens": {"chave_masmorra": 1}},
    {"gold": 600, "gems": 10},
)

dias_col = mercado.db["login_diario"] if mercado.db is not None else None


def _conta(conta_id, session=None):
    return dias_col.find_one({"_id": str(conta_id)}, session=session) or {"_id": str(conta_id), "coletas": 0, "ultimo": ""}


def _gemas_do_plano(player):
    return int(PremiumManager(player).get_perk_value("gemas_por_dia", 0))


def ver(conta_id, player):
    conta = _conta(conta_id)
    hoje = conta["ultimo"] == dia_de_treino()
    feitos = conta["coletas"] % len(PREMIOS)
    gemas = _gemas_do_plano(player)
    premium = {"gemas": gemas, "coletado": player.get("premium_gemas_dia") == dia_de_treino()} if gemas else None
    return {"premium": premium, "coletado_hoje": hoje, "feitos": len(PREMIOS) if hoje and not feitos else feitos, "premios": PREMIOS}


def coletar(player_id, conta_id):
    """Dia e prêmio saem do servidor. A conta inteira coleta uma vez por dia, com o herói que estiver jogando."""
    hoje = dia_de_treino()

    def acao(session):
        conta = _conta(conta_id, session)
        player = mercado._player(player_id, session)
        gemas = _gemas_do_plano(player) if player.get("premium_gemas_dia") != hoje else 0
        if conta["ultimo"] == hoje and not gemas:
            raise InvalidPurchase("O presente de hoje já foi coletado. Volte amanhã!")
        if gemas:
            feito = mercado.users_col.update_one({"_id": player["_id"], "premium_gemas_dia": {"$ne": hoje}},
                                                 {"$set": {"premium_gemas_dia": hoje}, "$inc": {"gems": gemas}}, session=session)
            if feito.modified_count != 1:
                raise InvalidPurchase("As Gemas do Premium de hoje já foram coletadas.")
        if conta["ultimo"] == hoje:
            return {}
        premio = PREMIOS[conta["coletas"] % len(PREMIOS)]
        for item, quantidade in premio.get("itens", {}).items():
            mercado._deliver(player, {"type": "stack", "base_id": item, "qty": 1}, quantidade)
        mercado._save_inventory(player, session, {m: premio[m] for m in ("gold", "gems") if m in premio})
        dias_col.update_one({"_id": conta["_id"]}, {"$set": {"coletas": conta["coletas"] + 1, "ultimo": hoje}}, upsert=True, session=session)
        return premio
    premio = mercado._transaction(acao)
    mercado._invalidate(player_id)
    return premio
