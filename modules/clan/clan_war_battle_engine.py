# ============================================================
# ⚔️ MUNDO DE ELDORA - BATALHA DA GUERRA DE CLÃS
# ============================================================

from __future__ import annotations

from datetime import (
    datetime,
    timezone,
)

from bson import ObjectId

from modules.player.core import (
    db,
    users_collection,
)

from modules.player.combat_stats import (
    get_combat_stats_sync,
)

from modules.player.aparencia import equip_visivel, skin_do_personagem

from .clan_war_registry import (
    GUERRA_STATUS_EM_ANDAMENTO,
    GUERRA_STATUS_FINALIZADA,
)


# ============================================================
# 🗄️ COLEÇÃO
# ============================================================

clan_wars_collection = db[
    "clan_wars"
]


# ============================================================
# ⚔️ ESTADOS DA BATALHA
# ============================================================

BATALHA_STATUS_PREPARADA = (
    "preparada"
)

BATALHA_STATUS_FINALIZADA = (
    "finalizada"
)

# ============================================================
# 🔧 HELPERS
# ============================================================

def _agora():
    return datetime.now(
        timezone.utc
    )


def _object_id(
    valor,
):
    if isinstance(
        valor,
        ObjectId,
    ):
        return valor


    if valor is None:
        return None


    texto = str(
        valor
    ).strip()


    if not ObjectId.is_valid(
        texto
    ):
        return None


    return ObjectId(
        texto
    )


def _aplicar_desgaste_batalha_clan(batalha):
    """Aplica uma vez 1 ponto em cada item dos combatentes da frente encerrada."""
    if batalha.get("desgaste_durabilidade_concluido"):
        return

    from modules.combat.durability import apply_combat_end_wear_once
    from modules.player.core import clear_all_player_cache

    for combatente in batalha.get("combatentes", []) or []:
        player_id = combatente.get("user_id")
        player_oid = _object_id(player_id)
        if not player_oid:
            continue

        player_db = users_collection.find_one({"_id": player_oid})
        if not player_db:
            continue

        apply_combat_end_wear_once(player_db, batalha, str(player_oid), amount=1)
        users_collection.update_one(
            {"_id": player_oid},
            {"$set": {"inventory": player_db.get("inventory", {})}},
        )

    batalha["desgaste_durabilidade_concluido"] = True
    clear_all_player_cache()


def _localizar_frente(
    guerra,
    numero_frente,
):
    for frente in (
        guerra.get(
            "frentes",
            []
        )
        or []
    ):

        try:

            numero = int(
                frente.get(
                    "numero",
                    0
                )
                or 0
            )

        except (
            TypeError,
            ValueError,
        ):

            numero = 0


        if (
            numero
            ==
            numero_frente
        ):

            return frente


    return None

# ============================================================
# 💾 CAMPOS OFICIAIS DA FRENTE
# ============================================================

def _montar_campos_persistencia_batalha(
    batalha,
    agora,
    batalha_finalizada=False,
    vencedor_clan_id=None,
):
    """
    Monta os campos que serão persistidos
    na mesma atualização atômica da ação.

    Quando a batalha termina, registra também
    o resultado oficial da Frente.
    """

    campos = {

        "frentes.$.batalha":
            batalha,

        "atualizado_em":
            agora,
    }


    if batalha_finalizada:

        vencedor_id = _object_id(
            vencedor_clan_id
        )


        if vencedor_id:

            campos.update({

                "frentes.$.status":
                    GUERRA_STATUS_FINALIZADA,

                "frentes.$.resultado.vencedor_clan_id":
                    vencedor_id,

                "frentes.$.resultado.finalizada_em":
                    agora,
            })


    return campos

# ============================================================
# 🏆 CONSOLIDAR GUERRA APÓS FINALIZAR FRENTE
# ============================================================

