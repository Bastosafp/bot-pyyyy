"""Duelo entre dois heróis: dano reduzido, ajuste por classe, e cura, escudo e bênçãos iguais aos da Invasão.

Cada lutador é {"sid", "db", "stats", "hp", "mp"}; as bênçãos ficam em "bencaos" até o duelo acabar.
A Maldição e a Praga ficam em "necro" de quem lançou, como na caça; "maldito" aponta, na vítima, para a mesma maldição.
"""
import asyncio
import logging
import random

from modules.combat import raid_apoio

DANO_NO_DUELO = 0.30
CURA_NO_DUELO = 0.50
# Só no duelo: acerta a diferença entre as classes, medida em duelos simulados nos níveis 10, 30, 60 e 100.
FORCA_DA_CLASSE = {
    "assassino": 0.45, "samurai": 0.60, "cacador": 0.65, "berserker": 0.70, "monge": 0.75,
    "necromante": 1.50, "bardo": 1.50, "guerreiro": 1.65, "curandeiro": 1.65, "mago": 1.85,
}


def _dano(lutador: dict, bruto: float) -> int:
    from modules.player.stats import _get_class_key_normalized

    return max(1, round(bruto * DANO_NO_DUELO * FORCA_DA_CLASSE.get(_get_class_key_normalized(lutador["db"]), 1)))


def _heroi(lutador: dict) -> dict:
    """O lutador no formato da Invasão. As bênçãos são as mesmas do duelo, não uma cópia."""
    stats, db = lutador["stats"], lutador["db"]
    return {
        "id": str(lutador["sid"]), "nome": db.get("character_name") or db.get("nome") or "Herói", "hp": int(lutador["hp"]), "mp": int(lutador["mp"]),
        "max_hp": int(stats.get("max_hp", 1) or 1), "max_mp": int(stats.get("max_mana", 0) or 0),
        **{k: int(stats.get(k, 0) or 0) for k in ("attack", "magic_attack", "defense")},
        "bencaos": lutador.setdefault("bencaos", {}),
    }


def _maldito(lutador: dict, chave: str) -> float:
    """Quanto a maldição tira do lutador em "defesa", "cura" ou "ataque"; 0 quando não há ou já acabou."""
    maldicao = lutador.get("maldito") or {}
    return float(maldicao.get(chave, 0) or 0) if int(maldicao.get("turnos", 0) or 0) > 0 else 0


def _cortar_curas(lutadores: list[dict], antes: dict) -> list[dict]:
    """A maldição leva parte do que cada um acabou de recuperar."""
    log = []
    for lutador in lutadores:
        corte = round((lutador["hp"] - antes[lutador["sid"]]) * _maldito(lutador, "cura"))
        if corte > 0:
            lutador["hp"] -= corte
            log.append(_linha(lutador["sid"], f"☠️ A maldição levou {corte} da vida recuperada.", {lutador["sid"]: lutador["hp"]}))
    return log


def _com_cura_do_duelo(skill: dict) -> dict:
    """Cópia da magia com as curas reduzidas; escudos e mana ficam iguais."""
    def menor(efeito):
        return {k: v * CURA_NO_DUELO if k in ("heal_scale", "self_heal_percent", "amount_flat", "amount_percent_max_hp", "amount_based_on_def") else v
                for k, v in efeito.items()}

    efeitos = menor(skill.get("effects") or {})
    for chave in ("party_heal", "party_buff"):
        if isinstance(efeitos.get(chave), dict):
            efeitos[chave] = menor(efeitos[chave])
    return {**skill, "effects": efeitos}


def _linha(sid, texto: str, vidas: dict, **extra) -> dict:
    return {"autor_sid": sid, "texto": texto, "dano": 0, "tipo_skill": "info", "anim_effect": "", "is_attack_event": False, "vidas": vidas, **extra}


