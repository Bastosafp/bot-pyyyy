import os
import tempfile
import unittest
from pathlib import Path

from modules.versao_jogo import calcular_versao


class VersaoJogoTest(unittest.TestCase):
    def criar(self, raiz, nome, quando):
        arquivo = Path(raiz, nome)
        arquivo.parent.mkdir(parents=True, exist_ok=True)
        arquivo.write_text("")
        os.utime(arquivo, (quando, quando))

    def test_usa_o_arquivo_mais_novo_no_horario_de_brasilia(self):
        with tempfile.TemporaryDirectory() as raiz:
            self.criar(raiz, "main.py", 1_000_000_000)
            self.criar(raiz, "static/js/mapa.js", 1_798_651_920)  # 30/12/2026 17:32 UTC
            self.criar(raiz, "static/js/dados.json", 1_900_000_000)  # dados não são versão
            self.assertEqual(calcular_versao(raiz), "2026.12.30-1432")

    def test_sem_arquivos_nao_quebra(self):
        with tempfile.TemporaryDirectory() as raiz:
            self.assertEqual(calcular_versao(raiz), "")


if __name__ == "__main__":
    unittest.main()
