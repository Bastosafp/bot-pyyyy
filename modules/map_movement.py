"""Validação autoritativa de movimento usando os mapas Tiled do servidor."""
from __future__ import annotations

from functools import lru_cache
import json
import math
from pathlib import Path
import time


TILE_ID_MASK = 0x1FFFFFFF
FLIP_HORIZONTAL = 0x80000000
FLIP_VERTICAL = 0x40000000
FLIP_DIAGONAL = 0x20000000
PLAYER_LEFT = 11.0
PLAYER_RIGHT = 11.0
PLAYER_TOP = 2.0
PLAYER_BOTTOM = 12.0
MAX_SPEED = 190.0
MAX_BUDGET = 48.0
INITIAL_BUDGET = 48.0
MAX_STEP = 4.0
DEFAULT_SPAWNS = {
    "capital_eldora": (27.0 * 32.0, 29.0 * 32.0),
}
REGIONS_DIR = Path(__file__).resolve().parent.parent / "static" / "regions"
CITY_3D_DIR = REGIONS_DIR.parent / "capital3d"
SUFFIX_3D = "_3d"
FILES_3D = {"capital_eldora": "colisoes.json", "pradaria_inicial": "colisoes_pradaria.json", "floresta_sombria": "colisoes_floresta.json", "pedreira_granito": "colisoes_pedreira.json", "campos_linho": "colisoes_linho.json", "pico_grifo": "colisoes_pico.json",
            "mina_ferro": "colisoes_mina1.json", "mina_ferro_2": "colisoes_mina2.json", "mina_ferro_3": "colisoes_mina3.json",
            "dungeon_01": "colisoes_dungeon.json", "pantano_maldito": "colisoes_pantano.json", "forja_abandonada": "colisoes_forja.json",
            "ruinas_valdhar": "colisoes_valdhar.json", "picos_gelados": "colisoes_picos.json", "deserto_ancestral": "colisoes_deserto.json"}


# Zonas de caça que só abrem a partir de um nível. O aviso na tela fica em ZONAS_DE_RISCO (static/js/mapa.js).
NIVEL_MINIMO = {"picos_gelados": 85, "deserto_ancestral": 95}


def nivel_que_falta(personagem, regiao):
    """Nível exigido pela região, se o personagem ainda não chegou lá; 0 se ele pode entrar."""
    exigido = NIVEL_MINIMO.get(regiao, 0)
    return exigido if int(personagem.get("level") or 1) < exigido else 0


# Um perseguidor se afasta até 13 m do ponto dele (CACA em static/js/capital3d.js), no máximo 20 blocos do mapa 2D; o resto é folga de rede.
ALCANCE_PERSEGUIDOR = 22 * 32.0


def fora_do_alcance(mob, online):
    """Luta com monstro que persegue só abre com a pessoa perto do ponto onde ele nasce."""
    if not (mob and mob.get("persegue") and online):
        return False
    return math.hypot(_finite(online.get("x")) - _finite(mob.get("x")), _finite(online.get("y")) - _finite(mob.get("y"))) > ALCANCE_PERSEGUIDOR


def _finite(value, fallback=0.0):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return fallback
    return number if math.isfinite(number) else fallback


def _transform_point(x, y, tile_width, tile_height, flags):
    if flags & FLIP_DIAGONAL:
        x, y = y, x
    if flags & FLIP_HORIZONTAL:
        x = tile_width - x
    if flags & FLIP_VERTICAL:
        y = tile_height - y
    return x, y


@lru_cache(maxsize=8)
def _grid_3d(region):
    """Casas fechadas de um mapa 3D, geradas a partir dele mesmo (docs/capital-3d.md). None se não houver."""
    name = FILES_3D.get(str(region).removesuffix(SUFFIX_3D))
    if not name:
        return None
    try:
        with (CITY_3D_DIR / name).open("r", encoding="utf-8") as handle:
            data = json.load(handle)
        cell, rows = float(data["celula"]), tuple(data["linhas"])
    except (OSError, ValueError, KeyError, TypeError):
        return None
    return (cell, rows) if cell > 0 and rows and all(len(row) == len(rows[0]) for row in rows) else None


def _is_3d(region):
    return str(region).endswith(SUFFIX_3D) and _grid_3d(region) is not None


def movement_region(player_state):
    """Quem joga num mapa 3D é conferido pelas paredes dele; os demais, pelo mapa do Tiled."""
    region = str(player_state.get("regiao") or "capital_eldora")
    if player_state.get("cidade3d") is True and region in FILES_3D and _grid_3d(region):
        return region + SUFFIX_3D
    return region


