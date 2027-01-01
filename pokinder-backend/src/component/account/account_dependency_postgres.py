from uuid import UUID

from sqlalchemy import and_, exists, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from .account_dependency import AccountDependency
from .account_model import AccountLogin, AccountSignup
from .account_reset_password_table import (
    AccountResetPassword,
    AccountResetPasswordStatus,
)
from .account_table import Account


class AccountDependencyPostgres(AccountDependency):
    def __init__(self, session: AsyncSession):
        self.session = session

    async def signup(self, account_signup: AccountSignup, hashed_password: int) -> UUID:
        account = Account(
            id=account_signup.account_id,
            username=account_signup.username,
            email=account_signup.email,
            password=hashed_password,
        )
        self.session.add(account)
        return await self.session.commit()

    async def retrieve_unsecured_account(self, account_login: AccountLogin) -> Account | None:
        query = select(Account).filter(
            or_(
                Account.username == account_login.username_or_email,
                Account.email == account_login.username_or_email,
            )
        )

        result = await self.session.scalars(query)
        return result.one_or_none()

    async def retrieve_account_by_email(self, email: str, account_id: UUID | None) -> Account | None:
        if account_id is None:
            condition = func.lower(Account.email) == func.lower(email)
        else:
            condition = and_(func.lower(Account.email) == func.lower(email), Account.id == account_id)

        query = select(Account).where(condition)
        return await self.session.scalar(query)

    async def check_username_exists(self, username: str) -> bool:
        query = select(exists().where(Account.username == username))
        return await self.session.scalar(query)

    async def check_email_exists(self, email: str) -> bool:
        query = select(exists().where(func.lower(Account.email) == func.lower(email)))
        return await self.session.scalar(query)

    async def check_account_id_exists(self, account_id: UUID) -> bool:
        query = select(exists().where(Account.id == account_id))
        return await self.session.scalar(query)

    async def insert_account_reset_password(self, account_id: str, token: bytes) -> None:
        await self.session.execute(
            update(AccountResetPassword)
            .where(AccountResetPassword.account_id == account_id)
            .values(status=AccountResetPasswordStatus.SKIPPED)
        )

        account_reset_password = AccountResetPassword(account_id=account_id, token=token)
        self.session.add(account_reset_password)
        return await self.session.commit()

    async def retrieve_account_reset_password(self, token: bytes) -> AccountResetPassword | None:
        query = select(AccountResetPassword).where(AccountResetPassword.token == token)
        return await self.session.scalar(query)

    async def consume_account_reset_password(self, account_reset_password_id: UUID, hashed_password: bytes) -> bool:
        # NOTE: the condition on the status lets only one of several simultaneous requests use the token.
        account_id = await self.session.scalar(
            update(AccountResetPassword)
            .where(
                AccountResetPassword.id == account_reset_password_id,
                AccountResetPassword.status == AccountResetPasswordStatus.PENDING,
            )
            .values(status=AccountResetPasswordStatus.VALIDATED)
            .returning(AccountResetPassword.account_id)
        )

        if account_id is None:
            return False

        await self.session.execute(update(Account).where(Account.id == account_id).values(password=hashed_password))
        await self.session.commit()
        return True


def use_account_dependency_postgres(db_session: AsyncSession) -> AccountDependency:
    return AccountDependencyPostgres(db_session)
