"""Golpe próprio do monstro no contra-ataque. As fichas ficam em MONSTER_SKILLS_DB."""
import random

from modules.game_data.monsters import GOLPE_PROPRIO, MONSTER_SKILLS_DB


def sortear_golpe(monster_id, rng=random):
    """Devolve a ficha do golpe próprio (com o id) ou None quando sai o ataque comum."""
    skill_id = GOLPE_PROPRIO.get(monster_id)
    if not skill_id:
        return None
    ficha = MONSTER_SKILLS_DB[skill_id]
    return {"id": skill_id, **ficha} if rng.random() < ficha["chance"] else None


def dano_do_golpe(dano, golpe):
    """Um golpe que acertou nunca vira zero por causa do multiplicador."""
    return max(1, int(dano * golpe["damage_mult"])) if golpe and dano > 0 else dano


def cura_do_golpe(golpe, dano, hp, hp_max):
    """Só cura quem acertou, e nunca passa da vida cheia."""
    if not golpe or dano <= 0:
        return 0
    return max(0, min(int(hp_max * golpe.get("heal_pct", 0)), hp_max - hp))
