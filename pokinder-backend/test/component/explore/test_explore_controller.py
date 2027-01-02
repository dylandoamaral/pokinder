from test.utils.authentication import build_guest_headers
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


@pytest.mark.parametrize("path", ["/explore/reference", "/explore/reference/card", "/explore/reference/count"])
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
