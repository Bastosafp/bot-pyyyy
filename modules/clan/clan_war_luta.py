"""Luta da Guerra de Clãs: as regras do duelo do Coliseu para 5 contra 5, com relógio de turno, hora marcada e encerramento.

A batalha vive em guerra["frentes"][n]["batalha"]. Cada ação soma 1 em "versao", e só grava quem leu a versão atual.
"""
import copy
import logging
import threading
from datetime import timedelta

from bson import ObjectId

from modules.clan import clan_war_battle_engine as motor
from modules.clan import clan_war_manager as guerras
from modules.clan.clan_war_registry import GUERRA_STATUS_AGENDADA, GUERRA_STATUS_CANCELADA, GUERRA_STATUS_EM_ANDAMENTO, GUERRA_STATUS_FINALIZADA
from modules.combat import duelo, raid_apoio

logger = logging.getLogger(__name__)
PRAZO_DO_TURNO = 30
PRAZO_NO_AUTOMATICO = 3
SEGUNDOS_POR_GOLPE = 1.2  # tempo da animação, que não conta como tempo de quem joga
FALTAS_ATE_O_AUTOMATICO = 2
ULTIMA_RODADA = 30  # depois dela vale o desempate: dois curandeiros poderiam lutar para sempre
TOLERANCIA_DA_HORA_MARCADA = timedelta(minutes=15)
LINHAS_NA_TELA = 12
# O main.py liga aqui o aviso aos jogadores conectados: avisar(ids, pacote).
avisar = None


# ---------- a luta, sem banco ----------
def _lutadores(batalha: dict, fichas: dict) -> dict:
    """Os combatentes no formato do duelo. Bênçãos e feitiços são os mesmos da batalha, não cópias."""
    lutadores = {}
    for c in batalha["combatentes"]:
        sid = str(c["user_id"])
        ficha = fichas.get(sid) or {}
        lutadores[sid] = {
            "sid": sid, "c": c, "stats": c["stats"], "hp": int(c["hp_atual"]), "mp": int(c["mp_atual"]),
            "db": {**ficha, "character_name": c["nome"], "class": ficha.get("class") or c["classe"], "cooldowns": dict(c.get("cooldowns") or {})},
            "bencaos": c.setdefault("bencaos", {}), "necro": c.setdefault("necro", {}),
            **{k: True for k in ("atordoado", "firme") if c.get(k)},
        }
    for lutador in lutadores.values():
        maldicao = lutador["necro"].get("maldicao") or {}
        if maldicao.get("alvo") in lutadores:
            lutadores[maldicao["alvo"]]["maldito"] = maldicao
    return lutadores


def _vivos(lutadores: dict, lado: str) -> list[dict]:
    return [l for l in lutadores.values() if l["c"]["lado"] == lado and l["hp"] > 0]


def _inimigos(lutadores: dict, lutador: dict) -> list[dict]:
    return _vivos(lutadores, "b" if lutador["c"]["lado"] == "a" else "a")


def _mais_fraco(lutadores: dict, lutador: dict) -> dict | None:
    return min(_inimigos(lutadores, lutador), key=lambda l: l["hp"], default=None)


def _derrubar_caidos(lutadores: dict, agora) -> list[dict]:
    log = []
    for lutador in lutadores.values():
        if lutador["hp"] > 0 or not lutador["c"].get("vivo", True):
            continue
        lutador["c"].update(vivo=False, derrotado_em=agora)
        # quem cai leva junto as bênçãos que deu e os feitiços que lançou
        raid_apoio.ao_cair({"jogadores": {s: {"bencaos": l["bencaos"]} for s, l in lutadores.items()}}, lutador["sid"])
        if lutador["necro"].get("maldicao"):
            lutador["necro"]["maldicao"]["turnos"] = 0
        lutador["necro"].clear()
        log.append(duelo._linha(lutador["sid"], f"💀 {lutador['c']['nome']} caiu!", {lutador["sid"]: 0}, titulo="Derrota", caiu=lutador["sid"]))
    return log


