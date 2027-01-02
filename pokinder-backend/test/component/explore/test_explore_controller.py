from test.utils.authentication import build_guest_headers, build_user_headers
from test.utils.factory import Factory
from uuid import uuid4

import pytest
from httpx import AsyncClient

from src.component.vote import VoteType


async def test_history_is_filtered_by_vote_type_and_name(client: AsyncClient, factory: Factory) -> None:
    account_id = uuid4()
    pikachu = await factory.create_pokemon("Pikachu")
    mewtwo = await factory.create_pokemon("Mewtwo")
    liked_fusion = await factory.create_fusion(pikachu, mewtwo)
    await factory.create_vote(account_id, liked_fusion, VoteType.LIKED)
    await factory.create_vote(account_id, await factory.create_fusion(mewtwo, pikachu), VoteType.LIKED)
    await factory.create_vote(account_id, await factory.create_fusion(pikachu, pikachu), VoteType.DISLIKED)
    await factory.refresh_fusions()
    filters = {"vote_types": VoteType.LIKED.value, "head_name_or_category": "Pikachu"}
    headers = build_guest_headers(account_id)

    history = await client.get("/explore/history", params={"limit": 10, **filters}, headers=headers)
    count = await client.get("/explore/history/count", params=filters, headers=headers)

    assert [vote["fusion_id"] for vote in history.json()] == [str(liked_fusion.id)]
    assert count.json() == 1


@pytest.mark.parametrize("path", ["/explore/reference", "/explore/reference/count"])
async def test_references_are_cached_for_everyone_by_filter(client: AsyncClient, factory: Factory, path: str) -> None:
    account = await factory.create_account()
    nintendo = await factory.create_reference_family("Nintendo")
    mario = await factory.create_reference(nintendo, "Mario")
    await factory.link_reference(await factory.create_fusion(), mario, account)
    await factory.refresh_fusions()
    parameters = {"limit": 10, "reference_name": "Mario"}

    response = await client.get(path, params=parameters, headers=build_guest_headers(uuid4()))
    await factory.link_reference(await factory.create_fusion(), mario, account)
    await factory.refresh_fusions()
    cached_response = await client.get(path, params=parameters, headers=build_guest_headers(uuid4()))
    other_response = await client.get(
        path, params={**parameters, "reference_family_name": "Nintendo"}, headers=build_guest_headers(uuid4())
    )

    assert len(response.json()) == 1
    assert cached_response.json() == response.json()
    assert other_response.json() != response.json()


@pytest.mark.parametrize("is_unlocked", [True, False])
async def test_pokedex_count_is_never_shared_between_accounts(
    client: AsyncClient, factory: Factory, is_unlocked: bool
) -> None:
    account = await factory.create_account("Red")
    other_account = await factory.create_account("Blue")
    guest_id = uuid4()
    fusions = [await factory.create_fusion() for _ in range(4)]
    for account_id, amount in ((account.id, 3), (other_account.id, 2), (guest_id, 1)):
        for fusion in fusions[:amount]:
            await factory.create_vote(account_id, fusion)
    await factory.refresh_fusions()

    # NOTE: the last request reads the cache.
    for headers, unlocked_amount in (
        (build_user_headers(account), 3),
        (build_user_headers(other_account), 2),
        (build_guest_headers(guest_id), 1),
        (build_guest_headers(uuid4()), 0),
        (build_user_headers(account), 3),
    ):
        response = await client.get("/explore/pokedex/count", params={"is_unlocked": is_unlocked}, headers=headers)

        assert response.json() == (unlocked_amount if is_unlocked else 4 - unlocked_amount)


async def test_pokedex_is_filtered_by_unlocked_fusions(client: AsyncClient, factory: Factory) -> None:
    guest_id = uuid4()
    unlocked_fusion = await factory.create_fusion()
    locked_fusion = await factory.create_fusion()
    await factory.create_vote(guest_id, unlocked_fusion)
    await factory.refresh_fusions()

    for is_unlocked, fusion in ((True, unlocked_fusion), (False, locked_fusion)):
        response = await client.get(
            "/explore/pokedex",
            params={"limit": 10, "is_unlocked": is_unlocked},
            headers=build_guest_headers(guest_id),
        )

        assert [(entry["fusion_id"], entry["has_voted"]) for entry in response.json()] == [
            (str(fusion.id), is_unlocked)
        ]
