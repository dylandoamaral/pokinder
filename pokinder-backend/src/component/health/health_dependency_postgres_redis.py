import logging

from litestar import Request
from litestar.stores.base import Store
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from .health_dependency import HealthDependency

logger = logging.getLogger(__name__)


class HealthDependencyPostgresRedis(HealthDependency):
    def __init__(self, session: AsyncSession, store: Store):
        self.session = session
        self.store = store

    async def is_healthy(self) -> bool:
        try:
            await self.session.execute(select(1))
            await self.store.exists("health")
        # NOTE: asyncpg raises an OSError when PostgreSQL is unreachable.
        except (SQLAlchemyError, RedisError, OSError) as exception:
            logger.error("The health check failed: %s", type(exception).__name__)
            return False

        return True


def use_health_dependency_postgres_redis(db_session: AsyncSession, request: Request) -> HealthDependency:
    return HealthDependencyPostgresRedis(db_session, request.app.stores.get("cache"))
