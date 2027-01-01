from test.utils.authentication import build_guest_headers
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from httpx import AsyncClient
from prometheus_client import REGISTRY

from src.security.middleware import JWTAuthenticationMiddleware

PATH = "/account/check"
REQUESTS_PER_SECOND = 5


def count_requests(status_code: int) -> float:
    labels = {"method": "GET", "path": PATH, "status_code": str(status_code), "app_name": "pokinder"}
    return REGISTRY.get_sample_value("litestar_requests_total", labels) or 0


async def test_unauthenticated_request_is_recorded(client: AsyncClient) -> None:
    count = count_requests(401)

    response = await client.get(PATH)

    assert response.status_code == 401
    assert count_requests(401) == count + 1


async def test_rate_limited_request_is_recorded(client: AsyncClient) -> None:
    headers = build_guest_headers(uuid4())
    count = count_requests(429)

    for _ in range(REQUESTS_PER_SECOND):
        assert (await client.get(PATH, headers=headers)).status_code == 200
    response = await client.get(PATH, headers=headers)

    assert response.status_code == 429
    assert count_requests(429) == count + 1


async def test_error_in_a_middleware_is_recorded_as_an_error(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(JWTAuthenticationMiddleware, "authenticate_request", AsyncMock(side_effect=ConnectionError()))
    count = count_requests(500)

    response = await client.get(PATH)

    assert response.status_code == 500
    assert count_requests(500) == count + 1
