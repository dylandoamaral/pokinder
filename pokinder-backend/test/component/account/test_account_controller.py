import re
from datetime import UTC, datetime, timedelta
from test.utils.authentication import (
    build_guest_headers,
    build_subject,
    build_user_headers,
)
from test.utils.environment import MILESTONE
from test.utils.factory import DEFAULT_PASSWORD, Factory
from uuid import uuid4

import pytest
from bcrypt import checkpw
from httpx import AsyncClient, Response
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from src.app import app
from src.component.account import AccountResetPassword
from src.component.account.account_model import PASSWORD_MAX_BYTES
from src.component.account.account_table import AccountRole
from src.security.jwt import TokenType, decode_jwt_token, encode_jwt_token
from src.shared.dependency.statistics_dependency_postgres_redis import TOTAL_ACCOUNT_KEY
from src.utils.store import CounterStore

NEW_PASSWORD = "New-password-1"  # noqa: S105

INVALID_PASSWORDS = [
    "Abcd-1",
    "Password-1" + "a" * 63,
    "Password-1" + "é" * 32,
    "password-1",
    "PASSWORD-1",
    "Password-",
    "Password1",
]


def build_signup(**overrides: str) -> dict[str, str]:
    return {
        "username": "Blue",
        "email": "blue@pokinder.test",
        "password": DEFAULT_PASSWORD,
        "account_id": str(uuid4()),
        **overrides,
    }


async def login(client: AsyncClient, username_or_email: str, password: str = DEFAULT_PASSWORD) -> Response:
    return await client.post("/account/login", json={"username_or_email": username_or_email, "password": password})


async def request_reset_token(client: AsyncClient, emails: list[dict[str, str]], email: str) -> str:
    response = await client.post("/account/reset_password", json={"email": email}, headers=build_guest_headers(uuid4()))
    assert response.status_code == 201
    assert emails[-1]["to"] == email
    return re.search(r"newpassword\?token=(\w+)", emails[-1]["body"]).group(1)


async def change_password(client: AsyncClient, token: str, password: str = NEW_PASSWORD) -> Response:
    return await client.post(
        "/account/change_password",
        json={"token": token, "password": password},
        headers=build_guest_headers(uuid4()),
    )


async def test_signup_creates_an_account_able_to_login(client: AsyncClient) -> None:
    signup = build_signup()

    signup_response = await client.post("/account/signup", json=signup)
    login_response = await login(client, signup["username"])

    assert signup_response.status_code == 201
    assert login_response.status_code == 201
    for response in (signup_response, login_response):
        subject = decode_jwt_token(response.json()["token"]).sub
        # NOTE: the account keeps the guest id, this is how the votes made as a guest are kept.
        assert str(subject.account_id) == signup["account_id"]
        assert subject.role is AccountRole.USER


@pytest.mark.parametrize(
    "overrides",
    [
        {"username": "Ash_"},
        {"username": "a" * 20},
        {"password": "Short-1"},
        {"password": "Password-1" + "a" * 62},
        {"password": "Password-1" + "é" * 31},
    ],
)
async def test_signup_accepts_fields_at_the_limits(client: AsyncClient, overrides: dict[str, str]) -> None:
    response = await client.post("/account/signup", json=build_signup(**overrides))

    assert response.status_code == 201


@pytest.mark.parametrize(
    "overrides",
    [
        {"username": "Ash"},
        {"username": "a" * 21},
        {"username": "Red Blue"},
        {"username": "Ash\n"},
        {"username": "a@b.test"},
        {"email": "pokinder.test"},
        {"email": "blue@pokinder"},
        {"email": "blue @pokinder.test"},
        {"email": f"{'a' * 100}@pokinder.test"},
        *({"password": password} for password in INVALID_PASSWORDS),
    ],
)
async def test_signup_rejects_invalid_fields(client: AsyncClient, overrides: dict[str, str]) -> None:
    response = await client.post("/account/signup", json=build_signup(**overrides))

    assert response.status_code == 400


