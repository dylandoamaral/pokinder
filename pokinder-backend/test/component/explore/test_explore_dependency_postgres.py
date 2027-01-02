from datetime import UTC, datetime, timedelta
from test.utils.factory import Factory
from uuid import UUID, uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.creator import Creator
from src.component.explore.explore_dependency_postgres import ExploreDependencyPostgres
from src.component.family import Family
from src.component.vote import VoteType

PIKACHU_MEWTWO = "1.2"
MEWTWO_PIKACHU = "2.1"
PIKACHU_PIKACHU = "1.1"
ALL_PATHS = {PIKACHU_MEWTWO, MEWTWO_PIKACHU, PIKACHU_PIKACHU}

# NOTE: the modes have their own queries, so the same cases are used to keep them consistent.
filter_cases = pytest.mark.parametrize(
    ("filters", "expected_paths"),
    [
        ({}, ALL_PATHS),
        ({"head_name_or_category": "All", "creator_name": "All"}, ALL_PATHS),
        ({"head_name_or_category": "Mewtwo"}, {MEWTWO_PIKACHU}),
        ({"body_name_or_category": "Mewtwo"}, {PIKACHU_MEWTWO}),
        ({"head_name_or_category": "Legendary"}, {MEWTWO_PIKACHU}),
        ({"body_name_or_category": "Legendary"}, {PIKACHU_MEWTWO}),
        ({"reference_family_name": "Nintendo"}, {PIKACHU_MEWTWO, MEWTWO_PIKACHU}),
        ({"reference_name": "Mario"}, {PIKACHU_MEWTWO, MEWTWO_PIKACHU}),
        ({"reference_name": "Mario Kart"}, {MEWTWO_PIKACHU}),
        ({"reference_name": "Mari_"}, set()),
        ({"reference_family_name": "Sega", "reference_name": "Sonic"}, {MEWTWO_PIKACHU}),
        # NOTE: a fusion has a reference from Sega and another one named Mario Kart, but it isn't the same reference.
        ({"reference_family_name": "Sega", "reference_name": "Mario"}, set()),
        ({"creator_name": "Sugimori"}, {PIKACHU_PIKACHU}),
        ({"head_name_or_category": "Pikachu", "reference_family_name": "Nintendo"}, {PIKACHU_MEWTWO}),
    ],
)


@pytest.fixture()
async def account_id(factory: Factory) -> UUID:
    """Account that voted for every fusion of a small catalog covering all the filters."""
    account = await factory.create_account()
    pikachu = await factory.create_pokemon("Pikachu")
    mewtwo = await factory.create_pokemon("Mewtwo", families=[Family(name="Legendary")])

    pikachu_mewtwo = await factory.create_fusion(pikachu, mewtwo)
    mewtwo_pikachu = await factory.create_fusion(mewtwo, pikachu)
    pikachu_pikachu = await factory.create_fusion(pikachu, pikachu, creators=[Creator(name="Sugimori")])

    nintendo = await factory.create_reference_family("Nintendo")
    sega = await factory.create_reference_family("Sega")
    for fusion, family, name in (
        (pikachu_mewtwo, nintendo, "Mario"),
        (mewtwo_pikachu, nintendo, "Mario Kart"),
        (mewtwo_pikachu, sega, "Sonic"),
        (pikachu_pikachu, sega, "Marionette"),
    ):
        await factory.link_reference(fusion, await factory.create_reference(family, name), account)

    for fusion in (pikachu_mewtwo, mewtwo_pikachu, pikachu_pikachu):
        await factory.create_vote(account.id, fusion)

    await factory.refresh_fusions()
    return account.id


@filter_cases
async def test_ranking_filters(
    session: AsyncSession, account_id: UUID, filters: dict[str, str], expected_paths: set[str]
) -> None:
    dependency = ExploreDependencyPostgres(session)

    ranking = await dependency.list_ranking(limit=10, **filters)

    assert {fusion.fusion_path for fusion in ranking} == expected_paths
    assert await dependency.count_fusion(**filters) == len(expected_paths)


@filter_cases
async def test_pokedex_filters(
    session: AsyncSession, account_id: UUID, filters: dict[str, str], expected_paths: set[str]
) -> None:
    dependency = ExploreDependencyPostgres(session)

    pokedex = await dependency.list_pokedex(account_id, limit=10, **filters)

    assert {fusion.fusion_information.fusion_path for fusion in pokedex} == expected_paths
    assert await dependency.count_pokedex(account_id, **filters) == len(expected_paths)


@filter_cases
async def test_history_filters(
    session: AsyncSession, account_id: UUID, filters: dict[str, str], expected_paths: set[str]
) -> None:
    dependency = ExploreDependencyPostgres(session)
    filters = {"vote_types": [VoteType.LIKED], **filters}

    history = await dependency.list_history(account_id, limit=10, **filters)

    assert {vote.fusion_path for vote in history} == expected_paths
    assert await dependency.count_history(account_id, **filters) == len(expected_paths)


