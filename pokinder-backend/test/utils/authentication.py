from uuid import UUID

from src.component.account import Account
from src.security.jwt import Subject, TokenType, encode_jwt_token
from src.security.middleware import API_KEY_HEADER


def build_subject(account: Account) -> Subject:
    return Subject(account_id=account.id, username=account.username, role=account.role)


def build_user_headers(account: Account, token_type: TokenType = TokenType.ACCESS) -> dict[str, str]:
    return {API_KEY_HEADER: encode_jwt_token(build_subject(account), token_type)}


def build_guest_headers(account_id: UUID) -> dict[str, str]:
    return {API_KEY_HEADER: str(account_id)}
