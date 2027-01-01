from unittest.mock import AsyncMock

import pytest
from httpx import AsyncClient
from litestar.stores.memory import MemoryStore
from redis.exceptions import ConnectionError as RedisConnectionError
from sqlalchemy.ext.asyncio import AsyncSession


async def test_health_requires_no_authentication_and_is_not_rate_limited(client: AsyncClient) -> None:
    for _ in range(10):
        assert (await client.get("/health")).status_code == 200


@pytest.mark.parametrize(
    ("dependency", "method", "error"),
    [
        (AsyncSession, "execute", ConnectionRefusedError()),
        (MemoryStore, "exists", RedisConnectionError()),
    ],
)
async def test_health_fails_when_postgres_or_redis_is_unavailable(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch, dependency: type, method: str, error: Exception
) -> None:
    monkeypatch.setattr(dependency, method, AsyncMock(side_effect=error))

    response = await client.get("/health")

    assert response.status_code == 503
