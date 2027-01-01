"""Ataque básico das classes mágicas: usa a magia quando ela é maior que a força e devolve um pouco da mana."""

CLASSES_MAGICAS = {"mago", "necromante", "curandeiro", "bardo"}
MANA_POR_GOLPE = 0.08


def eh_magica(classe) -> bool:
    from modules.player.stats import _get_class_key_normalized

    return _get_class_key_normalized({"class": classe}) in CLASSES_MAGICAS


def forca_basica(classe, atributos: dict) -> int:
    forca, magia = int(atributos.get("attack", 0) or 0), int(atributos.get("magic_attack", 0) or 0)
    return max(forca, magia) if eh_magica(classe) else forca


def mana_depois_do_golpe(classe, mana, mana_maxima) -> int:
    mana, mana_maxima = int(mana or 0), int(mana_maxima or 0)
    if not eh_magica(classe):
        return mana
    return max(mana, min(mana_maxima, mana + round(mana_maxima * MANA_POR_GOLPE)))
