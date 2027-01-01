# modules/combat/combat_raid_engine.py
import random
import logging
import threading
import time

from modules.combat import legiao_necromante, raid_apoio
from modules.player.aparencia import equip_visivel

logger = logging.getLogger(__name__)

RAIDS_ATIVAS = {}

SEGUNDOS_POR_TURNO = 20
SEGUNDOS_POR_LINHA = 0.65  # a tela mostra uma linha do turno por vez; o relógio espera
FOLGA_DE_REDE = 1
SEGUNDOS_PARA_ABRIR = 5

# Golpe especial do chefe: a cada N turnos dele, avisa; no turno seguinte, acerta o grupo todo.
TURNOS_ATE_O_AVISO = 4
FORCA_DO_ESPECIAL = 1.5
DANO_DE_QUEM_DEFENDE = 0.5
# O relógio e os jogadores mexem na mesma luta: um de cada vez.
TRAVA_RAIDS = threading.RLock()


def _dar_prazo(raid: dict, agora: float, espera: float) -> None:
    raid["prazo_turno"] = agora + espera + SEGUNDOS_POR_TURNO + FOLGA_DE_REDE


def _segundos_restantes(raid: dict, agora: float) -> float:
    return round(max(0.0, raid["prazo_turno"] - FOLGA_DE_REDE - agora), 1)


def agir_na_raid(raid_id, sid, acao, alvo_id, skill_id=None, agora=None):
    """Ação de um herói, com o relógio do turno: ação recusada não renova o prazo."""
    agora = time.time() if agora is None else agora
    with TRAVA_RAIDS:
        raid = RAIDS_ATIVAS.get(raid_id)
        pacote = processar_turno_raid(raid_id, sid, acao, alvo_id, skill_id=skill_id)
        if not pacote:
            return None
        if pacote.get("raid_encerrada"):
            raid["prazo_turno"] = None
            return pacote
        if "proximo_turno_id" in pacote:
            _dar_prazo(raid, agora, len(pacote["log"]) * SEGUNDOS_POR_LINHA)
        pacote["segundos_turno"] = _segundos_restantes(raid, agora)
        return pacote


def atacar_por_quem_demorou(agora=None) -> list:
    """Quem passou do tempo ataca sozinho. Devolve [(raid_id, raid, pacote)]."""
    agora = time.time() if agora is None else agora
    feitos = []
    with TRAVA_RAIDS:
        for raid_id, raid in list(RAIDS_ATIVAS.items()):
            if not raid.get("prazo_turno") or agora < raid["prazo_turno"]:
                continue
            _dar_prazo(raid, agora, 0)  # se algo falhar abaixo, tenta de novo só no próximo prazo
            ordem = raid.get("ordem_turnos") or [""]
            jogador = raid["jogadores"].get(str(ordem[int(raid.get("turno_index", 0) or 0)]))
            vivos = [m for m in raid["monstros"].values() if int(m.get("hp", 0) or 0) > 0]
            if not jogador or not vivos:
                continue
            alvo = next((m for m in vivos if m.get("is_boss")), vivos[0])
            try:
                pacote = agir_na_raid(raid_id, jogador.get("sid"), "atacar", alvo["id"], agora=agora)
            except Exception:
                logger.exception("raid %s: falha no ataque automático", raid_id)
                continue
            if pacote:
                parte = raid["participacao"][str(jogador["id"])]
                parte["automaticos"] = parte.get("automaticos", 0) + 1
                pacote["log"].insert(0, {
                    "autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": "⌛ O tempo acabou: ataque automático.",
                    "is_inimigo": False, "is_attack_event": False,
                })
                feitos.append((raid_id, raid, pacote))
    return feitos


def _normalizar_jogador_para_raid(jog: dict) -> dict:
    from modules.player.combat_stats import get_combat_stats_sync, aplicar_combat_stats_no_player

    jog = dict(jog or {})
    stats = get_combat_stats_sync(jog)
    jog = aplicar_combat_stats_no_player(jog, stats)
    jog["initiative"] = int(stats.get("initiative", jog.get("initiative", 5)) or 5)
    jog["double_attack_chance_flat"] = float(stats.get("double_attack_chance_flat", jog.get("double_attack_chance_flat", 0)) or 0)
    return jog


def _salvar_legiao_raid(estado: dict, jogador: dict, users_collection=None) -> None:
    """Acerta a lista com o número de esqueletos e grava no personagem."""
    try:
        if users_collection is None:
            from modules.player.core import users_collection
        lista = legiao_necromante.sincronizar(
            estado.get("lista") or [], estado.get("esqueletos", 0), jogador.get("max_hp") or jogador.get("hp") or 1
        )
        estado["lista"] = lista
        legiao_necromante.salvar_lista(users_collection, jogador.get("id"), lista)
    except Exception:
        logging.getLogger(__name__).exception("legião: falha ao salvar")


def _sala_necro(raid: dict) -> dict:
    """Os heróis da raid no formato que as funções do Necromante esperam."""
    return {"herois": raid.get("jogadores", {})}


def _golpe_preparado(raid: dict) -> str | None:
    return next((m["golpe_especial"] for m in raid.get("monstros", {}).values() if m.get("preparando")), None)


def _pagar_magia(jogador: dict, player_db: dict, skill_id: str, skill_info: dict) -> tuple[int, dict | None]:
    """Recarga, mana e evolução das magias que não passam pelo motor de dano. Devolve (mana que sobra, recusa)."""
    from modules.cooldowns import aplicar_cooldown, verificar_cooldown
    from modules.player.stats import _get_skill_rarity
    from modules.skill_progression import is_evolution_skill, skill_is_available_to_class

    mp = int(jogador.get("mp", 0) or 0)
    custo = 0 if raid_apoio.postura(jogador).get("mana_livre") else int(skill_info.get("mana_cost", skill_info.get("mp_cost", 0)) or 0)
    classe = str(player_db.get("class") or player_db.get("class_key") or "")
    pode, aviso = verificar_cooldown(player_db, skill_id)
    if is_evolution_skill(skill_id) and not skill_is_available_to_class(classe, skill_id):
        pode, aviso = False, "⚠️ Essa habilidade ainda não foi liberada pela evolução da sua classe."
    elif pode and mp < custo:
        pode, aviso = False, f"Mana insuficiente! Precisa de {custo} MP."
    if not pode:
        return mp, {"bloqueada": True, "log_messages": [aviso], "attacker_mp_left": mp}
    aplicar_cooldown(player_db, skill_id, _get_skill_rarity(player_db, skill_id))
    return mp - custo, None