def comecar_vez(lutador: dict, grupo: list[dict] | None = None) -> list[dict]:
    """A vez chegou: a recarga anda, a regeneração cura e as bênçãos que ele deu (ao grupo, na guerra de clãs) gastam 1 turno."""
    from modules.cooldowns import iniciar_turno

    lutador["db"], avisos = iniciar_turno(lutador["db"])
    lutador.pop("firme", None)
    sid, grupo = lutador["sid"], grupo or [lutador]
    antes, herois = {l["sid"]: l["hp"] for l in grupo}, {str(l["sid"]): _heroi(l) for l in grupo}
    regeneracao = raid_apoio.passar_turno({"jogadores": herois}, str(sid))
    for l in grupo:
        l["hp"] = herois[str(l["sid"])]["hp"]
    return [_linha(sid, aviso, {}) for aviso in avisos] + [
        _linha(sid, linha["texto"] if len(grupo) > 1 else linha["texto"].replace(" do grupo", ""), {l["sid"]: l["hp"] for l in grupo}) for linha in regeneracao
    ] + _cortar_curas(grupo, antes)


def _quantos_tem(db: dict, item_id: str) -> int:
    guardado = (db.get("inventory") or {}).get(item_id, 0)
    return int((guardado.get("quantity", 1) if isinstance(guardado, dict) else guardado) or 0)


def usar_item(lutador: dict, item_id: str, item: dict) -> list[dict]:
    """shortcut: a poção não sai da mochila, só não dá para usar mais do que se tem; trocar quando o dono decidir se ela é gasta."""
    efeitos, sid = item.get("effects") or {}, lutador["sid"]
    usados = lutador.setdefault("itens_usados", {})
    if usados.get(item_id, 0) >= _quantos_tem(lutador["db"], item_id):
        return [_linha(sid, "O item falhou: você não tem mais desse.", {}, tipo_skill="erro", is_attack_event=True)]
    usados[item_id] = usados.get(item_id, 0) + 1
    eu = _heroi(lutador)
    lutador["hp"] = max(eu["hp"], min(eu["max_hp"], eu["hp"] + int(int(efeitos.get("heal", 0) or 0) * CURA_NO_DUELO)))
    lutador["mp"] = max(eu["mp"], min(eu["max_mp"], eu["mp"] + int(efeitos.get("mana", efeitos.get("mp", 0)) or 0)))
    texto = f"🧪 {eu['nome']} usou {item.get('display_name', 'Poção')}!"
    return [_linha(sid, texto, {sid: lutador["hp"]}, tipo_skill="support", is_attack_event=True)] + _cortar_curas([lutador], {sid: eu["hp"]})


def _apoiar(atacante: dict, eu: dict, skill_id: str, skill: dict, grupo: list[dict]) -> list[dict]:
    """Cura, escudo e bênção: gastam o turno e caem no grupo; no duelo, o grupo é só quem lança."""
    from modules.combat import combat_raid_engine as raid_engine

    antes, herois = {l["sid"]: l["hp"] for l in grupo}, {str(l["sid"]): _heroi(l) for l in grupo}
    herois[eu["id"]] = eu
    sid, armadura = atacante["sid"], (skill.get("effects") or {}).get("necro_armadura")
    if armadura:
        eu["mp"], recusa = raid_engine._pagar_magia(eu, atacante["db"], skill_id, skill)
        resultado = recusa
        if not recusa:
            escudo = int(eu["max_hp"] * float(armadura.get("base", 0)))
            raid_apoio._abencoar(eu, "escudo", escudo, armadura.get("turns", 1), eu["id"])
            resultado = {"log_messages": [f"🦴 {skill.get('display_name') or 'Armadura de Ossos'}: escudo de {escudo}."]}
    else:
        resultado = raid_engine._usar_apoio({"jogadores": herois}, eu, atacante["db"], skill_id, _com_cura_do_duelo(skill))
    for l in grupo:
        l.update(hp=herois[str(l["sid"])]["hp"], mp=herois[str(l["sid"])]["mp"])
    tipo = "erro" if resultado.get("bloqueada") else "support"
    vidas = {l["sid"]: l["hp"] for l in grupo}
    return [_linha(sid, texto, vidas, tipo_skill=tipo, is_attack_event=True, anim_effect=skill.get("anim_effect") or "")
            for texto in resultado["log_messages"]] + _cortar_curas(grupo, antes)


