import ast
import unittest
from pathlib import Path


def carregar():
    """Pega só a função de main.py, sem ligar o servidor."""
    arvore = ast.parse((Path(__file__).resolve().parents[1] / 'main.py').read_text(encoding='utf-8'))
    funcao = next(n for n in arvore.body if isinstance(n, ast.FunctionDef) and n.name == '_equip_visivel')
    espaco = {}
    exec(compile(ast.Module([funcao], []), 'main.py', 'exec'), espaco)
    return espaco['_equip_visivel']


class EquipVisivel(unittest.TestCase):
    def test_mostra_so_o_que_esta_vestido(self):
        personagem = {'equipment': {'arma': 'a1', 'elmo': None, 'anel': 'sumiu'},
                      'inventory': {'a1': {'base_id': 'cajado_vigilia_necromante'}, 'b2': {'base_id': 'guardado'}, 'ouro': 10}}
        self.assertEqual(carregar()(personagem), ['cajado_vigilia_necromante'])

    def test_personagem_novo_sem_mochila(self):
        self.assertEqual(carregar()({}), [])
        self.assertEqual(carregar()({'equipment': None, 'inventory': None}), [])


if __name__ == '__main__':
    unittest.main()
