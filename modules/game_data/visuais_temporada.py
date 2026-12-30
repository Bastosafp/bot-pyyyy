"""Visuais vendidos por Gemas durante um tempo. São só aparência: não mudam nenhum atributo."""
from datetime import datetime, timedelta, timezone

BRASILIA = timezone(timedelta(hours=-3))

# Banners do perfil feitos com imagens do próprio mundo em 3D.
BANNERS_ESPECIAIS = {
    "picos_gelados": {"nome": "Lago dos Picos", "path": "/static/images/banners/picos_gelados.webp"},
    "deserto_ancestral": {"nome": "Oásis do Deserto", "path": "/static/images/banners/deserto_ancestral.webp"},
    "cais_valdhar": {"nome": "Cais de Valdhar", "path": "/static/images/banners/cais_valdhar.webp"},
    "capital_entardecer": {"nome": "Capital ao Entardecer", "path": "/static/images/banners/capital_entardecer.webp"},
}

# Para abrir outra temporada, troque as datas e a lista. Quem comprou fica com o visual para sempre.
TEMPORADA = {
    "inicio": datetime(2026, 12, 30, tzinfo=BRASILIA),
    "fim": datetime(2027, 3, 1, tzinfo=BRASILIA),
    "itens": {
        "rinoceronte_m": {"tipo": "skin", "genero": "masculino", "gemas": 300, "nome": "Rinoceronte de Magma",
                          "descricao": "Aparência do corpo, no mapa e na luta. Só para heróis masculinos."},
        "picos_gelados": {"tipo": "banner", "gemas": 60, "descricao": "Banner do perfil: o lago rúnico dos Picos Gelados."},
        "deserto_ancestral": {"tipo": "banner", "gemas": 60, "descricao": "Banner do perfil: o oásis aos pés da pirâmide."},
        "cais_valdhar": {"tipo": "banner", "gemas": 60, "descricao": "Banner do perfil: o barco e o farol de Valdhar."},
    },
}
CAMPO = {"skin": "unlocked_skins", "banner": "unlocked_banners"}


def temporada_aberta(agora=None):
    return TEMPORADA["inicio"] <= (agora or datetime.now(timezone.utc)) < TEMPORADA["fim"]


def itens_da_temporada(genero, agora=None):
    """Os visuais à venda agora que este herói pode usar."""
    if not temporada_aberta(agora):
        return {}
    return {
        visual_id: {**item, "nome": item.get("nome") or BANNERS_ESPECIAIS[visual_id]["nome"]}
        for visual_id, item in TEMPORADA["itens"].items() if item.get("genero", genero) == genero
    }


def pode_vestir(jogador, skin=None, banner=None):
    """Skins e banners pagos só servem em quem os tem; os comuns continuam livres."""
    if banner in BANNERS_ESPECIAIS and banner not in (jogador.get("unlocked_banners") or []):
        return False
    skin = str(skin or "")
    letra = "f" if str(jogador.get("gender", "masculino")).strip().lower() in {"f", "feminino", "female"} else "m"
    livres = {"", "padrao", "aventureiro_masculino", "aventureiro_feminino", "aventureiro_m", "aventureiro_f",
              f"{str(jogador.get('class') or 'aventureiro').lower()}_{letra}", str(jogador.get("equipped_skin") or "")}
    return skin in livres or skin in (jogador.get("unlocked_skins") or [])
