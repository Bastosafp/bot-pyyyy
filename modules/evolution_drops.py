"""Drops de evolução, sorteados sem olhar a classe de quem recebe.

As tabelas de loot usam marcadores; na hora do sorteio o marcador vira um item:
- ESSENCIA: a essência que uma classe ao acaso pede (níveis 25 a 60). Classes sem
  essência entram com o material que mais pedem.
- MATERIAL: um material da lista que uma classe ao acaso pede.
- TOMO_PROPRIO: o tomo de uma habilidade que o jogador já aprendeu e ainda pode
  aprimorar (não é vendável, por isso continua sendo o do próprio jogador).

Todas as classes têm a mesma chance; quem tira item de outra classe vende no mercado.
"""
from __future__ import annotations

import random
from typing import Dict, Iterable, List, Optional

CLASS_EVOLUTION_ESSENCE_MARKER = "essencia_evolucao_classe"
CLASS_EVOLUTION_MATERIAL_MARKER = "material_evolucao_classe"
OWN_SKILL_TOME_MARKER = "tomo_habilidade_propria"

# As essências sorteadas por classe cobrem só os níveis 25 a 60; os materiais dos
# níveis 80 e 100 caem no Deserto Ancestral (ver deserto_evolucao).
NIVEL_MAXIMO_EVOLUCAO_COBERTA = 60


def materiais_da_evolucao(nivel: int) -> List[str]:
    """Tudo o que as evoluções deste nível pedem, somando todas as classes."""
    from modules.game_data.class_evolution import EVOLUTIONS

    return sorted({
        item_id
        for opcoes in EVOLUTIONS.values() for opcao in opcoes or []
        if int(opcao.get("min_level") or 0) == nivel
        for no in opcao.get("ascension_path") or []
        for item_id in (no.get("cost") or {}) if item_id != "gold"
    })


def necessidades_da_classe(base: str, nivel_maximo: int = NIVEL_MAXIMO_EVOLUCAO_COBERTA) -> Dict[str, int]:
    """Quantidade de cada material que a linha da classe pede até o nível máximo."""
    from modules.game_data.class_evolution import EVOLUTIONS

    total: Dict[str, int] = {}
    for opcao in EVOLUTIONS.get(base, []) or []:
        if int(opcao.get("min_level") or 0) > nivel_maximo:
            continue
        for no in opcao.get("ascension_path") or []:
            for item_id, qtd in (no.get("cost") or {}).items():
                if item_id == "gold":
                    continue
                total[item_id] = total.get(item_id, 0) + int(qtd or 0)
    return total


def _sortear_por_peso(pesos: Dict[str, int], rng) -> Optional[str]:
    itens = sorted((k, v) for k, v in pesos.items() if v > 0)
    if not itens:
        return None
    soma = sum(v for _, v in itens)
    alvo = rng.random() * soma
    acumulado = 0
    for item_id, peso in itens:
        acumulado += peso
        if alvo < acumulado:
            return item_id
    return itens[-1][0]


def _classe_ao_acaso(rng) -> str:
    from modules.game_data.class_evolution import EVOLUTIONS

    classes = sorted(EVOLUTIONS)
    return classes[int(rng.random() * len(classes)) % len(classes)]


def sortear_essencia(rng=random) -> Optional[str]:
    from modules.game_data.items_evolution import EVOLUTION_ITEMS_DATA

    precisa = necessidades_da_classe(_classe_ao_acaso(rng))
    essencias = {
        item_id: qtd for item_id, qtd in precisa.items()
        if (EVOLUTION_ITEMS_DATA.get(item_id) or {}).get("type") == "essencia"
    }
    if essencias:
        return _sortear_por_peso(essencias, rng)
    # Bardo e Samurai não usam essência: entram com o material de que mais precisam.
    outros = {k: v for k, v in precisa.items() if not k.startswith("emblema_")}
    if not outros:
        return None
    maior = max(outros.values())
    return _sortear_por_peso({k: v for k, v in outros.items() if v == maior}, rng)


def sortear_material(pool: Iterable[str], rng=random) -> Optional[str]:
    lista = set(pool or [])
    # A lista do monstro já limita o nível: aqui valem todas as evoluções.
    precisa = necessidades_da_classe(_classe_ao_acaso(rng), nivel_maximo=100)
    return _sortear_por_peso({k: v for k, v in precisa.items() if k in lista}, rng)


def habilidades_aprimoraveis(player: Optional[dict]) -> List[str]:
    """Habilidades aprendidas que o Perfil deixa aprimorar agora (ignora custo)."""
    if not isinstance(player, dict):
        return []
    from modules.class_evolution_service import SKILL_UPGRADE_MAX_LEVEL, get_skill_upgrade_quote

    ids = set()
    for campo in ("skills", "skills_desbloqueadas"):
        colecao = player.get(campo)
        if isinstance(colecao, dict):
            ids.update(str(k) for k in colecao.keys())
        elif isinstance(colecao, list):
            for item in colecao:
                ids.add(str(item.get("skill_id") or item.get("id") or "") if isinstance(item, dict) else str(item))
    saida = []
    for skill_id in sorted(i for i in ids if i):
        try:
            cotacao = get_skill_upgrade_quote(player, skill_id)
        except Exception:
            continue
        if cotacao.get("eligible") and int(cotacao.get("current_level") or 1) < SKILL_UPGRADE_MAX_LEVEL:
            saida.append(skill_id)
    return saida


def resolver_tomo_proprio(player: Optional[dict], rng=random) -> Optional[str]:
    from modules.game_data.items import ITEMS_DATA

    opcoes = [f"tomo_{s}" for s in habilidades_aprimoraveis(player) if f"tomo_{s}" in ITEMS_DATA]
    if not opcoes:
        return None
    return opcoes[int(rng.random() * len(opcoes)) % len(opcoes)]


def resolver_marcador(item_id: str, player: Optional[dict], pool: Iterable[str] = (), rng=random) -> Optional[str]:
    """Troca um marcador pelo item do jogador. Item comum volta como veio."""
    if item_id == CLASS_EVOLUTION_ESSENCE_MARKER:
        return sortear_essencia(rng)
    if item_id == CLASS_EVOLUTION_MATERIAL_MARKER:
        return sortear_material(pool, rng)
    if item_id == OWN_SKILL_TOME_MARKER:
        return resolver_tomo_proprio(player, rng)
    return item_id
