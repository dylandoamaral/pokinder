from collections.abc import Sequence

from litestar import Request
from litestar.stores.base import Store
from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.reference_family.reference_family_model import (
    ReferenceFamilyInsert,
    ReferenceFamilyRecord,
)
from src.utils.cache import ListCache

from .reference_family_dependency import ReferenceFamilyDependency
from .reference_family_table import ReferenceFamily


class ReferenceFamilyDependencyPostgres(ReferenceFamilyDependency):
    def __init__(self, session: AsyncSession, store: Store):
        self.session = session
        self.cache = ListCache(store, "reference_families", ReferenceFamilyRecord)

    async def list(self) -> list[ReferenceFamilyRecord]:
        async def load() -> Sequence[ReferenceFamily]:
            result = await self.session.scalars(select(ReferenceFamily))
            return result.all()

        return await self.cache.get_or_set("all", load)

    async def insert(self, data: ReferenceFamilyInsert, auto_commit: bool = True) -> ReferenceFamily:
        await self.session.execute(
            insert(ReferenceFamily).values(
                name=data.reference_family_name,
            )
        )

        if auto_commit:
            await self.session.commit()
            await self.invalidate_cache()

        query = select(ReferenceFamily).where(
            ReferenceFamily.name == data.reference_family_name,
        )

        result = await self.session.scalars(query)
        return result.one()

    async def invalidate_cache(self) -> None:
        await self.cache.invalidate()


def use_reference_family_dependency_postgres(db_session: AsyncSession, request: Request) -> ReferenceFamilyDependency:
    return ReferenceFamilyDependencyPostgres(db_session, request.app.stores.get("cache"))