def _consolidar_guerra_apos_finalizar_frente(
    guerra_id,
):
    """
    Solicita ao gerenciador oficial da Guerra
    que recalcule o placar geral depois que
    uma frente foi persistida como finalizada.

    Uma falha aqui NÃO desfaz o último ataque,
    pois o resultado da frente já foi salvo.
    """

    try:

        from modules.clan import (
            clan_war_manager,
        )


        resultado = (
            clan_war_manager
            .consolidar_resultado_guerra(
                guerra_id
            )
        )


        if not resultado.get(
            "success"
        ):

            print(
                "⚠️ [GUERRA DE CLÃS] "
                "A Frente terminou, mas o "
                "resultado geral da Guerra "
                "não pôde ser consolidado: "
                +
                str(
                    resultado.get(
                        "error",
                        "erro desconhecido",
                    )
                )
            )


        return resultado


    except Exception as erro:

        print(
            "⚠️ [GUERRA DE CLÃS] "
            "Erro ao consolidar resultado "
            "geral após finalizar Frente: "
            f"{erro}"
        )


        return {
            "success": False,
            "error": str(
                erro
            ),
        }
    
# ============================================================
# ⚔️ HELPERS DE TURNO DA BATALHA
# ============================================================

def _localizar_combatente(
    batalha,
    user_id,
):
    """
    Localiza um combatente dentro da batalha
    usando somente o ID oficial salvo no backend.
    """

    player_id = _object_id(
        user_id
    )


    if not player_id:

        return None


    for combatente in (
        batalha.get(
            "combatentes",
            []
        )
        or []
    ):

        if (
            _object_id(
                combatente.get(
                    "user_id"
                )
            )
            ==
            player_id
        ):

            return combatente


    return None









# ============================================================
# 👤 CRIAR COMBATENTE DA GUERRA
# ============================================================

def _criar_combatente(
    jogador_snapshot,
    clan_id,
    lado,
):
    player_id = _object_id(
        jogador_snapshot.get(
            "user_id"
        )
    )


    if not player_id:

        return None


    player_db = (
        users_collection
        .find_one({
            "_id":
                player_id
        })
    )


    if not player_db:

        return None


    stats = (
        get_combat_stats_sync(
            player_db
        )
        or {}
    )


    max_hp = max(
        1,
        int(
            stats.get(
                "max_hp",
                100
            )
            or 100
        ),
    )


    max_mana = max(
        0,
        int(
            stats.get(
                "max_mana",
                50
            )
            or 50
        ),
    )


    # ========================================================
    # ⚔️ REGRA DA GUERRA
    #
    # A batalha começa cheia.
    #
    # NÃO alteramos current_hp/current_mp
    # do personagem na coleção users.
    # Estes valores pertencem somente
    # ao estado isolado desta frente.
    # ========================================================

    return {

        "user_id":
            player_id,

        "clan_id":
            _object_id(
                clan_id
            ),

        "lado":
            lado,

        "nome":
            str(
                player_db.get(
                    "character_name"
                )
                or
                jogador_snapshot.get(
                    "nome"
                )
                or
                "Aventureiro"
            ),

        "nivel":
            int(
                player_db.get(
                    "level",
                    jogador_snapshot.get(
                        "nivel",
                        1
                    )
                )
                or 1
            ),

        "classe":
            str(
                player_db.get(
                    "class"
                )
                or
                jogador_snapshot.get(
                    "classe"
                )
                or
                "aventureiro"
            ),

        # a ficha inteira, congelada: o combate também usa roubo de vida, resistências e passivas
        "stats": {
            **stats,
            "max_hp": max_hp,
            "max_mana": max_mana,
        },

        "skin":
            skin_do_personagem(player_db),

        "equip":
            equip_visivel(player_db),

        "hp_atual":
            max_hp,

        "mp_atual":
            max_mana,

        "vivo":
            True,

        "derrotado_em":
            None,

        # Cooldowns exclusivos desta batalha.
        # Nunca usamos os cooldowns normais
        # salvos no personagem.
        "cooldowns":
            {},
    }


# ============================================================
# ⚔️ GARANTIR ESTADO INICIAL DA BATALHA
# ============================================================

