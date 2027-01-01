"""Cura, escudo e bênção na luta em grupo da Invasão, com os valores que as magias já trazem.

Cada herói guarda em heroi["bencaos"] um efeito por tipo: {"valor", "turnos", "autor"}.
Vale a mais forte do mesmo tipo (não soma). Os turnos são os de quem lançou: gastam
quando a vez volta para ele, e a bênção acaba se ele cair.
"""
import re

# A Barreira do Maestro diz só "Escudo": usa os valores da Égide Divina (parte da vida máxima).
ESCUDO_SEM_NUMERO = {"comum": 0.15, "epica": 0.20, "lendaria": 0.25}


def creditar(raid: dict, heroi_id, chave: str, valor: int) -> None:
    parte = raid.setdefault("participacao", {}).setdefault(str(heroi_id), {"dano": 0, "turnos": 0, "vivo_inicio": True})
    parte[chave] = int(parte.get(chave, 0) or 0) + max(0, int(valor or 0))


def _valor(heroi: dict, tipo: str) -> float:
    return ((heroi.get("bencaos") or {}).get(tipo) or {}).get("valor", 0)


def forca_do_ataque(heroi: dict) -> float:
    return 1 + _valor(heroi, "ataque")


def _abencoar(heroi: dict, tipo: str, valor: float, turnos: int, autor: str) -> None:
    if valor > 0 and valor >= _valor(heroi, tipo):
        heroi.setdefault("bencaos", {})[tipo] = {"valor": valor, "turnos": max(1, int(turnos or 1)), "autor": autor}


def ler_texto(texto, raridade: str = "comum") -> dict:
    """"+15% ATK / +15% DEF" -> {"ataque": .15, "defesa": .15}. A Invasão tem uma defesa só: M.RES conta como defesa."""
    valores = {}
    for parte in str(texto or "").upper().split(" / "):
        numero = re.search(r"(\d+)%", parte)
        pct = int(numero.group(1)) / 100 if numero else 0
        if "REFLETIR" in parte:
            valores["reflexo"] = pct or 1.0
        elif "IMORTAL" in parte:
            valores["imortal"] = 1
        elif "ESCUDO" in parte:
            valores["escudo"] = ESCUDO_SEM_NUMERO.get(raridade, 0.15)
        elif not pct or any(x in parte for x in ("CRIT", "CDR", "CURA")):
            continue
        elif "REDUÇÃO" in parte or "DANO" in parte:
            valores["reducao"] = pct
        else:
            todos = "STATUS" in parte
            if todos or "ATK" in parte:
                valores["ataque"] = pct
            if todos or "DEF" in parte or "RES" in parte or not re.search(r"[A-Z]", parte):
                valores["defesa"] = max(pct, valores.get("defesa", 0))
    return valores


def _bencaos_da_magia(efeitos: dict, raridade: str, autor: dict, heroi: dict) -> list[tuple]:
    """[(tipo, valor, turnos)] que a magia deixa em um herói."""
    if not isinstance(efeitos.get("party_buff"), dict):
        return []
    buff = efeitos["party_buff"]
    numero = re.search(r"\d+", str(buff.get("duration") or ""))
    turnos = buff.get("duration_turns") or efeitos.get("duration_turns") or (numero and int(numero.group())) or 1
    vida = int(heroi.get("max_hp", 1) or 1)
    if buff.get("effect") == "hot":
        return [("regeneracao", int(_magia(autor) * float(buff.get("heal_scale", 0) or 0)), turnos)]
    if buff.get("effect") == "shield":
        return [("escudo", int(vida * float(buff.get("shield_scale", 0) or 0)), turnos)]
    if buff.get("stat") == "shield_based_on_def":
        return [("escudo", int(int(autor.get("defense", 0) or 0) * float(buff.get("value", 0) or 0)), turnos)]
    return [(tipo, int(vida * v) if tipo == "escudo" else v, turnos) for tipo, v in ler_texto(buff.get("buff_value"), raridade).items()]


def _magia(heroi: dict) -> int:
    return int(heroi.get("magic_attack", 0) or 0) or int(heroi.get("attack", 0) or 0)


