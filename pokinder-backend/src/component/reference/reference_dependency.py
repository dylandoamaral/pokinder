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

    async def insert(self, data: ReferenceInsert) -> Reference:
        pass
