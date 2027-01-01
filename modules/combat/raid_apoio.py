"""Cura, escudo e bênção na Invasão e na caça (sozinho e em grupo), com os valores que as magias já trazem.

Cada herói guarda em heroi["bencaos"] um efeito por tipo: {"valor", "turnos", "autor"}.
Vale a mais forte do mesmo tipo (não soma). Os turnos são os de quem lançou: gastam
quando a vez volta para ele, e a bênção acaba se ele cair.
"""
import re

from modules.torre import BONUS

# A Barreira do Maestro diz só "Escudo": usa os valores da Égide Divina (parte da vida máxima).
ESCUDO_SEM_NUMERO = {"comum": 0.15, "epica": 0.20, "lendaria": 0.25}


def creditar(raid: dict, heroi_id, chave: str, valor: int) -> None:
    parte = raid.setdefault("participacao", {}).setdefault(str(heroi_id), {"dano": 0, "turnos": 0, "vivo_inicio": True})
    parte[chave] = int(parte.get(chave, 0) or 0) + max(0, int(valor or 0))


def _valor(heroi: dict, tipo: str) -> float:
    return ((heroi.get("bencaos") or {}).get(tipo) or {}).get("valor", 0)


def postura(heroi: dict) -> dict:
    """Golpes Impiedosos, Dragão Interior ou Sobrecarga: o que muda no herói enquanto durar."""
    return ((heroi.get("bencaos") or {}).get("postura") or {}).get("efeito") or {}


def votada(heroi: dict, bencao: str) -> float:
    """Valor da bênção votada entre as ondas da Invasão; 0 se o herói não a tem."""
    return BONUS[bencao]["valor"] if bencao in (heroi.get("votadas") or ()) else 0


def forca_do_ataque(heroi: dict) -> float:
    return 1 + votada(heroi, "ataque") + _valor(heroi, "ataque") + postura(heroi).get("ataque", 0)


def atributos_de_ataque(heroi: dict, stats: dict) -> dict:
    """Cópia dos atributos com a bênção de ataque e a postura aplicadas."""
    forca, efeito = forca_do_ataque(heroi), postura(heroi)
    return {
        **stats,
        "attack": round(int(stats.get("attack", 0) or 0) * forca),
        "magic_attack": round(int(stats.get("magic_attack", 0) or 0) * (forca + efeito.get("magia", 0))),
        "crit_chance_flat": float(stats.get("crit_chance_flat", 0) or 0) + efeito.get("critico", 0) * 100 + votada(heroi, "critico"),
        "lifesteal_flat": float(stats.get("lifesteal_flat", 0) or 0) + efeito.get("roubo", 0) + votada(heroi, "roubo"),
    }


def opcoes_do_golpe(heroi: dict, efeitos_da_magia: dict | None = None) -> dict:
    """Ajustes para o motor de dano. Sem efeitos_da_magia é ataque básico."""
    efeito, opcoes = postura(heroi), {}
    if efeito.get("mana_livre"):
        opcoes["mana_livre"] = True
    if efeitos_da_magia is None and efeito.get("sopro"):
        opcoes.update(damage_mult_add=efeito["sopro"] - 1, armor_pen_add=1.0)
    if ((efeitos_da_magia or {}).get("apply_self_buff") or {}).get("effect") == "no_mana_cost":
        opcoes["is_magic"] = True
    return opcoes


def alvo_penetrado(heroi: dict, alvo: dict) -> dict:
    resistencia, corte = alvo.get("resistance") or {}, postura(heroi).get("penetracao", 0)
    if not corte or not resistencia.get("magic"):
        return alvo
    return {**alvo, "resistance": {**resistencia, "magic": float(resistencia["magic"]) * (1 - corte)}}


def custo_em_vida(heroi: dict, hp: int) -> int:
    """Sobrecarga: a magia custa vida no lugar da mana, mas nunca derruba o herói."""
    return max(0, min(int(hp) - 1, int(int(heroi.get("max_hp", 0) or 0) * postura(heroi).get("vida", 0))))


def acender_brasa(heroi: dict, ataque: int) -> None:
    """Queimadura de Ki: não acumula, só recomeça a contagem."""
    brasa = postura(heroi).get("queimadura")
    if brasa:
        heroi["bencaos"]["brasa"] = {"valor": max(1, int(ataque * brasa["valor"])), "turnos": brasa["turnos"], "autor": str(heroi["id"]), "novo": True}


