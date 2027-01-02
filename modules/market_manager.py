"""Mercado: inventário, saldo e anúncio são confirmados na mesma transação."""
from __future__ import annotations
import copy
import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.read_concern import ReadConcern
from pymongo.write_concern import WriteConcern
from modules.player import core
from modules.game_data.items import ITEMS_DATA
from modules.game_data.items_evolution import EVOLUTION_ITEMS_DATA

log = logging.getLogger(__name__)
# Todas as coleções usam o MESMO cliente; sessões não atravessam clientes Mongo.
users_col = core.users_collection
db = users_col.database if users_col is not None else None
market_col = db['market_listings'] if db is not None else None
counters_col = db['counters'] if db is not None else None
sales_col = db['market_sales'] if db is not None else None

SEM_COMERCIO = frozenset({'gems', 'sigilo_protecao', 'ticket_arena', 'chave_da_catacumba', 'cristal_de_abertura'})
DESTAQUE_GEMAS = 5
DESTAQUE_HORAS = 24
DIAS_PRECO_MEDIO = 7

class MarketError(Exception): pass
class ListingNotFound(MarketError): pass
class ListingInactive(MarketError): pass
class InvalidListing(MarketError): pass
class PermissionDenied(MarketError): pass
class InsufficientQuantity(MarketError): pass
class InvalidPurchase(MarketError): pass


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _positive(value, label):
    if isinstance(value, bool) or not re.fullmatch(r'[0-9]+', str(value)):
        raise InvalidListing(f'{label} deve ser um número inteiro positivo.')
    value = int(value)
    if value <= 0 or value > 2**53 - 1:
        raise InvalidListing(f'{label} fora do limite permitido.')
    return value


def _player_id(value):
    if isinstance(value, ObjectId): return value
    if ObjectId.is_valid(str(value)): return ObjectId(str(value))
    if str(value).isdigit(): return int(value)
    raise PermissionDenied('Identificação de jogador inválida.')


def _listing_query(value):
    if isinstance(value, ObjectId) or ObjectId.is_valid(str(value)):
        return {'_id': ObjectId(str(value))}
    return {'id': _positive(value, 'Anúncio')}


def _transaction(callback):
    if market_col is None: raise MarketError('Mercado indisponível.')
    # Sem fallback não transacional: em servidor incompatível, falha sem mover bens.
    with db.client.start_session() as session:
        return session.with_transaction(callback, read_concern=ReadConcern('snapshot'),
                                        write_concern=WriteConcern('majority'))


def _invalidate(*ids):
    for uid in ids:
        core._player_cache.pop(str(uid), None)
        core._player_cache_time.pop(str(uid), None)


def _player(uid, session):
    doc = users_col.find_one({'_id': _player_id(uid)}, session=session)
    if not doc: raise MarketError('Jogador não encontrado.')
    return doc


def _save_inventory(doc, session, delta=None):
    update = {'$set': {'inventory': doc.get('inventory', {})}}
    if delta: update['$inc'] = delta
    result = users_col.update_one({'_id': doc['_id']}, update, session=session)
    if result.matched_count != 1: raise MarketError('Jogador indisponível.')


def _quantity(item):
    return int(item.get('quantity', item.get('qty', item.get('qtd', 1))) if isinstance(item, dict) else item)


def _set_quantity(item, value):
    item['quantity'] = value
    item.pop('qty', None)
    item.pop('qtd', None)


def _payload(listing):
    payload = copy.deepcopy(listing.get('item') or {})
    if isinstance(payload, str): return {'type': 'stack', 'base_id': payload, 'qty': 1}
    if not payload.get('type'):
        if 'durability' in payload or 'upgrade_level' in payload:
            return {'type': 'unique', 'base_id': payload.get('base_id'), 'item': payload}
        payload.update(type='stack', qty=1)
    return payload


def _listing_is_sellable(listing):
    """Reject stale listings for untradable items and upgrade-only tomes."""
    payload = _payload(listing)
    item = payload.get('item') if payload.get('type') == 'unique' else None
    base = (item or {}).get('base_id') or payload.get('base_id') or ''
    base = re.sub(r'_[a-fA-F0-9]{8}$', '', str(base))
    info = ITEMS_DATA.get(base) or {}
    if not info or info.get('tradable') is False:
        return False
    return not (
        info.get('type') == 'skill_book'
        and info.get('skill_tome_purpose', 'learn') != 'learn'
    )


def dados_do_item(key, original):
    """(cópia do item, base no catálogo, dados do catálogo) de uma entrada da mochila."""
    item = copy.deepcopy(original) if isinstance(original, dict) else {'base_id': key}
    base = re.sub(r'_[a-fA-F0-9]{8}$', '', item.get('base_id') or key)
    item['base_id'] = base
    return item, base, ITEMS_DATA.get(base) or {}


