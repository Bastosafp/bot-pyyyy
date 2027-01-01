"""Votação de bênçãos entre as ondas da Invasão. Os valores são os da Torre."""
import random
from collections import Counter

from modules.torre import BONUS

SEGUNDOS_PARA_VOTAR = 20
TEXTOS = {"folego": "+5% de vida e mana a cada onda", "escudo": "Escudo de 10% da vida a cada onda"}


def para_tela(bencao: str) -> dict:
    dados = BONUS[bencao]
    return {"id": bencao, "nome": dados["nome"], "icone": dados["icone"], "texto": TEXTOS.get(bencao, dados["texto"])}


def abrir(ativas: list[str], fim: float) -> dict:
    livres = [b for b in BONUS if b not in ativas]
    return {"opcoes": random.sample(livres, min(3, len(livres))), "votos": {}, "fim": fim}


def apurar(votacao: dict) -> str:
    """A mais votada; no empate ou sem votos, sorteia."""
    contagem = Counter(votacao["votos"].values())
    maior = max((contagem[b] for b in votacao["opcoes"]), default=0)
    return random.choice([b for b in votacao["opcoes"] if contagem[b] == maior])


def entrar_na_luta(heroi: dict, ativas: list[str]) -> dict:
    """Cópia do herói com as bênçãos; fôlego e escudo valem uma vez por onda, no começo da luta."""
    novo = {**heroi, "votadas": list(ativas)}
    if "folego" in ativas:
        ganho = BONUS["folego"]["valor"]
        novo["hp"] = min(heroi["max_hp"], heroi["hp"] + int(heroi["max_hp"] * ganho))
        novo["mp"] = min(heroi["max_mp"], heroi["mp"] + int(heroi["max_mp"] * ganho))
    if "escudo" in ativas:
        novo["escudo_votado"] = int(heroi["max_hp"] * BONUS["escudo"]["valor"])
    return novo
