"""A escolha de classe do nível 5 só aceita classes iniciais (tier 1) no servidor."""
import re
import unittest
from pathlib import Path

from modules.game_data.classes import CLASSES_DATA

RAIZ = Path(__file__).resolve().parents[1]


class TestEscolhaClasse(unittest.TestCase):
    def test_toda_classe_oferecida_na_tela_e_inicial(self):
        tela = (RAIZ / "static/js/npcs_engine.js").read_text(encoding="utf-8")
        ids = set(re.findall(r"id: '(\w+)', nome: '[^']+', cor:", tela))
        self.assertEqual(len(ids), 10)
        for classe in ids:
            self.assertEqual(CLASSES_DATA[classe]["tier"], 1, classe)

    def test_servidor_recusa_classe_evoluida(self):
        rota = (RAIZ / "main.py").read_text(encoding="utf-8").split("def escolher_classe():")[1].split("@app.route")[0]
        self.assertIn('dados_classe.get("tier") != 1', rota)


if __name__ == "__main__":
    unittest.main()
