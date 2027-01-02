from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, field_validator

from src.utils.pydantic import BaseModel as AttributesBaseModel


class ReferenceFamilyRecord(AttributesBaseModel):
    id: UUID
    name: str
    created_at: datetime


class ReferenceFamilyInsert(BaseModel):
    reference_family_name: str

    @field_validator("reference_family_name", mode="before")
    @classmethod
    def trim_strings(cls, value):
        return value.strip()