def dano_da_brasa(heroi: dict, hp_do_alvo: int) -> int:
    return max(0, min(int(hp_do_alvo), int(_valor(heroi, "brasa"))))


def _assumir_postura(heroi: dict, efeitos: dict) -> str | None:
    buff = efeitos.get("apply_self_buff") or {}
    turnos = int(buff.get("duration_turns") or efeitos.get("duration_turns") or 1)
    pct = lambda v: f"{abs(round(v * 100))}%"
    if buff.get("effect") == "multi_stat_buff":
        b = buff.get("buffs") or {}
        efeito = {"ataque": b.get("attack_mult", 0), "defesa": b.get("defense_mult", 0), "critico": b.get("crit_chance_flat", 0), "roubo": b.get("lifesteal_flat", 0)}
        texto = f"🔥 +{pct(efeito['ataque'])} de ataque, -{pct(efeito['defesa'])} de defesa"
        texto += f", +{pct(efeito['critico'])} de crítico" if efeito["critico"] else ""
    elif buff.get("effect") == "transform_attack":
        dot = buff.get("dot") or {}
        efeito = {"sopro": float(buff.get("damage_scale", 1) or 1), "roubo": buff.get("lifesteal_flat", 0)}
        if dot:
            efeito["queimadura"] = {"valor": dot["value"], "turnos": int(dot.get("duration_turns", 1))}
        texto = f"🐉 Sopro do Dragão: ataque básico de {str(efeito['sopro']).replace('.', ',')}x que ignora a defesa" + (" e queima" if dot else "")
    elif buff.get("effect") == "no_mana_cost":
        efeito = {"mana_livre": True, "vida": buff.get("hp_cost_percent", 0), "magia": buff.get("magic_attack_mult", 0), "penetracao": buff.get("magic_penetration", 0), "roubo": 0}
        texto = "🔮 Suas magias não gastam mana" + (f", custam {pct(efeito['vida'])} da vida" if efeito["vida"] else "")
        texto += f", +{pct(efeito['magia'])} de dano mágico" if efeito["magia"] else ""
    else:
        return None
    texto += f", {pct(efeito['roubo'])} de roubo de vida" if efeito["roubo"] else ""
    # O turno em que ela é lançada não conta: são N ações com o efeito.
    heroi.setdefault("bencaos", {})["postura"] = {"valor": 1, "turnos": turnos, "autor": str(heroi["id"]), "novo": True, "efeito": efeito}
    return f"{texto} ({turnos} turnos)."


def _abencoar(heroi: dict, tipo: str, valor: float, turnos: int, autor: str, novo: bool = False) -> None:
    """novo: na caça, o turno em que a magia foi lançada não gasta a bênção."""
    if valor > 0 and valor >= _valor(heroi, tipo):
        heroi.setdefault("bencaos", {})[tipo] = {"valor": valor, "turnos": max(1, int(turnos or 1)), "autor": autor, **({"novo": True} if novo else {})}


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


def proteger_a_si(heroi: dict, efeitos: dict, novo: bool = False) -> str | None:
    """Efeito só em quem lança: posturas, Investida Inquebrável, Escudo de Mana e Toque Divino lendário."""
    texto = _assumir_postura(heroi, efeitos)
    if texto:
        return texto
    for chave in ("self_buff", "apply_self_buff"):
        buff = efeitos.get(chave) or {}
        tipo = {"damage_reduction": "reducao", "mana_shield": "reducao", "magic_resistance": "defesa"}.get(buff.get("effect"))
        if tipo:
            _abencoar(heroi, tipo, float(buff.get("value", 0) or 0), buff.get("duration_turns") or efeitos.get("duration_turns") or 1, str(heroi["id"]), novo)
            return f"🛡️ {'-' if tipo == 'reducao' else '+'}{round(buff['value'] * 100)}% de {'dano recebido' if tipo == 'reducao' else 'defesa'}."
    return None