def proteger_a_si(heroi: dict, efeitos: dict) -> str | None:
    """Proteção só de quem lança: Investida Inquebrável, Escudo de Mana e Toque Divino lendário."""
    for chave in ("self_buff", "apply_self_buff"):
        buff = efeitos.get(chave) or {}
        tipo = {"damage_reduction": "reducao", "mana_shield": "reducao", "magic_resistance": "defesa"}.get(buff.get("effect"))
        if tipo:
            _abencoar(heroi, tipo, float(buff.get("value", 0) or 0), buff.get("duration_turns") or efeitos.get("duration_turns") or 1, str(heroi["id"]))
            return f"🛡️ {'-' if tipo == 'reducao' else '+'}{round(buff['value'] * 100)}% de {'dano recebido' if tipo == 'reducao' else 'defesa'}."
    return None


def usar(raid: dict, jogador: dict, skill: dict, raridade: str, potencia: float = 1.0) -> tuple[str, dict]:
    """Cura, restaura mana e abençoa. Devolve (texto, campos do log)."""
    from modules.player.stats import _calcular_cura_suporte, _calcular_mana_suporte

    efeitos = skill.get("effects") or {}
    autor = str(jogador["id"])
    vivos = [h for h in raid["jogadores"].values() if int(h.get("hp", 0) or 0) > 0]
    do_grupo = any(k in efeitos for k in ("party_heal", "party_mana", "party_buff"))
    if efeitos.get("self_heal_percent") and not do_grupo:
        alvos = [jogador]
    elif efeitos.get("target") == "ally":
        alvos = [min(vivos, key=lambda h: h["hp"] / max(1, h["max_hp"]))]
    else:
        alvos = vivos

    cura_def = efeitos.get("party_heal") or (efeitos if efeitos.get("heal_type") else {})
    cura_total = mana_total = 0
    nomes_bencao = {}
    for heroi in alvos:
        hp, mp, hp_max = int(heroi["hp"]), int(heroi.get("mp", 0) or 0), int(heroi["max_hp"])
        cura = _calcular_cura_suporte(cura_def, jogador, heroi, potencia)
        if heroi is jogador:
            cura += int(hp_max * float(efeitos.get("self_heal_percent", 0) or 0) * potencia)
        heroi["hp"] = max(hp, min(hp_max, hp + cura))
        heroi["mp"] = max(mp, min(int(heroi.get("max_mp", mp) or mp), mp + _calcular_mana_suporte(efeitos.get("party_mana"), heroi, potencia)))
        cura_total += heroi["hp"] - hp
        mana_total += heroi["mp"] - mp

        for tipo, valor, turnos in _bencaos_da_magia(efeitos, raridade, jogador, heroi):
            _abencoar(heroi, tipo, valor, turnos, autor)
            nomes_bencao[tipo] = (valor, turnos)
        ao_curar = efeitos.get("on_heal_buff") or {}
        if ao_curar.get("stat") == "defense":
            _abencoar(heroi, "defesa", ao_curar["value"], ao_curar.get("duration_turns"), autor)
        salvo = efeitos.get("on_heal_low_hp_buff") or {}
        if salvo.get("effect") == "invulnerable" and hp / hp_max <= salvo.get("hp_threshold", 0):
            _abencoar(heroi, "reducao", 1.0, salvo.get("duration_turns"), autor)
    creditar(raid, autor, "cura", cura_total)

    partes = []
    if cura_total:
        partes.append(f"curou {cura_total} HP")
    if mana_total:
        partes.append(f"restaurou {mana_total} MP")
    descricoes = {
        "ataque": "+{}% de ataque", "defesa": "+{}% de defesa", "reducao": "-{}% de dano recebido", "reflexo": "devolve {}% do dano",
        "imortal": "ninguém cai", "escudo": "escudo de {}", "regeneracao": "cura {} por turno",
    }
    for tipo, (valor, turnos) in nomes_bencao.items():
        numero = valor if tipo in ("escudo", "regeneracao") else round(valor * 100)
        partes.append(f"{descricoes[tipo].format(numero)} ({turnos} turno{'s' if turnos > 1 else ''})")
    proprio = proteger_a_si(jogador, efeitos)
    if proprio:
        partes.append(proprio.strip("."))
    quem = f"em {alvos[0]['nome']}" if len(alvos) == 1 else "no grupo"
    texto = f"✨ {skill.get('display_name') or 'Magia'} {quem}: {' / '.join(partes) or 'a vida já estava cheia'}."
    return texto, {"tipo": "apoio", "cura": cura_total, "anim_effect": skill.get("anim_effect") or "", **_vidas(alvos)}


