"""Torre: 100 andares, sozinho ou em grupo, com todos os monstros comuns do jogo.

Cada modo tem a própria ficha em player["torre"][modo]: recorde, prêmios da semana, o que ficou para trás
numa queda e a subida atual ("corrida"). O monstro do andar é criado fora do mapa, em REGIAO_TORRE, e a luta
é a mesma da caça (stats.py), que chama golpe/aparar/concluir daqui. Cada chefe (andar 10, 20...) é ponto salvo.
"""
from __future__ import annotations

import copy
import random
import uuid
from datetime import datetime, timedelta, timezone

from bson import ObjectId

REGIAO_TORRE = "_torre"
PREFIXO_SPAWN = "torre_"
MODOS = ("solo", "grupo")
ANDARES, BLOCO, NIVEL_MINIMO = 100, 10, 5
VIDA_DO_CHEFE, ATAQUE_DO_CHEFE, FORCA_DO_GRUPO = 2, 1.3, 1.15
GOLPE_MINIMO = 0.05       # parte da vida máxima do herói que todo golpe certeiro tira
ESPECIAL_A_CADA, FORCA_DO_ESPECIAL = 4, 1.5
DESCANSO = 0.25
XP_PRIMEIRA, OURO_PRIMEIRA, XP_SEMANA, OURO_SEMANA = 20, 10, 5, 2
TITULOS = {50: "Veterano da Torre", 100: "Conquistador da Torre"}
NIVEIS_DE_EVOLUCAO = (25, 40, 60, 80, 100)
REGIOES = (
    "capital_eldora", "pradaria_inicial", "floresta_sombria", "pedreira_granito", "campos_linho", "pico_grifo",
    "mina_ferro", "forja_abandonada", "pantano_maldito", "picos_gelados", "deserto_ancestral",
)
PASTAS = {"capital_eldora": "capital", "pradaria_inicial": "pradaria", "floresta_sombria": "floresta", "pedreira_granito": "pedreira"}
BASE_ARTE = "https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/mob/combate/"

BONUS = {
    "ataque": {"nome": "Fúria", "icone": "⚔️", "texto": "+15% de ataque físico e mágico", "valor": 0.15},
    "reducao": {"nome": "Pele Dura", "icone": "🛡️", "texto": "15% a menos de dano recebido", "valor": 0.15},
    "critico": {"nome": "Olho Certeiro", "icone": "🎯", "texto": "+10% de chance de crítico", "valor": 10},
    "roubo": {"nome": "Sede de Batalha", "icone": "🩸", "texto": "8% do dano causado vira vida", "valor": 0.08},
    "folego": {"nome": "Fôlego", "icone": "💨", "texto": "+5% de vida e mana a cada andar", "valor": 0.05},
    "escudo": {"nome": "Barreira", "icone": "🔷", "texto": "Escudo de 10% da vida em cada andar", "valor": 0.10},
}


# ---------- contas ----------
def semana_atual(agora: datetime | None = None) -> str:
    """Vira toda segunda-feira, à meia-noite de São Paulo."""
    ano, semana, _ = (agora or datetime.now(timezone.utc)).astimezone(timezone(timedelta(hours=-3))).isocalendar()
    return f"{ano}-S{semana:02d}"


def eh_chefe(andar: int) -> bool:
    return andar % BLOCO == 0


def eh_spawn_da_torre(spawn_id) -> bool:
    return str(spawn_id or "").startswith(PREFIXO_SPAWN)


def forca_do_andar(andar: int, herois: int = 0) -> dict:
    """herois=0 é a Torre sozinho; no grupo a vida cresce por herói."""
    # A vida cresce mais no alto (1 + andar/40): medido com as 10 classes equipadas, para a luta durar perto de 5 a 8 turnos.
    vida, ataque, defesa = (30 + 10 * andar) * (1 + andar / 40), 5 + 0.8 * andar, 0.5 * andar
    if eh_chefe(andar):
        vida, ataque = vida * VIDA_DO_CHEFE, ataque * ATAQUE_DO_CHEFE
    if herois:
        vida, ataque = vida * herois * FORCA_DO_GRUPO, ataque * FORCA_DO_GRUPO
    return {"hp": round(vida), "attack": round(ataque), "defense": round(defesa)}