def item_unico(item, info):
    # Peça com dados próprios (raridade, atributos) é única mesmo sem marca no catálogo; como pilha, perderia tudo.
    if info.get('slot') and set(item) - {'base_id', 'quantity', 'qty', 'qtd'}: return True
    return info.get('stackable') is False or info.get('type') in {'weapon','armor','helmet','boots','ring','necklace','earring','tool'} or (info.get('stackable') is not True and bool(item.get('durability') or item.get('upgrade_level') or item.get('enchantments')))


def exigir_vendavel(player, key, original):
    """Recusa o que não pode sair deste herói: item sem troca, tomo de aprimorar ou peça equipada."""
    item, base, info = dados_do_item(key, original)
    if not info: raise InvalidListing('Item não cadastrado no catálogo.')
    if item.get('tradable') is False or base in SEM_COMERCIO or not _listing_is_sellable({'item': {'type': 'unique', 'item': item}}):
        raise InvalidListing('Este item não pode ser comercializado.')
    for campo in ('equipment', 'equipment_tools'):
        if key in (player.get(campo) or {}).values(): raise InvalidListing('Desequipe este item antes.')
    return item, base, info


def _deliver(doc, payload, quantity):
    inv = doc.setdefault('inventory', {})
    if payload.get('type') == 'unique':
        item = payload.get('item')
        if not isinstance(item, dict) or not item: raise InvalidPurchase('Equipamento inválido.')
        from modules.player.inventory import backpack_capacity, backpack_slots, _reserved_inventory_slots
        if backpack_slots(doc) + _reserved_inventory_slots(doc) + quantity > backpack_capacity(doc):
            raise InvalidPurchase('Mochila cheia. Libere espaço antes de receber este equipamento.')
        for _ in range(quantity): inv[str(uuid.uuid4())] = copy.deepcopy(item)
        return
    if payload.get('type') != 'stack': raise InvalidPurchase('Tipo de item inválido.')
    base = payload.get('base_id')
    if not isinstance(base, str) or not base: raise InvalidPurchase('Item sem identificação.')
    base = re.sub(r'_[a-fA-F0-9]{8}$', '', base)
    amount = quantity * _positive(payload.get('qty', 1), 'Tamanho do lote')
    from modules.player.inventory import can_add_item
    can_add, reason = can_add_item(doc, base, amount)
    if not can_add:
        raise InvalidPurchase(f'{reason} Libere espaço antes de concluir a compra ou devolução.')
    for key, value in inv.items():
        if (isinstance(value, dict) and value.get('base_id', key) == base) or (not isinstance(value, dict) and key == base):
            if isinstance(value, dict): _set_quantity(value, _quantity(value) + amount)
            else: inv[key] = _quantity(value) + amount
            return
    inv[base] = {'base_id': base, 'quantity': amount}


def _registrar_venda(base_id, currency, quantity, total, session):
    sales_col.insert_one({'base_id': base_id, 'currency': 'ouro' if currency == 'ouro' else 'gemas',
                          'quantity': quantity, 'total': total, 'sold_at': datetime.now(timezone.utc)}, session=session)


def precos_medios():
    """{(item, moeda): {'media': preço por unidade, 'vendidos': unidades}} dos últimos dias."""
    if sales_col is None: return {}
    # O índice com prazo apaga as vendas antigas; criar de novo o mesmo índice não custa nada.
    sales_col.create_index('sold_at', expireAfterSeconds=30 * 86400)
    desde = datetime.now(timezone.utc) - timedelta(days=DIAS_PRECO_MEDIO)
    grupos = sales_col.aggregate([
        {'$match': {'sold_at': {'$gte': desde}}},
        {'$group': {'_id': {'item': '$base_id', 'moeda': '$currency'}, 'total': {'$sum': '$total'}, 'vendidos': {'$sum': '$quantity'}}},
    ])
    return {(g['_id']['item'], g['_id']['moeda']): {'media': g['total'] / g['vendidos'], 'vendidos': g['vendidos']} for g in grupos}


