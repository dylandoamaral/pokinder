from litestar import Controller, get, post

from src.component.reference_family.reference_family_model import (
    ReferenceFamilyInsert,
    ReferenceFamilyRecord,
)
from src.security.guard import admin_only

from .reference_family_dependency import ReferenceFamilyDependency
from .reference_family_dto import DTO, ReturnDTO
from .reference_family_table import ReferenceFamily


class ReferenceFamilyController(Controller):
    dto = DTO
    return_dto = ReturnDTO
    path = "/reference_family"

    @get(path="/", return_dto=None)
    async def list_reference_families(
        self,
        reference_family_dependency: ReferenceFamilyDependency,
    ) -> list[ReferenceFamilyRecord]:
        return await reference_family_dependency.list()

    @post(path="/", dto=None, guards=[admin_only], include_in_schema=False)
    async def insert_reference_family(
        self,
        data: ReferenceFamilyInsert,
        reference_family_dependency: ReferenceFamilyDependency,
    ) -> ReferenceFamily:
        return await reference_family_dependency.insert(data)