def _usar_apoio(raid: dict, jogador: dict, player_db: dict, skill_id: str, skill_info: dict) -> dict:
    """Cura, escudo e bênção: gastam o turno e caem no grupo."""
    from modules.player.stats import _get_skill_data_mesclada, _get_skill_rarity

    mp, recusa = _pagar_magia(jogador, player_db, skill_id, skill_info)
    if recusa:
        return recusa
    jogador["mp"] = mp
    potencia = float((_get_skill_data_mesclada(player_db, skill_id) or {}).get("skill_level_multiplier", 1.0) or 1.0)
    texto, extra = raid_apoio.usar(raid, jogador, skill_info, _get_skill_rarity(player_db, skill_id), potencia)
    return {"log_messages": [texto], "attacker_mp_left": jogador["mp"], "tipo_skill": "support", "extra_log": extra}


def _usar_efeito_necro(raid: dict, jogador: dict, alvo: dict, player_db: dict, skill_id: str, skill_info: dict, esqueletos: int) -> dict:
    """Maldição, Praga e Armadura de Ossos: gastam o turno e deixam um efeito no lugar do golpe."""
    from modules.combat import necromante_habilidades as necro_hab

    mp, recusa = _pagar_magia(jogador, player_db, skill_id, skill_info)
    if recusa:
        return recusa
    estado = jogador.setdefault("necro", {})
    efeitos = necro_hab.efeitos_da_skill(skill_info)
    extra = {"tipo": "necro_efeito", "necro": "armadura", "anim_effect": skill_info.get("anim_effect", "")}
    if efeitos.get("necro_armadura"):
        estado["esqueletos"] = esqueletos
        texto = necro_hab.aplicar_armadura(skill_info, estado, int(jogador.get("max_hp", 1) or 1), _sala_necro(raid), jogador["id"])
        extra["escudo"] = estado["escudo"]["valor"]
        for heroi in raid["jogadores"].values():
            if (heroi.get("escudo_ossos") or {}).get("novo"):
                heroi["escudo_ossos"].setdefault("dono", jogador["id"])
    else:
        extra.update(alvo_id=alvo["id"], novo_hp=alvo["hp"])
        if efeitos.get("necro_maldicao"):
            extra["necro"] = "maldicao"
            texto = necro_hab.aplicar_maldicao(skill_info, {}, alvo, jogador["id"])
        else:
            extra["necro"] = "praga"
            texto = necro_hab.aplicar_praga(skill_info, estado)
            estado["praga"]["alvo"] = str(alvo["id"])
    return {"log_messages": [texto], "attacker_mp_left": mp, "extra_log": extra}


def _tique_praga(raid: dict, jogador: dict) -> tuple[dict | None, dict | None]:
    """Dano da praga no turno do Necromante. Devolve (monstro ferido, linha do log)."""
    from modules.combat import necromante_habilidades as necro_hab

    estado = jogador.get("necro") or {}
    alvo = raid.get("monstros", {}).get(str((estado.get("praga") or {}).get("alvo") or ""))
    if not alvo or int(alvo.get("hp", 0) or 0) <= 0:
        estado.pop("praga", None)
        return None, None
    dano, texto = necro_hab.tique_praga(estado, jogador.get("magic_attack", 0), alvo["hp"])
    alvo["hp"] = int(alvo["hp"]) - dano
    raid["participacao"][str(jogador["id"])]["dano"] += dano
    return alvo, {
        "autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": texto, "is_inimigo": False,
        "alvo_id": alvo["id"], "novo_hp": alvo["hp"], "dano": dano, "acao": "magia",
        "tipo": "necro_dano", "necro": "praga", "is_attack_event": False,
    }


def _gastar_turno_dos_efeitos(raid: dict, jogador_id: str) -> list[dict]:
    """Quando a vez chega ao herói, os efeitos dele perdem 1 turno (ação recusada não conta)."""
    from modules.combat import necromante_habilidades as necro_hab

    jogador = raid.get("jogadores", {}).get(str(jogador_id))
    if not jogador:
        return []
    for monstro in raid.get("monstros", {}).values():
        necro_hab.passar_turno(None, monstro, jogador_id)
    avisos = necro_hab.passar_turno(jogador.get("necro"), _sala_necro(raid), jogador_id)
    return [{"autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": aviso, "is_inimigo": False, "dano": 0, "is_attack_event": False} for aviso in avisos] + raid_apoio.passar_turno(raid, jogador_id)


