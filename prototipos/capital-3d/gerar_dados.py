"""Gera dados.js com o que cada prédio oferece, lido das regras do próprio jogo.
Uso, na raiz do projeto: python prototipos/capital-3d/gerar_dados.py <pasta com o clone de Eldorabotpy/static-img>"""
import base64
import contextlib
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
ITENS = Path(sys.argv[1]) / "assets" / "itens"
CORPOS = Path(sys.argv[1]) / "assets" / "corpo_completo"
sys.path.insert(0, str(RAIZ))
with contextlib.redirect_stdout(io.StringIO()):
    from modules import crafting_registry
    from modules.clan import clan_registry
    from modules.game_data.items import ITEMS_DATA
    from modules.game_data.items_evolution import EVOLUTION_ITEMS_DATA
    from modules.game_data.refining import REFINING_RECIPES
    from modules.game_data.skins import SKIN_SHOP_CATALOG
    from modules.guild_missions.guild_mission_registry import GUILD_RANKS, listar_missoes_ativas
    from modules.guild_missions.guild_shop_registry import listar_itens_loja

# clan_manager importa o banco; aqui só interessa a constante
CUSTO_CLA = int(re.search(r"^CLAN_CUSTO_CRIACAO_OURO = (\d+)", (RAIZ / "modules/clan/clan_manager.py").read_text(encoding="utf-8"), re.M)[1])
indice = (RAIZ / "static/js/forja_imagens.js").read_text(encoding="utf-8")
INDICE = json.loads(indice[indice.index("{"):indice.rindex("}") + 1])
SEM_VENDA = {"gems", "sigilo_protecao", "ticket_arena", "chave_da_catacumba", "cristal_de_abertura"}
SO_GEMAS = {"runas", "runa", "socketable", "evolucao", "evolução", "aprendizado"}
itens, sem_icone = {}, set()


def imagem(caminho, lado):
    im = Image.open(caminho).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox() or (0, 0, *im.size))
    im.thumbnail((lado, lado), Image.LANCZOS)
    saida = io.BytesIO()
    im.save(saida, "WEBP", quality=82, method=6)
    return "data:image/webp;base64," + base64.b64encode(saida.getvalue()).decode()


def item(chave):
    """Registra o item uma vez e devolve a própria chave."""
    if chave in itens:
        return chave
    info = ITEMS_DATA.get(chave, {})
    registro = {"nome": (info.get("display_name") or chave.replace("_", " ").capitalize()).strip()}
    if info.get("description"):
        registro["texto"] = info["description"]
    opcoes = INDICE.get(chave, []) + [f"equipamentos/work_{chave}.png"] + [f"{p}/{chave}.png" for p in ("equipamentos", "ferramentas", "materiais", "consumiveis")]
    arquivo = next((ITENS / o for o in opcoes if (ITENS / o).is_file()), None)
    if arquivo:
        registro["img"] = imagem(arquivo, 72)
    else:
        sem_icone.add(chave)
    itens[chave] = registro
    return chave


def materiais(d):
    return [[item(k), int(v)] for k, v in (d or {}).items()]


def lista(v):
    return v if isinstance(v, list) else [v] if v else []


def receita(id_, r):
    saida = r.get("result_base_id") or next(iter(r.get("outputs") or {}), id_)
    return {
        "id": id_, "item": item(saida), "nome": re.sub(r"^Forjar ", "", r["display_name"].strip()),
        "prof": lista(r.get("profession") or r.get("profession_req")), "classes": lista(r.get("class_req")),
        "nivel": int(r.get("level_req", 1)), "seg": int(r.get("time_seconds", 60)), "xp": int(r.get("xp_gain", 10)),  # 60 s e 10 de XP são os padrões de crafting_engine
        "mat": materiais(r.get("inputs") or r.get("materials") or r.get("ingredients")),
        "sorte": [round(r["rarity_chances"][k] * 100, 1) for k in crafting_registry.RARITY_ORDER],
        "bloqueada": bool(r.get("unlock_id") or r.get("requires_unlock")),
    }


def refino(id_, r):
    return {
        "id": id_, "nome": r["display_name"].strip(), "prof": lista(r.get("profession")), "nivel": int(r.get("level_req", 1)),
        "seg": int(r["time_seconds"]), "xp": int(r.get("xp_gain") or 0), "mat": materiais(r["inputs"]), "sai": materiais(r["outputs"]),
    }


