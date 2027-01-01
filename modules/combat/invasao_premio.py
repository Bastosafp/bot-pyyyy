"""Prêmio por participação da Invasão do Reino."""

LACAIOS_POR_ONDA = 3
BONUS_DESTAQUE = 0.25
PORTAO_FIRME = 70
BONUS_PORTAO = 0.20
DESTAQUES = (("cura", "quem mais curou"), ("protecao", "quem mais protegeu"), ("dano", "quem mais causou dano"))


def turnos_jogados(parte: dict | None) -> int:
    """Turnos em que a pessoa agiu; o ataque automático do relógio não conta."""
    parte = parte or {}
    return max(0, int(parte.get("turnos", 0) or 0) - int(parte.get("automaticos", 0) or 0))


def fator_chefe(parte: dict | None) -> float:
    jogados = turnos_jogados(parte)
    if not jogados:
        return 0.25
    return 1.0 if jogados * 2 >= int(parte["turnos"]) else 0.5


def destaques(participacao: dict, herois) -> dict:
    """{jogador: título}. Só em grupo, só para quem jogou pelo menos metade, e um por pessoa."""
    aptos = {str(h): participacao.get(str(h)) or {} for h in herois}
    if len(aptos) < 2:
        return {}
    aptos = {h: p for h, p in aptos.items() if fator_chefe(p) == 1}
    escolhidos = {}
    for chave, titulo in DESTAQUES:
        melhor = max(aptos, key=lambda h: int(aptos[h].get(chave, 0) or 0), default=None)
        if melhor and int(aptos[melhor].get(chave, 0) or 0) > 0:
            escolhidos.setdefault(melhor, titulo)
    return escolhidos


def premio_chefe(onda: int, parte: dict | None, destaque: bool, portao_firme: bool = False) -> dict:
    fator = fator_chefe(parte)
    bonus = 1 + BONUS_DESTAQUE * bool(destaque)
    premio = {"xp": 80 * onda, "ouro": 35 * onda, "fragmentos": 4 * onda, "xp_passe": 35}
    if fator == 0.25:
        premio = {"xp": premio["xp"] // 4, "ouro": premio["ouro"] // 4, "fragmentos": 0, "xp_passe": 3}
    else:
        premio = {chave: int(valor * fator * bonus) for chave, valor in premio.items()}
    extra = 1 + BONUS_PORTAO * bool(portao_firme)
    return {**premio, "xp": round(premio["xp"] * extra), "ouro": round(premio["ouro"] * extra)}
