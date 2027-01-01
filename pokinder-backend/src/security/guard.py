from litestar.exceptions import NotAuthorizedException, PermissionDeniedException
from litestar.handlers.base import BaseRouteHandler

from src.component.account.account_table import AccountRole
from src.security import Request


def admin_only(request: Request, _: BaseRouteHandler) -> None:
    if request.user.role != AccountRole.ADMIN:
        raise NotAuthorizedException()


def registered_only(request: Request, _: BaseRouteHandler) -> None:
    # NOTE: a 401 would make the frontend try to refresh a session that guests don't have.
    if request.user.role == AccountRole.GUEST:
        raise PermissionDeniedException()
