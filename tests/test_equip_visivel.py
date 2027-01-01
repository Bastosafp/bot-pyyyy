import unittest

from modules.player.aparencia import equip_visivel


class EquipVisivel(unittest.TestCase):
    def test_mostra_so_o_que_esta_vestido(self):
        personagem = {'equipment': {'arma': 'a1', 'elmo': None, 'anel': 'sumiu'},
                      'inventory': {'a1': {'base_id': 'cajado_vigilia_necromante'}, 'b2': {'base_id': 'guardado'}, 'ouro': 10}}
        self.assertEqual(equip_visivel(personagem), ['cajado_vigilia_necromante'])

    def test_personagem_novo_sem_mochila(self):
        self.assertEqual(equip_visivel({}), [])
        self.assertEqual(equip_visivel({'equipment': None, 'inventory': None}), [])


if __name__ == '__main__':
    unittest.main()