def _enfeiticar(atacante: dict, alvo: dict, eu: dict, skill_id: str, skill: dict, vidas) -> list[dict]:
    """Maldição e Praga: gastam o turno, sem golpe, e deixam o efeito no rival."""
    from modules.combat import combat_raid_engine as raid_engine
    from modules.combat import necromante_habilidades as necro_hab

    sid = atacante["sid"]
    eu["mp"], recusa = raid_engine._pagar_magia(eu, atacante["db"], skill_id, skill)
    if recusa:
        return [_linha(sid, recusa["log_messages"][0], vidas(), tipo_skill="erro", is_attack_event=True)]
    atacante["mp"], estado = eu["mp"], atacante.setdefault("necro", {})
    if skill["effects"].get("necro_maldicao"):
        texto = necro_hab.aplicar_maldicao(skill, estado)
        alvo["maldito"] = estado["maldicao"]
        estado["maldicao"]["alvo"] = alvo["sid"]
    else:
        texto = necro_hab.aplicar_praga(skill, estado)
        estado["praga"]["alvo"] = alvo["sid"]
    return [_linha(sid, texto, vidas(), tipo_skill="debuff", titulo=skill.get("display_name") or "Feitiço", is_attack_event=True, anim_effect=skill.get("anim_effect") or "")]


def _passivas(db: dict):
    """Efeitos das passivas aprendidas, na raridade de cada uma."""
    from modules.game_data.skills import SKILL_DATA, get_skill_data_with_rarity

    for skill_id in db.get("skills") or {}:
        if (SKILL_DATA.get(skill_id) or {}).get("type") == "passive":
            yield (get_skill_data_with_rarity(db, skill_id) or {}).get("effects") or {}


def _chance_de_atordoar(efeitos: dict) -> float:
    ao_acertar = efeitos.get("chance_on_hit") or {}
    sorteio = efeitos.get("random_debuff") or efeitos.get("choose_debuff") or []
    if ao_acertar.get("effect") == "stun":
        return float(ao_acertar.get("chance", 0) or 0)
    if "stun_1_turn" in sorteio:
        # shortcut: a Trama Elemental lendária também sorteia; trocar quando a tela deixar escolher o efeito.
        return 1 / len(sorteio)
    return float(efeitos.get("chance_to_stun", 0) or 0)


def _tentar_atordoar(quem: dict, vitima: dict, chance: float, vidas) -> list[dict]:
    """Atordoado perde a próxima vez. Quem acabou de perder uma vez fica firme até agir, para ninguém ficar preso."""
    if chance <= 0 or vitima["hp"] <= 0 or vitima.get("firme") or vitima.get("atordoado"):
        return []
    if raid_apoio.postura(_heroi(vitima)).get("firme"):
        return []
    passivas = list(_passivas(vitima["db"]))
    tenacidade = min(1, sum(float(p.get("tenacity_mult", 0) or 0) + float((p.get("party_aura") or {}).get("tenacity_mult", 0) or 0) for p in passivas))
    sorte = random.random()
    if sorte >= chance:
        return []
    if sorte < chance * (1 - tenacidade):
        vitima["atordoado"] = True
        return [_linha(quem["sid"], "💫 O golpe atordoou: a próxima vez será perdida.", vidas(), titulo="Atordoou", atordoado=vitima["sid"])]
    texto = "💪 Resistiu ao atordoamento."
    for buff in (p["on_resist_buff"]["buff"] for p in passivas if p.get("on_resist_buff")):
        raid_apoio._abencoar(_heroi(vitima), "ataque", buff["value"], buff["duration_turns"], str(vitima["sid"]))
        texto = f"💪 Resistiu ao atordoamento: +{round(buff['value'] * 100)}% de ataque."
    return [_linha(vitima["sid"], texto, vidas())]


def _fechar_vez(lutador: dict, rival: dict) -> list[dict]:
    """Fim da vez: a praga de quem jogou fere o rival e os feitiços dele perdem 1 turno."""
    from modules.combat import necromante_habilidades as necro_hab

    estado, sid = lutador.get("necro"), lutador["sid"]
    if not estado:
        return []
    dano, texto = necro_hab.tique_praga(estado, _dano(lutador, int(lutador["stats"].get("magic_attack", 0) or 0)), rival["hp"])
    rival["hp"] -= dano
    vidas = {sid: lutador["hp"], rival["sid"]: rival["hp"]}
    log = [_linha(sid, texto, vidas, dano=dano, titulo="Praga Necrótica")] if dano else []
    return log + [_linha(sid, aviso, vidas) for aviso in necro_hab.passar_turno(estado, None, sid)]


