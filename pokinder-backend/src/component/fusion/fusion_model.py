from dataclasses import dataclass
from datetime import datetime
from typing import Optional
from uuid import UUID

from src.component.vote import VoteType


@dataclass
class FusionDraw:
    id: UUID
    path: str
    is_removed: bool
    head_name: str
    head_name_separator_index: str
    head_type_1: str
    head_type_2: Optional[str]
    head_pokedex_id: int
    body_name: str
    body_name_separator_index: str
    body_type_1: str
    body_type_2: Optional[str]
    body_pokedex_id: int
    creators: list
    references: list


@dataclass
class FusionDetail:
    id: UUID
    path: str
    is_removed: bool
    head_name: str
    head_name_separator_index: str
    head_pokedex_id: int
    head_type_1: str
    head_type_2: Optional[str]
    body_name: str
    body_name_separator_index: str
    body_pokedex_id: int
    body_type_1: str
    body_type_2: Optional[str]
    references: list
    creators: list
    like_count: int
    dislike_count: int
    favorite_count: int
    has_voted: bool
    vote_type: VoteType | None
    vote_created_at: datetime | None


@dataclass
class FusionDetailResult:
    fusion: FusionDetail
    variants: list[FusionDetail]