def monstro_do_andar(andar: int, semana: str | None = None) -> dict:
    """Os monstros do bloco têm o nível dele e trocam toda semana; o chefe é o mais forte da faixa."""
    from modules.game_data.monsters import MONSTERS_DATA

    bloco = (andar - 1) // BLOCO
    primeiro, ultimo = bloco * BLOCO + 1, (bloco + 1) * BLOCO

    def faixa(m):
        baixo = int(m.get("min_level") or 1)
        return baixo, max(baixo, int(m.get("max_level") or baixo))

    def distancia(m):
        baixo, alto = faixa(m)
        return max(0, baixo - ultimo, primeiro - alto)

    todos = [{**m, "regiao": r} for r in REGIOES for m in MONSTERS_DATA.get(r, [])]
    perto = sorted(distancia(m) for m in todos)[min(5, len(todos) - 1)]
    lista = sorted((m for m in todos if distancia(m) <= perto), key=lambda m: (faixa(m), m["id"]))
    if eh_chefe(andar):
        return lista[-1]
    comuns = lista[:-1]
    random.Random(f"{semana or semana_atual()}:{bloco}").shuffle(comuns)
    escolhidos = sorted((comuns * BLOCO)[:BLOCO - 1], key=lambda m: (faixa(m), m["id"]))
    return escolhidos[(andar - 1) % BLOCO]


def _imagem(monstro: dict) -> str:
    return f"{BASE_ARTE}{PASTAS.get(monstro['regiao'], monstro['regiao'])}/{monstro['id']}.png"


# ---------- ficha ----------
def ficha(player: dict, modo: str) -> dict:
    salva = copy.deepcopy(((player.get("torre") or {}).get(modo)) or {})
    f = {"recorde": 0, "semana": {"id": "", "andares": []}, "deixado": None, "itens_guardados": [], "corrida": None, **salva}
    if f["semana"].get("id") != semana_atual():
        f["semana"] = {"id": semana_atual(), "andares": []}
    return f


def _ponto(f: dict) -> int:
    return int(f["recorde"]) // BLOCO * BLOCO


def _guardar(player: dict, modo: str, f: dict) -> None:
    player["torre"] = {**(player.get("torre") or {}), modo: f}


def _sortear_opcoes(corrida: dict) -> list[str]:
    livres = [b for b in BONUS if b not in corrida["bencaos"]]
    return random.sample(livres, min(3, len(livres)))


def _entregar(player: dict, f: dict, xp: int, ouro: int) -> dict:
    """Põe XP, ouro e itens guardados no personagem. Quem chama confere a subida de nível."""
    from modules.game_data.items import get_item_info
    from modules.player.inventory import try_add_item_to_inventory

    player["xp"] = int(player.get("xp", 0) or 0) + xp
    player["gold"] = int(player.get("gold", 0) or 0) + ouro
    entregues, ficaram = [], []
    for item in f["itens_guardados"]:
        if try_add_item_to_inventory(player, item, 1):
            entregues.append((get_item_info(item) or {}).get("display_name") or item.replace("_", " ").title())
        else:
            ficaram.append(item)
    f["itens_guardados"] = ficaram  # mochila cheia: o item espera na Torre
    return {"xp": xp, "gold": ouro, "itens": entregues}