def passar_vez(jogou: dict, proximo: dict, automatico=None) -> tuple[list[dict], str | None, str | None]:
    """Depois da ação de `jogou`: pula quem está atordoado e joga pelo espelho (sid `automatico`) até alguém ter de escolher.

    Devolve (log, sid de quem joga, sid do vencedor).
    """
    log = []
    while True:
        if proximo["hp"] > 0:
            log += _fechar_vez(jogou, proximo)
        if proximo["hp"] <= 0:
            return log, None, jogou["sid"]
        if proximo.pop("atordoado", False):
            log += comecar_vez(proximo)
            proximo["firme"] = True
            log.append(_linha(proximo["sid"], "💫 Atordoado: perdeu a vez.", {}, titulo="Atordoado", atordoado=proximo["sid"]))
        elif proximo["sid"] == automatico:
            try:
                log += comecar_vez(proximo) + agir(proximo, jogou, "atacar")
            except Exception:
                logging.getLogger(__name__).exception("Falha na ação automática do espelho do Coliseu")
                log.append(_linha(proximo["sid"], "O adversário perdeu a concentração e não conseguiu atacar.", {}))
        else:
            return log, proximo["sid"], None
        jogou, proximo = proximo, jogou


def _golpes(atacante: dict, alvo: dict, eu: dict, ele: dict, resultado: dict, vidas) -> tuple[list[dict], int]:
    """Aplica golpe a golpe, na ordem em que aparecem na tela. Devolve (log, dano causado)."""
    sid, log, causado = atacante["sid"], [], 0
    hits = resultado.get("hits") or []
    por_linha = {hit["log_index"]: hit for hit in hits}
    for indice, mensagem in enumerate(resultado.get("log_messages") or []):
        hit = por_linha.get(indice)
        if hit is None:
            log.append(_linha(sid, str(mensagem), vidas(), tipo_skill="info" if hits else "erro", is_attack_event=not hits))
            continue
        if ele["hp"] <= 0:
            break
        esquivou, segurado, devolvido, dano = int(hit["damage"]) <= 0, 0, 0, 0
        if not esquivou:
            cheio = _dano(atacante, int(hit["damage"]))
            dano, segurado, devolvido = raid_apoio.defender({"jogadores": {ele["id"]: ele}}, ele, eu, cheio, cheio)
            dano = min(ele["hp"], dano)
            ele["hp"] -= dano
            causado += dano
        texto = "O alvo esquivou." if esquivou else f"🛡️ A proteção segurou todo o golpe ({segurado})." if segurado and not dano else f"{dano} de dano."
        if segurado and dano:
            texto += f" 🛡️ A proteção segurou {segurado}."
        if devolvido:
            texto += f" 🔁 Devolveu {devolvido}."
        numero = int(hit.get("hit_number", 1) or 1) if len(hits) > 1 else None
        log.append(_linha(
            sid, f"{f'Golpe {numero}: ' if numero else ''}{'Crítico! ' if hit.get('critical') else ''}{texto}", vidas(), dano=dano, is_attack_event=True,
            golpe=numero, total_hits=len(hits) if numero else None, critico=bool(hit.get("critical")), esquivou=esquivou,
            defendeu=bool(segurado) and not dano, tipo_skill=resultado.get("tipo_skill", ""), anim_effect=resultado.get("anim_effect", "")))
    return log, causado


