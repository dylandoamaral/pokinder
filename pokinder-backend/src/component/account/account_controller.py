import asyncio
import hashlib
import secrets
import string
from datetime import UTC, datetime, timedelta

from bcrypt import checkpw, gensalt, hashpw
from litestar import Controller, Response, get, post
from litestar.background_tasks import BackgroundTask
from litestar.exceptions import NotFoundException, ValidationException

from src.component.account.account_dependency import AccountDependency
from src.component.account.account_reset_password_table import (
    AccountResetPasswordStatus,
)
from src.component.account.account_table import AccountRole
from src.security import Request
from src.security.account import invalidate_account
from src.security.jwt import (
    DEFAULT_REFRESH_TIME_DELTA,
    EncodedTokens,
    Subject,
    TokenType,
    decode_jwt_token,
    encode_jwt_token,
)
from src.security.password import encode_password
from src.shared.dependency.email_dependency import EmailDependency
from src.shared.dependency.notification_dependency import NotificationDependency
from src.shared.dependency.statistics_dependency import StatisticsDependency
from src.utils.discord import render_milestone_total
from src.utils.env import retrieve_frontend_endpoint, retrieve_milestone_account
from src.utils.exceptions import ConflictException

from .account_dto import DTO, ReturnDTO
from .account_model import (
    AccountChangePassword,
    AccountLogin,
    AccountRefresh,
    AccountResetPassword,
    AccountSignup,
)

# NOTE: same cost as the password of a real account, compared when the account doesn't exist.
UNKNOWN_ACCOUNT_PASSWORD = hashpw(secrets.token_bytes(32), gensalt())