def _cair(player: dict, f: dict) -> dict:
    """Metade do baú vai para o herói; a outra metade fica no andar da queda."""
    corrida, antes = f["corrida"], f["deixado"] or {"xp": 0, "gold": 0, "andar": 0}
    bau = corrida["bau"]
    levou = {k: bau[k] // 2 for k in ("xp", "gold")}
    ficou = {k: antes[k] + bau[k] - levou[k] for k in ("xp", "gold")}
    f["deixado"] = {**ficou, "andar": max(antes["andar"], corrida["andar"])} if any(ficou.values()) else None
    f["corrida"] = None
    return _entregar(player, f, levou["xp"], levou["gold"])


def concluir(player: dict, mob: dict, venceu: bool, vida: float = 0, mana: float = 0) -> dict | None:
    """Registra o fim da luta no personagem (ainda sem gravar). None se a luta não é a do andar atual."""
    luta = mob["torre"]
    modo, andar = luta["modo"], luta["andar"]
    f = ficha(player, modo)
    corrida = f["corrida"]
    if not corrida or corrida["id"] != luta["corrida"] or corrida["andar"] != andar:
        return None
    resumo = {"modo": modo, "andar": andar, "venceu": venceu, "chefe": eh_chefe(andar)}
    if not venceu:
        resumo.update(entregue=_cair(player, f), deixado=f["deixado"])
        _guardar(player, modo, f)
        return resumo

    primeira = andar > f["recorde"]
    if primeira:
        xp, ouro = XP_PRIMEIRA * andar, OURO_PRIMEIRA * andar
        f["recorde"], f["recorde_em"] = andar, datetime.now(timezone.utc).isoformat()
    elif andar not in f["semana"]["andares"]:
        xp, ouro = XP_SEMANA * andar, OURO_SEMANA * andar
    else:
        xp = ouro = 0
    if andar not in f["semana"]["andares"]:
        f["semana"]["andares"].append(andar)
    resumo.update(xp=xp, gold=ouro, primeira=primeira)
    bau = corrida["bau"]
    bau["xp"] += xp
    bau["gold"] += ouro
    if f["deixado"] and andar >= f["deixado"]["andar"]:
        resumo["recuperado"] = {k: f["deixado"][k] for k in ("xp", "gold")}
        bau["xp"] += f["deixado"]["xp"]
        bau["gold"] += f["deixado"]["gold"]
        f["deixado"] = None

    corrida["andar"] = andar + 1
    if eh_chefe(andar):
        if primeira:
            from modules.evolution_drops import materiais_da_evolucao
            f["itens_guardados"].append(random.choice(materiais_da_evolucao(next(n for n in NIVEIS_DE_EVOLUCAO if n >= andar))))
        resumo["entregue"] = _entregar(player, f, bau["xp"], bau["gold"])
        corrida.update(bau={"xp": 0, "gold": 0}, bencaos=[], opcoes=[], vida=1, mana=1)
        titulo = TITULOS.get(andar)
        if titulo and titulo not in (player.get("titulos") or []):
            player["titulos"] = [*(player.get("titulos") or []), titulo]
            resumo["titulo"] = titulo
        if andar >= ANDARES:
            f["corrida"] = None
    else:
        ganho = DESCANSO + (BONUS["folego"]["valor"] if "folego" in corrida["bencaos"] else 0)
        corrida.update(vida=min(1, vida + ganho), mana=min(1, mana + ganho))
        resumo["bau"] = dict(bau)
    if f["corrida"] and corrida["andar"] % BLOCO in (1, 5):
        corrida["opcoes"] = _sortear_opcoes(corrida)
    _guardar(player, modo, f)
    return resumo


CAMPOS = ("torre", "titulos", "xp", "gold", "level", "stat_points", "base_stats", "inventory")


def _salvar(colecao, player: dict, torre_antes) -> bool:
    """Só grava se ninguém mexeu na Torre deste herói no meio do caminho (dois toques, duas abas)."""
    from modules.player.stats import check_and_apply_level_up

    check_and_apply_level_up(player)
    feito = colecao.update_one({"_id": player["_id"], "torre": torre_antes}, {"$set": {k: player[k] for k in CAMPOS if k in player}})
    _limpar_cache(player["_id"])
    return feito.matched_count == 1


def concluir_aliados(colecao, mob: dict, venceu: bool, vidas: dict) -> dict:
    """Mesmo resultado para os outros heróis da sala. vidas = {id: (vida, mana)} de 0 a 1."""
    resumos = {}
    for hid, (vida, mana) in vidas.items():
        aliado = colecao.find_one({"_id": ObjectId(hid)})
        antes = copy.deepcopy((aliado or {}).get("torre"))
        resumo = concluir(aliado, mob, venceu, vida, mana) if aliado else None
        if resumo and _salvar(colecao, aliado, antes):
            resumos[hid] = resumo
    return resumos


# ---------- dentro da luta (chamado por stats.py) ----------
def atributos(mob: dict, stats: dict) -> dict:
    tem = mob["torre"]["bencaos"]
    forca = 1 + (BONUS["ataque"]["valor"] if "ataque" in tem else 0)
    return {
        **stats,
        "attack": round(int(stats.get("attack", 0) or 0) * forca),
        "magic_attack": round(int(stats.get("magic_attack", 0) or 0) * forca),
        "crit_chance_flat": float(stats.get("crit_chance_flat", 0) or 0) + (BONUS["critico"]["valor"] if "critico" in tem else 0),
        "lifesteal_flat": float(stats.get("lifesteal_flat", 0) or 0) + (BONUS["roubo"]["valor"] if "roubo" in tem else 0),
    }


def golpe(mob: dict, dano: int, vida_maxima: int) -> tuple[int, str | None]:
    """Golpe mínimo e especial do chefe. Devolve (dano, 'aviso' | 'especial' | None)."""
    luta, momento = mob["torre"], None
    luta["turnos"] += 1
    if luta["chefe"]:
        momento = {0: "especial", ESPECIAL_A_CADA - 1: "aviso"}.get(luta["turnos"] % ESPECIAL_A_CADA)
    if dano <= 0:
        return 0, momento
    dano = max(dano, int(vida_maxima * GOLPE_MINIMO))
    return (int(dano * FORCA_DO_ESPECIAL) if momento == "especial" else dano), momento


def aparar(mob: dict, heroi_id, dano: int) -> tuple[int, int]:
    """Bônus de redução e de escudo. Devolve (dano que passa, quanto segurou)."""
    luta, entrou = mob["torre"], dano
    if "reducao" in luta["bencaos"]:
        dano -= int(dano * BONUS["reducao"]["valor"])
    escudo = min(dano, int(luta["escudos"].get(str(heroi_id), 0)))
    if escudo:
        luta["escudos"][str(heroi_id)] -= escudo
    return dano - escudo, entrou - dano + escudo


# ---------- botões da tela ----------
def _limpar_cache(oid) -> None:
    from modules.player import core

    chave = core._get_cache_key(str(oid))
    core._player_cache.pop(chave, None)
    core._player_cache_time.pop(chave, None)


def _equipe(colecao, player: dict, modo: str) -> tuple[list[dict], str | None]:
    """Personagens que sobem juntos, com quem pediu em primeiro, ou o motivo de não poder."""
    if modo == "solo":
        return [player], None
    from modules.combat.party_engine import obter_grupo_do_jogador

    eu = str(player["_id"])
    grupo = obter_grupo_do_jogador(eu)
    ids = [str(m) for m in (grupo or {}).get("membros", [])]
    if len(ids) < 2:
        return [], "Entre em um grupo com pelo menos 2 heróis para subir esta Torre."
    outros = [colecao.find_one({"_id": ObjectId(i)}) for i in ids if i != eu]
    equipe = [player, *(o for o in outros if o)]
    return equipe, None if str(grupo.get("lider")) == eu else "Só o líder do grupo comanda a subida."


def comecar(colecao, player: dict, modo: str, andar: int, sistema_cacada) -> dict:
    equipe, erro = _equipe(colecao, player, modo)
    if erro:
        return {"erro": erro}
    for heroi in equipe:
        nome = heroi.get("character_name") or "Um herói"
        if int(heroi.get("level") or 1) < NIVEL_MINIMO:
            return {"erro": f"A Torre abre no nível {NIVEL_MINIMO}. {nome} ainda não chegou lá."}
        if andar % BLOCO != 1 or not 1 <= andar <= min(ANDARES, _ponto(ficha(heroi, modo)) + 1):
            return {"erro": f"{nome} ainda não abriu esse ponto salvo."}
    nova = {"id": uuid.uuid4().hex, "andar": andar, "membros": [str(h["_id"]) for h in equipe], "bencaos": [],
            "vida": 1, "mana": 1, "bau": {"xp": 0, "gold": 0}}
    nova["opcoes"] = _sortear_opcoes(nova)
    resposta = {"sucesso": True}
    for heroi in equipe:
        antes = copy.deepcopy(heroi.get("torre"))
        f = ficha(heroi, modo)
        if f["corrida"]:  # abandonar a subida vale como queda
            sistema_cacada.mobs_vivos.get(REGIAO_TORRE, {}).pop(f"{PREFIXO_SPAWN}{f['corrida']['id']}", None)
            entregue = _cair(heroi, f)
            if heroi is player:
                resposta["abandonou"] = entregue
        f["corrida"] = copy.deepcopy(nova)
        _guardar(heroi, modo, f)
        if not _salvar(colecao, heroi, antes):
            return {"erro": "A Torre mudou enquanto você escolhia. Tente de novo."}
    return resposta


def escolher_bonus(colecao, player: dict, modo: str, bonus: str) -> dict:
    """No grupo o líder escolhe e o bônus vale para todos."""
    equipe, erro = _equipe(colecao, player, modo)
    corrida = ficha(player, modo)["corrida"]
    if erro or not corrida:
        return {"erro": erro or "Comece uma subida primeiro."}
    if bonus not in corrida["opcoes"]:
        return {"erro": "Esse bônus não está entre os oferecidos."}
    colecao.update_many(
        {"_id": {"$in": [h["_id"] for h in equipe]}, f"torre.{modo}.corrida.id": corrida["id"], f"torre.{modo}.corrida.andar": corrida["andar"],
         f"torre.{modo}.corrida.bencaos": {"$ne": bonus}},
        {"$push": {f"torre.{modo}.corrida.bencaos": bonus}, "$set": {f"torre.{modo}.corrida.opcoes": []}},
    )
    for heroi in equipe:
        _limpar_cache(heroi["_id"])
    return {"sucesso": True}


def lutar(colecao, player: dict, modo: str, sistema_cacada) -> dict:
    """Cria o monstro do andar (ou devolve o da luta que ficou aberta) e acerta a vida de cada herói."""
    from modules.player.combat_stats import get_combat_stats_sync

    equipe, erro = _equipe(colecao, player, modo)
    corrida = ficha(player, modo)["corrida"]
    if erro or not corrida:
        return {"erro": erro or "Comece uma subida primeiro."}
    if corrida["opcoes"]:
        return {"erro": "Escolha um bônus antes de lutar."}
    andar = corrida["andar"]
    corridas = {str(h["_id"]): ficha(h, modo)["corrida"] for h in equipe}
    if set(corridas) != set(corrida["membros"]) or any(not c or c["id"] != corrida["id"] or c["andar"] != andar for c in corridas.values()):
        return {"erro": "O grupo mudou. Comece a subida de novo pelo ponto salvo."}

    spawn_id = f"{PREFIXO_SPAWN}{corrida['id']}"
    vivos = sistema_cacada.mobs_vivos.setdefault(REGIAO_TORRE, {})
    atributos_de = {str(h["_id"]): get_combat_stats_sync(h) for h in equipe}
    mob = vivos.get(spawn_id)
    if not mob or mob["torre"]["andar"] != andar:
        monstro, forca = monstro_do_andar(andar), forca_do_andar(andar, len(equipe) if modo == "grupo" else 0)
        mob = {
            "spawn_id": spawn_id, "monster_id": monstro["id"], "name": monstro.get("name"), "level": andar,
            "hp_atual": forca["hp"], "hp_max": forca["hp"], "attack": forca["attack"], "defense": forca["defense"],
            "initiative": int(monstro.get("initiative", 0) or 0), "luck": int(monstro.get("luck", 0) or 0),
            "xp_reward": 0, "gold_drop": 0, "loot_table": [], "is_boss": eh_chefe(andar),
            "asset_region": PASTAS.get(monstro["regiao"], monstro["regiao"]),
            "torre": {
                "modo": modo, "andar": andar, "corrida": corrida["id"], "membros": list(corridas), "chefe": eh_chefe(andar),
                "bencaos": list(corrida["bencaos"]), "turnos": 0,
                "escudos": {i: int(s["max_hp"] * BONUS["escudo"]["valor"]) for i, s in atributos_de.items()} if "escudo" in corrida["bencaos"] else {},
                "vidas": {i: [max(1, round(s["max_hp"] * corridas[i]["vida"])), round(s["max_mana"] * corridas[i]["mana"])] for i, s in atributos_de.items()},
            },
        }
        vivos[spawn_id] = mob
    # A vida na Torre é a da Torre: curar fora dela não conta.
    for hid, (hp, mp) in mob["torre"]["vidas"].items():
        colecao.update_one({"_id": ObjectId(hid)}, {"$set": {"current_hp": hp, "current_mp": mp}})
        _limpar_cache(hid)
    return {"sucesso": True, "spawn_id": spawn_id}


def _ranking(colecao, modo: str) -> list[dict]:
    campo = f"torre.{modo}.recorde"
    lista = colecao.find({campo: {"$gt": 0}}, {"character_name": 1, "level": 1, "titulos": 1, campo: 1}).sort([(campo, -1), (f"{campo}_em", 1)]).limit(10)
    return [{"nome": p.get("character_name") or "Herói", "nivel": int(p.get("level") or 1), "andar": p["torre"][modo]["recorde"],
             "titulo": (p.get("titulos") or [""])[-1]} for p in lista]


def painel(colecao, player: dict) -> dict:
    """Tudo o que a tela mostra."""
    resposta = {"nivel": int(player.get("level") or 1), "nivel_minimo": NIVEL_MINIMO, "andares": ANDARES, "titulos": player.get("titulos") or [], "modos": {}}
    for modo in MODOS:
        f = ficha(player, modo)
        equipe, aviso = _equipe(colecao, player, modo)
        ponto = min((_ponto(ficha(h, modo)) for h in equipe), default=0)
        dados = {
            "recorde": f["recorde"], "aviso": aviso, "equipe": [h.get("character_name") or "Herói" for h in equipe] if modo == "grupo" else [],
            "inicios": list(range(1, min(ponto, ANDARES - BLOCO) + 2, BLOCO)), "deixado": f["deixado"],
            "semana_feitos": len(f["semana"]["andares"]), "corrida": None, "ranking": _ranking(colecao, modo),
        }
        corrida = f["corrida"]
        if corrida:
            andar = corrida["andar"]
            monstro = monstro_do_andar(andar)
            dados["corrida"] = {
                **{k: corrida[k] for k in ("andar", "vida", "mana", "bau")},
                "bencaos": [{"id": b, **BONUS[b]} for b in corrida["bencaos"]], "opcoes": [{"id": b, **BONUS[b]} for b in corrida["opcoes"]],
                "monstro": {"nome": monstro.get("name"), "imagem": _imagem(monstro), "chefe": eh_chefe(andar),
                            **forca_do_andar(andar, len(corrida["membros"]) if modo == "grupo" else 0)},
            }
        resposta["modos"][modo] = dados
    return resposta
