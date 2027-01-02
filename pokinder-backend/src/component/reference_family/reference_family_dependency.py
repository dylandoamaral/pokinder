from typing import Protocol, runtime_checkable

from src.component.reference_family.reference_family_model import (
    ReferenceFamilyInsert,
    ReferenceFamilyRecord,
)

from .reference_family_table import ReferenceFamily


@runtime_checkable
class ReferenceFamilyDependency(Protocol):
    async def list(self) -> list[ReferenceFamilyRecord]:
        pass

    async def insert(self, data: ReferenceFamilyInsert, auto_commit: bool = True) -> ReferenceFamily:
        """Without auto_commit, the caller commits the session then invalidates the cache."""

    async def invalidate_cache(self) -> None:
        pass
