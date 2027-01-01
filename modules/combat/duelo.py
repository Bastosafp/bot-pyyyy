"""Duelo entre dois heróis: dano reduzido, ajuste por classe, e cura, escudo e bênçãos iguais aos da Invasão.

Cada lutador é {"sid", "db", "stats", "hp", "mp"}; as bênçãos ficam em "bencaos" até o duelo acabar.
"""
import asyncio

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


def comecar_vez(lutador: dict) -> list[dict]:
    """A vez chegou: a recarga anda, a regeneração cura e as bênçãos gastam 1 turno."""
    from modules.cooldowns import iniciar_turno

    lutador["db"], avisos = iniciar_turno(lutador["db"])
    eu, sid = _heroi(lutador), lutador["sid"]
    regeneracao = raid_apoio.passar_turno({"jogadores": {eu["id"]: eu}}, eu["id"])
    lutador["hp"] = eu["hp"]
    return [_linha(sid, aviso, {}) for aviso in avisos] + [
        _linha(sid, linha["texto"].replace(" do grupo", ""), {sid: eu["hp"]}) for linha in regeneracao]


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
    return [_linha(sid, texto, {sid: lutador["hp"]}, tipo_skill="support", is_attack_event=True)]


def _apoiar(atacante: dict, eu: dict, skill_id: str, skill: dict) -> list[dict]:
    """Cura, escudo e bênção: gastam o turno e caem só em quem lança."""
    from modules.combat import combat_raid_engine as raid_engine

    sid, armadura = atacante["sid"], (skill.get("effects") or {}).get("necro_armadura")
    if armadura:
        eu["mp"], recusa = raid_engine._pagar_magia(eu, atacante["db"], skill_id, skill)
        resultado = recusa
        if not recusa:
            escudo = int(eu["max_hp"] * float(armadura.get("base", 0)))
            raid_apoio._abencoar(eu, "escudo", escudo, armadura.get("turns", 1), eu["id"])
            resultado = {"log_messages": [f"🦴 {skill.get('display_name') or 'Armadura de Ossos'}: escudo de {escudo}."]}
    else:
        resultado = raid_engine._usar_apoio({"jogadores": {eu["id"]: eu}}, eu, atacante["db"], skill_id, _com_cura_do_duelo(skill))
    atacante.update(hp=eu["hp"], mp=eu["mp"])
    tipo = "erro" if resultado.get("bloqueada") else "support"
    return [_linha(sid, texto, {sid: eu["hp"]}, tipo_skill=tipo, is_attack_event=True, anim_effect=skill.get("anim_effect") or "")
            for texto in resultado["log_messages"]]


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


def agir(atacante: dict, alvo: dict, acao: str, skill_id: str | None = None) -> list[dict]:
    """Ataque ou magia de quem tem a vez (depois de comecar_vez). Atualiza os dois lutadores e devolve o log da tela."""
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
        return _apoiar(atacante, eu, skill_id, skill)

    brasa = raid_apoio.dano_da_brasa(eu, 10**9)
    stats = raid_apoio.atributos_de_ataque(eu, atacante["stats"])
    defesa = {**alvo["stats"], "hp": ele["hp"], "defense": raid_apoio.defesa_abencoada(ele)}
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
    eu["hp"] = max(antes, min(eu["max_hp"], antes + int(roubo * CURA_NO_DUELO)))
    if eu["hp"] > antes:
        log.append(_linha(sid, f"🩸 Roubou {eu['hp'] - antes} de vida.", vidas()))
    protecao = raid_apoio.proteger_a_si(eu, efeitos) if skill and valeu else None
    if protecao:
        log.append(_linha(sid, protecao, vidas()))
    if not skill:
        raid_apoio.acender_brasa(eu, int(stats.get("attack", 0) or 0))
    if brasa and ele["hp"] > 0:
        queimou = min(ele["hp"], _dano(atacante, brasa))
        ele["hp"] -= queimou
        log.append(_linha(sid, f"🔥 Queimadura de Ki: {queimou} de dano.", vidas()))
    atacante.update(hp=eu["hp"], mp=eu["mp"])
    alvo["hp"] = ele["hp"]
    return log