def garantir_batalha_inicial(
    guerra_id,
    numero_frente,
):
    """
    Cria de forma idempotente o estado
    inicial da batalha 5x5.

    Esta etapa:
    - valida a guerra;
    - exige lobby pronto;
    - carrega os 10 personagens reais;
    - calcula status oficiais;
    - ordena por iniciativa;
    - define quem será o primeiro turno.

    NÃO processa ataques.
    """

    guerra_id = _object_id(
        guerra_id
    )


    if not guerra_id:

        return {
            "success": False,
            "error": "Guerra inválida.",
        }


    try:

        numero_frente = int(
            numero_frente
        )

    except (
        TypeError,
        ValueError,
    ):

        return {
            "success": False,
            "error": "Frente inválida.",
        }


    if numero_frente <= 0:

        return {
            "success": False,
            "error": "Frente inválida.",
        }


    # ========================================================
    # ⚔️ BUSCA ESTADO MAIS RECENTE
    # ========================================================

    guerra = (
        clan_wars_collection
        .find_one({
            "_id":
                guerra_id
        })
    )


    if not guerra:

        return {
            "success": False,
            "error": "Guerra não encontrada.",
        }


    if (
        guerra.get(
            "status"
        )
        !=
        GUERRA_STATUS_EM_ANDAMENTO
    ):

        return {
            "success": False,

            "error": (
                "A Guerra de Clãs não está "
                "em andamento."
            ),
        }


    frente = _localizar_frente(
        guerra,
        numero_frente,
    )


    if not frente:

        return {
            "success": False,
            "error": "Frente não encontrada.",
        }


    # ========================================================
    # 🔁 JÁ FOI CRIADA
    # ========================================================

    batalha_existente = (
        frente.get(
            "batalha",
            {}
        )
        or {}
    )


    if batalha_existente.get(
        "estado"
    ):

        return {
            "success": True,

            "ja_existia":
                True,

            "batalha":
                batalha_existente,
        }


    # ========================================================
    # ✅ FRENTE PRECISA ESTAR PRONTA
    # ========================================================

    lobby = (
        frente.get(
            "lobby",
            {}
        )
        or {}
    )


    if (
        lobby.get(
            "estado"
        )
        !=
        "pronta_para_combate"
    ):

        return {
            "success": False,

            "error": (
                "A frente ainda não está "
                "pronta para combate."
            ),
        }


    # ========================================================
    # 👥 TITULARES DOS DOIS CLÃS
    # ========================================================

    lado_a = (
        frente.get(
            "clan_a",
            {}
        )
        or {}
    )


    lado_b = (
        frente.get(
            "clan_b",
            {}
        )
        or {}
    )


    jogadores_a = (
        lado_a.get(
            "jogadores",
            []
        )
        or []
    )


    jogadores_b = (
        lado_b.get(
            "jogadores",
            []
        )
        or []
    )


    if (
        len(
            jogadores_a
        )
        != 5
        or
        len(
            jogadores_b
        )
        != 5
    ):

        return {
            "success": False,

            "error": (
                "A frente precisa possuir "
                "exatamente 5 jogadores "
                "de cada clã."
            ),
        }


    # ========================================================
    # ✅ CONFERE OS 10 PRONTOS
    # ========================================================

    titulares_ids = set()


    for jogador in (
        jogadores_a
        +
        jogadores_b
    ):

        jogador_id = _object_id(
            jogador.get(
                "user_id"
            )
        )


        if jogador_id:

            titulares_ids.add(
                jogador_id
            )


    prontos_ids = {

        _object_id(
            valor
        )

        for valor
        in (
            lobby.get(
                "prontos_ids",
                []
            )
            or []
        )

        if _object_id(
            valor
        )
    }


    if (
        len(
            titulares_ids
        )
        != 10

        or

        not (
            lobby.get("hora_marcada")
            or titulares_ids.issubset(prontos_ids)
        )
    ):

        return {
            "success": False,

            "error": (
                "Os 10 titulares ainda não "
                "confirmaram PRONTO."
            ),
        }


    # ========================================================
    # ⚔️ MONTA OS 10 COMBATENTES
    # ========================================================

    combatentes = []


    for jogador in jogadores_a:

        combatente = _criar_combatente(

            jogador_snapshot=
                jogador,

            clan_id=
                lado_a.get(
                    "clan_id"
                ),

            lado=
                "a",
        )


        if not combatente:

            return {
                "success": False,

                "error": (
                    "Um dos jogadores do Clã A "
                    "não foi encontrado."
                ),
            }


        combatentes.append(
            combatente
        )


    for jogador in jogadores_b:

        combatente = _criar_combatente(

            jogador_snapshot=
                jogador,

            clan_id=
                lado_b.get(
                    "clan_id"
                ),

            lado=
                "b",
        )


        if not combatente:

            return {
                "success": False,

                "error": (
                    "Um dos jogadores do Clã B "
                    "não foi encontrado."
                ),
            }


        combatentes.append(
            combatente
        )


    # ========================================================
    # 🎲 ORDEM OFICIAL DE INICIATIVA
    #
    # Maior iniciativa joga primeiro.
    #
    # Empate:
    # usamos user_id somente como critério
    # determinístico para que dois pedidos
    # simultâneos não gerem ordens diferentes.
    # ========================================================

    # quem não veio até a hora marcada luta no automático
    vieram = prontos_ids | {_object_id(valor) for valor in lobby.get("presentes_ids") or []}
    for combatente in combatentes:
        combatente["ausente"] = combatente["user_id"] not in vieram


    combatentes.sort(
        key=lambda item: (

            -int(
                (
                    item.get(
                        "stats",
                        {}
                    )
                    or {}
                ).get(
                    "initiative",
                    0
                )
                or 0
            ),

            str(
                item.get(
                    "user_id"
                )
            ),
        )
    )


    ordem_turnos = []


    for (
        indice,
        combatente
    ) in enumerate(
        combatentes,
        start=1,
    ):

        ordem_turnos.append({

            "posicao":
                indice,

            "user_id":
                combatente[
                    "user_id"
                ],

            "clan_id":
                combatente[
                    "clan_id"
                ],

            "lado":
                combatente[
                    "lado"
                ],

            "nome":
                combatente[
                    "nome"
                ],

            "initiative":
                int(
                    combatente[
                        "stats"
                    ].get(
                        "initiative",
                        0
                    )
                    or 0
                ),
        })


    primeiro = (
        ordem_turnos[
            0
        ]
    )


    agora = _agora()


    batalha = {

        "estado":
            BATALHA_STATUS_PREPARADA,

        "rodada":
            1,

        "turno_indice":
            0,

        "turno_user_id":
            primeiro[
                "user_id"
            ],

        "ordem_turnos":
            ordem_turnos,

        "combatentes":
            combatentes,

        "criada_em":
            agora,

        "iniciada_em":
            None,

        "finalizada_em":
            None,

        "vencedor_clan_id":
            None,

        "versao":
            0,

        "log":
            [],
    }

    from modules.clan.clan_war_luta import anunciar, dar_prazo

    dar_prazo(batalha, agora)


    # ========================================================
    # 💾 CRIAÇÃO ATÔMICA
    #
    # Apenas uma requisição pode criar
    # a batalha pela primeira vez.
    # ========================================================

    resultado = (
        clan_wars_collection
        .update_one(

            {
                "_id":
                    guerra_id,

                "frentes": {
                    "$elemMatch": {

                        "numero":
                            numero_frente,

                        "lobby.estado":
                            "pronta_para_combate",

                        "batalha.estado": {
                            "$exists":
                                False
                        },
                    }
                },
            },

            {
                "$set": {

                    "frentes.$.batalha":
                        batalha,

                    "atualizado_em":
                        agora,
                }
            },
        )
    )


    # ========================================================
    # 🔁 OUTRA REQUISIÇÃO PODE TER CRIADO PRIMEIRO
    # ========================================================

    if (
        resultado.modified_count
        != 1
    ):

        guerra_atual = (
            clan_wars_collection
            .find_one({
                "_id":
                    guerra_id
            })
            or {}
        )


        frente_atual = _localizar_frente(
            guerra_atual,
            numero_frente,
        )


        batalha_atual = (
            (
                frente_atual
                or {}
            ).get(
                "batalha",
                {}
            )
            or {}
        )


        if batalha_atual.get(
            "estado"
        ):

            return {
                "success": True,

                "ja_existia":
                    True,

                "batalha":
                    batalha_atual,
            }


        return {
            "success": False,

            "error": (
                "Não foi possível criar "
                "a batalha desta frente."
            ),
        }


    anunciar(numero_frente, batalha, agora)

    return {
        "success": True,

        "ja_existia":
            False,

        "batalha":
            batalha,
    }
