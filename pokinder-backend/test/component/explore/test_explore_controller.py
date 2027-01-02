from test.utils.authentication import build_guest_headers
from test.utils.factory import Factory
from uuid import uuid4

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
