from collections.abc import AsyncIterator, Iterator
from test.utils.environment import load_test_environment

import pytest

# NOTE: must run before any import from src because some modules read the environment when imported.
load_test_environment()

from test.utils.factory import Factory  # noqa: E402
from test.utils.postgres import run_postgres  # noqa: E402

from httpx import ASGITransport, AsyncClient  # noqa: E402
from litestar.stores.memory import MemoryStore  # noqa: E402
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


@pytest.fixture(scope="session")
def postgres_connection_string() -> Iterator[str]:
    with run_postgres():
        yield retrieve_postgres_connection_string()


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
def statistics_store() -> MemoryStore:
    return MemoryStore()


@pytest.fixture()
async def client(
    connection: AsyncConnection,
    session_maker: async_sessionmaker[AsyncSession],
    statistics_store: MemoryStore,
    emails: list[dict[str, str]],
    notifications: list[dict],
) -> AsyncIterator[AsyncClient]:
    """Client of the real application, only Redis, Gmail and Discord are replaced."""
    app.state.db_engine = connection
    app.state.session_maker_class = session_maker
    app.stores.register("cache", MemoryStore(), allow_override=True)
    app.stores.register("statistics", statistics_store, allow_override=True)

    async with AsyncClient(transport=ASGITransport(app), base_url="http://localhost") as client:
        yield client
