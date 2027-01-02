import re
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field

USERNAME_MIN_LENGTH = 4
USERNAME_MAX_LENGTH = 20
USERNAME_PATTERN = r"^[a-zA-Z0-9_]+$"

# NOTE: size of the column.
EMAIL_MAX_LENGTH = 100
EMAIL_PATTERN = r"^[^\s@]+@[^\s@]+\.[^\s@]+$"

PASSWORD_MIN_LENGTH = 7
# NOTE: bcrypt ignores everything after 72 bytes, some characters take several bytes.
PASSWORD_MAX_BYTES = 72
PASSWORD_REQUIRED_PATTERNS = {
    "lowercase letter": r"[a-z]",
    "uppercase letter": r"[A-Z]",
    "number": r"[0-9]",
    "special character": r"[!@#$%^&*()_+\[\]{};':\"\\|,.<>/?-]",
}


def validate_password(password: str) -> str:
    if len(password.encode("utf-8")) > PASSWORD_MAX_BYTES:
        raise ValueError(f"Password must contain at most {PASSWORD_MAX_BYTES} bytes")

    for name, pattern in PASSWORD_REQUIRED_PATTERNS.items():
        if re.search(pattern, password) is None:
            raise ValueError(f"Password must contain at least one {name}")

    return password


# NOTE: same rules as the forms of the frontend. They only apply to new values, never to a login, otherwise the accounts
# created with other rules would be locked out.
NewUsername = Annotated[
    str, Field(min_length=USERNAME_MIN_LENGTH, max_length=USERNAME_MAX_LENGTH, pattern=USERNAME_PATTERN)
]
NewEmail = Annotated[str, Field(max_length=EMAIL_MAX_LENGTH, pattern=EMAIL_PATTERN)]
NewPassword = Annotated[str, Field(min_length=PASSWORD_MIN_LENGTH), AfterValidator(validate_password)]


class AccountSignup(BaseModel):
    username: NewUsername
    email: NewEmail
    password: NewPassword
    account_id: UUID


class AccountLogin(BaseModel):
    username_or_email: str
    password: str


class AccountRefresh(BaseModel):
    refresh_token: str


class AccountResetPassword(BaseModel):
    email: str


class AccountChangePassword(BaseModel):
    token: str
    password: NewPassword
