import asyncio
import os
from uuid import UUID

from litestar import Controller, get, post
from litestar.exceptions import ClientException

from src.component.reference.reference_model import ReferenceInsert
from src.security.guard import admin_only

from .reference_dependency import ReferenceDependency
from .reference_dto import DTO, ReturnDTO
from .reference_preview import fetch_reference_preview
from .reference_table import Reference


class ReferenceController(Controller):
    dto = DTO
    return_dto = ReturnDTO
    path = "/reference"

    @get(path="/previews", return_dto=None, cache=False if os.getenv("LITESTAR_DEBUG") == "1" else 3600)
    async def reference_previews(
        self, reference_dependency: ReferenceDependency, reference_ids: list[UUID]
    ) -> dict[str, str | None]:
        if not reference_ids or len(reference_ids) > 20:
            raise ClientException(status_code=400, detail="Provide between 1 and 20 reference IDs")

        sources = await reference_dependency.preview_sources(reference_ids)
        semaphore = asyncio.Semaphore(4)

        async def preview(source: str | None) -> str | None:
            if not source:
                return None
            async with semaphore:
                return await asyncio.to_thread(fetch_reference_preview, source)

        previews = await asyncio.gather(*(preview(source) for _, source in sources))
        return {str(reference_id): image for (reference_id, _), image in zip(sources, previews)}

    @get(path="/")
    async def list_references(
        self,
        reference_dependency: ReferenceDependency,
        reference_family_id: UUID | None = None,
        reference_family_name: str | None = None,
    ) -> list[Reference]:
        return await reference_dependency.list(reference_family_id, reference_family_name)

    @post(path="/", dto=None, guards=[admin_only], include_in_schema=False)
    async def insert_reference(
        self,
        reference_dependency: ReferenceDependency,
        data: ReferenceInsert,
    ) -> Reference:
        return await reference_dependency.insert(data)