def create_listing(*, seller_id, item_id, total_price, quantity=1, currency='ouro'):
    price = _positive(total_price, 'Preço')
    quantity = _positive(quantity, 'Quantidade')
    currency = {'gema': 'gemas', 'gemas': 'gemas', 'gems': 'gemas', 'ouro': 'ouro', 'gold': 'ouro'}.get(str(currency).strip().lower())
    if not currency: raise InvalidListing('Moeda inválida.')
    if not isinstance(item_id, str) or not item_id: raise InvalidListing('Selecione um item.')

    def commit(session):
        seller = _player(seller_id, session)
        inv = seller.get('inventory', {})
        original = inv.get(item_id)
        if original is None: raise InvalidListing('Item não encontrado na mochila.')
        amount = _quantity(original)
        if quantity > amount: raise InsufficientQuantity(f'Você possui apenas {amount} unidades.')
        item, base, info = exigir_vendavel(seller, item_id, original)
        moeda_configurada = str(info.get('market_currency', '')).strip().lower()
        moeda_obrigatoria = {
            'gold': 'ouro', 'ouro': 'ouro',
            'gem': 'gemas', 'gems': 'gemas', 'gema': 'gemas', 'gemas': 'gemas',
        }.get(moeda_configurada)
        categoria_item = str(info.get('category', '')).strip().lower()
        tipo_item = str(info.get('type', '')).strip().lower()
        somente_gemas = (
            base in EVOLUTION_ITEMS_DATA
            or base.startswith('tomo_')
            or categoria_item in {'runas', 'runa', 'socketable', 'evolucao', 'evolução', 'aprendizado'}
            or tipo_item in {'rune', 'runa', 'skill_book'}
            or moeda_obrigatoria == 'gemas'
        )
        if somente_gemas:
            moeda_obrigatoria = 'gemas'
        if moeda_obrigatoria and currency != moeda_obrigatoria:
            rotulo_moeda = 'Gemas' if moeda_obrigatoria == 'gemas' else 'Ouro'
            raise InvalidListing(f'Este item só pode ser anunciado por {rotulo_moeda}.')
        if somente_gemas:
            preco_minimo = _positive(info.get('market_min_price', 30), 'Preço mínimo')
            if price < preco_minimo:
                raise InvalidListing(f'O preço mínimo deste item é {preco_minimo} Gemas.')
        item['base_id'] = base
        unique = item_unico(item, info)
        if unique:
            if quantity != 1 or amount != 1: raise InvalidListing('Anuncie um equipamento por vez.')
            payload = {'type': 'unique', 'base_id': base, 'item': item}
        else: payload = {'type': 'stack', 'base_id': base, 'qty': 1}
        if quantity == amount: del inv[item_id]
        elif isinstance(original, dict): _set_quantity(inv[item_id], amount - quantity)
        else: inv[item_id] = amount - quantity
        seq = counters_col.find_one_and_update({'_id':'market_id'}, {'$inc':{'seq':1}}, upsert=True, return_document=ReturnDocument.AFTER, session=session)['seq']
        listing = {'id':seq, 'seller_id':str(seller['_id']), 'seller_name':seller.get('character_name','Aventureiro'),
                   'item':payload, 'quantity':quantity, 'unit_price':price // quantity, 'total_price':price,
                   'currency':currency, 'created_at':_now_iso(), 'active':True, 'target_buyer_id':None}
        _save_inventory(seller, session)
        market_col.insert_one(listing, session=session)
        return listing
    result = _transaction(commit)
    _invalidate(seller_id)
    return result


def get_listing(listing_id):
    return market_col.find_one(_listing_query(listing_id)) if market_col is not None else None


def _active(listing_id, session):
    listing = market_col.find_one(_listing_query(listing_id), session=session)
    if not listing: raise ListingNotFound('Anúncio não encontrado.')
    if not listing.get('active') or int(listing.get('quantity',0)) <= 0:
        raise ListingInactive('Anúncio já comprado ou cancelado.')
    if not _listing_is_sellable(listing):
        raise ListingInactive('Este item não pode mais ser vendido no mercado.')
    return listing


def listing_total(listing):
    return int(listing.get('total_price', int(listing.get('unit_price',0)) * int(listing.get('quantity',0))))


