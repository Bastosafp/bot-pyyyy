"""Aura, brilho na arma e rastro nos passos, vendidos por Gemas. São só aparência: não mudam nenhum atributo.

O desenho de cada um fica em static/capital3d/visuais.js, com o mesmo nome depois do primeiro "_".
"""

PARTES = ("aura", "arma", "rastro")
CAMPO, EM_USO = "unlocked_efeitos", "efeitos"
PRECOS = {"rastro": 80, "arma": 120, "aura": 200}


def _efeito(parte, nome, descricao):
    return {"tipo": "efeito", "parte": parte, "nome": nome, "descricao": descricao, "gemas": PRECOS[parte]}


EFEITOS = {
    "aura_chama_mana": _efeito("aura", "Chama de Mana", "Aura: fogo azul em volta do corpo, sobre um círculo de runas."),
    "aura_luz_real": _efeito("aura", "Luz do Reino", "Aura: chamas douradas e estrelas, sobre o sol do reino."),
    "aura_veu_almas": _efeito("aura", "Véu das Almas", "Aura: fogo roxo com almas girando em volta."),
    "aura_danca_petalas": _efeito("aura", "Dança das Pétalas", "Aura: pétalas ao vento, sobre uma roda de flores."),
    "arma_fogo": _efeito("arma", "Lâmina de Fogo", "Brilho: a arma pega fogo e solta brasas."),
    "arma_gelo": _efeito("arma", "Lâmina de Gelo", "Brilho: a arma congela e solta flocos de neve."),
    "arma_raio": _efeito("arma", "Lâmina do Trovão", "Brilho: raios violeta correm pela arma."),
    "arma_sagrada": _efeito("arma", "Lâmina Sagrada", "Brilho: a arma reluz em ouro."),
    "rastro_brasas": _efeito("rastro", "Passos de Brasa", "Rastro: cada passo deixa uma pequena chama."),
    "rastro_flores": _efeito("rastro", "Passos da Primavera", "Rastro: flores nascem por onde você anda."),
    "rastro_gelo": _efeito("rastro", "Passos de Gelo", "Rastro: cada passo deixa cristais de gelo."),
    "rastro_estrelas": _efeito("rastro", "Passos de Estrela", "Rastro: cada passo deixa uma estrela acesa."),
}


def possuidos(jogador):
    return [e for e in (jogador.get(CAMPO) or []) if e in EFEITOS]


def em_uso(jogador):
    """O que os outros veem: só o que a pessoa tem, um de cada parte."""
    escolhidos, meus = jogador.get(EM_USO), possuidos(jogador)
    if not isinstance(escolhidos, dict):
        return {}
    return {parte: escolhidos[parte] for parte in PARTES
            if escolhidos.get(parte) in meus and EFEITOS[escolhidos[parte]]["parte"] == parte}
