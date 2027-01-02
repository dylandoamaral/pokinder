import os
from pathlib import Path

from dotenv import load_dotenv

# NOTE: minimum recommended for HS256 (RFC 7518), it also refuses the secret of .env.example.
JWT_SECRET_MIN_BYTES = 32


# This function is only used in local mode without using docker
def load_pokinder_dotenv():
    dotenv_path = Path(os.curdir).resolve().parent / "configuration" / ".env"
    load_dotenv(dotenv_path=dotenv_path)
    dotenv_path = Path(os.curdir).resolve().parent / "configuration" / ".env.shared"
    load_dotenv(dotenv_path=dotenv_path)
    dotenv_path = Path(os.curdir).resolve().parent.parent / "configuration" / ".env"
    load_dotenv(dotenv_path=dotenv_path)
    dotenv_path = Path(os.curdir).resolve().parent.parent / "configuration" / ".env.shared"
    load_dotenv(dotenv_path=dotenv_path)


def get_env_named_(name):
    value = os.getenv(name)

    if not value:
        raise Exception(f"The env {name} is missing !")

    return value


def retrieve_postgres_connection_string(local=False) -> str:
    load_pokinder_dotenv()
    postgres_host = get_env_named_("POSTGRES_HOST") if not local else "localhost"
    postgres_password = get_env_named_("POSTGRES_PASSWORD")
    postgres_db = get_env_named_("POSTGRES_DB")
    postgres_port = os.getenv("POSTGRES_PORT", "5432")
    return f"postgresql+asyncpg://postgres:{postgres_password}@{postgres_host}:{postgres_port}/{postgres_db}"


def retrieve_backend_host() -> str:
    load_pokinder_dotenv()
    return get_env_named_("BACKEND_HOST")


def retrieve_frontend_endpoint() -> str:
    load_pokinder_dotenv()
    frontend_host = get_env_named_("FRONTEND_HOST")

    if frontend_host == "localhost":
        return "http://localhost:3000"

    return f"https://{frontend_host}"


def retrieve_minio_endpoint() -> str:
    load_pokinder_dotenv()
    minio_host = get_env_named_("MINIO_HOST")
    minio_port = get_env_named_("MINIO_PORT")

    if minio_host == "localhost":
        return f"http://localhost:{minio_port}"

    return f"https://{minio_host}:{minio_port}"


def retrieve_redis_endpoint() -> str:
    load_pokinder_dotenv()
    redis_host = get_env_named_("REDIS_HOST")
    redis_password = get_env_named_("REDIS_PASSWORD")

    return f"redis://:{redis_password}@{redis_host}:6379/"


def retrieve_version() -> str:
    load_pokinder_dotenv()
    return get_env_named_("VERSION")


def retrieve_jwt_secret() -> str:
    load_pokinder_dotenv()
    jwt_secret = get_env_named_("JWT_SECRET")
    is_local = get_env_named_("FRONTEND_HOST") == "localhost"

    if not is_local and len(jwt_secret.encode("utf-8")) < JWT_SECRET_MIN_BYTES:
        raise Exception(f"The env JWT_SECRET must contain at least {JWT_SECRET_MIN_BYTES} bytes outside of localhost !")

    return jwt_secret


def retrieve_csrf_secret() -> str:
    load_pokinder_dotenv()
    return get_env_named_("CSRF_SECRET")


def retrieve_gmail_email() -> str:
    load_pokinder_dotenv()
    return get_env_named_("GMAIL_EMAIL")


def retrieve_gmail_password() -> str:
    load_pokinder_dotenv()
    return get_env_named_("GMAIL_PASSWORD")


def retrieve_discord_url() -> str:
    load_pokinder_dotenv()
    return get_env_named_("DISCORD_URL")


def retrieve_milestone_vote() -> int:
    load_pokinder_dotenv()
    return int(get_env_named_("MILESTONE_VOTE"))


def retrieve_milestone_account() -> int:
    load_pokinder_dotenv()
    return int(get_env_named_("MILESTONE_ACCOUNT"))


def retrieve_milestone_reference() -> int:
    load_pokinder_dotenv()
    return int(get_env_named_("MILESTONE_REFERENCE"))
