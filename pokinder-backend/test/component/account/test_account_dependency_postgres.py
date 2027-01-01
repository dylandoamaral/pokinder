from test.utils.factory import Factory

from sqlalchemy.ext.asyncio import AsyncSession

from src.component.account.account_dependency_postgres import AccountDependencyPostgres

TOKEN = b"token"


async def test_reset_password_is_consumed_only_once(session: AsyncSession, factory: Factory) -> None:
    account = await factory.create_account()
    dependency = AccountDependencyPostgres(session)
    await dependency.insert_account_reset_password(account.id, TOKEN)
    # NOTE: two simultaneous requests can both read the token while it is pending.
    reset_password = await dependency.retrieve_account_reset_password(TOKEN)

    assert await dependency.consume_account_reset_password(reset_password.id, b"first")
    assert not await dependency.consume_account_reset_password(reset_password.id, b"second")

    await session.refresh(account)
    assert account.password == b"first"


async def test_skipped_reset_password_is_not_consumed(session: AsyncSession, factory: Factory) -> None:
    account = await factory.create_account()
    dependency = AccountDependencyPostgres(session)
    await dependency.insert_account_reset_password(account.id, TOKEN)
    reset_password = await dependency.retrieve_account_reset_password(TOKEN)
    # NOTE: requesting another token skips the previous one.
    await dependency.insert_account_reset_password(account.id, b"newer-token")

    assert not await dependency.consume_account_reset_password(reset_password.id, b"password")