def missao(m):
    p, cla = m["recompensas"], m["escopo"] == "coletivo"
    ganhos = [("xp", "XP"), ("gold", "ouro"), ("pontos_guilda", "pontos da Guilda"), ("xp_cla", "XP do clã"), ("ouro_cla", "ouro do clã"),
              ("pontos_cla", "pontos do clã"), ("medalhas_cla", "medalhas do clã"), ("medalhas_cla_participante", "medalhas do clã por participante")]
    return {
        "id": m["id"], "nome": m["nome"], "texto": m["descricao"], "alvo": m["objetivo"]["texto"], "modo": m["modo"], "frequencia": m["frequencia"],
        "coletiva": cla, "nivel": m["nivel_cla_minimo" if cla else "nivel_minimo"], "ganhos": [f"{p[k]} {n}" for k, n in ganhos if p.get(k)],
        "itens": [[item(i["item_id"]), i["quantidade"]] for i in p.get("itens", [])],
    }


def venda(chave, info):
    """Mesma regra de market_manager.create_listing: o que pode ser anunciado e em qual moeda."""
    if info.get("tradable") is False or chave in SEM_VENDA:
        return None
    moeda = str(info.get("market_currency", "")).strip().lower()
    gemas = (chave in EVOLUTION_ITEMS_DATA or chave.startswith("tomo_") or str(info.get("category", "")).strip().lower() in SO_GEMAS
             or str(info.get("type", "")).strip().lower() in {"rune", "runa", "skill_book"} or moeda in {"gem", "gems", "gema", "gemas"})
    return {"item": item(chave), "gemas": gemas, "minimo": int(info.get("market_min_price", 30)) if gemas else 1}


def skin(s):
    arte = next((CORPOS / f"{v}_full.png" for v in s["gender_variants"].values() if (CORPOS / f"{v}_full.png").is_file()), None)
    r = {"id": s["id"], "nome": s["display_name"], "texto": s["description"], "custo": s["cost"]}
    return {**r, "img": imagem(arte, 260)} if arte else r


dados = {
    "raridades": list(crafting_registry.RARITY_ORDER),
    "receitas": [receita(k, v) for k, v in crafting_registry.all_recipes().items()],
    "refinos": [refino(k, v) for k, v in REFINING_RECIPES.items()],
    "missoes": [missao(m) for m in listar_missoes_ativas()],
    "patentes": [[r["nome"], r["reputacao_minima"]] for r in GUILD_RANKS],
    "lojaGuilda": [{"nome": i["nome"], "texto": i["descricao"], "patente": i["rank_minimo"], "custo": i["custo_pontos"], "rep": i["reputacao_minima"]} for i in listar_itens_loja()],
    "cla": {
        "fundar": CUSTO_CLA,
        "niveis": [{"nivel": n, "vagas": v["capacidade"], "xp": v["xp_evolucao"], "ouro": v["ouro_evolucao"], "loja": materiais(v["beneficios"]["limites_loja"])} for n, v in clan_registry.CLAN_NIVEIS.items()],
        "cargos": [[c["nome"], [clan_registry.PERMISSOES_CARGO_NOMES.get(p, p) for p, pode in c["permissoes"].items() if pode]] for c in clan_registry.CARGOS_PADRAO.values()],
    },
    "vendas": [v for k, i in ITEMS_DATA.items() if (v := venda(k, i))],
    "skins": [skin(s) for s in SKIN_SHOP_CATALOG.values()],
}
assert all(r["mat"] for r in dados["receitas"] + dados["refinos"]), "receita sem material"
assert all(k in itens for r in dados["receitas"] for k, _ in r["mat"]), "material sem registro"
dados["itens"] = itens
destino = Path(__file__).with_name("dados.js")
destino.write_text("// Gerado por gerar_dados.py a partir das regras do jogo. Não editar à mão.\nwindow.DADOS = " + json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8", newline="\n")
print(f"{destino.stat().st_size // 1024} KB,", {k: len(v) for k, v in dados.items()}, "| sem ícone:", len(sem_icone), sorted(sem_icone)[:12], "| skins com arte:", sum("img" in s for s in dados["skins"]))
