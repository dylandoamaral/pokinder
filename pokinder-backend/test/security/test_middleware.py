from test.utils.authentication import build_guest_headers, build_user_headers
from test.utils.factory import Factory
from uuid import uuid4

import pytest
from httpx import AsyncClient

from src.component.account import Account
from src.component.account.account_table import AccountRole
from src.security.jwt import TokenType

PROTECTED_PATH = "/account/check"


async def test_user_is_authenticated(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await client.get(PROTECTED_PATH, headers=build_user_headers(account))

    assert response.status_code == 200


async def test_guest_is_authenticated(client: AsyncClient) -> None:
    response = await client.get(PROTECTED_PATH, headers=build_guest_headers(uuid4()))

    assert response.status_code == 200


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/account/check"),
        ("POST", "/account/reset_password"),
        ("POST", "/vote"),
        ("GET", "/fusion/draw"),
        ("GET", "/explore/history"),
        ("POST", "/reference_proposal"),
        ("POST", "/reference_proposal/accept"),
    ],
)
async def test_request_without_api_key_is_rejected(client: AsyncClient, method: str, path: str) -> None:
    response = await client.request(method, path)

    assert response.status_code == 401


async def test_guest_cannot_impersonate_a_registered_account(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await client.get(PROTECTED_PATH, headers=build_guest_headers(account.id))

    assert response.status_code == 401


async def test_refresh_token_cannot_be_used_as_access_token(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await client.get(PROTECTED_PATH, headers=build_user_headers(account, TokenType.REFRESH))

    assert response.status_code == 401


async def test_token_of_an_unknown_account_is_rejected(client: AsyncClient) -> None:
    account = Account(id=uuid4(), username="Red", role=AccountRole.USER)

    response = await client.get(PROTECTED_PATH, headers=build_user_headers(account))

    assert response.status_code == 401