def _fechar_vez(lutadores: dict, lutador: dict, agora) -> list[dict]:
    alvo = lutadores.get((lutador["necro"].get("praga") or {}).get("alvo"))
    if alvo and alvo["hp"] <= 0:
        lutador["necro"].pop("praga", None)
    log = duelo._fechar_vez(lutador, alvo or lutador)
    for linha in log:
        linha["alvo_sid"] = alvo["sid"] if alvo else None
    return log + _derrubar_caidos(lutadores, agora)


def _proximo_vivo(batalha: dict, lutadores: dict) -> dict:
    ordem, atual = batalha["ordem_turnos"], int(batalha.get("turno_indice", 0) or 0)
    for passo in range(1, len(ordem) + 1):
        indice = (atual + passo) % len(ordem)
        lutador = lutadores[str(ordem[indice]["user_id"])]
        if lutador["hp"] > 0:
            if indice <= atual:
                batalha["rodada"] = int(batalha.get("rodada", 1) or 1) + 1
            batalha.update(turno_indice=indice, turno_user_id=ObjectId(lutador["sid"]))
            return lutador
    raise ValueError("batalha sem ninguém vivo")


def _finalizar(batalha: dict, vencedor, agora) -> None:
    batalha.update(estado=motor.BATALHA_STATUS_FINALIZADA, finalizada_em=agora, vencedor_clan_id=vencedor, turno_user_id=None, turno_indice=-1, prazo_turno=None)


def _passar_vez(batalha: dict, lutadores: dict, jogou: dict, agora) -> list[dict]:
    """Fecha a vez de quem jogou e para no próximo que pode agir, ou com a batalha vencida."""
    log = _derrubar_caidos(lutadores, agora)
    while True:
        log += _fechar_vez(lutadores, jogou, agora) if jogou["hp"] > 0 else []
        for lado in ("a", "b"):
            if not _vivos(lutadores, lado):
                vencedor = next(l["c"]["clan_id"] for l in lutadores.values() if l["c"]["lado"] != lado)
                _finalizar(batalha, vencedor, agora)
                return log
        proximo = _proximo_vivo(batalha, lutadores)
        log += duelo.comecar_vez(proximo, _vivos(lutadores, proximo["c"]["lado"]))
        if not proximo.pop("atordoado", False):
            return log
        proximo["firme"] = True
        log.append(duelo._linha(proximo["sid"], "💫 Atordoado: perdeu a vez.", {}, titulo="Atordoado", atordoado=proximo["sid"]))
        jogou = proximo


def dar_prazo(batalha: dict, agora, golpes: int = 0) -> None:
    dono = next((c for c in batalha["combatentes"] if c["user_id"] == batalha.get("turno_user_id")), None)
    if dono:
        batalha["prazo_turno"] = agora + timedelta(seconds=(PRAZO_NO_AUTOMATICO if dono.get("ausente") else PRAZO_DO_TURNO) + golpes * SEGUNDOS_POR_GOLPE)


