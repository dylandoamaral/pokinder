from test.utils.factory import Factory
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.vote import Vote, VoteType
from src.component.vote.vote_dependency_postgres import VoteDependencyPostgres
from src.component.vote.vote_model import VoteAdd


@pytest.mark.parametrize(
    ("vote_types", "expected_score"),
    [
        ([VoteType.DISLIKED], 0),
        ([VoteType.LIKED], 100),
        ([VoteType.FAVORITE], 200),
        ([VoteType.LIKED, VoteType.DISLIKED], 50),
        ([VoteType.FAVORITE, VoteType.LIKED, VoteType.DISLIKED], 100),
    ],
)
async def test_score_is_the_average_of_the_votes(
    session: AsyncSession, factory: Factory, vote_types: list[VoteType], expected_score: int
) -> None:
    fusion = await factory.create_fusion()
    other_fusion = await factory.create_fusion()
    dependency = VoteDependencyPostgres(session)

    for vote_type in vote_types:
        await dependency.upsert(uuid4(), VoteAdd(fusion_id=fusion.id, vote_type=vote_type))

    await session.refresh(fusion)
    await session.refresh(other_fusion)
    assert (fusion.vote_score, fusion.vote_count) == (expected_score, len(vote_types))
    assert (other_fusion.vote_score, other_fusion.vote_count) == (0, 0)


async def test_voting_again_replaces_the_previous_vote(session: AsyncSession, factory: Factory) -> None:
    fusion = await factory.create_fusion()
    account_id = uuid4()
    dependency = VoteDependencyPostgres(session)
    await dependency.upsert(uuid4(), VoteAdd(fusion_id=fusion.id, vote_type=VoteType.DISLIKED))
    await dependency.upsert(account_id, VoteAdd(fusion_id=fusion.id, vote_type=VoteType.LIKED))

    await dependency.upsert(account_id, VoteAdd(fusion_id=fusion.id, vote_type=VoteType.FAVORITE))

    await session.refresh(fusion)
    vote_types = await session.scalars(select(Vote.vote_type).where(Vote.account_id == account_id))
    assert vote_types.all() == [VoteType.FAVORITE]
    assert (fusion.vote_score, fusion.vote_count) == (100, 2)
