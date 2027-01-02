"""Baú da família: um só por conta, dividido entre todos os heróis dela. Comprado e ampliado com Gemas."""
import copy

from modules import market_manager as mercado
from modules.market_manager import MarketError, InsufficientQuantity, InvalidPurchase
from modules.player.inventory import MAX_STACK_QUANTITY

BAUS = {
    1: {"espacos": 40, "gemas": 100},
    2: {"espacos": 80, "gemas": 250},
    3: {"espacos": 120, "gemas": 500},
}

baus_col = mercado.db["baus_familia"] if mercado.db is not None else None


def _bau(conta_id, session=None):
    return baus_col.find_one({"_id": str(conta_id)}, session=session) or {"_id": str(conta_id), "nivel": 0, "itens": {}}


def _gravar(bau, session):
    baus_col.update_one({"_id": bau["_id"]}, {"$set": {"nivel": bau["nivel"], "itens": bau["itens"]}}, upsert=True, session=session)


def _quantidade(valor):
    return mercado._quantity(valor)


def ver(player, conta_id):
    bau = _bau(conta_id)
    atual, proximo = BAUS.get(bau["nivel"]), BAUS.get(bau["nivel"] + 1)
    mochila = {}
    for chave, valor in (player.get("inventory") or {}).items():
        try:
            mercado.exigir_vendavel(player, chave, valor)
        except (MarketError, TypeError, ValueError):
            continue
        mochila[chave] = valor
    return {
        "nivel": bau["nivel"], "espacos": atual["espacos"] if atual else 0, "itens": bau["itens"], "mochila": mochila,
        "gemas": int(player.get("gems", 0) or 0),
        "proximo": {"nivel": bau["nivel"] + 1, **proximo} if proximo else None,
    }


def comprar(player_id, conta_id, nivel):
    """`nivel` é o que o jogador viu na tela: dois toques no botão não compram dois níveis."""
    def acao(session):
        bau = _bau(conta_id, session)
        plano = BAUS.get(bau["nivel"] + 1)
        if not plano:
            raise InvalidPurchase("O baú já está no tamanho máximo.")
        if nivel != bau["nivel"] + 1:
            raise InvalidPurchase("O baú mudou. Abra de novo para conferir.")
        pago = mercado.users_col.update_one({"_id": mercado._player_id(player_id), "gems": {"$gte": plano["gemas"]}},
                                            {"$inc": {"gems": -plano["gemas"]}}, session=session)
        if pago.modified_count != 1:
            raise InvalidPurchase(f"Gemas insuficientes. O baú custa {plano['gemas']} Gemas.")
        bau["nivel"] += 1
        _gravar(bau, session)
        return plano
    plano = mercado._transaction(acao)
    mercado._invalidate(player_id)
    return plano


def _tirar(itens, chave, valor, quantidade):
    resto = _quantidade(valor) - quantidade
    if not resto:
        del itens[chave]
    elif isinstance(valor, dict):
        mercado._set_quantity(itens[chave], resto)
    else:
        itens[chave] = resto


def guardar(player_id, conta_id, chave, quantidade):
    quantidade = mercado._positive(quantidade, "Quantidade")

    def acao(session):
        player, bau = mercado._player(player_id, session), _bau(conta_id, session)
        if not bau["nivel"]:
            raise InvalidPurchase("Compre o baú antes de guardar itens.")
        inventario = player.get("inventory") or {}
        original = inventario.get(chave) if isinstance(chave, str) else None
        if original is None:
            raise MarketError("Item não encontrado na mochila.")
        item, base, info = mercado.exigir_vendavel(player, chave, original)
        if quantidade > _quantidade(original):
            raise InsufficientQuantity(f"Você possui apenas {_quantidade(original)} unidades.")
        itens, unico = bau["itens"], mercado.item_unico(item, info)
        destino = chave if unico else base
        if destino not in itens and len(itens) >= BAUS[bau["nivel"]]["espacos"]:
            raise MarketError("O baú está cheio.")
        if unico:
            if destino in itens or _quantidade(original) != 1:
                raise MarketError("Este equipamento não pode ser guardado.")
            itens[destino] = copy.deepcopy(original)
        else:
            total = _quantidade(itens.get(destino, 0)) + quantidade
            if total > MAX_STACK_QUANTITY:
                raise MarketError(f"Cada pilha comporta até {MAX_STACK_QUANTITY} unidades.")
            itens[destino] = {"base_id": base, "quantity": total}
        _tirar(inventario, chave, original, quantidade)
        mercado._save_inventory(player, session)
        _gravar(bau, session)
    mercado._transaction(acao)
    mercado._invalidate(player_id)


def retirar(player_id, conta_id, chave, quantidade):
    quantidade = mercado._positive(quantidade, "Quantidade")

    def acao(session):
        player, bau = mercado._player(player_id, session), _bau(conta_id, session)
        original = bau["itens"].get(chave) if isinstance(chave, str) else None
        if original is None:
            raise MarketError("Este item já saiu do baú.")
        if quantidade > _quantidade(original):
            raise InsufficientQuantity(f"O baú tem apenas {_quantidade(original)} unidades.")
        item, base, info = mercado.dados_do_item(chave, original)
        pacote = {"type": "unique", "item": item} if mercado.item_unico(item, info) else {"type": "stack", "base_id": base, "qty": 1}
        mercado._deliver(player, pacote, quantidade)
        _tirar(bau["itens"], chave, original, quantidade)
        mercado._save_inventory(player, session)
        _gravar(bau, session)
    mercado._transaction(acao)
    mercado._invalidate(player_id)
