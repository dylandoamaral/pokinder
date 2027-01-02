import pytest

from src.utils.env import JWT_SECRET_MIN_BYTES, retrieve_jwt_secret

EXAMPLE_SECRET = "secret"  # noqa: S105


def test_jwt_secret_can_be_weak_on_localhost(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FRONTEND_HOST", "localhost")
    monkeypatch.setenv("JWT_SECRET", EXAMPLE_SECRET)

    assert retrieve_jwt_secret() == EXAMPLE_SECRET


@pytest.mark.parametrize("secret", [EXAMPLE_SECRET, "a" * (JWT_SECRET_MIN_BYTES - 1)])
def test_jwt_secret_cannot_be_weak_when_deployed(monkeypatch: pytest.MonkeyPatch, secret: str) -> None:
    monkeypatch.setenv("FRONTEND_HOST", "pokinder.test")
    monkeypatch.setenv("JWT_SECRET", secret)

    with pytest.raises(Exception, match="JWT_SECRET"):
        retrieve_jwt_secret()


def test_strong_jwt_secret_is_accepted_when_deployed(monkeypatch: pytest.MonkeyPatch) -> None:
    secret = "a" * JWT_SECRET_MIN_BYTES
    monkeypatch.setenv("FRONTEND_HOST", "pokinder.test")
    monkeypatch.setenv("JWT_SECRET", secret)

    assert retrieve_jwt_secret() == secret
