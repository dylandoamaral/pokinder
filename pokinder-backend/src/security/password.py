from src.component.account.account_model import PASSWORD_MAX_BYTES


def encode_password(password: str) -> bytes:
    """Helper function that encodes a password for bcrypt

    Bcrypt only uses the first 72 bytes. It used to ignore the others but raises an error since its version 5, hence the
    truncation to keep the accounts created with a longer password working.
    """
    return password.encode("utf-8")[:PASSWORD_MAX_BYTES]