@lru_cache(maxsize=32)
def region_geometry(region):
    """Retorna largura, altura e retângulos de colisão de uma região."""
    if _is_3d(region):
        cell, rows = _grid_3d(region)
        return len(rows[0]) * cell, len(rows) * cell, ()
    safe_region = str(region or "").strip()
    if not safe_region or any(part in safe_region for part in ("/", "\\", "..")):
        return 0.0, 0.0, ()
    path = REGIONS_DIR / f"{safe_region}.tmj"
    if not path.is_file():
        return 0.0, 0.0, ()

    with path.open("r", encoding="utf-8") as handle:
        tiled = json.load(handle)

    map_tile_width = int(tiled.get("tilewidth") or 32)
    map_tile_height = int(tiled.get("tileheight") or 32)
    map_width = float(int(tiled.get("width") or 0) * map_tile_width)
    map_height = float(int(tiled.get("height") or 0) * map_tile_height)
    forms_by_gid = {}

    for tileset in tiled.get("tilesets") or []:
        if not isinstance(tileset, dict) or tileset.get("source"):
            continue
        first_gid = int(tileset.get("firstgid") or 0)
        tile_width = float(tileset.get("tilewidth") or map_tile_width)
        tile_height = float(tileset.get("tileheight") or map_tile_height)
        for tile in tileset.get("tiles") or []:
            objects = ((tile.get("objectgroup") or {}).get("objects") or [])
            forms = []
            for obj in objects:
                if not isinstance(obj, dict) or obj.get("visible") is False:
                    continue
                width = _finite(obj.get("width"))
                height = _finite(obj.get("height"))
                if width <= 0 or height <= 0:
                    continue
                forms.append((
                    _finite(obj.get("x")),
                    _finite(obj.get("y")),
                    width,
                    height,
                ))
            if forms:
                forms_by_gid[first_gid + int(tile.get("id") or 0)] = (
                    tuple(forms), tile_width, tile_height
                )

    rectangles = []
    seen = set()
    for layer in tiled.get("layers") or []:
        if not isinstance(layer, dict) or layer.get("type") != "tilelayer":
            continue
        layer_width = int(layer.get("width") or tiled.get("width") or 0)
        offset_x = _finite(layer.get("offsetx")) + _finite(layer.get("x")) * map_tile_width
        offset_y = _finite(layer.get("offsety")) + _finite(layer.get("y")) * map_tile_height
        for index, raw_gid in enumerate(layer.get("data") or []):
            encoded_gid = int(raw_gid or 0)
            gid = encoded_gid & TILE_ID_MASK
            definition = forms_by_gid.get(gid)
            if not definition:
                continue
            forms, tile_width, tile_height = definition
            origin_x = offset_x + (index % layer_width) * map_tile_width
            origin_y = offset_y + (index // layer_width) * map_tile_height
            flags = encoded_gid & ~TILE_ID_MASK
            for form_x, form_y, form_width, form_height in forms:
                corners = (
                    (form_x, form_y),
                    (form_x + form_width, form_y),
                    (form_x + form_width, form_y + form_height),
                    (form_x, form_y + form_height),
                )
                transformed = [
                    _transform_point(x, y, tile_width, tile_height, flags)
                    for x, y in corners
                ]
                xs = [origin_x + point[0] for point in transformed]
                ys = [origin_y + point[1] for point in transformed]
                rectangle = (
                    round(min(xs), 2),
                    round(min(ys), 2),
                    round(max(xs) - min(xs), 2),
                    round(max(ys) - min(ys), 2),
                )
                if rectangle[2] <= 0 or rectangle[3] <= 0 or rectangle in seen:
                    continue
                seen.add(rectangle)
                rectangles.append(rectangle)

    # Objetos-tile (como o portal animado) também usam as colisões do tileset.
    for layer in tiled.get("layers") or []:
        if not isinstance(layer, dict) or layer.get("type") != "objectgroup":
            continue
        for obj in layer.get("objects") or []:
            if not isinstance(obj, dict) or obj.get("visible") is False:
                continue
            gid = int(obj.get("gid") or 0) & TILE_ID_MASK
            definition = forms_by_gid.get(gid)
            if not definition:
                continue
            forms, tile_width, tile_height = definition
            display_width = _finite(obj.get("width"), tile_width)
            display_height = _finite(obj.get("height"), tile_height)
            if display_width <= 0 or display_height <= 0:
                continue
            scale_x = display_width / tile_width
            scale_y = display_height / tile_height
            origin_x = _finite(obj.get("x"))
            origin_y = _finite(obj.get("y")) - display_height
            for form_x, form_y, form_width, form_height in forms:
                rectangle = (
                    round(origin_x + form_x * scale_x, 2),
                    round(origin_y + form_y * scale_y, 2),
                    round(form_width * scale_x, 2),
                    round(form_height * scale_y, 2),
                )
                if rectangle[2] <= 0 or rectangle[3] <= 0 or rectangle in seen:
                    continue
                seen.add(rectangle)
                rectangles.append(rectangle)

    # A base do cristal usa polígono no Tiled; um retângulo conservador mantém
    # servidor e Godot alinhados sem transformar o contorno em regra do cliente.
    if str(region) == "capital_eldora":
        from modules.map_interactions import capital_statue_definition

        statue = capital_statue_definition()
        if statue:
            rectangle = (
                round(statue["x"] - statue["width"] * 0.35, 2),
                round(statue["base_y"] - statue["height"] * 0.35, 2),
                round(statue["width"] * 0.70, 2),
                round(statue["height"] * 0.30, 2),
            )
            if rectangle not in seen:
                seen.add(rectangle)
                rectangles.append(rectangle)

    return map_width, map_height, tuple(rectangles)


def _collides(region, x, y):
    if _is_3d(region):
        cell, rows = _grid_3d(region)
        row, column = int(y // cell), int(x // cell)
        return not (0 <= row < len(rows) and 0 <= column < len(rows[0])) or rows[row][column] == "1"
    _, _, rectangles = region_geometry(region)
    left = x - PLAYER_LEFT
    right = x + PLAYER_RIGHT
    top = y - PLAYER_TOP
    bottom = y + PLAYER_BOTTOM
    for rect_x, rect_y, width, height in rectangles:
        if (
            left < rect_x + width
            and right > rect_x
            and top < rect_y + height
            and bottom > rect_y
        ):
            return True
    return False


def safe_spawn(region):
    return DEFAULT_SPAWNS.get(str(region), (32.0, 32.0))


def _nearest_open_3d(region, x, y):
    """Quem chega dentro de uma casa 3D fica na casa aberta mais perto, como na tela da pessoa."""
    cell, rows = _grid_3d(region)
    open_cells = (
        ((column + 0.5) * cell, (row + 0.5) * cell)
        for row, line in enumerate(rows) for column, value in enumerate(line) if value == "0"
    )
    return min(open_cells, key=lambda point: math.hypot(point[0] - x, point[1] - y), default=(x, y))


def safe_position(region, raw_x, raw_y, fallback=None):
    map_width, map_height, _ = region_geometry(region)
    fallback = fallback or safe_spawn(region)
    x = _finite(raw_x, fallback[0])
    y = _finite(raw_y, fallback[1])
    if map_width <= 0 or map_height <= 0:
        return fallback
    x = min(max(x, PLAYER_LEFT), map_width - PLAYER_RIGHT)
    y = min(max(y, PLAYER_TOP), map_height - PLAYER_BOTTOM)
    if _collides(region, x, y):
        return _nearest_open_3d(region, x, y) if _is_3d(region) else fallback
    return x, y


def authorize_move(player_state, raw_x, raw_y, now=None):
    """Autoriza um passo, atualiza orçamento de velocidade e evita colisões."""
    now = time.monotonic() if now is None else float(now)
    region = movement_region(player_state)
    current_x, current_y = safe_position(
        region,
        player_state.get("x"),
        player_state.get("y"),
        safe_spawn(region),
    )
    requested_x = _finite(raw_x, current_x)
    requested_y = _finite(raw_y, current_y)
    map_width, map_height, _ = region_geometry(region)
    if map_width <= 0 or map_height <= 0:
        return current_x, current_y, True
    requested_x = min(max(requested_x, PLAYER_LEFT), map_width - PLAYER_RIGHT)
    requested_y = min(max(requested_y, PLAYER_TOP), map_height - PLAYER_BOTTOM)

    previous_time = _finite(player_state.get("_last_move_at"), now)
    elapsed = min(max(now - previous_time, 0.0), 1.0)
    budget = min(
        MAX_BUDGET,
        max(0.0, _finite(player_state.get("_move_budget"), INITIAL_BUDGET)) + MAX_SPEED * elapsed,
    )
    delta_x = requested_x - current_x
    delta_y = requested_y - current_y
    distance = math.hypot(delta_x, delta_y)
    corrected = False
    if distance > budget and distance > 0:
        scale = budget / distance
        delta_x *= scale
        delta_y *= scale
        corrected = True

    steps = max(1, int(math.ceil(math.hypot(delta_x, delta_y) / MAX_STEP)))
    step_x = delta_x / steps
    step_y = delta_y / steps
    authorized_x = current_x
    authorized_y = current_y
    for _ in range(steps):
        candidate_x = authorized_x + step_x
        if not _collides(region, candidate_x, authorized_y):
            authorized_x = candidate_x
        else:
            corrected = True
        candidate_y = authorized_y + step_y
        if not _collides(region, authorized_x, candidate_y):
            authorized_y = candidate_y
        else:
            corrected = True

    spent = math.hypot(authorized_x - current_x, authorized_y - current_y)
    player_state["_last_move_at"] = now
    player_state["_move_budget"] = max(0.0, budget - spent)
    if abs(authorized_x - requested_x) > 0.01 or abs(authorized_y - requested_y) > 0.01:
        corrected = True
    return round(authorized_x, 2), round(authorized_y, 2), corrected