def jogar(batalha: dict, fichas: dict, user_id: str, acao: str, alvo_id: str | None, skill_id: str | None, agora) -> tuple[dict | None, str | None]:
    """Uma ação de quem tem a vez. Altera a batalha e devolve (evento, erro); com erro, nada deve ser gravado."""
    lutadores = _lutadores(batalha, fichas)
    ator = lutadores[user_id]
    alvo = lutadores.get(str(alvo_id or "")) or _mais_fraco(lutadores, ator)
    if alvo["c"]["lado"] == ator["c"]["lado"]:
        return None, "Você não pode atacar um aliado."
    if alvo["hp"] <= 0:
        return None, "Este alvo já foi derrotado."
    rodada = int(batalha.get("rodada", 1) or 1)
    linhas = duelo.agir(ator, alvo, acao, skill_id, _vivos(lutadores, ator["c"]["lado"]))
    if linhas and linhas[-1]["tipo_skill"] == "erro":
        return None, linhas[-1]["texto"]
    for linha in linhas:
        linha["alvo_sid"] = alvo["sid"] if linha["autor_sid"] == ator["sid"] else ator["sid"]
    linhas += _passar_vez(batalha, lutadores, ator, agora)
    for lutador in lutadores.values():
        lutador["c"].update(hp_atual=max(0, lutador["hp"]), mp_atual=lutador["mp"], cooldowns=lutador["db"]["cooldowns"],
                            necro=lutador["necro"], atordoado=bool(lutador.get("atordoado")), firme=bool(lutador.get("firme")))
        lutador["c"]["dano_causado"] = int(lutador["c"].get("dano_causado", 0) or 0) + sum(l["dano"] for l in linhas if l["autor_sid"] == lutador["sid"])
    if batalha["rodada"] > ULTIMA_RODADA and batalha["estado"] == motor.BATALHA_STATUS_PREPARADA:
        lado = quem_esta_melhor([batalha]) or ator["c"]["lado"]
        _finalizar(batalha, next(c["clan_id"] for c in batalha["combatentes"] if c["lado"] == lado), agora)
        linhas.append(duelo._linha(ator["sid"], "⌛ Acabaram as rodadas: vence quem está melhor.", {}, titulo="Fim"))
    evento = {"acao_id": str(ObjectId()), "tipo": "turno", "rodada": rodada, "atacante_id": ator["sid"], "alvo_id": alvo["sid"], "linhas": linhas, "criado_em": agora}
    batalha["log"] = [*(batalha.get("log") or []), evento][-LINHAS_NA_TELA:]
    batalha["versao"] = int(batalha.get("versao", 0) or 0) + 1
    batalha["iniciada_em"] = batalha.get("iniciada_em") or agora
    dar_prazo(batalha, agora, sum(bool(l["is_attack_event"]) for l in linhas))
    return evento, None


def quem_esta_melhor(batalhas: list[dict]) -> str | None:
    """Desempate oficial: sobreviventes, parte da vida que restou e dano causado. None se tudo for igual."""
    def placar(lado):
        time = [c for b in batalhas for c in (b or {}).get("combatentes") or [] if c["lado"] == lado]
        vida = sum(int(c["hp_atual"]) for c in time) / max(1, sum(int(c["stats"]["max_hp"]) for c in time))
        return sum(int(c["hp_atual"]) > 0 for c in time), round(vida, 4), sum(int(c.get("dano_causado", 0) or 0) for c in time)

    a, b = placar("a"), placar("b")
    return None if a == b else "a" if a > b else "b"


def para_tela(batalha: dict, agora) -> dict:
    """Só o que a tela usa: sem a ficha de atributos do rival."""
    prazo = batalha.get("prazo_turno")
    if prazo is not None and prazo.tzinfo is None:
        prazo = prazo.replace(tzinfo=agora.tzinfo)
    return {
        "estado": batalha.get("estado"), "versao": int(batalha.get("versao", 0) or 0), "rodada": int(batalha.get("rodada", 1) or 1),
        "turno_user_id": str(batalha.get("turno_user_id") or ""), "vencedor_clan_id": str(batalha.get("vencedor_clan_id") or ""),
        "segundos": max(0, round((prazo - agora).total_seconds(), 1)) if prazo else None,
        "ordem_turnos": [{**o, "user_id": str(o["user_id"]), "clan_id": str(o["clan_id"])} for o in batalha.get("ordem_turnos") or []],
        "combatentes": [{
            "user_id": str(c["user_id"]), "clan_id": str(c["clan_id"]), "stats": {"max_hp": c["stats"]["max_hp"], "max_mana": c["stats"]["max_mana"]},
            **{k: c.get(k) for k in ("lado", "nome", "nivel", "classe", "skin", "equip", "hp_atual", "mp_atual", "vivo")},
            "ausente": bool(c.get("ausente")), "atordoado": bool(c.get("atordoado")), "cooldowns": c.get("cooldowns") or {}, "efeitos": sorted(c.get("bencaos") or {}),
        } for c in batalha.get("combatentes") or []],
        "log": [{k: v for k, v in e.items() if k != "criado_em"} for e in batalha.get("log") or [] if e.get("tipo") == "turno"],
    }


