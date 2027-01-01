import pytest
from bcrypt import checkpw, gensalt, hashpw

from src.component.account.account_model import PASSWORD_MAX_BYTES
from src.security.password import encode_password


# NOTE: "é" takes two bytes, so the last password is cut in the middle of a character.
@pytest.mark.parametrize("password", ["password", "a" * PASSWORD_MAX_BYTES, "a" * 100, "a" + "é" * 50])
def test_encoded_password_is_accepted_by_bcrypt(password: str) -> None:
    hashed_password = hashpw(encode_password(password), gensalt(4))

    assert checkpw(encode_password(password), hashed_password)
    assert not checkpw(encode_password("another-password"), hashed_password)
