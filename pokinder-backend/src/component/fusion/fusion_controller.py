import re
from typing import Annotated
from uuid import UUID

from litestar import Controller, get
from litestar.exceptions import ClientException
from litestar.params import Parameter

from src.security import Request

from .fusion_dependency import FusionDependency
from .fusion_dto import DTO, ReturnDTO, ReturnDTODraw
from .fusion_model import FusionDetailResult, FusionDraw


class FusionController(Controller):
    dto = DTO
    return_dto = ReturnDTO
    path = "/fusion"

    @get(path="/detail", return_dto=None, cache=False)
    async def get_detail(
        self,
        request: Request,
        fusion_dependency: FusionDependency,
        head: str,
        body_name: Annotated[str, Parameter(query="body")],
        variant: str = "",
        id: UUID | None = None,
    ) -> FusionDetailResult:
        if (
            not head.strip()
            or not body_name.strip()
            or len(head) > 100
            or len(body_name) > 100
            or not re.fullmatch(r"[a-z]*(?:_[0-9]+[a-z]*)?", variant)
        ):
            raise ClientException(status_code=400, detail="Invalid fusion identity")
        return await fusion_dependency.detail(request.user.id, head, body_name, variant, id)

    @get(path="/draw", return_dto=ReturnDTODraw)
    async def draw_fusions(self, request: Request, fusion_dependency: FusionDependency, limit: int) -> list[FusionDraw]:
        return await fusion_dependency.draw(request.user.id, limit)