class AccountController(Controller):
    dto = DTO
    return_dto = ReturnDTO
    path = "/account"
    include_in_schema = False

    @post(path="/signup", dto=None)
    async def signup(
        self,
        request: Request,
        account_dependency: AccountDependency,
        statistics_dependency: StatisticsDependency,
        notification_dependency: NotificationDependency,
        data: AccountSignup,
    ) -> Response[EncodedTokens]:
        is_username_exists = await account_dependency.check_username_exists(data.username)

        if is_username_exists:
            raise ConflictException(detail="USERNAME_EXISTS")

        is_email_exists = await account_dependency.check_email_exists(data.email)

        if is_email_exists:
            raise ConflictException(detail="EMAIL_EXISTS")

        is_account_id_exists = await account_dependency.check_account_id_exists(data.account_id)

        if is_account_id_exists:
            raise ConflictException(detail="ACCOUNT_ID_EXISTS")

        hashed_password = await asyncio.to_thread(hashpw, encode_password(data.password), gensalt())
        await account_dependency.signup(data, hashed_password)

        # NOTE: drop any cached entry for this account id.
        await invalidate_account(request.app.stores.get("cache"), data.account_id)

        background = None
        total_account = await statistics_dependency.add_total_account()
        if total_account % retrieve_milestone_account() == 0:
            background = BackgroundTask(
                notification_dependency.send_notification, render_milestone_total(total_account, "users")
            )

        tokens = self.generate_tokens(
            Subject(account_id=data.account_id, username=data.username, role=AccountRole.USER)
        )
        return Response(tokens, background=background)

    @post(path="/login", dto=None)
    async def login(self, account_dependency: AccountDependency, data: AccountLogin) -> EncodedTokens:
        account = await account_dependency.retrieve_unsecured_account(data)

        # NOTE: We don't want the "hacker" to know if the name exists or not, neither by the response nor by its duration.
        hashed_password = account.password if account else UNKNOWN_ACCOUNT_PASSWORD
        is_password_valid = await asyncio.to_thread(checkpw, encode_password(data.password), hashed_password)

        if not account or not is_password_valid:
            raise NotFoundException()

        return self.generate_tokens(Subject(account_id=account.id, username=account.username, role=account.role))

    # NOTE: Check if the current user is expirated.
    @get(path="/check", dto=None)
    async def check(self) -> None:
        return None

    @post(path="/refresh", dto=None)
    async def refresh(self, data: AccountRefresh | None = None, refresh_token: str | None = None) -> EncodedTokens:
        # TODO: remove the query parameter after one release, it is only kept for the frontends already loaded.
        encoded_token = data.refresh_token if data else refresh_token

        if encoded_token is None:
            raise ValidationException(detail="MISSING_REFRESH_TOKEN")

        token = decode_jwt_token(encoded_token)

        if token.typ is not TokenType.REFRESH:
            raise ConflictException(detail="WRONG_TOKEN_TYPE")

        return self.generate_tokens(token.sub)

    def generate_tokens(self, subject: Subject) -> EncodedTokens:
        return EncodedTokens(
            token=encode_jwt_token(subject, TokenType.ACCESS),
            refresh=encode_jwt_token(subject, TokenType.REFRESH, expiration=DEFAULT_REFRESH_TIME_DELTA),
        )

    @post(path="/reset_password", dto=None)
    async def reset_password(
        self,
        request: Request,
        account_dependency: AccountDependency,
        email_dependency: EmailDependency,
        data: AccountResetPassword,
    ) -> Response[None]:
        is_guest = request.user.role == AccountRole.GUEST

        if is_guest:
            # NOTE: this is a reset password attempt we don't verify account id.
            maybe_account = await account_dependency.retrieve_account_by_email(data.email, None)

            if maybe_account is None:
                # NOTE: don't raise exception because we don't want hacker to know if email exists.
                return Response(None)
        else:
            # NOTE: this is a change password attempt we do verify account id.
            maybe_account = await account_dependency.retrieve_account_by_email(data.email, request.user.id)

            if maybe_account is None:
                raise NotFoundException()

        account_id = maybe_account.id
        username = maybe_account.username

        token = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(32))
        hashed_token = hashlib.sha256(token.encode("utf-8")).digest()

        await account_dependency.insert_account_reset_password(
            account_id=account_id,
            token=hashed_token,
        )

        reset_link = f"{retrieve_frontend_endpoint()}/newpassword?token={token}"

        background = BackgroundTask(
            email_dependency.send_email,
            subject="Your Pokinder reset link is ready",
            to=maybe_account.email,
            body=f"""
            <html>
            <body style="font-family: Arial, sans-serif; color: #333;">
                <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                        <td style="text-align: center; padding: 20px 0;">
                            <h2 style="color: #e13d48;">Password Reset Request</h2>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 20px; background-color: #f9f9f9;">
                            <p>Hi <strong>{username}</strong>,</p>
                            <p>We received a request to reset your password. Please click the button below to reset your password:</p>
                            <p style="text-align: left; padding-top: 20px; padding-bottom: 20px;">
                                <a href="{reset_link}" style="background-color: #e13d48; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Your Password</a>
                            </p>
                            <p>If you didn't request a password reset, please ignore this email or contact our support team.</p>
                            <p>Thanks,</p>
                            <p>The Pokinder Support Team</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; text-align: center; background-color: #f1f1f1; font-size: 12px;">
                            <p>&copy; 2023-{datetime.now(UTC).year} Pokinder. All rights reserved.</p>
                        </td>
                    </tr>
                </table>
            </body>
            </html>
            """,
        )

        return Response(None, background=background)

    @post(path="/change_password", dto=None)
    async def change_password(
        self,
        account_dependency: AccountDependency,
        data: AccountChangePassword,
    ) -> None:
        hashed_token = hashlib.sha256(data.token.encode("utf-8")).digest()

        maybe_account_reset_password = await account_dependency.retrieve_account_reset_password(hashed_token)

        if (
            maybe_account_reset_password is None
            or maybe_account_reset_password.status != AccountResetPasswordStatus.PENDING
            or datetime.now(UTC) - maybe_account_reset_password.created_at > timedelta(hours=1)
        ):
            raise NotFoundException()

        hashed_password = await asyncio.to_thread(hashpw, encode_password(data.password), gensalt())

        is_consumed = await account_dependency.consume_account_reset_password(
            maybe_account_reset_password.id, hashed_password
        )

        if not is_consumed:
            raise NotFoundException()
