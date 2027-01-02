from typing import Protocol, runtime_checkable
from uuid import UUID

from src.component.reference.reference_model import ReferenceInsert, ReferenceRecord

from .reference_table import Reference


@runtime_checkable
class ReferenceDependency(Protocol):
    async def list(
        self,
        reference_family_id: UUID | None = None,
        reference_family_name: str | None = None,
    ) -> list[ReferenceRecord]:
        pass

    async def insert(self, data: ReferenceInsert, auto_commit: bool = True) -> Reference:
        """Without auto_commit, the caller commits the session then invalidates the cache."""

    async def invalidate_cache(self) -> None:
        pass
