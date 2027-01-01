"""Força dos inimigos da Invasão pelo nível e pelo número de heróis na luta."""
from modules.torre import forca_do_andar

# Medido com as 10 classes equipadas, do nível 5 ao 100 e de 1 a 5 heróis.
# vida e defesa: partes da força da Torre no mesmo nível; ataque: parte de 4 + 1,6 x nível; minimo: parte da vida máxima do herói.
CHEFE = {"vida": 1.4, "ataque": 0.65, "defesa": 0.5, "minimo": 0.035}
LACAIO = {"vida": 0.10, "ataque": 0.35, "defesa": 0.3, "minimo": 0.008}
POR_ONDA = 0.07
# Em grupo a vida cresce pouco e o golpe cresce mais, para a luta caber nos 30 minutos do evento.
VIDA_POR_HEROI, GOLPE_POR_HEROI = 0.4, 0.85


def ajustar(monstros: list[dict], niveis: list[int], onda: int) -> list[dict]:
    """Cópias dos monstros com a força certa; lacaio já ferido no mapa entra ferido na mesma proporção."""
    herois = len(niveis)
    nivel = max(1, sum(niveis) / herois)
    base = forca_do_andar(nivel)
    avanco = 1 + POR_ONDA * (max(1, onda) - 1)
    golpe = avanco * herois ** GOLPE_POR_HEROI
    lacaios = sum(not m.get("is_boss") for m in monstros)
    # Lacaio a mais do que o normal da frente não deixa a luta mais forte do que o medido.
    aperto = min(1, (herois + 2) / lacaios) if lacaios else 1

    def um(mob: dict) -> dict:
        chefe = bool(mob.get("is_boss"))
        parte, peso = (CHEFE, 1) if chefe else (LACAIO, aperto)
        cheia = max(1, int(base["hp"] * parte["vida"] * avanco * peso * (herois ** VIDA_POR_HEROI if chefe else 1)))
        antes = max(1, int(mob.get("max_hp") or mob.get("hp") or 1))
        vida = max(1, int(cheia * min(1, int(mob.get("hp") or antes) / antes)))
        ataque = max(1, int((4 + 1.6 * nivel) * parte["ataque"] * golpe * peso))
        defesa = max(1, int(base["defense"] * parte["defesa"]))
        return {**mob, "hp": vida, "hp_atual": vida, "max_hp": cheia, "hp_max": cheia, "attack": ataque, "ataque": ataque,
                "defense": defesa, "defesa": defesa, "golpe_minimo": parte["minimo"] * golpe * peso}

    return [um(m) for m in monstros]
