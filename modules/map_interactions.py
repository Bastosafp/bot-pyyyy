"""Regras autoritativas para interações do mapa."""
from __future__ import annotations

from functools import lru_cache
import json
import math
from pathlib import Path
import time


REGIONS_DIR = Path(__file__).resolve().parent.parent / "static" / "regions"
STATUE_REGION = "capital_eldora"
STATUE_MAX_DISTANCE = 180.0
STATUE_COOLDOWN_SECONDS = 2.0


def _finite(value, fallback=0.0):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return fallback
    return number if math.isfinite(number) else fallback


@lru_cache(maxsize=1)
def capital_statue_definition():
    """Lê do Tiled a posição atual do cristal, sem duplicá-la no cliente."""
    path = REGIONS_DIR / f"{STATUE_REGION}.tmj"
    if not path.is_file():
        return None
    with path.open("r", encoding="utf-8") as handle:
        tiled = json.load(handle)

    for layer in tiled.get("layers") or []:
        if not isinstance(layer, dict) or layer.get("type") != "objectgroup":
            continue
        for obj in layer.get("objects") or []:
            if not isinstance(obj, dict) or obj.get("visible") is False:
                continue
            name = str(obj.get("name") or "").strip().lower()
            if name not in {"cristal", "criatal", "cristal e pedestal"}:
                continue
            width = _finite(obj.get("width"))
            height = _finite(obj.get("height"))
            if width <= 0 or height <= 0:
                continue
            x = _finite(obj.get("x"))
            base_y = _finite(obj.get("y"))
            # O tileset cristal_mana_rotacao declara objectalignment="bottom";
            # nesse alinhamento o X Tiled é o centro da base, não a borda.
            center_x = x
            return {
                "id": int(obj.get("id") or 0),
                "x": round(center_x, 2),
                "base_y": round(base_y, 2),
                "width": round(width, 2),
                "height": round(height, 2),
                # Um ponto entre a posição antiga da interação e a frente da base.
                "interaction_x": round(center_x, 2),
                "interaction_y": round(base_y - height * 0.32, 2),
            }
    return None


def validate_statue_activation(player_state, now=None):
    """Valida região, alcance e frequência antes de ativar a estátua."""
    if not isinstance(player_state, dict):
        return False, "jogador_fora_do_mapa", None
    if str(player_state.get("regiao") or "") != STATUE_REGION:
        return False, "regiao_invalida", None

    definition = capital_statue_definition()
    if not definition:
        return False, "estatua_indisponivel", None

    player_x = _finite(player_state.get("x"), math.inf)
    player_y = _finite(player_state.get("y"), math.inf)
    distance = math.hypot(
        player_x - definition["interaction_x"],
        player_y - definition["interaction_y"],
    )
    if not math.isfinite(distance) or distance > STATUE_MAX_DISTANCE:
        return False, "muito_longe", definition

    now = time.monotonic() if now is None else float(now)
    last_activation = _finite(player_state.get("_last_statue_activation"), -math.inf)
    if now - last_activation < STATUE_COOLDOWN_SECONDS:
        return False, "aguarde", definition
    player_state["_last_statue_activation"] = now
    return True, "", definition