async def purchase_listing(*, buyer_id, listing_id, quantity=None, context=None):
    def commit(session):
        listing = _active(listing_id, session)
        if str(listing['seller_id']) == str(buyer_id): raise InvalidPurchase('Você não pode comprar seu próprio anúncio.')
        target = listing.get('target_buyer_id')
        if target is not None and str(target) != str(buyer_id): raise PermissionDenied('Anúncio reservado para outro jogador.')
        available = int(listing['quantity'])
        qty = available if quantity is None else _positive(quantity, 'Quantidade')
        if qty > available: raise InsufficientQuantity('Estoque insuficiente.')
        total = _positive(listing_total(listing), 'Preço do anúncio')
        # Partes recebem o resto inteiro; comprar o lote inteiro preserva o preço exato.
        price = total if qty == available else max(1, total * qty // available)
        if qty < available and price >= total: raise InvalidPurchase('Este anúncio deve ser comprado inteiro.')
        currency = listing.get('currency', 'ouro')
        if currency not in {'ouro','gema','gemas'}: raise InvalidPurchase('Moeda inválida no anúncio.')
        field = 'gold' if currency == 'ouro' else 'gems'
        buyer = _player(buyer_id, session)
        seller = _player(listing['seller_id'], session)
        if int(buyer.get(field,0) or 0) < price: raise InvalidPurchase('Saldo insuficiente.')
        _deliver(buyer, _payload(listing), qty)
        _save_inventory(buyer, session, {field:-price})
        tax = price // 10
        result = users_col.update_one({'_id':seller['_id']}, {'$inc':{field:price-tax}}, session=session)
        if result.matched_count != 1: raise MarketError('Falha ao creditar o vendedor.')
        remaining = available - qty
        changes = {'quantity':remaining, 'total_price':total-price, 'active':remaining > 0}
        if not remaining: changes['sold_at'] = _now_iso()
        market_col.update_one({'_id':listing['_id']}, {'$set':changes}, session=session)
        payload = _payload(listing)
        # Equipamento tem refino e runas próprios: a média entre peças diferentes enganaria.
        if payload.get('type') == 'stack':
            _registrar_venda(payload['base_id'], currency, qty * int(payload.get('qty', 1)), price, session)
        listing.update(changes, tax=tax, seller_amount=price-tax)
        return listing, price
    result = _transaction(commit)
    _invalidate(buyer_id, result[0]['seller_id'])
    return result


async def cancel_listing(listing_id, *, seller_id):
    def commit(session):
        listing = _active(listing_id, session)
        if str(listing['seller_id']) != str(seller_id): raise PermissionDenied('Você não pode cancelar o anúncio de outro jogador.')
        seller = _player(seller_id, session)
        _deliver(seller, _payload(listing), int(listing['quantity']))
        _save_inventory(seller, session)
        market_col.update_one({'_id':listing['_id']}, {'$set':{'active':False,'cancelled_at':_now_iso()}}, session=session)
        return listing
    result = _transaction(commit)
    _invalidate(seller_id)
    return result


def highlight_listing(listing_id, *, seller_id):
    """Põe o anúncio no topo por um dia. As Gemas saem do jogo."""
    def commit(session):
        listing = _active(listing_id, session)
        if str(listing['seller_id']) != str(seller_id): raise PermissionDenied('Você só pode destacar os seus anúncios.')
        if str(listing.get('destaque_ate') or '') > _now_iso(): raise InvalidListing('Este anúncio já está em destaque.')
        pago = users_col.update_one({'_id':_player_id(seller_id), 'gems':{'$gte':DESTAQUE_GEMAS}}, {'$inc':{'gems':-DESTAQUE_GEMAS}}, session=session)
        if pago.modified_count != 1: raise InvalidPurchase(f'O destaque custa {DESTAQUE_GEMAS} Gemas.')
        ate = (datetime.now(timezone.utc) + timedelta(hours=DESTAQUE_HORAS)).isoformat()
        market_col.update_one({'_id':listing['_id']}, {'$set':{'destaque_ate':ate}}, session=session)
        return {**listing, 'destaque_ate':ate}
    result = _transaction(commit)
    _invalidate(seller_id)
    return result


def list_active(*, region_key=None, base_id=None, sort_by='created_at', ascending=False,
                page=1, page_size=20, price_per_unit=False, viewer_id=None):
    if market_col is None: return []
    query = {'active':True, 'quantity':{'$gt':0}}
    if region_key: query['region_key'] = region_key
    if base_id: query['item.base_id'] = base_id
    query['target_buyer_id'] = None
    if viewer_id:
        variants = [str(viewer_id), _player_id(viewer_id)]
        query.pop('target_buyer_id')
        query['$or'] = [{'target_buyer_id':None}, {'target_buyer_id':{'$in':variants}}, {'seller_id':{'$in':variants}}]
    listings = list(market_col.find(query).sort('unit_price' if sort_by == 'price' else 'created_at', 1 if ascending else -1).skip((max(1,page)-1)*page_size).limit(page_size))
    if page == 1:
        # Quem pagou o destaque aparece primeiro, mesmo que o anúncio já tenha saído da primeira página.
        destaques = list(market_col.find({**query, 'destaque_ate':{'$gt':_now_iso()}}).sort('destaque_ate', -1).limit(page_size))
        ids = {listing['_id'] for listing in destaques}
        listings = destaques + [listing for listing in listings if listing['_id'] not in ids]
    return [listing for listing in listings if _listing_is_sellable(listing)]


def list_by_seller(seller_id):
    if market_col is None: return []
    listings = list(market_col.find({'active':True,'seller_id':{'$in':[str(seller_id),_player_id(seller_id)]}}))
    return [listing for listing in listings if _listing_is_sellable(listing)]