# ---------- com o banco ----------
def _batalha_de(user_id, terminada: bool = False) -> tuple[dict, dict] | tuple[None, None]:
    oid = motor._object_id(user_id)
    guerra = oid and motor.clan_wars_collection.find_one(
        {"status": {"$in": [GUERRA_STATUS_EM_ANDAMENTO, *([GUERRA_STATUS_FINALIZADA] if terminada else [])]}, "frentes.batalha.combatentes.user_id": oid}, sort=[("_id", -1)])
    for frente in (guerra or {}).get("frentes") or []:
        if motor._localizar_combatente(frente.get("batalha") or {}, oid):
            return guerra, frente
    return None, None


def anunciar(numero_frente, batalha: dict, agora) -> None:
    if avisar:
        avisar([str(c["user_id"]) for c in batalha["combatentes"]], {"frente": numero_frente, "batalha": para_tela(batalha, agora)})


def _gravar(guerra: dict, frente: dict, batalha: dict, versao_lida, agora) -> bool:
    acabou = batalha["estado"] == motor.BATALHA_STATUS_FINALIZADA
    filtro = {"numero": frente["numero"], "batalha.estado": motor.BATALHA_STATUS_PREPARADA, "batalha.versao": versao_lida}
    campos = motor._montar_campos_persistencia_batalha(batalha=batalha, agora=agora, batalha_finalizada=acabou, vencedor_clan_id=batalha.get("vencedor_clan_id"))
    if motor.clan_wars_collection.update_one({"_id": guerra["_id"], "status": GUERRA_STATUS_EM_ANDAMENTO, "frentes": {"$elemMatch": filtro}}, {"$set": campos}).modified_count != 1:
        return False
    if acabou:
        motor._aplicar_desgaste_batalha_clan(batalha)
        motor._consolidar_guerra_apos_finalizar_frente(guerra["_id"])
    anunciar(frente["numero"], batalha, agora)
    return True


def _agir(guerra: dict, frente: dict, user_id: str, acao: str, alvo_id, skill_id, automatico: bool) -> dict:
    batalha, agora = copy.deepcopy(frente["batalha"]), motor._agora()
    eu = motor._localizar_combatente(batalha, user_id)
    if batalha.get("estado") != motor.BATALHA_STATUS_PREPARADA:
        return {"success": False, "error": "Esta batalha já terminou."}
    if str(batalha.get("turno_user_id")) != str(user_id):
        return {"success": False, "error": "Não é o seu turno."}
    if automatico:
        eu["faltas"] = int(eu.get("faltas", 0) or 0) + 1
        eu["ausente"] = bool(eu.get("ausente")) or eu["faltas"] >= FALTAS_ATE_O_AUTOMATICO
    else:
        eu.update(faltas=0, ausente=False, agiu=True)
    ids = [motor._object_id(i) for i in (user_id, alvo_id) if motor._object_id(i)]
    fichas = {str(f["_id"]): f for f in motor.users_collection.find({"_id": {"$in": ids}})}
    evento, erro = jogar(batalha, fichas, str(user_id), acao, alvo_id, skill_id, agora)
    if erro:
        return {"success": False, "error": erro}
    if not _gravar(guerra, frente, batalha, frente["batalha"].get("versao"), agora):
        return {"success": False, "error": "A batalha mudou antes da sua ação. Tente de novo.", "recarregar": True}
    return {"success": True, "acao_id": evento["acao_id"], "frente": frente["numero"], "batalha": para_tela(batalha, agora)}


def agir(user_id, alvo_id, skill_id=None) -> dict:
    guerra, frente = _batalha_de(user_id)
    if not frente:
        return {"success": False, "error": "Nenhuma batalha ativa foi encontrada para você."}
    return _agir(guerra, frente, str(user_id), "magia" if skill_id else "atacar", alvo_id, str(skill_id or "") or None, False)


