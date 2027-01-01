from datetime import datetime, timedelta
from uuid import uuid4

import pytest
from joserfc import jwt
from litestar.exceptions import NotAuthorizedException

from src.component.account.account_table import AccountRole
from src.security.jwt import (
    ALGORITHM,
    JWT_SECRET,
    Subject,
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
    claims = jwt.decode(encode_jwt_token(SUBJECT, TokenType.ACCESS), JWT_SECRET).claims
    forged_token = jwt.encode({"alg": ALGORITHM}, claims, "another-secret")

    with pytest.raises(NotAuthorizedException):
        decode_jwt_token(forged_token)


def test_decode_rejects_malformed_token() -> None:
    with pytest.raises(NotAuthorizedException):
        decode_jwt_token("not-a-token")


def test_decode_never_gives_privileges_to_token_without_role() -> None:
    claims = {
        "exp": (datetime.now() + timedelta(days=1)).isoformat(),  # noqa: DTZ005
        "iat": datetime.now().isoformat(),  # noqa: DTZ005
        "sub": {"account_id": str(uuid4()), "username": "Red"},
        "typ": TokenType.ACCESS.value,
    }

    token = decode_jwt_token(jwt.encode({"alg": ALGORITHM}, claims, JWT_SECRET))

    assert token.sub.role is AccountRole.USER