def criar_sala_raid(raid_id, grupo_jogadores, monstros_gerados, socketio, metadata=None):
    jogadores_dict = {}

    for jog in grupo_jogadores:
        jog = _normalizar_jogador_para_raid(jog)
        jid = str(jog.get("id") or jog.get("_id"))

        jogadores_dict[jid] = {
            "id": jid,
            "nome": jog.get("character_name") or jog.get("nome") or jog.get("name") or "Herói",
            "skin": jog.get("skin", "aventureiro_m"),
            "equip": equip_visivel(jog),
            "hp": int(jog.get("current_hp", jog.get("max_hp", 100)) or 1),
            "max_hp": int(jog.get("max_hp", 100) or 100),
            "mp": int(jog.get("current_mp", jog.get("max_mana", 50)) or 0),
            "max_mp": int(jog.get("max_mana", 50) or 50),
            "initiative": int(jog.get("initiative", 5) or 5),
            "double_attack_chance_flat": float(jog.get("double_attack_chance_flat", 0) or 0),
            "attack": int(jog.get("attack", 10) or 10),
            "defense": int(jog.get("defense", 3) or 3),
            "magic_attack": int(jog.get("magic_attack", 0) or 0),
            "classe": str(jog.get("class_key") or jog.get("class") or jog.get("classe") or "").strip().lower(),
            "tipo": "player",
            "sid": jog.get("sid"),
        }

    votadas = (metadata or {}).get("bencaos") or []
    if votadas:
        from modules.combat import invasao_bencaos
        jogadores_dict = {jid: invasao_bencaos.entrar_na_luta(h, votadas) for jid, h in jogadores_dict.items()}

    monstros_dict = {}
    for mob in monstros_gerados:
        mid = str(mob.get("id"))
        monstros_dict[mid] = {
            "id": mid,
            "nome": mob.get("nome") or mob.get("name") or "Monstro",
            "skin": mob.get("skin", mob.get("monster_id", mid)),
            "hp": int(mob.get("hp", mob.get("hp_atual", 1)) or 1),
            "max_hp": int(mob.get("max_hp", mob.get("hp_max", mob.get("hp", 1))) or 1),
            "is_boss": bool(mob.get("is_boss", False)),
            "golpe_especial": str((mob.get("special_attack") or {}).get("name") or "Golpe Devastador").strip("! "),
            "initiative": int(mob.get("initiative", -100) or -100),
            "golpe_minimo": float(mob.get("golpe_minimo", 0) or 0),
            "attack": int(mob.get("attack", mob.get("ataque", 10)) or 10),
            "defense": int(mob.get("defense", mob.get("defesa", 3)) or 3),
            "tipo": "mob",
        }

    todos_combatentes = list(jogadores_dict.values()) + list(monstros_dict.values())
    todos_combatentes.sort(key=lambda x: int(x.get("initiative", 0) or 0), reverse=True)
    ordem_turnos = [str(c["id"]) for c in todos_combatentes if int(c.get("hp", 0) or 0) > 0]

    raid_state = {
        "raid_id": raid_id,
        "jogadores": jogadores_dict,
        "monstros": monstros_dict,
        "ordem_turnos": ordem_turnos,
        "turno_index": 0,
        "ativa": True,
        "metadata": metadata or {},

        # ✅ Cooldown temporário da RAID.
        # Não usa cooldown antigo salvo no banco.
        # Toda raid começa com as skills disponíveis.
        "cooldowns_raid": {
            str(jid): {}
            for jid in jogadores_dict.keys()
        },

        "participacao": {
            str(jid): {"dano": 0, "turnos": 0, "vivo_inicio": True}
            for jid in jogadores_dict.keys()
        },
    }

    # 💀 A legião salva de cada Necromante entra na raid já em campo.
    for jid, info in jogadores_dict.items():
        try:
            from modules.combat.necromante_habilidades import eh_linha_necromante
            if not eh_linha_necromante(info.get("classe")):
                continue
            from bson import ObjectId
            from modules.player.core import users_collection
            pdata = users_collection.find_one({"_id": ObjectId(jid)}, {"legiao_necro": 1, "class": 1, "class_key": 1})
            estado = legiao_necromante.estado_raid(raid_state, jid, pdata)
            if not estado.get("lista"):
                raid_state["legioes"].pop(jid, None)
        except Exception:
            logging.getLogger(__name__).exception("legião: falha ao carregar")

    agora = time.time()
    _dar_prazo(raid_state, agora, SEGUNDOS_PARA_ABRIR)
    raid_state["segundos_turno"] = _segundos_restantes(raid_state, agora)
    RAIDS_ATIVAS[raid_id] = raid_state

    for info in jogadores_dict.values():
        if info.get("sid"):
            socketio.emit("iniciarRaidInterface", raid_state, room=info["sid"])

    return raid_state


def _avancar_indice_para_proximo_vivo(raid):
    ordem = raid.get("ordem_turnos", [])
    if not ordem:
        return None

    total = len(ordem)
    for _ in range(total):
        raid["turno_index"] = (int(raid.get("turno_index", 0) or 0) + 1) % len(ordem)
        cid = str(ordem[raid["turno_index"]])
        if cid in raid.get("jogadores", {}) and raid["jogadores"][cid].get("hp", 0) > 0:
            return cid
        if cid in raid.get("monstros", {}) and raid["monstros"][cid].get("hp", 0) > 0:
            return cid

    return None


def _remover_morto_da_ordem(raid, morto_id):
    morto_id = str(morto_id)
    ordem = raid.get("ordem_turnos", [])
    if morto_id not in ordem:
        return

    idx_atual = int(raid.get("turno_index", 0) or 0)
    idx_morto = ordem.index(morto_id)
    ordem.remove(morto_id)

    if idx_morto < idx_atual:
        raid["turno_index"] = max(0, idx_atual - 1)
    elif raid.get("turno_index", 0) >= len(ordem):
        raid["turno_index"] = 0


