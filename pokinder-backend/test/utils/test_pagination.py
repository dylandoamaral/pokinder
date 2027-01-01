from test.utils.authentication import build_guest_headers
from uuid import uuid4

import pytest
from httpx import AsyncClient

from src.utils.pagination import MAXIMUM_LIMIT

LIMIT_PATHS = [
    "/fusion/draw",
    "/reference_proposal",
    "/explore/history",
    "/explore/ranking",
    "/explore/pokedex",
    "/explore/reference",
]
OFFSET_PATHS = [path for path in LIMIT_PATHS if path != "/fusion/draw"]


@pytest.mark.parametrize("path", LIMIT_PATHS)
@pytest.mark.parametrize(
    ("limit", "expected_status"), [(0, 400), (1, 200), (MAXIMUM_LIMIT, 200), (MAXIMUM_LIMIT + 1, 400)]
)
async def test_limit_is_bounded(client: AsyncClient, path: str, limit: int, expected_status: int) -> None:
    response = await client.get(path, params={"limit": limit}, headers=build_guest_headers(uuid4()))

    assert response.status_code == expected_status


@pytest.mark.parametrize("path", OFFSET_PATHS)
@pytest.mark.parametrize(("offset", "expected_status"), [(-1, 400), (0, 200)])
async def test_offset_is_not_negative(client: AsyncClient, path: str, offset: int, expected_status: int) -> None:
    response = await client.get(path, params={"limit": 1, "offset": offset}, headers=build_guest_headers(uuid4()))

    assert response.status_code == expected_status
