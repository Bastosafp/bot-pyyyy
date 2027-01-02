"""Presente do dia: sete prêmios, um por dia e por conta. Quem falta continua de onde parou."""
from modules import market_manager as mercado
from modules.market_manager import InvalidPurchase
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


def ver(conta_id):
    conta = _conta(conta_id)
    hoje = conta["ultimo"] == dia_de_treino()
    feitos = conta["coletas"] % len(PREMIOS)
    return {"coletado_hoje": hoje, "feitos": len(PREMIOS) if hoje and not feitos else feitos, "premios": PREMIOS}


def coletar(player_id, conta_id):
    """Dia e prêmio saem do servidor. A conta inteira coleta uma vez por dia, com o herói que estiver jogando."""
    hoje = dia_de_treino()

    def acao(session):
        conta = _conta(conta_id, session)
        if conta["ultimo"] == hoje:
            raise InvalidPurchase("O presente de hoje já foi coletado. Volte amanhã!")
        premio = PREMIOS[conta["coletas"] % len(PREMIOS)]
        player = mercado._player(player_id, session)
        for item, quantidade in premio.get("itens", {}).items():
            mercado._deliver(player, {"type": "stack", "base_id": item, "qty": 1}, quantidade)
        mercado._save_inventory(player, session, {m: premio[m] for m in ("gold", "gems") if m in premio})
        dias_col.update_one({"_id": conta["_id"]}, {"$set": {"coletas": conta["coletas"] + 1, "ultimo": hoje}}, upsert=True, session=session)
        return premio
    premio = mercado._transaction(acao)
    mercado._invalidate(player_id)
    return premio
