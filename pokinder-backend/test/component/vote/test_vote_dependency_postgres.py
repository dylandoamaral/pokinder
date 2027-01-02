import asyncio
from test.utils.factory import Factory
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.component.fusion import Fusion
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


async def test_score_does_not_accumulate_rounding_errors(session: AsyncSession, factory: Factory) -> None:
    fusion = await factory.create_fusion()
    dependency = VoteDependencyPostgres(session)
    vote_types = [*[VoteType.LIKED] * 2, *[VoteType.DISLIKED] * 20, *[VoteType.FAVORITE] * 20]

    for vote_type in vote_types:
        await dependency.upsert(uuid4(), VoteAdd(fusion_id=fusion.id, vote_type=vote_type))

    await session.refresh(fusion)
    assert (fusion.vote_score, fusion.vote_count) == (100, 42)


async def test_simultaneous_votes_are_all_counted(committed_session_maker: async_sessionmaker[AsyncSession]) -> None:
    async with committed_session_maker() as session:
        fusion = await Factory(session).create_fusion()
    account_id = uuid4()
    votes = [(uuid4(), vote_type) for vote_type in [VoteType.LIKED, VoteType.FAVORITE] * 5]
    same_account_votes = [(account_id, VoteType.LIKED)] * 5

    async def vote(account_id: UUID, vote_type: VoteType) -> bool:
        async with committed_session_maker() as session:
            return await VoteDependencyPostgres(session).upsert(
                account_id, VoteAdd(fusion_id=fusion.id, vote_type=vote_type)
            )

    are_new_votes = await asyncio.gather(*(vote(*arguments) for arguments in votes + same_account_votes))

    async with committed_session_maker() as session:
        scores = (await session.execute(select(Fusion.vote_score, Fusion.vote_count))).one()
    # NOTE: 6 likes and 5 favorites.
    assert tuple(scores) == (145, 11)
    assert are_new_votes.count(True) == 11
    assert are_new_votes[len(votes) :].count(True) == 1


async def test_vote_waits_for_the_vote_in_progress(
    committed_session_maker: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    async with committed_session_maker() as session:
        fusion = await Factory(session).create_fusion()

    async def vote(session: AsyncSession, vote_type: VoteType) -> None:
        await VoteDependencyPostgres(session).upsert(uuid4(), VoteAdd(fusion_id=fusion.id, vote_type=vote_type))

    async with committed_session_maker() as first_session, committed_session_maker() as second_session:
        with monkeypatch.context() as context:
            context.setattr(first_session, "commit", first_session.flush)
            await vote(first_session, VoteType.FAVORITE)

        second_vote = asyncio.create_task(vote(second_session, VoteType.LIKED))
        async with asyncio.timeout(10):
            while not await first_session.scalar(text("SELECT EXISTS (SELECT FROM pg_locks WHERE NOT granted)")):
                await asyncio.sleep(0.01)
        await first_session.commit()
        await second_vote

        scores = (await first_session.execute(select(Fusion.vote_score, Fusion.vote_count))).one()
    assert tuple(scores) == (150, 2)
