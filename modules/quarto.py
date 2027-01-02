"""Decoração do quarto: cinco lugares fixos e três temas. O que se compra é da conta toda. Só aparência."""
from modules import market_manager as mercado
from modules.market_manager import InvalidPurchase
from modules.skill_progression import dia_de_treino

PECAS = ("tapete", "canto", "luz", "parede", "cama")
TEMAS = {
    "aconchego": {"nome": "Aconchego", "moeda": "gold", "precos": (600, 600, 800, 800, 1200), "desconto": 0},
    "bosque": {"nome": "Bosque Encantado", "moeda": "gems", "precos": (30, 30, 40, 40, 60), "desconto": 25},
    "real": {"nome": "Salão Real", "moeda": "gems", "precos": (30, 30, 40, 40, 60), "desconto": 25},
}
NOME_DA_MOEDA = {"gold": "Ouro insuficiente.", "gems": "Gemas insuficientes."}
ABATES_PARA_DOMINAR = 50  # o mesmo número que completa a página no Bestiário

quartos_col = mercado.db["quartos"] if mercado.db is not None else None


def _quarto(conta_id, session=None):
    return {"tem": [], "em_uso": {}, **(quartos_col.find_one({"_id": str(conta_id)}, session=session) or {"_id": str(conta_id)})}


def _gravar(quarto, session):
    quartos_col.update_one({"_id": quarto["_id"]}, {"$set": {"tem": quarto["tem"], "em_uso": quarto["em_uso"]}}, upsert=True, session=session)


def _preco(tema, pecas, tem):
    """Preço do que falta. O tema completo tem desconto; a peça avulsa, não."""
    dados = TEMAS[tema]
    total = sum(preco for peca, preco in zip(PECAS, dados["precos"]) if peca in pecas and f"{tema}_{peca}" not in tem)
    return total if len(pecas) < len(PECAS) else -(-total * (100 - dados["desconto"]) // 100)


def trofeus(herois):
    """Conquistas somadas da conta: o recorde da Torre e quantos monstros diferentes já foram dominados."""
    recorde, dominados = 0, set()
    for heroi in herois:
        for modo in (heroi.get("torre") or {}).values():
            recorde = max(recorde, int((modo or {}).get("recorde", 0) or 0))
        dominados |= {mob for mob, abates in (heroi.get("bestiario") or {}).items() if int(abates or 0) >= ABATES_PARA_DOMINAR}
    return {"torre": recorde, "bestiario": len(dominados)}


def ver(player, conta_id, herois):
    quarto = _quarto(conta_id)
    return {
        "tem": quarto["tem"], "em_uso": quarto["em_uso"], "trofeus": trofeus(herois), "pecas": PECAS,
        "ouro": int(player.get("gold", 0) or 0), "gemas": int(player.get("gems", 0) or 0),
        "temas": [{"id": tema, "nome": dados["nome"], "moeda": dados["moeda"], "precos": dict(zip(PECAS, dados["precos"])),
                   "completo": _preco(tema, PECAS, quarto["tem"])} for tema, dados in TEMAS.items()],
    }


def comprar(player_id, conta_id, tema, peca, preco):
    """`peca` vazia compra o que falta do tema. `preco` é o que a pessoa viu na tela: se mudou, não cobra."""
    if tema not in TEMAS or (peca and peca not in PECAS):
        raise InvalidPurchase("Esta decoração não existe.")
    pecas = (peca,) if peca else PECAS

    def acao(session):
        quarto = _quarto(conta_id, session)
        novas = [f"{tema}_{p}" for p in pecas if f"{tema}_{p}" not in quarto["tem"]]
        if not novas:
            raise InvalidPurchase("Você já tem esta decoração.")
        custo, moeda = _preco(tema, pecas, quarto["tem"]), TEMAS[tema]["moeda"]
        if preco != custo:
            raise InvalidPurchase("O preço mudou. Abra a decoração de novo para conferir.")
        pago = mercado.users_col.update_one({"_id": mercado._player_id(player_id), moeda: {"$gte": custo}}, {"$inc": {moeda: -custo}}, session=session)
        if pago.modified_count != 1:
            raise InvalidPurchase(NOME_DA_MOEDA[moeda])
        _gravar({**quarto, "tem": quarto["tem"] + novas, "em_uso": {**quarto["em_uso"], **{p: tema for p in pecas}}}, session)
    mercado._transaction(acao)
    mercado._invalidate(player_id)


def usar(conta_id, escolha):
    """`escolha` é {peça: tema}; tema vazio volta a peça original do quarto."""
    if not isinstance(escolha, dict) or not escolha or any(p not in PECAS for p in escolha):
        raise InvalidPurchase("Esta decoração não existe.")

    def acao(session):
        quarto = _quarto(conta_id, session)
        if any(tema and f"{tema}_{peca}" not in quarto["tem"] for peca, tema in escolha.items()):
            raise InvalidPurchase("Você ainda não tem esta decoração.")
        em_uso = {peca: tema for peca, tema in {**quarto["em_uso"], **escolha}.items() if tema}
        _gravar({**quarto, "em_uso": em_uso}, session)
    mercado._transaction(acao)


def descansar(player, vida_cheia, mana_cheia):
    """Uma noite na cama por dia e por herói: vida e mana cheias."""
    if int(player.get("current_hp", vida_cheia)) >= vida_cheia and int(player.get("current_mp", mana_cheia)) >= mana_cheia:
        raise mercado.MarketError("Sua vida e sua mana já estão cheias. Guarde o descanso para quando precisar.")
    hoje = dia_de_treino()
    feito = mercado.users_col.update_one({"_id": player["_id"], "descanso_dia": {"$ne": hoje}},
                                         {"$set": {"current_hp": vida_cheia, "current_mp": mana_cheia, "descanso_dia": hoje}})
    if feito.modified_count != 1:
        raise mercado.MarketError("Você já descansou hoje. Amanhã a cama te espera.")
    mercado._invalidate(player["_id"])
