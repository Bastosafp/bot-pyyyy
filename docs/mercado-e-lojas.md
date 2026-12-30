# Mercado e lojas: o que ajustar e onde

- **Pedidos de compra** (`modules/market_orders.py`): só Gemas, mínimo de 30 por pedido, 5 pedidos abertos por herói. As Gemas saem ao criar e voltam ao cancelar. A taxa de 10% é contada sobre o pedido inteiro, então entregar de um em um não a diminui.
- **Preço médio** (`precos_medios` em `modules/market_manager.py`): vendas dos últimos 7 dias, na coleção `market_sales`, que se limpa sozinha em 30 dias. Equipamentos ficam de fora.
- **Destaque** (`DESTAQUE_GEMAS`, `DESTAQUE_HORAS`): 5 Gemas por 24 horas. As Gemas saem do jogo.
- **Pacote de iniciante** (`PACOTE_INICIANTE` em `modules/premium_store_registry.py`): R$ 5, uma vez por herói, aprovado no painel como os outros pedidos. `ativo: False` tira da loja.
- **Visuais por temporada** (`modules/game_data/visuais_temporada.py`): datas, preços e lista. Banner novo também precisa entrar em `static/js/perfil_visual.js`.
- Skins e banners pagos só podem ser vestidos por quem os tem (`pode_vestir`, usado em `/api/perfil/atualizar`).

O mercado usa transações: para testar localmente, o MongoDB precisa rodar com `--replSet`.
