"""Versão mostrada em Configurações > Conta: a data do arquivo mais novo do jogo, no horário de Brasília."""
from datetime import datetime, timedelta, timezone
from pathlib import Path

PASTAS = ("modules", "rotas", "pvp", "templates", "static/js", "static/css", "static/capital3d")
TIPOS = {".py", ".js", ".css", ".html"}
BRASILIA = timezone(timedelta(hours=-3))


def calcular_versao(raiz):
    raiz = Path(raiz)
    arquivos = [raiz / "main.py", *(a for pasta in PASTAS for a in (raiz / pasta).rglob("*"))]
    datas = [a.stat().st_mtime for a in arquivos if a.suffix in TIPOS and a.is_file()]
    return datetime.fromtimestamp(max(datas), BRASILIA).strftime("%Y.%m.%d-%H%M") if datas else ""
