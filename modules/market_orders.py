"""Pedidos de compra do Mercado: quem procura um item reserva as Gemas e espera um vendedor."""
from __future__ import annotations
import copy
from datetime import datetime, timezone
from bson import ObjectId

from modules import market_manager as mercado
from modules.game_data.items import ITEMS_DATA

orders_col = mercado.db['market_orders'] if mercado.db is not None else None
MAX_PEDIDOS_ABERTOS = 5
TOTAL_MINIMO = 30
MAX_QUANTIDADE = 500  # o mesmo limite de uma pilha da mochila
TIPOS_UNICOS = frozenset({'weapon', 'armor', 'helmet', 'boots', 'ring', 'necklace', 'earring', 'tool',
                          'equipamento', 'arma', 'armadura', 'acessorio', 'ferramenta'})


def pode_pedir(base_id) -> bool:
    """Só o que empilha na mochila: equipamento tem refino próprio e se compra vendo o anúncio."""
    info = ITEMS_DATA.get(base_id) or {}
    return (
        bool(info) and base_id not in mercado.SEM_COMERCIO
        and info.get('stackable') is not False and info.get('type') not in TIPOS_UNICOS and not info.get('slot')
        and mercado._listing_is_sellable({'item': {'type': 'stack', 'base_id': base_id, 'qty': 1}})
    )


def _aberto(order_id, session):
    if not ObjectId.is_valid(str(order_id)): raise mercado.InvalidPurchase('Pedido inválido.')
    pedido = orders_col.find_one({'_id': ObjectId(str(order_id))}, session=session)
    if not pedido or not pedido.get('active'): raise mercado.InvalidPurchase('Este pedido já foi atendido ou cancelado.')
    return pedido


def criar(*, buyer_id, base_id, quantity, unit_price):
    quantity = mercado._positive(quantity, 'Quantidade')
    unit_price = mercado._positive(unit_price, 'Preço')
    if not isinstance(base_id, str) or not pode_pedir(base_id): raise mercado.InvalidListing('Este item não pode ser pedido.')
    if quantity > MAX_QUANTIDADE: raise mercado.InvalidListing(f'Peça no máximo {MAX_QUANTIDADE} unidades por vez.')
    total = quantity * unit_price
    if total < TOTAL_MINIMO: raise mercado.InvalidListing(f'O pedido precisa somar pelo menos {TOTAL_MINIMO} Gemas.')

    def commit(session):
        comprador = mercado._player(buyer_id, session)
        dono = str(comprador['_id'])
        # O débito vem antes da contagem: dois pedidos ao mesmo tempo disputam o mesmo herói e um deles recomeça.
        pago = mercado.users_col.update_one({'_id': comprador['_id'], 'gems': {'$gte': total}}, {'$inc': {'gems': -total}}, session=session)
        if pago.modified_count != 1: raise mercado.InvalidPurchase(f'Você precisa de {total} Gemas para reservar este pedido.')
        if orders_col.count_documents({'buyer_id': dono, 'active': True}, session=session) >= MAX_PEDIDOS_ABERTOS:
            raise mercado.InvalidListing(f'Você já tem {MAX_PEDIDOS_ABERTOS} pedidos abertos.')
        pedido = {'buyer_id': dono, 'buyer_name': comprador.get('character_name', 'Aventureiro'), 'base_id': base_id,
                  'quantity': quantity, 'remaining': quantity, 'unit_price': unit_price, 'paid': 0,
                  'active': True, 'created_at': datetime.now(timezone.utc)}
        orders_col.insert_one(pedido, session=session)
        return pedido
    pedido = mercado._transaction(commit)
    mercado._invalidate(buyer_id)
    return pedido


def _retirar(jogador, base_id, quantidade):
    """Tira as unidades das pilhas do vendedor, sem tocar em unidades marcadas como sem troca."""
    inventario, falta = jogador.setdefault('inventory', {}), quantidade
    for chave, valor in list(inventario.items()):
        dono = valor.get('base_id', chave) if isinstance(valor, dict) else chave
        if not falta or dono != base_id or (isinstance(valor, dict) and valor.get('tradable') is False): continue
        tem = mercado._quantity(valor)
        usa = min(tem, falta)
        if usa <= 0: continue
        falta -= usa
        if usa == tem: del inventario[chave]
        elif isinstance(valor, dict):
            novo = copy.deepcopy(valor)
            mercado._set_quantity(novo, tem - usa)
            inventario[chave] = novo
        else: inventario[chave] = tem - usa
    if falta: raise mercado.InsufficientQuantity(f'Você possui apenas {quantidade - falta} unidades deste item.')


def atender(*, seller_id, order_id, quantity):
    quantity = mercado._positive(quantity, 'Quantidade')

    def commit(session):
        pedido = _aberto(order_id, session)
        if pedido['buyer_id'] == str(seller_id): raise mercado.InvalidPurchase('Este pedido é seu.')
        if quantity > pedido['remaining']: raise mercado.InsufficientQuantity(f"O pedido só precisa de mais {pedido['remaining']}.")
        if not pode_pedir(pedido['base_id']): raise mercado.InvalidListing('Este item não pode mais ser vendido no mercado.')
        vendedor = mercado._player(seller_id, session)
        comprador = mercado._player(pedido['buyer_id'], session)
        _retirar(vendedor, pedido['base_id'], quantity)
        try:
            mercado._deliver(comprador, {'type': 'stack', 'base_id': pedido['base_id'], 'qty': 1}, quantity)
        except mercado.InvalidPurchase:
            raise mercado.InvalidPurchase('A mochila de quem pediu está cheia. Tente mais tarde.') from None
        valor = quantity * pedido['unit_price']
        pago = pedido['paid'] + valor
        # A taxa é contada sobre o pedido inteiro: entregar de um em um não a diminui.
        taxa = pago // 10 - pedido['paid'] // 10
        mercado._save_inventory(vendedor, session, {'gems': valor - taxa})
        mercado._save_inventory(comprador, session)
        restante = pedido['remaining'] - quantity
        mudou = {'remaining': restante, 'paid': pago, 'active': restante > 0}
        orders_col.update_one({'_id': pedido['_id']}, {'$set': mudou}, session=session)
        mercado._registrar_venda(pedido['base_id'], 'gemas', quantity, valor, session)
        return {**pedido, **mudou, 'recebido': valor - taxa, 'taxa': taxa}
    pedido = mercado._transaction(commit)
    mercado._invalidate(seller_id, pedido['buyer_id'])
    return pedido


def cancelar(*, buyer_id, order_id):
    def commit(session):
        pedido = _aberto(order_id, session)
        if pedido['buyer_id'] != str(buyer_id): raise mercado.PermissionDenied('Este pedido é de outro jogador.')
        devolver = pedido['remaining'] * pedido['unit_price']
        devolvido = mercado.users_col.update_one({'_id': mercado._player_id(buyer_id)}, {'$inc': {'gems': devolver}}, session=session)
        if devolvido.matched_count != 1: raise mercado.MarketError('Jogador indisponível.')
        orders_col.update_one({'_id': pedido['_id']}, {'$set': {'active': False}}, session=session)
        return {**pedido, 'devolvido': devolver}
    pedido = mercado._transaction(commit)
    mercado._invalidate(buyer_id)
    return pedido


def abertos(limite=100):
    if orders_col is None: return []
    return list(orders_col.find({'active': True}).sort('created_at', -1).limit(limite))