def ligar_automatico(user_id, ligado: bool) -> dict:
    """O jogador escolhe lutar sozinho ou volta a comandar."""
    guerra, frente = _batalha_de(user_id)
    if not frente or frente["batalha"].get("estado") != motor.BATALHA_STATUS_PREPARADA:
        return {"success": False, "error": "Nenhuma batalha ativa foi encontrada para você."}
    batalha, agora = copy.deepcopy(frente["batalha"]), motor._agora()
    motor._localizar_combatente(batalha, user_id).update(ausente=bool(ligado), faltas=0, **({} if ligado else {"agiu": True}))
    batalha["versao"] = int(batalha.get("versao", 0) or 0) + 1
    if str(batalha.get("turno_user_id")) == str(user_id):
        dar_prazo(batalha, agora)
    if not _gravar(guerra, frente, batalha, frente["batalha"].get("versao"), agora):
        return {"success": False, "error": "A batalha mudou. Tente de novo.", "recarregar": True}
    return {"success": True, "frente": frente["numero"], "batalha": para_tela(batalha, agora)}


def estado_da_batalha(user_id) -> dict:
    guerra, frente = _batalha_de(user_id, terminada=True)  # quem reabre a tela ainda vê o resultado
    if not frente:
        return {"success": False, "error": "Nenhuma batalha ativa foi encontrada para você."}
    return {"success": True, "frente": frente["numero"], "batalha": para_tela(frente["batalha"], motor._agora())}


# ---------- relógio ----------
def _com_fuso(momento, agora):
    return momento.replace(tzinfo=agora.tzinfo) if momento is not None and momento.tzinfo is None else momento


def atacar_por_quem_demorou(agora=None) -> int:
    """Quem passou do tempo ataca sozinho. Devolve quantas ações fez."""
    agora, feitos = agora or motor._agora(), 0
    vencida = {"$elemMatch": {"batalha.estado": motor.BATALHA_STATUS_PREPARADA, "$or": [{"batalha.prazo_turno": {"$lte": agora}}, {"batalha.prazo_turno": None}]}}
    for guerra in motor.clan_wars_collection.find({"status": GUERRA_STATUS_EM_ANDAMENTO, "frentes": vencida}):
        for frente in guerra["frentes"]:
            batalha = frente.get("batalha") or {}
            if batalha.get("estado") != motor.BATALHA_STATUS_PREPARADA:
                continue
            prazo = _com_fuso(batalha.get("prazo_turno"), agora)
            if prazo is not None and prazo > agora:
                continue
            try:
                feitos += bool(_agir(guerra, frente, str(batalha["turno_user_id"]), "atacar", None, None, True)["success"])
            except Exception:
                logger.exception("guerra de clãs: falha no ataque automático")
    return feitos


def _presentes(frente: dict, lado: str) -> set:
    lobby = frente.get("lobby") or {}
    vieram = {str(i) for chave in ("presentes_ids", "prontos_ids") for i in lobby.get(chave) or []}
    return vieram & {str(j.get("user_id")) for j in (frente.get(f"clan_{lado}") or {}).get("jogadores") or []}


def _encerrar_frente(guerra: dict, frente: dict, agora) -> None:
    """Sem tempo para mais: vale o desempate da luta ou, se ela não houve, quem compareceu."""
    batalha = copy.deepcopy(frente.get("batalha") or {})
    a, b = len(_presentes(frente, "a")), len(_presentes(frente, "b"))
    lado = quem_esta_melhor([batalha]) if batalha.get("combatentes") else "a" if a > b else "b" if b > a else None
    vencedor = motor._object_id(frente[f"clan_{lado}"]["clan_id"]) if lado else None
    campos = {"frentes.$.status": GUERRA_STATUS_FINALIZADA, "frentes.$.resultado": {
        "vencedor_clan_id": vencedor, "sem_vencedor": vencedor is None, "finalizada_em": agora, "motivo": "tempo" if batalha.get("combatentes") else "comparecimento"}}
    if batalha.get("combatentes"):
        _finalizar(batalha, vencedor, agora)
        batalha["versao"] = int(batalha.get("versao", 0) or 0) + 1
        campos["frentes.$.batalha"] = batalha
    filtro = {"_id": guerra["_id"], "frentes": {"$elemMatch": {"numero": frente["numero"], "status": {"$ne": GUERRA_STATUS_FINALIZADA}}}}
    if motor.clan_wars_collection.update_one(filtro, {"$set": campos}).modified_count and batalha.get("combatentes"):
        motor._aplicar_desgaste_batalha_clan(batalha)