def abencoar(heroi: dict, efeitos: dict, raridade: str, autor: dict, hp_antes: int, novo: bool = False) -> dict:
    """Aplica em um herói as bênçãos da magia. Devolve {tipo: (valor, turnos)} para o texto."""
    quem = str(autor["id"])
    nomes = {}
    for tipo, valor, turnos in _bencaos_da_magia(efeitos, raridade, autor, heroi):
        _abencoar(heroi, tipo, valor, turnos, quem, novo)
        nomes[tipo] = (valor, turnos)
    ao_curar = efeitos.get("on_heal_buff") or {}
    if ao_curar.get("stat") == "defense":
        _abencoar(heroi, "defesa", ao_curar["value"], ao_curar.get("duration_turns"), quem, novo)
    salvo = efeitos.get("on_heal_low_hp_buff") or {}
    if salvo.get("effect") == "invulnerable" and hp_antes / max(1, heroi["max_hp"]) <= salvo.get("hp_threshold", 0):
        _abencoar(heroi, "reducao", 1.0, salvo.get("duration_turns"), quem, novo)
    return nomes


def descrever(nomes: dict) -> list[str]:
    descricoes = {
        "ataque": "+{}% de ataque", "defesa": "+{}% de defesa", "reducao": "-{}% de dano recebido", "reflexo": "devolve {}% do dano",
        "imortal": "ninguém cai", "escudo": "escudo de {}", "regeneracao": "cura {} por turno",
    }
    return [f"{descricoes[tipo].format(valor if tipo in ('escudo', 'regeneracao') else round(valor * 100))} ({turnos} turno{'s' if turnos > 1 else ''})"
            for tipo, (valor, turnos) in nomes.items()]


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

        nomes_bencao.update(abencoar(heroi, efeitos, raridade, jogador, hp))
    creditar(raid, autor, "cura", cura_total)

    partes = []
    if cura_total:
        partes.append(f"curou {cura_total} HP")
    if mana_total:
        partes.append(f"restaurou {mana_total} MP")
    partes.extend(descrever(nomes_bencao))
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
    # Bênçãos votadas: são do grupo todo, não contam como proteção de ninguém.
    corte_votado = votada(heroi, "reducao")
    segurado = int(dano * corte_votado)
    dano, dano_sem_bencao = dano - segurado, dano_sem_bencao - int(dano_sem_bencao * corte_votado)
    parou = min(dano, int(heroi.get("escudo_votado", 0) or 0))
    if parou:
        heroi["escudo_votado"] -= parou
        segurado += parou
        dano, dano_sem_bencao = dano - parou, max(dano - parou, dano_sem_bencao - parou)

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
    return round(int(heroi.get("defense", 0) or 0) * max(0, 1 + _valor(heroi, "defesa") + postura(heroi).get("defesa", 0)))


def passar_turno(raid: dict, autor_id: str) -> list[dict]:
    """A vez voltou para quem lançou: a regeneração cura e as bênçãos dele perdem 1 turno."""
    curados, total = [], 0
    for heroi in raid.get("jogadores", {}).values():
        for tipo, bencao in list((heroi.get("bencaos") or {}).items()):
            if bencao["autor"] != str(autor_id) or bencao.pop("novo", False):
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


def luta_da_caca(player: dict, user_id, spawn_id, sala: dict | None, stats: dict) -> dict:
    """Os heróis da caça no formato da Invasão. As bênçãos ficam na sala do grupo ou, sozinho, no personagem."""
    eu = str(user_id)
    if sala:
        herois = {str(hid): {
            "id": str(hid), "nome": h.get("nome") or h.get("character_name") or "Aliado",
            "hp": int(h.get("current_hp", h.get("hp", 0)) or 0), "max_hp": int(h.get("max_hp", 0) or h.get("current_hp", 1) or 1),
            "bencaos": h.setdefault("bencaos", {}),
        } for hid, h in (sala.get("herois") or {}).items()}
    else:
        salvo = player.get("bencaos_combate")
        salvo = salvo if isinstance(salvo, dict) and str(salvo.get("spawn_id")) == str(spawn_id) else {}
        herois = {eu: {"id": eu, "nome": player.get("character_name") or "Herói", "bencaos": dict(salvo.get("lista") or {})}}
    herois.setdefault(eu, {"id": eu, "nome": "Herói", "bencaos": {}}).update(
        hp=int(player.get("current_hp", 0) or 0), **{k: int(stats.get(k, 0) or 0) for k in ("max_hp", "attack", "magic_attack", "defense")})
    return {"jogadores": herois}