def agir(atacante: dict, alvo: dict, acao: str, skill_id: str | None = None, grupo: list[dict] | None = None) -> list[dict]:
    """Ataque ou magia de quem tem a vez (depois de comecar_vez). Atualiza os lutadores e devolve o log da tela.

    grupo: os aliados vivos, com o próprio atacante, que recebem as magias de apoio na guerra de clãs.
    """
    from modules.combat import necromante_habilidades as necro_hab
    from modules.combat.combat_engine import processar_acao_combate
    from modules.game_data.skills import get_skill_data_with_rarity
    from modules.player.stats import _is_skill_suporte, _recuperar_recursos_combate

    sid, db, eu, ele = atacante["sid"], atacante["db"], _heroi(atacante), _heroi(alvo)
    vidas = lambda: {sid: eu["hp"], alvo["sid"]: ele["hp"]}
    skill = {}
    if acao == "magia":
        equipadas = db.get("equipped_skills") or db.get("skills_equipadas") or {}
        equipadas = equipadas.values() if isinstance(equipadas, dict) else equipadas
        skill = (get_skill_data_with_rarity(db, skill_id) or {}) if skill_id and skill_id in equipadas else {}
        if not skill:
            return [_linha(sid, "A magia falhou: ela não está equipada.", vidas(), tipo_skill="erro", is_attack_event=True)]
    efeitos = skill.get("effects") or {}
    if efeitos.get("necro_armadura") or _is_skill_suporte(skill):
        return _apoiar(atacante, eu, skill_id, skill, grupo or [atacante])
    if efeitos.get("necro_maldicao") or efeitos.get("necro_praga"):
        return _enfeiticar(atacante, alvo, eu, skill_id, skill, vidas)

    brasa = raid_apoio.dano_da_brasa(eu, 10**9)
    stats = raid_apoio.atributos_de_ataque(eu, atacante["stats"])
    fraqueza = 1 - _maldito(atacante, "ataque")
    stats.update({k: round(stats[k] * fraqueza) for k in ("attack", "magic_attack")})
    defesa = {**alvo["stats"], "hp": ele["hp"], "defense": int(raid_apoio.defesa_abencoada(ele) * (1 - _maldito(alvo, "defesa")))}
    resultado = asyncio.run(processar_acao_combate(
        attacker_pdata=db, attacker_stats=stats, target_stats=raid_apoio.alvo_penetrado(eu, defesa), skill_id=skill_id if skill else None,
        attacker_current_hp=eu["hp"], attacker_current_mp=eu["mp"], passive_overrides=raid_apoio.opcoes_do_golpe(eu, efeitos if skill else None),
    ))
    valeu = bool(resultado.get("hits"))
    eu["mp"] = int(resultado["attacker_mp_left"])
    log, causado = _golpes(atacante, alvo, eu, ele, resultado, vidas)

    pago = raid_apoio.custo_em_vida(eu, eu["hp"]) if skill and valeu else 0
    if pago:
        eu["hp"] -= pago
        log.append(_linha(sid, f"🔮 Sobrecarga: a magia custou {pago} de vida.", vidas()))
    antes = eu["hp"]
    roubo = _recuperar_recursos_combate({**stats, "max_hp": 10**9}, 1, 0, causado)[0] - 1 + necro_hab.cura_vampirica(skill, causado)
    eu["hp"] = max(antes, min(eu["max_hp"], antes + int(roubo * CURA_NO_DUELO * (1 - _maldito(atacante, "cura")))))
    if eu["hp"] > antes:
        log.append(_linha(sid, f"🩸 Roubou {eu['hp'] - antes} de vida.", vidas()))
    protecao = raid_apoio.proteger_a_si(eu, efeitos) if skill and valeu else None
    if protecao:
        log.append(_linha(sid, protecao, vidas()))
        if efeitos.get("control_immune"):
            raid_apoio.postura(eu)["firme"] = True
        escudo = efeitos.get("apply_self_buff") or {}
        if escudo.get("chance_to_stun_attacker") and eu["bencaos"].get("reducao"):
            eu["bencaos"]["reducao"]["atordoa"] = escudo["chance_to_stun_attacker"]
    if not skill:
        raid_apoio.acender_brasa(eu, int(stats.get("attack", 0) or 0))
    if brasa and ele["hp"] > 0:
        queimou = min(ele["hp"], _dano(atacante, brasa))
        ele["hp"] -= queimou
        log.append(_linha(sid, f"🔥 Queimadura de Ki: {queimou} de dano.", vidas()))
    atacante.update(hp=eu["hp"], mp=eu["mp"])
    alvo["hp"] = ele["hp"]
    if any(linha["dano"] or linha.get("defendeu") for linha in log):
        log += _tentar_atordoar(atacante, alvo, _chance_de_atordoar(efeitos), vidas)
        log += _tentar_atordoar(alvo, atacante, (ele["bencaos"].get("reducao") or {}).get("atordoa", 0), vidas)
    return log
