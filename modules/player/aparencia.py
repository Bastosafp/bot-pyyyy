"""Como o personagem aparece para os outros: o corpo e as peças que veste."""


def equip_visivel(personagem):
    inventario = personagem.get('inventory') or {}
    vestidos = (inventario.get(uid) for uid in (personagem.get('equipment') or {}).values() if uid)
    return [str(item['base_id']) for item in vestidos if isinstance(item, dict) and item.get('base_id')]


def skin_do_personagem(player):
    skin = player.get('equipped_skin') or player.get('skin_equipada')
    if skin and skin != 'padrao':
        return str(skin)
    classe = str(player.get('class') or player.get('class_key') or 'aventureiro').strip().lower()
    if classe in ('aprendiz', 'aventureiro'):
        classe = 'aventureiro'
    genero = 'f' if str(player.get('gender', 'masculino')).lower() == 'feminino' else 'm'
    return f'{classe}_{genero}'