def encerrar_guerra(guerra: dict, agora) -> None:
    for frente in guerra.get("frentes") or []:
        if frente.get("status") != GUERRA_STATUS_FINALIZADA:
            _encerrar_frente(guerra, frente, agora)
    atual = motor.clan_wars_collection.find_one({"_id": guerra["_id"]})
    if any((f.get("resultado") or {}).get("vencedor_clan_id") for f in atual["frentes"]):
        guerras.consolidar_resultado_guerra(guerra["_id"])
        return
    mensagem = "Nenhum dos clãs compareceu: a guerra foi cancelada, sem prêmios."
    motor.clan_wars_collection.update_one({"_id": guerra["_id"]}, {
        "$set": {"status": GUERRA_STATUS_CANCELADA, "atualizado_em": agora},
        "$push": {"historico": {"tipo": "guerra_cancelada", "mensagem": mensagem, "autor": "sistema", "criado_em": agora}}})


def _abrir_na_hora_marcada(guerra: dict, frente: dict, passou: timedelta, agora) -> None:
    """Basta um de cada clã: quem faltou luta no automático. Se só um clã veio, ele vence depois da tolerância."""
    if frente.get("status") == GUERRA_STATUS_FINALIZADA or (frente.get("batalha") or {}).get("estado"):
        return
    if _presentes(frente, "a") and _presentes(frente, "b"):
        motor.clan_wars_collection.update_one(
            {"_id": guerra["_id"], "frentes.numero": frente["numero"]},
            {"$set": {"frentes.$.lobby.estado": "pronta_para_combate", "frentes.$.lobby.hora_marcada": True, "frentes.$.lobby.preparada_em": agora}})
        resultado = motor.garantir_batalha_inicial(guerra["_id"], frente["numero"])
        if not resultado.get("success"):
            logger.warning("guerra de clãs: a frente não abriu na hora marcada: %s", resultado.get("error"))
    elif passou >= TOLERANCIA_DA_HORA_MARCADA and (_presentes(frente, "a") or _presentes(frente, "b")):
        _encerrar_frente(guerra, frente, agora)
        guerras.consolidar_resultado_guerra(guerra["_id"])


def cuidar_da_semana(calendario=None) -> None:
    """Escala e pareia na sexta, abre as frentes na hora marcada e encerra no fim. Pode rodar quantas vezes for preciso."""
    calendario, agora = calendario or guerras.obter_estado_calendario(), motor._agora()
    semana, fase = calendario["semana_id"], calendario["fase"]
    if fase == GUERRA_STATUS_AGENDADA:
        guerras.escalar_quem_esqueceu(semana, calendario)
        guerras.executar_pareamento_semana(semana)
    guerras.sincronizar_status_guerras_semana(calendario)
    abertas = {"tipo_documento": guerras.WAR_DOC_GUERRA, "status": {"$nin": [GUERRA_STATUS_FINALIZADA, GUERRA_STATUS_CANCELADA]}}
    for guerra in motor.clan_wars_collection.find(abertas):
        if guerra.get("semana_id") != semana or fase == GUERRA_STATUS_FINALIZADA:
            encerrar_guerra(guerra, agora)
        elif fase == GUERRA_STATUS_EM_ANDAMENTO and calendario["agora"] >= calendario["batalha_marcada"]:
            for frente in guerra["frentes"]:
                _abrir_na_hora_marcada(guerra, frente, calendario["agora"] - calendario["batalha_marcada"], agora)


def relogio(parar: threading.Event | None = None) -> None:
    """Segundo plano: turnos a cada 1 s, semana a cada 30 s."""
    parar, voltas = parar or threading.Event(), 0
    while not parar.wait(1):
        try:
            atacar_por_quem_demorou()
            if voltas % 30 == 0:
                cuidar_da_semana()
        except Exception:
            logger.exception("guerra de clãs: falha no relógio")
        voltas += 1
