"""Tesouro de Eldora (app do dono): acha o herói, entrega ou corrige Gemas e mostra o que foi vendido e dado no mês."""
import re
from datetime import datetime, timedelta, timezone

from bson import ObjectId

from modules import market_manager as mercado
from modules import premium_store_manager as loja
from modules.game_data.classes import CLASSES_DATA, get_class_avatar
from modules.market_manager import InvalidPurchase

LIMITE_POR_VEZ = 10000
BRASILIA = timezone(timedelta(hours=-3))
CAMPOS = {"character_name": 1, "level": 1, "class": 1, "gender": 1, "gems": 1, "eldora_premium": 1}

extrato_col = mercado.db["tesouro_extrato"] if mercado.db is not None else None


def _heroi(doc):
    classe = str(doc.get("class") or "aventureiro").lower()
    premium = loja._obter_status_eldora_premium(doc)
    return {"id": str(doc["_id"]), "nome": doc.get("character_name") or "Sem nome", "nivel": int(doc.get("level") or 1),
            "classe": CLASSES_DATA.get(classe, {}).get("display_name", classe.title()), "foto": get_class_avatar(classe, doc.get("gender")),
            "gemas": int(doc.get("gems") or 0), "premium_ate": loja._serializar_data(premium["expires_at"]) if premium.get("ativo") else None}


def buscar(texto):
    texto = str(texto or "").strip()[:40]
    if len(texto) < 2:
        raise InvalidPurchase("Digite pelo menos 2 letras do nome.")
    achados = mercado.users_col.find({"character_name": {"$regex": re.escape(texto), "$options": "i"}}, CAMPOS).limit(20)
    return [_heroi(d) for d in achados]


def dar_gemas(heroi_id, quantidade, motivo, chave, quem):
    """A chave nasce no app a cada envio: toque repetido ou internet ruim não entrega duas vezes. Número negativo corrige um engano."""
    motivo, chave = str(motivo or "").strip()[:120], str(chave or "")
    if type(quantidade) is not int or not quantidade or abs(quantidade) > LIMITE_POR_VEZ:
        raise InvalidPurchase(f"Escolha uma quantidade de 1 a {LIMITE_POR_VEZ} Gemas.")
    if len(motivo) < 3:
        raise InvalidPurchase("Escreva o motivo.")
    if not re.fullmatch(r"[0-9a-f-]{16,40}", chave) or not ObjectId.is_valid(str(heroi_id or "")):
        raise InvalidPurchase("Envio inválido. Feche e abra o app.")

    def acao(session):
        feito = extrato_col.find_one({"_id": chave}, session=session)
        if feito:
            return feito
        heroi = mercado._player(heroi_id, session)
        filtro = {"_id": heroi["_id"]}
        if quantidade < 0:
            filtro["gems"] = {"$gte": -quantidade}
        if mercado.users_col.update_one(filtro, {"$inc": {"gems": quantidade}}, session=session).modified_count != 1:
            raise InvalidPurchase("O herói não tem essa quantidade de Gemas para retirar.")
        linha = {"_id": chave, "heroi_id": heroi["_id"], "nome": heroi.get("character_name"), "gemas": quantidade, "motivo": motivo,
                 "saldo": int(heroi.get("gems") or 0) + quantidade, "quem": quem, "em": datetime.now(timezone.utc)}
        extrato_col.insert_one(linha, session=session)
        return linha
    linha = mercado._transaction(acao)
    mercado._invalidate(heroi_id)
    return {"nome": linha["nome"], "gemas": linha["gemas"], "saldo": linha["saldo"]}


def historico(mes):
    """mes: 'AAAA-MM' no horário de Brasília."""
    try:
        inicio = datetime.strptime(str(mes), "%Y-%m").replace(tzinfo=BRASILIA)
    except ValueError:
        raise InvalidPurchase("Mês inválido.")
    intervalo = {"$gte": inicio, "$lt": (inicio + timedelta(days=32)).replace(day=1)}
    vendas = list(loja.premium_orders_col.find({"status": loja.STATUS_APROVADO, "aprovado_em": intervalo}))
    dadas = list(extrato_col.find({"em": intervalo}))
    linhas = [{"tipo": "venda", "em": loja._normalizar_datetime_utc(v["aprovado_em"]), "nome": v.get("personagem_nome"), "produto": v.get("pacote_nome") or f"{int(v.get('gemas') or 0)} Gemas",
               "centavos": int(v.get("valor_centavos") or 0), "codigo": v.get("codigo")} for v in vendas]
    linhas += [{"tipo": "dado", "em": loja._normalizar_datetime_utc(d["em"]), "nome": d.get("nome"), "gemas": d["gemas"], "motivo": d["motivo"]} for d in dadas]
    linhas.sort(key=lambda linha: linha["em"], reverse=True)
    return {"total_centavos": sum(int(v.get("valor_centavos") or 0) for v in vendas), "vendas": len(vendas),
            "gemas_dadas": sum(d["gemas"] for d in dadas), "linhas": [{**linha, "em": loja._serializar_data(linha["em"])} for linha in linhas]}