@filter_cases
async def test_reference_filters(
    session: AsyncSession, account_id: UUID, filters: dict[str, str], expected_paths: set[str]
) -> None:
    dependency = ExploreDependencyPostgres(session)

    references = await dependency.list_references(limit=10, **filters)
    cards = await dependency.list_reference_cards(limit=10, **filters)
    counts = await dependency.count_references(**filters)

    assert cards == references
    assert {reference.fusion_path for reference in references} == expected_paths
    assert sum(count.count for count in counts) == len(references)


async def test_ranking_penalizes_fusions_with_less_than_five_votes(session: AsyncSession, factory: Factory) -> None:
    barely_voted_fusion = await factory.create_fusion(vote_score=200, vote_count=4)
    popular_fusion = await factory.create_fusion(vote_score=150, vote_count=5)
    await factory.refresh_fusions()

    ranking = await ExploreDependencyPostgres(session).list_ranking(limit=10)

    assert [(fusion.fusion_id, fusion.fusion_rank, fusion.fusion_score) for fusion in ranking] == [
        (popular_fusion.id, 1, 150),
        (barely_voted_fusion.id, 2, 100),
    ]


async def test_ranking_keeps_the_global_rank_when_paginated(session: AsyncSession, factory: Factory) -> None:
    await factory.create_fusion(vote_score=200, vote_count=5)
    second_fusion = await factory.create_fusion(vote_score=100, vote_count=5)
    await factory.refresh_fusions()

    ranking = await ExploreDependencyPostgres(session).list_ranking(limit=1, offset=1)

    assert [(fusion.fusion_id, fusion.fusion_rank) for fusion in ranking] == [(second_fusion.id, 2)]


async def test_pokedex_hides_fusions_not_voted_by_the_account(session: AsyncSession, factory: Factory) -> None:
    account_id = uuid4()
    voted_fusion = await factory.create_fusion()
    fusion_voted_by_someone_else = await factory.create_fusion()
    await factory.create_vote(account_id, voted_fusion)
    await factory.create_vote(uuid4(), fusion_voted_by_someone_else)
    await factory.refresh_fusions()

    voted, not_voted = await ExploreDependencyPostgres(session).list_pokedex(account_id, limit=10)

    assert (voted.fusion_id, voted.has_voted) == (voted_fusion.id, True)
    assert voted.fusion_information.fusion_path == voted_fusion.path
    assert (not_voted.fusion_id, not_voted.has_voted) == (fusion_voted_by_someone_else.id, False)
    assert not_voted.fusion_information is None


async def test_pokedex_is_filtered_by_unlocked_fusions(session: AsyncSession, factory: Factory) -> None:
    account_id = uuid4()
    pikachu = await factory.create_pokemon("Pikachu")
    unlocked_fusion = await factory.create_fusion(pikachu)
    locked_fusion = await factory.create_fusion(pikachu)
    unlocked_mewtwo = await factory.create_fusion(await factory.create_pokemon("Mewtwo"))
    for voter_id, fusion in (
        (account_id, unlocked_fusion),
        (account_id, unlocked_mewtwo),
        (uuid4(), unlocked_fusion),
        (uuid4(), locked_fusion),
    ):
        await factory.create_vote(voter_id, fusion)
    await factory.refresh_fusions()
    dependency = ExploreDependencyPostgres(session)
    filters = {"head_name_or_category": "Pikachu"}

    for is_unlocked, expected_ids in (
        (True, {unlocked_fusion.id}),
        (False, {locked_fusion.id}),
        (None, {unlocked_fusion.id, locked_fusion.id}),
    ):
        pokedex = await dependency.list_pokedex(account_id, limit=10, is_unlocked=is_unlocked, **filters)

        assert {fusion.fusion_id for fusion in pokedex} == expected_ids
        assert await dependency.count_pokedex(account_id, is_unlocked, **filters) == len(expected_ids)


async def test_pokedex_is_sorted_by_pokemon_and_lists_each_fusion_once(session: AsyncSession, factory: Factory) -> None:
    account_id = uuid4()
    first_pokemon = await factory.create_pokemon("Bulbasaur")
    second_pokemon = await factory.create_pokemon("Ivysaur")
    for head, body in (
        (second_pokemon, first_pokemon),
        (first_pokemon, second_pokemon),
        (first_pokemon, first_pokemon),
    ):
        fusion = await factory.create_fusion(head, body)
        for voter_id in (account_id, uuid4()):
            await factory.create_vote(voter_id, fusion)
    await factory.refresh_fusions()
    dependency = ExploreDependencyPostgres(session)

    first_page = await dependency.list_pokedex(account_id, limit=2)
    second_page = await dependency.list_pokedex(account_id, limit=2, offset=2)

    assert [fusion.fusion_information.fusion_path for fusion in first_page] == ["1.1", "1.2"]
    assert [fusion.fusion_information.fusion_path for fusion in second_page] == ["2.1"]


