from litestar import Request
from sqlalchemy import Table, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.account.account_table import Account
from src.component.fusion_reference import FusionReference
from src.component.vote.vote_table import Vote
from src.utils.sqlalchemy import BaseTable
from src.utils.store import CounterStore

from .statistics_dependency import StatisticsDependency

TOTAL_VOTE_KEY = "vote_counter"
TOTAL_REFERENCE_KEY = "reference_counter"
TOTAL_ACCOUNT_KEY = "account_counter"


class StatisticsDependencyPostgresRedis(StatisticsDependency):
    def __init__(self, session: AsyncSession, store: CounterStore):
        self.session = session
        self.store = store

    async def __count(self, table: type[BaseTable] | Table) -> int:
        query = select(func.count()).select_from(table)
        result = await self.session.execute(query)
        return result.scalar()

    async def __get_or_initialize(self, table: type[BaseTable] | Table, key: str) -> int:
        value = await self.store.get_counter(key)

        if value is None:
            value = await self.__count(table)
            await self.store.initialize_counter(key, value)

        return value

    # NOTE: must be called once the new row is committed, because a missing counter is initialized by counting the rows.
    async def __add_one(self, table: type[BaseTable] | Table, key: str) -> int:
        if not await self.store.exists(key):
            value = await self.__count(table)
            if await self.store.initialize_counter(key, value):
                return value

        return await self.store.increment_counter(key)

    async def get_total_vote(self) -> int:
        return await self.__get_or_initialize(Vote, TOTAL_VOTE_KEY)

    async def add_total_vote(self) -> int:
        return await self.__add_one(Vote, TOTAL_VOTE_KEY)

    async def get_total_reference(self) -> int:
        return await self.__get_or_initialize(FusionReference, TOTAL_REFERENCE_KEY)

    async def add_total_reference(self) -> int:
        return await self.__add_one(FusionReference, TOTAL_REFERENCE_KEY)

    async def get_total_account(self) -> int:
        return await self.__get_or_initialize(Account, TOTAL_ACCOUNT_KEY)

    async def add_total_account(self) -> int:
        return await self.__add_one(Account, TOTAL_ACCOUNT_KEY)


def use_statistics_dependency_postgres_redis(db_session: AsyncSession, request: Request) -> StatisticsDependency:
    return StatisticsDependencyPostgresRedis(db_session, request.app.stores.get("statistics"))
