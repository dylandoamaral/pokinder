import time
from datetime import datetime, timedelta
from uuid import uuid4

import pytest
from joserfc import jwt
from joserfc.jwk import OctKey
from litestar.exceptions import NotAuthorizedException

from src.component.account.account_table import AccountRole
from src.security.jwt import (
    ALGORITHM,
    JWT_KEY,
    Subject,
    Token,
    TokenType,
    decode_jwt_token,
    encode_jwt_token,
)

SUBJECT = Subject(account_id=uuid4(), username="Red", role=AccountRole.ADMIN)


@pytest.mark.parametrize("token_type", TokenType)
def test_decode_returns_what_was_encoded(token_type: TokenType) -> None:
    token = decode_jwt_token(encode_jwt_token(SUBJECT, token_type))

    assert token.sub == SUBJECT
    assert token.typ is token_type


def test_decode_rejects_expired_token() -> None:
    encoded_token = encode_jwt_token(SUBJECT, TokenType.ACCESS, expiration=timedelta(seconds=-1))

    with pytest.raises(NotAuthorizedException) as exception:
        decode_jwt_token(encoded_token)

    # NOTE: the frontend relies on this detail to explain the error to the user.
    assert exception.value.detail == "EXPIRED_TOKEN"


def test_decode_rejects_token_signed_with_another_secret() -> None:
    claims = jwt.decode(encode_jwt_token(SUBJECT, TokenType.ACCESS), JWT_KEY).claims
    forged_token = jwt.encode({"alg": ALGORITHM}, claims, OctKey.import_key("another-secret"))

    with pytest.raises(NotAuthorizedException) as exception:
        decode_jwt_token(forged_token)

    assert exception.value.detail == "INVALID_TOKEN"


@pytest.mark.parametrize(
    "encoded_token",
    ["not-a-token", "not.a.token", jwt.encode({"alg": ALGORITHM}, {"sub": "Red"}, JWT_KEY)],
)
def test_decode_rejects_malformed_token(encoded_token: str) -> None:
    with pytest.raises(NotAuthorizedException) as exception:
        decode_jwt_token(encoded_token)

    assert exception.value.detail == "INVALID_TOKEN"


@pytest.mark.parametrize("timezone", ["UTC", "America/New_York", "Asia/Tokyo"])
def test_decode_handles_tokens_issued_with_naive_datetimes(monkeypatch: pytest.MonkeyPatch, timezone: str) -> None:
    def build_naive_token(expiration: timedelta) -> str:
        now = datetime.now()  # noqa: DTZ005
        token = Token(exp=now + expiration, iat=now, sub=SUBJECT, typ=TokenType.ACCESS)
        return jwt.encode({"alg": ALGORITHM}, token.model_dump(mode="json"), JWT_KEY)

    with monkeypatch.context() as context:
        context.setenv("TZ", timezone)
        time.tzset()

        assert decode_jwt_token(build_naive_token(timedelta(minutes=1))).sub == SUBJECT
        with pytest.raises(NotAuthorizedException) as exception:
            decode_jwt_token(build_naive_token(timedelta(minutes=-1)))

    time.tzset()
    assert exception.value.detail == "EXPIRED_TOKEN"


def test_decode_never_gives_privileges_to_token_without_role() -> None:
    claims = {
        "exp": (datetime.now() + timedelta(days=1)).isoformat(),  # noqa: DTZ005
        "iat": datetime.now().isoformat(),  # noqa: DTZ005
        "sub": {"account_id": str(uuid4()), "username": "Red"},
        "typ": TokenType.ACCESS.value,
    }

    token = decode_jwt_token(jwt.encode({"alg": ALGORITHM}, claims, JWT_KEY))

    assert token.sub.role is AccountRole.USER
