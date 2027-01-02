from collections.abc import AsyncIterator, Iterator
from test.utils.environment import load_test_environment

import pytest

# NOTE: must run before any import from src because some modules read the environment when imported.
load_test_environment()

from test.utils.factory import Factory  # noqa: E402
from test.utils.postgres import run_postgres  # noqa: E402
from test.utils.redis import run_redis  # noqa: E402
from uuid import uuid4  # noqa: E402

from httpx import ASGITransport, AsyncClient  # noqa: E402
from litestar.stores.memory import MemoryStore  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.ext.asyncio import (  # noqa: E402
    AsyncConnection,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool  # noqa: E402

from src.app import app  # noqa: E402
from src.shared.dependency.email_dependency_gmail import (  # noqa: E402
    EmailDependencyGmail,
)
from src.shared.dependency.notification_dependency_discord import (  # noqa: E402
    NotificationDependencyDiscord,
)
from src.utils.env import retrieve_postgres_connection_string  # noqa: E402
from src.utils.store import CounterStore  # noqa: E402


@pytest.fixture(scope="session")
def postgres_connection_string() -> Iterator[str]:
    with run_postgres():
        yield retrieve_postgres_connection_string()


@pytest.fixture(scope="session")
def redis_url() -> Iterator[str]:
    with run_redis() as url:
        yield url


@pytest.fixture()
async def connection(postgres_connection_string: str) -> AsyncIterator[AsyncConnection]:
    """Everything executed through this connection is rolled back at the end of the test, even when committed."""
    engine = create_async_engine(postgres_connection_string, poolclass=NullPool)

    async with engine.connect() as connection:
        transaction = await connection.begin()
        yield connection
        await transaction.rollback()

    await engine.dispose()


@pytest.fixture()
def session_maker(connection: AsyncConnection) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(connection, join_transaction_mode="create_savepoint", expire_on_commit=False)


@pytest.fixture()
async def session(session_maker: async_sessionmaker[AsyncSession]) -> AsyncIterator[AsyncSession]:
    async with session_maker() as session:
        yield session


@pytest.fixture()
async def committed_session_maker(
    postgres_connection_string: str,
) -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    """Each session has its own connection and really commits, to test simultaneous requests."""
    engine = create_async_engine(postgres_connection_string, poolclass=NullPool)

    yield async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as connection:
        await connection.execute(text("TRUNCATE fusion, pokemon CASCADE"))

    await engine.dispose()


@pytest.fixture()
def factory(session: AsyncSession) -> Factory:
    return Factory(session)


@pytest.fixture()
def emails(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, str]]:
    """Emails sent during the test."""
    emails = []

    def send_email(_: EmailDependencyGmail, subject: str, to: str, body: str) -> None:
        emails.append({"subject": subject, "to": to, "body": body})

    monkeypatch.setattr(EmailDependencyGmail, "send_email", send_email)
    return emails


@pytest.fixture()
def notifications(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    """Discord notifications sent during the test."""
    notifications = []

    def send_notification(_: NotificationDependencyDiscord, json: dict) -> None:
        notifications.append(json)

    monkeypatch.setattr(NotificationDependencyDiscord, "send_notification", send_notification)
    return notifications


@pytest.fixture()
async def statistics_store(redis_url: str) -> AsyncIterator[CounterStore]:
    """Empty store, each test has its own namespace."""
    store = CounterStore.with_client(url=redis_url, namespace=str(uuid4()))
    async with store:
        yield store


@pytest.fixture()
async def client(
    connection: AsyncConnection,
    session_maker: async_sessionmaker[AsyncSession],
    statistics_store: CounterStore,
    emails: list[dict[str, str]],
    notifications: list[dict],
) -> AsyncIterator[AsyncClient]:
    """Client of the real application, only the Redis cache, Gmail and Discord are replaced."""
    app.state.db_engine = connection
    app.state.session_maker_class = session_maker
    app.stores.register("cache", MemoryStore(), allow_override=True)
    app.stores.register("statistics", statistics_store, allow_override=True)

    async with AsyncClient(transport=ASGITransport(app), base_url="http://localhost") as client:
        yield client
