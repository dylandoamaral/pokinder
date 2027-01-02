from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, field_validator

from src.component.reference_family.reference_family_model import ReferenceFamilyRecord
from src.utils.pydantic import BaseModel as AttributesBaseModel


class ReferenceRecord(AttributesBaseModel):
    id: UUID
    name: str
    source: str | None
    created_at: datetime
    family: ReferenceFamilyRecord


class ReferenceInsert(BaseModel):
    reference_name: str
    reference_source: str
    reference_family_id: UUID

    @field_validator("reference_name", "reference_source", mode="before")
    @classmethod
    def trim_strings(cls, value):
        return value.strip()
