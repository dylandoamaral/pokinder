from typing import Protocol, runtime_checkable
from uuid import UUID

from .fusion_model import FusionDetailResult, FusionDraw


@runtime_checkable
class FusionDependency(Protocol):
    async def draw(self, account_id: UUID, limit: int) -> list[FusionDraw]:
        pass

    async def detail(
        self, account_id: UUID, head: str, body: str, variant: str, fusion_id: UUID | None
    ) -> FusionDetailResult:
        pass
