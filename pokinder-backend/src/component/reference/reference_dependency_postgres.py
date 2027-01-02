from collections.abc import Sequence
from uuid import UUID

from litestar import Request
from litestar.stores.base import Store
from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, joinedload

from src.component.reference.reference_model import ReferenceInsert, ReferenceRecord
from src.component.reference_family.reference_family_table import ReferenceFamily
from src.utils.cache import ListCache

from .reference_dependency import ReferenceDependency
from .reference_table import Reference


class ReferenceDependencyPostgres(ReferenceDependency):
    def __init__(self, session: AsyncSession, store: Store):
        self.session = session
        self.cache = ListCache(store, "references", ReferenceRecord)

    async def list(
        self,
        reference_family_id: UUID | None = None,
        reference_family_name: str | None = None,
    ) -> list[ReferenceRecord]:
        query = select(Reference).join(Reference.family).options(contains_eager(Reference.family))

        if reference_family_id is not None:
            query = query.filter(Reference.family_id == reference_family_id)

        if reference_family_name is not None:
            query = query.filter(ReferenceFamily.name == reference_family_name)

        async def load() -> Sequence[Reference]:
            result = await self.session.scalars(query)
            return result.all()

        # NOTE: repr distinguishes a missing name from a family named "None".
        return await self.cache.get_or_set(f"{reference_family_id}:{reference_family_name!r}", load)

    async def insert(self, data: ReferenceInsert, auto_commit: bool = True) -> Reference:
        await self.session.execute(
            insert(Reference).values(
                name=data.reference_name,
                source=data.reference_source,
                family_id=data.reference_family_id,
            )
        )

        if auto_commit:
            await self.session.commit()
            await self.invalidate_cache()

        query = (
            select(Reference)
            .where(
                Reference.name == data.reference_name,
                Reference.family_id == data.reference_family_id,
            )
            .options(joinedload(Reference.family))
        )

        result = await self.session.scalars(query)
        return result.one()

    async def invalidate_cache(self) -> None:
        await self.cache.invalidate()


def use_reference_dependency_postgres(db_session: AsyncSession, request: Request) -> ReferenceDependency:
    return ReferenceDependencyPostgres(db_session, request.app.stores.get("cache"))