def _vidas(herois: list[dict]) -> dict:
    return {"vidas": {str(h["id"]): h["hp"] for h in herois}, "manas": {str(h["id"]): h.get("mp", 0) for h in herois}}


def defender(raid: dict, heroi: dict, mob: dict, dano: int, dano_sem_bencao: int) -> tuple[int, int, int]:
    """Passa o golpe pelas bênçãos. Devolve (dano que passa, quanto foi segurado, quanto voltou no monstro)."""
    bencaos = heroi.get("bencaos") or {}
    segurado = 0

    def segurar(tipo, valor):
        nonlocal segurado
        if valor > 0:
            segurado += valor
            creditar(raid, bencaos[tipo]["autor"], "protecao", valor)

    segurar("defesa", dano_sem_bencao - dano)
    devolvido = 0
    if bencaos.get("reflexo"):
        # shortcut: o reflexo deixa o monstro com 1 de vida, para a luta só acabar na ação de um herói.
        devolvido = max(0, min(int(mob["hp"]) - 1, int(dano * bencaos["reflexo"]["valor"])))
        mob["hp"] = int(mob["hp"]) - devolvido
        creditar(raid, bencaos["reflexo"]["autor"], "dano", devolvido)
    if bencaos.get("reducao"):
        corte = int(dano * bencaos["reducao"]["valor"])
        segurar("reducao", corte)
        dano -= corte
    if bencaos.get("escudo"):
        corte = min(dano, bencaos["escudo"]["valor"])
        segurar("escudo", corte)
        dano -= corte
        bencaos["escudo"]["valor"] -= corte
        if bencaos["escudo"]["valor"] <= 0:
            bencaos.pop("escudo")
    if bencaos.get("imortal") and dano >= heroi["hp"]:
        corte = dano - (heroi["hp"] - 1)
        segurar("imortal", corte)
        dano -= corte
    return dano, segurado, devolvido


def defesa_abencoada(heroi: dict) -> int:
    return int(int(heroi.get("defense", 0) or 0) * (1 + _valor(heroi, "defesa")))


def passar_turno(raid: dict, autor_id: str) -> list[dict]:
    """A vez voltou para quem lançou: a regeneração cura e as bênçãos dele perdem 1 turno."""
    curados, total = [], 0
    for heroi in raid.get("jogadores", {}).values():
        for tipo, bencao in list((heroi.get("bencaos") or {}).items()):
            if bencao["autor"] != str(autor_id):
                continue
            if tipo == "regeneracao" and heroi["hp"] > 0:
                antes = heroi["hp"]
                heroi["hp"] = max(antes, min(heroi["max_hp"], antes + bencao["valor"]))
                total += heroi["hp"] - antes
                curados.append(heroi)
            bencao["turnos"] -= 1
            if bencao["turnos"] <= 0:
                heroi["bencaos"].pop(tipo)
    if not total:
        return []
    creditar(raid, autor_id, "cura", total)
    autor = raid["jogadores"][str(autor_id)]
    return [{"autor_id": autor["id"], "autor_nome": autor["nome"], "texto": f"✨ A regeneração curou {total} HP do grupo.", "is_inimigo": False,
             "tipo": "apoio", "cura": total, "is_attack_event": False, **_vidas(curados)}]


def ao_cair(raid: dict, autor_id) -> None:
    for heroi in raid.get("jogadores", {}).values():
        for tipo, bencao in list((heroi.get("bencaos") or {}).items()):
            if bencao["autor"] == str(autor_id):
                heroi["bencaos"].pop(tipo)