def processar_turno_raid(raid_id, atacante_sid, acao, alvo_id, skill_id=None):
    if raid_id not in RAIDS_ATIVAS:
        return None

    raid = RAIDS_ATIVAS[raid_id]
    ordem = raid.get("ordem_turnos", [])
    if not ordem:
        return None

    turno_atual_id = str(ordem[int(raid.get("turno_index", 0) or 0)])

    jogador = None
    for j in raid.get("jogadores", {}).values():
        if j.get("sid") == atacante_sid:
            jogador = j
            break

    if not jogador or str(jogador.get("id")) != turno_atual_id:
        return None

    herois_vivos_inicio = [
        h for h in raid.get("jogadores", {}).values()
        if int(h.get("hp", 0) or 0) > 0
    ]

    if not herois_vivos_inicio:
        raid["ativa"] = False
        return {
            "log": [{
                "autor_id": "Sistema",
                "autor_nome": "💀",
                "texto": "O SEU GRUPO FOI ANIQUILADO!",
                "is_inimigo": True
            }],
            "raid_encerrada": True,
            "resultado": "derrota",
            "atacante_id": str(jogador.get("id") or ""),
            "novo_mp": jogador.get("mp")
        }

    if int(jogador.get("hp", 0) or 0) <= 0:
        return None

    alvo = raid.get("monstros", {}).get(str(alvo_id))
    if not alvo or int(alvo.get("hp", 0) or 0) <= 0:
        return None

    from modules.combat import necromante_habilidades as necro_hab

    log_turno = []
    log_invocacao = []
    jogador_id = str(jogador["id"])
    raid.setdefault("participacao", {}).setdefault(jogador_id, {"dano": 0, "turnos": 0, "vivo_inicio": True})
    # Ação recusada devolve a vez: a mesma vez não conta turno nem recarga de novo.
    vez_nova = raid.get("vez_contada") != jogador_id
    raid["vez_contada"] = jogador_id
    raid["participacao"][jogador_id]["turnos"] += vez_nova

    # ✅ Cooldown da raid reduz no começo do turno do jogador,
    # mesmo se ele usar ataque básico.
    # Antes só reduzia quando tentava usar magia.
    from modules.cooldowns import iniciar_turno

    raid.setdefault("cooldowns_raid", {})
    raid["cooldowns_raid"].setdefault(jogador_id, {})

    holder_cd = {
        "cooldowns": dict(raid["cooldowns_raid"].get(jogador_id) or {})
    }

    holder_cd, msgs_cd = iniciar_turno(holder_cd) if vez_nova else (holder_cd, [])
    raid["cooldowns_raid"][jogador_id] = dict(holder_cd.get("cooldowns", {}) or {})

    for msg_cd in msgs_cd:
        log_turno.append({
            "autor_id": jogador["id"],
            "autor_nome": jogador["nome"],
            "texto": msg_cd,
            "is_inimigo": False,
            "acao": "cooldown_pronto",
            "dano": 0,
            "is_attack_event": False
        })

    if acao in ("item", "usar_item"):
        return {"log": [{"autor_id": "Sistema", "autor_nome": "⚠️", "texto": "Itens não são permitidos durante a defesa do Reino!", "is_inimigo": False}], "raid_encerrada": False}

    if acao == "defender" and not _golpe_preparado(raid):
        return {"log": [{"autor_id": "Sistema", "autor_nome": "⚠️", "texto": "A defesa só serve quando o chefe prepara o golpe especial.", "is_inimigo": False}], "raid_encerrada": False}

    if acao not in ("atacar", "magia", "defender"):
        return None

    # A postura que vale é a de antes da ação: o golpe que a lança ainda é comum.
    postura = dict(raid_apoio.postura(jogador))
    queimando = raid_apoio.dano_da_brasa(jogador, 10**9)

    def _mudou_a_vida(texto):
        return {"autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": texto, "is_inimigo": False, "is_attack_event": False,
                "vidas": {str(jogador["id"]): jogador["hp"]}}

    if acao == "magia":
        if not skill_id:
            return {"log": [{"autor_id": "Sistema", "autor_nome": "⚠️", "texto": "Escolha uma skill para usar.", "is_inimigo": False}], "raid_encerrada": False}

        import asyncio
        from bson import ObjectId
        from modules.player.core import users_collection, clear_player_cache
        from modules.player.combat_stats import get_combat_stats
        from modules.combat.combat_engine import processar_acao_combate
        from modules.game_data.skills import get_skill_data_with_rarity

        player_db = users_collection.find_one({"_id": ObjectId(jogador["id"])})
        if not player_db:
            return {"log": [{"autor_id": "Sistema", "autor_nome": "⚠️", "texto": "Ficha do herói não encontrada.", "is_inimigo": False}], "raid_encerrada": False}

        from modules.player.stats import _is_skill_suporte

        skills_equipadas = player_db.get("equipped_skills") or player_db.get("skills_equipadas") or {}
        if isinstance(skills_equipadas, list):
            skills_equipadas = {}

        skill_id = str(skill_id)
        skill_info = get_skill_data_with_rarity(player_db, skill_id) or {}
        skill_nome = skill_info.get("display_name") or skill_id.replace("_", " ").title()
        skill_anim_effect = skill_info.get("anim_effect") or ""
        skill_tipo = skill_info.get("type") or "active"

        skill_valida = skill_id in [str(v) for v in skills_equipadas.values() if v]
        if not skill_valida:
            return {"log": [{"autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": f"tentou usar {skill_nome}, mas ela não está equipada.", "is_inimigo": False, "acao": "falha_skill", "skill_id": skill_id, "skill_nome": skill_nome, "anim_effect": "", "tipo_skill": "erro", "dano": 0}], "raid_encerrada": False, "atacante_id": jogador_id, "novo_mp": jogador.get("mp")}

        # ✅ A raid usa cooldown temporário da própria batalha.
        # Isso impede cooldown antigo do banco entrar na luta.
        player_db["cooldowns"] = dict(
            raid.get("cooldowns_raid", {}).get(jogador_id, {}) or {}
        )

        # 💥 Explosão de Cadáver: detona esqueletos da legião desta raid.
        estado_legiao_raid = (
            legiao_necromante.estado_raid(raid, jogador_id, player_db)
            if legiao_necromante.eh_necromante(player_db) else {}
        )
        detonados, bonus_explosao = necro_hab.preparar_explosao(skill_info, estado_legiao_raid)

        async def _rodar():
            stats_reais = await get_combat_stats(player_db)
            stats_reais = raid_apoio.atributos_de_ataque(jogador, stats_reais)
            target_stats = {"hp": alvo.get("hp", 1), "max_hp": alvo.get("max_hp", alvo.get("hp", 1)), "attack": alvo.get("attack", 10), "defense": alvo.get("defense", 1), "initiative": alvo.get("initiative", 1), "luck": alvo.get("luck", 1)}
            return await processar_acao_combate(
                player_db, stats_reais, necro_hab.mob_amaldicoado(target_stats, None, alvo), skill_id, jogador.get("hp", 1), jogador.get("mp", 0),
                passive_overrides={
                    **raid_apoio.opcoes_do_golpe(jogador, skill_info.get("effects") or {}),
                    **({"damage_mult_add": bonus_explosao} if bonus_explosao else {}),
                },
            )

        if necro_hab.eh_habilidade_de_efeito(skill_info):
            resultado = _usar_efeito_necro(raid, jogador, alvo, player_db, skill_id, skill_info, int(estado_legiao_raid.get("esqueletos", 0) or 0))
        elif _is_skill_suporte(skill_info):
            resultado = _usar_apoio(raid, jogador, player_db, skill_id, skill_info)
        else:
            resultado = asyncio.run(_rodar())

        dano = int(resultado.get("total_damage", 0) or 0)
        logs_skill = resultado.get("log_messages", []) or []
        texto_resultado = " ".join(str(x) for x in logs_skill).lower()

        jogador["mp"] = int(resultado.get("attacker_mp_left", jogador.get("mp", 0)) or 0)
        player_db["current_mp"] = jogador["mp"]

        # ✅ Salva o cooldown só na raid atual, não no banco.
        raid.setdefault("cooldowns_raid", {})
        raid["cooldowns_raid"][jogador_id] = dict(player_db.get("cooldowns", {}) or {})

        # ✅ No banco salva apenas MP. Cooldown de batalha não deve persistir.
        users_collection.update_one(
            {"_id": ObjectId(jogador["id"])},
            {"$set": {"current_mp": jogador["mp"]}}
        )
        try:
            asyncio.run(clear_player_cache(ObjectId(jogador["id"])))
        except Exception:
            pass

        falha_bloqueio = resultado.get("bloqueada") or (dano <= 0 and any(x in texto_resultado for x in ("mana insuficiente", "aguarde", "cooldown", "recarga")))
        if falha_bloqueio:
            return {"log": [{"autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": logs_skill[0] if logs_skill else f"{skill_nome} não pôde ser usada.", "is_inimigo": False, "acao": "falha_skill", "skill_id": skill_id, "skill_nome": skill_nome, "anim_effect": "", "tipo_skill": "erro", "dano": 0}], "raid_encerrada": False, "atacante_id": jogador_id, "novo_mp": jogador.get("mp"), "cooldowns": player_db.get("cooldowns", {})}

        custo_vida = raid_apoio.custo_em_vida(jogador, int(jogador.get("hp", 1) or 1))
        if custo_vida:
            jogador["hp"] = int(jogador["hp"]) - custo_vida
            log_invocacao.append(_mudou_a_vida(f"🔮 Sobrecarga: a magia custou {custo_vida} de vida."))

        if detonados and estado_legiao_raid:
            restantes = necro_hab.detonar(estado_legiao_raid, detonados)
            _salvar_legiao_raid(estado_legiao_raid, jogador, users_collection)
            log_invocacao.append({
                "autor_id": jogador["id"], "autor_nome": jogador["nome"],
                "texto": f"💥 Explosão de Cadáver: {detonados} esqueleto(s) detonado(s). Legião: {restantes}.",
                "is_inimigo": False, "acao": "invocacao", "tipo": "invocacao", "legiao": "detonar",
                "detonados": detonados, "esqueletos": restantes, "dano": 0, "is_attack_event": False,
            })

        # 💀 Levantar Esqueletos: cada uso bem-sucedido ergue um esqueleto
        # (gasta 1 Ectoplasma), com as mesmas regras do combate do mapa.
        efeito_legiao = legiao_necromante.efeito_invocacao(skill_info)
        if efeito_legiao and legiao_necromante.eh_necromante(player_db):
            estado_legiao = legiao_necromante.estado_raid(raid, jogador_id, player_db)
            invocados, texto_legiao = legiao_necromante.invocar(estado_legiao, efeito_legiao, users_collection, jogador_id, player_db)
            if invocados:
                _salvar_legiao_raid(estado_legiao, jogador, users_collection)
            log_invocacao.append({
                "autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": texto_legiao,
                "is_inimigo": False, "acao": "invocacao", "tipo": "invocacao",
                "legiao": "invocar" if invocados else (estado_legiao.pop("aviso", None) or "aviso"),
                "esqueletos": estado_legiao["esqueletos"], "ectoplasma": estado_legiao.get("ectoplasma"),
                "esqueletos_max": estado_legiao.get("maximo"), "dano": 0, "is_attack_event": False,
                "anim_effect": legiao_necromante.ANIM_LEGIAO if invocados else "",
            })

        hp_antes = int(alvo.get("hp", 0) or 0)
        golpes = resultado.get("hits", []) or []
        golpes_por_log = {int(golpe.get("log_index", -1)): golpe for golpe in golpes}
        hp_restante = hp_antes
        dano_real = 0
        primeiro_golpe_real = True
        if not logs_skill:
            logs_skill = [f"causou {dano} de dano!"]

        for idx, msg in enumerate(logs_skill):
            golpe = golpes_por_log.get(idx)
            texto = str(msg)
            evento_golpe = golpe is not None and hp_restante > 0
            dano_golpe = min(hp_restante, max(0, int(golpe.get("damage", 0) or 0))) if evento_golpe else 0
            if evento_golpe:
                hp_restante -= dano_golpe
                dano_real += dano_golpe
                if primeiro_golpe_real:
                    texto = f"Usou {skill_nome}: {texto}"
                    primeiro_golpe_real = False
            log_turno.append({
                "autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": texto,
                "is_inimigo": False, "alvo_id": alvo["id"] if evento_golpe else None,
                "novo_hp": hp_restante if evento_golpe else None, "dano": dano_golpe,
                "acao": "magia", "is_attack_event": evento_golpe,
                "golpe": int(golpe.get("hit_number", 0) or 0) if evento_golpe and len(golpes) > 1 else None,
                "total_hits": len(golpes) if evento_golpe else None,
                "critico": bool(golpe.get("critical")) if evento_golpe else False,
                "skill_id": skill_id, "skill_nome": skill_nome,
                "anim_effect": (resultado.get("anim_effect") or skill_anim_effect) if evento_golpe else "",
                "tipo_skill": resultado.get("tipo_skill") or skill_tipo,
                **resultado.get("extra_log", {}),
            })
        alvo["hp"] = hp_restante
        raid["participacao"][jogador_id]["dano"] += max(0, dano_real)

        protecao = None if _is_skill_suporte(skill_info) else raid_apoio.proteger_a_si(jogador, skill_info.get("effects") or {})
        if protecao:
            log_turno.append({"autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": protecao, "is_inimigo": False, "tipo": "apoio", "is_attack_event": False})

        # 🦇 Toque Vampírico: cura parte do dano causado.
        cura_vamp = necro_hab.cura_vampirica(skill_info, dano_real)
        if cura_vamp:
            cura_vamp = max(0, min(cura_vamp, int(jogador.get("max_hp", 1) or 1) - int(jogador.get("hp", 0) or 0)))
            if cura_vamp:
                jogador["hp"] = int(jogador.get("hp", 0) or 0) + cura_vamp
                log_turno.append({
                    "autor_id": jogador["id"], "autor_nome": jogador["nome"],
                    "texto": f"🦇 Toque Vampírico: recuperou {cura_vamp} HP.", "is_inimigo": False,
                    "acao": "cura", "dano": 0, "is_attack_event": False,
                })

    elif acao == "defender":
        jogador["defendendo"] = True
        log_turno.append({
            "autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": "🛡️ Ergueu a defesa para o golpe do chefe.",
            "is_inimigo": False, "acao": "defender", "is_attack_event": False,
        })

    else:
        from modules.combat import ataque_magico
        classe_heroi = jogador.get("classe")
        atk_heroi = ataque_magico.forca_basica(classe_heroi, raid_apoio.atributos_de_ataque(jogador, jogador))
        jogador["mp"] = ataque_magico.mana_depois_do_golpe(classe_heroi, jogador.get("mp"), jogador.get("max_mp"))
        def_monstro = necro_hab.mob_amaldicoado({"defense": int(alvo.get("defense", 1) or 1)}, None, alvo)["defense"]
        chance_duplo = min(50.0, max(0.0, int(jogador.get("initiative", 0) or 0) * 0.25 + float(jogador.get("double_attack_chance_flat", 0) or 0)))
        tentativas = 2 if random.random() * 100.0 < chance_duplo else 1
        if postura.get("sopro"):
            # 🐉 Sopro do Dragão: pega todos os inimigos e ignora a defesa.
            atk_heroi, def_monstro = atk_heroi * postura["sopro"], 0
        atingidos = [alvo] + [m for m in raid["monstros"].values() if postura.get("sopro") and m is not alvo and int(m.get("hp", 0) or 0) > 0]
        golpes = []
        for indice in range(tentativas):
            for ferido in atingidos:
                hp_restante = int(ferido.get("hp", 0) or 0)
                if hp_restante <= 0:
                    continue
                critico = random.random() < postura.get("critico", 0) + raid_apoio.votada(jogador, "critico") / 100
                dano_bruto = max(1, int((atk_heroi * random.uniform(0.95, 1.15) * (1.6 if critico else 1)) - (def_monstro * 0.85)))
                dano_golpe = min(hp_restante, dano_bruto)
                ferido["hp"] = hp_restante - dano_golpe
                golpes.append({"numero": indice + 1, "dano": dano_golpe, "hp_apos": ferido["hp"], "alvo": ferido, "critico": critico})

        dano_real = sum(golpe["dano"] for golpe in golpes)
        raid_apoio.acender_brasa(jogador, atk_heroi / postura.get("sopro", 1))
        raid["participacao"][jogador_id]["dano"] += max(0, dano_real)
        total_golpes = max(golpe["numero"] for golpe in golpes)
        if total_golpes > 1:
            log_turno.append({"autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": "⚡ Ataque duplo!", "is_inimigo": False, "acao": "ataque_duplo", "dano": 0, "is_attack_event": False})
        for golpe in golpes:
            prefixo = f"Golpe {golpe['numero']}/{total_golpes}: " if total_golpes > 1 else ""
            prefixo += "Crítico! " if golpe["critico"] else "🐉 " if postura.get("sopro") else ""
            log_turno.append({
                "autor_id": jogador["id"], "autor_nome": jogador["nome"],
                "texto": f"{prefixo}atacou {golpe['alvo']['nome']} causando {golpe['dano']} de dano!",
                "is_inimigo": False, "alvo_id": golpe["alvo"]["id"], "novo_hp": golpe["hp_apos"],
                "dano": golpe["dano"], "acao": "atacar", "is_attack_event": True,
                "golpe": golpe["numero"] if total_golpes > 1 else None,
                "total_hits": total_golpes if total_golpes > 1 else None
            })

    raid.pop("vez_contada", None)  # a ação valeu: a vez foi gasta

    roubado = 0
    roubo = postura.get("roubo", 0) + raid_apoio.votada(jogador, "roubo")
    if roubo and acao != "defender":
        roubado = min(int(dano_real * roubo), int(jogador.get("max_hp", 1) or 1) - int(jogador.get("hp", 0) or 0))
    if roubado > 0:
        jogador["hp"] = int(jogador["hp"]) + roubado
        log_turno.append(_mudou_a_vida(f"🩸 Roubou {roubado} de vida."))
    for ferido in [m for m in raid["monstros"].values() if queimando and int(m.get("hp", 0) or 0) > 0]:
        dano_brasa = min(int(ferido["hp"]), queimando)
        ferido["hp"] = int(ferido["hp"]) - dano_brasa
        raid["participacao"][jogador_id]["dano"] += dano_brasa
        log_turno.append({
            "autor_id": jogador["id"], "autor_nome": jogador["nome"], "texto": f"🔥 A Queimadura de Ki causou {dano_brasa} de dano em {ferido['nome']}.",
            "is_inimigo": False, "alvo_id": ferido["id"], "novo_hp": ferido["hp"], "dano": dano_brasa,
            "tipo": "necro_dano", "necro": "brasa", "is_attack_event": False,
        })

    # 💀 A legião do Necromante ataca junto em toda ação dele.
    log_turno.extend(log_invocacao)
    _, log_praga = _tique_praga(raid, jogador)
    if log_praga:
        log_turno.append(log_praga)
    estado_legiao = (raid.get("legioes", {}) or {}).get(jogador_id)
    if estado_legiao and int(alvo.get("hp", 0) or 0) > 0:
        dano_legiao = legiao_necromante.dano_da_legiao(
            estado_legiao, jogador.get("magic_attack", 0), int(alvo.get("hp", 0) or 0)
        )
        if dano_legiao > 0:
            alvo["hp"] = int(alvo["hp"]) - dano_legiao
            raid["participacao"][jogador_id]["dano"] += dano_legiao
            log_turno.append({
                "autor_id": jogador["id"], "autor_nome": jogador["nome"],
                "texto": f"💀 A legião ataca em conjunto: -{dano_legiao} HP ({estado_legiao['esqueletos']} esqueletos).",
                "is_inimigo": False, "alvo_id": alvo["id"], "novo_hp": alvo["hp"], "dano": dano_legiao,
                "acao": "legiao", "tipo": "invocacao", "legiao": "ataque",
                "esqueletos": estado_legiao["esqueletos"], "is_attack_event": True,
                "anim_effect": legiao_necromante.ANIM_LEGIAO,
            })

    # Praga, sopro e queimadura podem derrubar outro monstro que não o alvo do golpe.
    for alvo in [m for m in (alvo, *(o for o in raid["monstros"].values() if o is not alvo)) if int(m.get("hp", 0) or 0) <= 0]:
        alvo_morto_id = str(alvo["id"])

        log_turno.append({
            "autor_id": alvo_morto_id,
            "autor_nome": alvo["nome"],
            "texto": "foi destruído!",
            "is_inimigo": False,
            "acao": "morte",
            "dano": 0,
            "is_attack_event": False
        })

        _remover_morto_da_ordem(raid, alvo_morto_id)

        # ✅ BLINDAGEM:
        # Monstro morto não pode mais entrar em turno de ataque.
        # Antes ele saía da ordem, mas continuava dentro de raid["monstros"].
        raid.get("monstros", {}).pop(alvo_morto_id, None)
    
        # ✅ INVASÃO:
        # Se o Boss da frente morreu, a frente é considerada defendida.
        # Isso evita ficar preso porque algum lacaio sobrou na lista da raid.
        if alvo.get("is_boss"):
            for _mid, _mob in raid.get("monstros", {}).items():
                _mob["hp"] = 0

            raid["ordem_turnos"] = [
                cid for cid in raid.get("ordem_turnos", [])
                if cid in raid.get("jogadores", {})
            ]

            return {
                "log": log_turno + [{
                    "autor_id": "Sistema",
                    "autor_nome": "⚔️",
                    "texto": "A FRENTE FOI DEFENDIDA!",
                    "is_inimigo": False
                }],
                "raid_encerrada": True,
                "resultado": "vitoria",
                "atacante_id": jogador_id,
                "novo_mp": jogador.get("mp"),
                "cooldowns": raid.get("cooldowns_raid", {}).get(jogador_id, {})
            }
            
    # ✅ BLINDAGEM EXTRA:
    # Remove qualquer monstro morto que ainda tenha sobrado no estado da raid.
    for mid, mob in list(raid.get("monstros", {}).items()):
        if int(mob.get("hp", 0) or 0) <= 0:
            raid["monstros"].pop(str(mid), None)

    # ✅ BLINDAGEM EXTRA:
    # Reconstrói a ordem de turnos apenas com combatentes vivos.
    ordem_limpa = []

    for cid in raid.get("ordem_turnos", []):
        cid = str(cid)

        if cid in raid.get("jogadores", {}):
            if int(raid["jogadores"][cid].get("hp", 0) or 0) > 0:
                ordem_limpa.append(cid)

        elif cid in raid.get("monstros", {}):
            if int(raid["monstros"][cid].get("hp", 0) or 0) > 0:
                ordem_limpa.append(cid)

    raid["ordem_turnos"] = ordem_limpa

    if not raid["ordem_turnos"]:
        return {
            "log": log_turno + [{
                "autor_id": "Sistema",
                "autor_nome": "💀",
                "texto": "A raid terminou sem combatentes vivos.",
                "is_inimigo": True
            }],
            "raid_encerrada": True,
            "resultado": "derrota",
            "atacante_id": jogador_id,
            "novo_mp": jogador.get("mp")
        }

    vivos = [m for m in raid["monstros"].values() if int(m.get("hp", 0) or 0) > 0]
    if not vivos:
        return {
            "log": log_turno + [{
                "autor_id": "Sistema",
                "autor_nome": "⚔️",
                "texto": "A INVASÃO FOI REPELIDA!",
                "is_inimigo": False
            }],
            "raid_encerrada": True,
            "resultado": "vitoria",
            "atacante_id": jogador_id,
            "novo_mp": jogador.get("mp")
        }

    def rodar_turno_monstros():
        while True:
            proximo_id = _avancar_indice_para_proximo_vivo(raid)
            if not proximo_id:
                return
            if proximo_id in raid.get("jogadores", {}):
                return
            mob = raid.get("monstros", {}).get(str(proximo_id))

            if not mob:
                continue

            if int(mob.get("hp", 0) or 0) <= 0:
                raid.get("monstros", {}).pop(str(proximo_id), None)
                _remover_morto_da_ordem(raid, str(proximo_id))
                continue

            herois_vivos = [h for h in raid["jogadores"].values() if int(h.get("hp", 0) or 0) > 0]
            if not herois_vivos:
                return

            especial = False
            if mob.get("is_boss"):
                mob["turnos_agidos"] = int(mob.get("turnos_agidos", 0)) + 1
                especial = mob.pop("preparando", False)
                if not especial and mob["turnos_agidos"] % TURNOS_ATE_O_AVISO == 0:
                    mob["preparando"] = True
                    log_turno.append({
                        "autor_id": mob["id"], "autor_nome": mob["nome"], "texto": f"⚠️ está preparando {mob['golpe_especial']}! Defendam-se!",
                        "is_inimigo": True, "tipo": "chefe_aviso", "golpe_nome": mob["golpe_especial"], "is_attack_event": False,
                    })
                    continue
            atk_mob = int(mob.get("attack", 10) or 10)
            atk_mob = necro_hab.atacante_amaldicoado({"attack": atk_mob}, None, mob)["attack"]
            for vitima in herois_vivos if especial else [random.choice(herois_vivos)]:
                bruto = atk_mob * random.uniform(0.90, 1.15)
                minimo = max(1, int(int(vitima.get("max_hp", 1) or 1) * mob.get("golpe_minimo", 0)))
                sem_bencao, dano_mob = (max(minimo, int(bruto - defesa * 0.55)) for defesa in (int(vitima.get("defense", 0) or 0), raid_apoio.defesa_abencoada(vitima)))
                defendeu = especial and vitima.pop("defendendo", False)
                if especial:
                    cheio = int(dano_mob * FORCA_DO_ESPECIAL)
                    fator = FORCA_DO_ESPECIAL * (DANO_DE_QUEM_DEFENDE if defendeu else 1)
                    sem_bencao, dano_mob = (max(1, int(d * fator)) for d in (sem_bencao, dano_mob))
                    raid_apoio.creditar(raid, vitima["id"], "protecao", cheio - dano_mob)
                dano_mob, segurado, devolvido = raid_apoio.defender(raid, vitima, mob, dano_mob, sem_bencao)
                dono_dos_ossos = vitima["id"] if (vitima.get("necro") or {}).get("escudo") else (vitima.get("escudo_ossos") or {}).get("dono", vitima["id"])
                dano_mob, absorvido = necro_hab.absorver_dano(dano_mob, vitima.get("necro"), _sala_necro(raid), vitima["id"])
                raid_apoio.creditar(raid, dono_dos_ossos, "protecao", absorvido)
                # 🦴 O esqueleto da frente apara metade do golpe.
                estado_vitima = (raid.get("legioes", {}) or {}).get(str(vitima.get("id")))
                log_aparo = None
                if dano_mob > 0 and estado_vitima and estado_vitima.get("lista"):
                    max_frente = int(estado_vitima["lista"][0].get("max", 1) or 1)
                    dano_mob, aparado, caiu, resta = legiao_necromante.aparar_golpe(estado_vitima["lista"], dano_mob)
                    estado_vitima["esqueletos"] = len(estado_vitima["lista"])
                    _salvar_legiao_raid(estado_vitima, vitima)
                    texto_aparo = (f"💀 Um esqueleto aparou {aparado} de dano e se desfez. Legião: {len(estado_vitima['lista'])}."
                                   if caiu else f"🦴 Um esqueleto aparou {aparado} de dano ({resta} de vida restante).")
                    log_aparo = {"autor_id": vitima["id"], "autor_nome": vitima["nome"], "texto": texto_aparo, "is_inimigo": False,
                                 "acao": "legiao", "tipo": "invocacao", "legiao": "aparar", "aparado": aparado, "caiu": caiu,
                                 "hp_frente": resta, "max_frente": max_frente, "esqueletos": len(estado_vitima["lista"]), "dano": 0, "is_attack_event": False}
                vitima["hp"] = max(0, int(vitima.get("hp", 0) or 0) - dano_mob)

                texto_golpe = f"atacou {vitima['nome']} e causou {dano_mob} de dano!"
                if especial:
                    texto_golpe = f"💥 {mob['golpe_especial']} causou {dano_mob} de dano em {vitima['nome']}{', que se defendeu' if defendeu else ''}!"
                if segurado:
                    texto_golpe += f" (🛡️ segurou {segurado})"
                log_turno.append({"autor_id": mob["id"], "autor_nome": mob["nome"], "texto": texto_golpe, "is_inimigo": True, "alvo_id": vitima["id"], "novo_hp": vitima["hp"], "dano": dano_mob, "acao": "ataque_inimigo", "is_attack_event": True, **({"golpe_nome": mob["golpe_especial"]} if especial and vitima is herois_vivos[0] else {})})
                if devolvido:
                    log_turno.append({"autor_id": vitima["id"], "autor_nome": vitima["nome"], "texto": f"🔁 Devolveu {devolvido} de dano.", "is_inimigo": False,
                                      "alvo_id": mob["id"], "novo_hp": mob["hp"], "dano": devolvido, "is_attack_event": False})
                if absorvido:
                    log_turno.append({"autor_id": vitima["id"], "autor_nome": vitima["nome"], "texto": f"🦴 A Armadura de Ossos absorveu {absorvido} de dano.",
                                      "is_inimigo": False, "tipo": "necro_efeito", "necro": "absorveu", "absorvido": absorvido, "dano": 0, "is_attack_event": False})
                if log_aparo:
                    log_turno.append(log_aparo)

                if vitima["hp"] <= 0:
                    log_turno.append({"autor_id": vitima["id"], "autor_nome": vitima["nome"], "texto": "caiu em combate!", "is_inimigo": False})
                    if estado_vitima and estado_vitima.get("lista"):
                        perdidos = legiao_necromante.perder_metade(estado_vitima["lista"])
                        estado_vitima["esqueletos"] = len(estado_vitima["lista"])
                        _salvar_legiao_raid(estado_vitima, vitima)
                        if perdidos:
                            log_turno.append({"autor_id": vitima["id"], "autor_nome": vitima["nome"], "texto": f"💀 Na queda, {perdidos} esqueleto(s) se desfizeram. Legião: {len(estado_vitima['lista'])}.", "is_inimigo": False, "acao": "legiao", "tipo": "invocacao", "legiao": "perda", "esqueletos": len(estado_vitima["lista"]), "dano": 0})
                    _remover_morto_da_ordem(raid, vitima["id"])
                    raid_apoio.ao_cair(raid, vitima["id"])
                    # Sem a vez do dono para contar os turnos, a maldição dele acaba na queda.
                    for m in raid["monstros"].values():
                        if str((m.get("maldicao_necro") or {}).get("dono")) == str(vitima["id"]):
                            m.pop("maldicao_necro")

    rodar_turno_monstros()

    herois_de_pe = [h for h in raid["jogadores"].values() if int(h.get("hp", 0) or 0) > 0]
    if not herois_de_pe:
        return {"log": log_turno + [{"autor_id": "Sistema", "autor_nome": "💀", "texto": "O SEU GRUPO FOI ANIQUILADO!", "is_inimigo": True}], "raid_encerrada": True, "resultado": "derrota", "atacante_id": jogador_id, "novo_mp": jogador.get("mp")}

    log_turno.extend(_gastar_turno_dos_efeitos(raid, raid["ordem_turnos"][int(raid.get("turno_index", 0) or 0)]))

    return {
        "log": log_turno,
        "raid_encerrada": False,
        "chefe_preparando": _golpe_preparado(raid),
        "mana_livre": [hid for hid, h in raid["jogadores"].items() if raid_apoio.postura(h).get("mana_livre")],
        "proximo_turno_id": raid.get("ordem_turnos", [None])[int(raid.get("turno_index", 0) or 0)],
        "atacante_id": jogador_id,
        "novo_mp": jogador.get("mp"),
        "cooldowns": raid.get("cooldowns_raid", {}).get(jogador_id, {})
    }
