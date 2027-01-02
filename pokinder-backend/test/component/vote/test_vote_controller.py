from test.utils.authentication import build_guest_headers
from test.utils.environment import MILESTONE
from test.utils.factory import Factory
from uuid import uuid4

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.vote import Vote, VoteType
from src.shared.dependency.statistics_dependency_postgres_redis import TOTAL_VOTE_KEY
from src.utils.store import CounterStore


async def test_guest_can_vote(client: AsyncClient, session: AsyncSession, factory: Factory) -> None:
    fusion = await factory.create_fusion()
    guest_id = uuid4()

    response = await client.post(
        "/vote",
        json={"fusion_id": str(fusion.id), "vote_type": VoteType.FAVORITE.value},
        headers=build_guest_headers(guest_id),
    )

    assert response.status_code == 201
    vote = (await session.scalars(select(Vote))).one()
    assert (vote.account_id, vote.fusion_id, vote.vote_type) == (guest_id, fusion.id, VoteType.FAVORITE)


async def test_vote_notifies_only_when_reaching_a_milestone(
    client: AsyncClient, factory: Factory, statistics_store: CounterStore, notifications: list[dict]
) -> None:
    fusion = await factory.create_fusion()
    data = {"fusion_id": str(fusion.id), "vote_type": VoteType.LIKED.value}
    await statistics_store.initialize_counter(TOTAL_VOTE_KEY, MILESTONE - 2)

    await client.post("/vote", json=data, headers=build_guest_headers(uuid4()))
    assert notifications == []

    await client.post("/vote", json=data, headers=build_guest_headers(uuid4()))
    assert len(notifications) == 1
    assert f"{MILESTONE} votes" in notifications[0]["embeds"][0]["description"]


async def test_changing_a_vote_is_not_counted(
    client: AsyncClient, factory: Factory, statistics_store: CounterStore, notifications: list[dict]
) -> None:
    fusion = await factory.create_fusion()
    headers = build_guest_headers(uuid4())
    await statistics_store.initialize_counter(TOTAL_VOTE_KEY, MILESTONE - 2)

    for vote_type in (VoteType.LIKED, VoteType.DISLIKED, VoteType.FAVORITE):
        await client.post("/vote", json={"fusion_id": str(fusion.id), "vote_type": vote_type.value}, headers=headers)

    assert await statistics_store.get_counter(TOTAL_VOTE_KEY) == MILESTONE - 1
    assert notifications == []