async def test_history_lists_the_votes_of_the_account_from_the_newest(session: AsyncSession, factory: Factory) -> None:
    account_id = uuid4()
    now = datetime.now(UTC)
    old_fusion = await factory.create_fusion()
    new_fusion = await factory.create_fusion()
    disliked_fusion = await factory.create_fusion()
    await factory.create_vote(account_id, old_fusion, VoteType.LIKED, now - timedelta(days=1))
    await factory.create_vote(account_id, new_fusion, VoteType.FAVORITE, now)
    await factory.create_vote(account_id, disliked_fusion, VoteType.DISLIKED, now)
    await factory.create_vote(uuid4(), old_fusion, VoteType.LIKED, now)
    await factory.refresh_fusions()
    dependency = ExploreDependencyPostgres(session)
    vote_types = [VoteType.LIKED, VoteType.FAVORITE]

    history = await dependency.list_history(account_id, limit=10, vote_types=vote_types)

    assert [vote.fusion_id for vote in history] == [new_fusion.id, old_fusion.id]
    assert await dependency.count_history(account_id, vote_types=vote_types) == 2


async def test_references_match_the_name_and_its_variants(session: AsyncSession, factory: Factory) -> None:
    account = await factory.create_account()
    nintendo = await factory.create_reference_family("Nintendo")
    for name in ("Mario", "Mario Kart", "Marionette"):
        await factory.link_reference(
            await factory.create_fusion(), await factory.create_reference(nintendo, name), account
        )
    await factory.refresh_fusions()
    dependency = ExploreDependencyPostgres(session)

    references = await dependency.list_references(limit=10, reference_name="Mario")
    counts = await dependency.count_references(reference_name="Mario")

    assert {reference.reference_name for reference in references} == {"Mario", "Mario Kart"}
    assert [(count.reference_family_name, count.count) for count in counts] == [("Nintendo", 2)]


async def test_references_are_paginated_by_family(session: AsyncSession, factory: Factory) -> None:
    account = await factory.create_account()
    nintendo = await factory.create_reference_family("Nintendo")
    sega = await factory.create_reference_family("Sega")
    for family, name in ((nintendo, "Mario"), (nintendo, "Zelda"), (sega, "Sonic")):
        await factory.link_reference(
            await factory.create_fusion(), await factory.create_reference(family, name), account
        )
    await factory.refresh_fusions()
    dependency = ExploreDependencyPostgres(session)

    first_page = await dependency.list_references(limit=1, offset=0)
    second_page = await dependency.list_references(limit=1, offset=1)

    assert {reference.reference_name for reference in first_page} == {"Mario", "Zelda"}
    assert {reference.reference_name for reference in second_page} == {"Sonic"}


async def test_references_are_sorted_by_family_then_name_then_pokemon(session: AsyncSession, factory: Factory) -> None:
    account = await factory.create_account()
    bulbasaur = await factory.create_pokemon("Bulbasaur")
    ivysaur = await factory.create_pokemon("Ivysaur")
    first_fusion = await factory.create_fusion(bulbasaur, ivysaur)
    second_fusion = await factory.create_fusion(ivysaur, bulbasaur)
    sega = await factory.create_reference_family("Sega")
    nintendo = await factory.create_reference_family("Nintendo")
    sonic = await factory.create_reference(sega, "Sonic")
    zelda = await factory.create_reference(nintendo, "Zelda")
    mario = await factory.create_reference(nintendo, "Mario")
    for reference in (sonic, zelda, mario):
        for fusion in (second_fusion, first_fusion):
            await factory.link_reference(fusion, reference, account)
    await factory.refresh_fusions()
    dependency = ExploreDependencyPostgres(session)

    references = await dependency.list_references(limit=10)
    pages = [await dependency.list_references(limit=1, offset=offset) for offset in range(3)]
    card_pages = [await dependency.list_reference_cards(limit=3, offset=offset) for offset in (0, 3, 6)]
    counts = await dependency.count_references()

    assert [(reference.reference_name, reference.fusion_path) for reference in references] == [
        ("Mario", "1.2"),
        ("Mario", "2.1"),
        ("Zelda", "1.2"),
        ("Zelda", "2.1"),
        ("Sonic", "1.2"),
        ("Sonic", "2.1"),
    ]
    assert pages == [references[:4], references[4:], []]
    assert card_pages == [references[:3], references[3:], []]
    assert [(count.reference_family_name, count.count) for count in counts] == [("Nintendo", 4), ("Sega", 2)]