async def test_signup_does_not_log_the_rejected_password(client: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    logs = []
    monkeypatch.setattr(app.logging_config, "exception_logging_handler", lambda *arguments: logs.append(arguments))

    response = await client.post("/account/signup", json=build_signup(password="invalid-password"))  # noqa: S106

    assert response.status_code == 400
    assert logs == []


async def test_signup_rejects_existing_username(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account("Blue")

    response = await client.post("/account/signup", json=build_signup(username=account.username))

    assert response.status_code == 409
    assert response.json()["detail"] == "USERNAME_EXISTS"


async def test_signup_rejects_existing_email_whatever_the_case(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await client.post("/account/signup", json=build_signup(email=account.email.upper()))

    assert response.status_code == 409
    assert response.json()["detail"] == "EMAIL_EXISTS"


async def test_signup_rejects_existing_account_id(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await client.post("/account/signup", json=build_signup(account_id=str(account.id)))

    assert response.status_code == 409
    assert response.json()["detail"] == "ACCOUNT_ID_EXISTS"


async def test_signup_notifies_only_when_reaching_a_milestone(
    client: AsyncClient, statistics_store: CounterStore, notifications: list[dict]
) -> None:
    await statistics_store.initialize_counter(TOTAL_ACCOUNT_KEY, MILESTONE - 2)

    await client.post("/account/signup", json=build_signup(username="Blue", email="blue@pokinder.test"))
    assert notifications == []

    await client.post("/account/signup", json=build_signup(username="Green", email="green@pokinder.test"))
    assert len(notifications) == 1
    assert f"{MILESTONE} users" in notifications[0]["embeds"][0]["description"]


async def test_login_always_compares_the_password(
    client: AsyncClient, factory: Factory, monkeypatch: pytest.MonkeyPatch
) -> None:
    account = await factory.create_account()
    compared_passwords = []

    def spy_checkpw(password: bytes, hashed_password: bytes) -> bool:
        compared_passwords.append(password)
        return checkpw(password, hashed_password)

    monkeypatch.setattr("src.component.account.account_controller.checkpw", spy_checkpw)

    await login(client, account.username, "known")
    await login(client, "unknown", "unknown")

    assert compared_passwords == [b"known", b"unknown"]


async def test_login_accepts_email(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await login(client, account.email)

    assert response.status_code == 201
    assert decode_jwt_token(response.json()["token"]).sub.account_id == account.id


async def test_login_accepts_email_whatever_the_case(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    response = await login(client, account.email.upper())

    assert response.status_code == 201
    assert decode_jwt_token(response.json()["token"]).sub.account_id == account.id


@pytest.mark.parametrize("is_owner_created_first", [True, False])
async def test_login_by_email_prefers_the_owner_of_the_email(
    client: AsyncClient, factory: Factory, is_owner_created_first: bool
) -> None:
    email = "red@pokinder.test"
    # NOTE: one account has this email, the other one has it as username.
    usernames = ["Red", email] if is_owner_created_first else [email, "Red"]
    accounts = {username: await factory.create_account(username) for username in usernames}

    response = await login(client, email)

    assert response.status_code == 201
    assert decode_jwt_token(response.json()["token"]).sub.account_id == accounts["Red"].id


async def test_login_accepts_username_containing_an_at_sign(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account("Red@Kanto")

    response = await login(client, account.username)

    assert response.status_code == 201


async def test_login_does_not_reveal_if_the_account_exists(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()

    wrong_password_response = await login(client, account.username, "wrong-password")
    unknown_account_response = await login(client, "unknown")

    assert wrong_password_response.status_code == 404
    assert wrong_password_response.json() == unknown_account_response.json()


async def test_login_does_not_apply_the_signup_rules(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account("Old trainer", "old")

    response = await login(client, account.username, "old")

    assert response.status_code == 201


@pytest.mark.parametrize("location", ["json", "params"])
async def test_refresh_returns_a_usable_access_token(client: AsyncClient, factory: Factory, location: str) -> None:
    account = await factory.create_account()
    refresh_token = encode_jwt_token(build_subject(account), TokenType.REFRESH)

    response = await client.post("/account/refresh", **{location: {"refresh_token": refresh_token}})

    assert response.status_code == 201
    token = decode_jwt_token(response.json()["token"])
    assert token.typ is TokenType.ACCESS
    assert token.sub.account_id == account.id


async def test_refresh_rejects_access_token(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account()
    access_token = encode_jwt_token(build_subject(account), TokenType.ACCESS)

    response = await client.post("/account/refresh", json={"refresh_token": access_token})

    assert response.status_code == 409


async def test_refresh_rejects_missing_token(client: AsyncClient) -> None:
    response = await client.post("/account/refresh")

    assert response.status_code == 400


async def test_reset_token_replaces_the_password(
    client: AsyncClient, factory: Factory, emails: list[dict[str, str]]
) -> None:
    account = await factory.create_account()
    token = await request_reset_token(client, emails, account.email)

    response = await change_password(client, token)

    assert response.status_code == 201
    assert (await login(client, account.username, DEFAULT_PASSWORD)).status_code == 404
    assert (await login(client, account.username, NEW_PASSWORD)).status_code == 201


@pytest.mark.parametrize("password", INVALID_PASSWORDS)
async def test_invalid_password_does_not_consume_the_reset_token(
    client: AsyncClient, factory: Factory, emails: list[dict[str, str]], password: str
) -> None:
    account = await factory.create_account()
    token = await request_reset_token(client, emails, account.email)

    assert (await change_password(client, token, password)).status_code == 400
    assert (await change_password(client, token)).status_code == 201


async def test_login_ignores_what_bcrypt_ignores_in_a_long_password(client: AsyncClient, factory: Factory) -> None:
    account = await factory.create_account(password="a" * PASSWORD_MAX_BYTES)

    assert (await login(client, account.username, "a" * (PASSWORD_MAX_BYTES + 1))).status_code == 201


async def test_reset_token_can_be_used_only_once(
    client: AsyncClient, factory: Factory, emails: list[dict[str, str]]
) -> None:
    account = await factory.create_account()
    token = await request_reset_token(client, emails, account.email)
    await change_password(client, token)

    response = await change_password(client, token)

    assert response.status_code == 404


async def test_reset_token_is_invalidated_by_a_newer_one(
    client: AsyncClient, factory: Factory, emails: list[dict[str, str]]
) -> None:
    account = await factory.create_account()
    old_token = await request_reset_token(client, emails, account.email)
    new_token = await request_reset_token(client, emails, account.email)

    assert (await change_password(client, old_token)).status_code == 404
    assert (await change_password(client, new_token)).status_code == 201


@pytest.mark.parametrize(("age", "status_code"), [(timedelta(minutes=59), 201), (timedelta(minutes=61), 404)])
async def test_reset_token_expires_after_one_hour(
    client: AsyncClient,
    session: AsyncSession,
    factory: Factory,
    emails: list[dict[str, str]],
    age: timedelta,
    status_code: int,
) -> None:
    account = await factory.create_account()
    token = await request_reset_token(client, emails, account.email)
    await session.execute(update(AccountResetPassword).values(created_at=datetime.now(UTC) - age))
    await session.commit()

    response = await change_password(client, token)

    assert response.status_code == status_code


async def test_reset_password_sends_the_email_to_the_stored_address(
    client: AsyncClient, factory: Factory, emails: list[dict[str, str]]
) -> None:
    account = await factory.create_account()

    response = await client.post(
        "/account/reset_password", json={"email": account.email.upper()}, headers=build_guest_headers(uuid4())
    )

    assert response.status_code == 201
    assert [email["to"] for email in emails] == [account.email]


async def test_reset_password_does_not_reveal_if_the_email_exists(
    client: AsyncClient, emails: list[dict[str, str]]
) -> None:
    response = await client.post(
        "/account/reset_password", json={"email": "unknown@pokinder.test"}, headers=build_guest_headers(uuid4())
    )

    assert response.status_code == 201
    assert emails == []


async def test_user_cannot_reset_the_password_of_someone_else(
    client: AsyncClient, factory: Factory, emails: list[dict[str, str]]
) -> None:
    user = await factory.create_account("Red")
    victim = await factory.create_account("Blue")

    response = await client.post(
        "/account/reset_password", json={"email": victim.email}, headers=build_user_headers(user)
    )

    assert response.status_code == 404
    assert emails == []
