import asyncio
from test.utils.factory import Factory
from uuid import uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from src.shared.dependency.statistics_dependency_postgres_redis import (
    TOTAL_VOTE_KEY,
    StatisticsDependencyPostgresRedis,
)
from src.utils.store import CounterStore


async def test_missing_counter_is_initialized_without_counting_the_new_row_twice(
    session: AsyncSession, factory: Factory, statistics_store: CounterStore
) -> None:
    fusion = await factory.create_fusion()
    dependency = StatisticsDependencyPostgresRedis(session, statistics_store)

    await factory.create_vote(uuid4(), fusion)
    assert await dependency.add_total_vote() == 1

    await factory.create_vote(uuid4(), fusion)
    assert await dependency.add_total_vote() == 2


async def test_reading_an_empty_total_does_not_shift_the_next_ones(
    session: AsyncSession, factory: Factory, statistics_store: CounterStore
) -> None:
    dependency = StatisticsDependencyPostgresRedis(session, statistics_store)
    assert await dependency.get_total_vote() == 0

    await factory.create_vote(uuid4(), await factory.create_fusion())

    assert await dependency.add_total_vote() == 1
    assert await dependency.get_total_vote() == 1


async def test_simultaneous_additions_are_all_counted(session: AsyncSession, statistics_store: CounterStore) -> None:
    dependency = StatisticsDependencyPostgresRedis(session, statistics_store)
    await statistics_store.initialize_counter(TOTAL_VOTE_KEY, 10)

    totals = await asyncio.gather(*(dependency.add_total_vote() for _ in range(20)))

    assert sorted(totals) == list(range(11, 31))
