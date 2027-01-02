from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class PokemonAnalytics(BaseModel):
    name: str
    filename: int
    average_score: int


class CreatorAnalytics(BaseModel):
    name: str
    filename: UUID
    average_score: int


class CommunityAnalytics(BaseModel):
    account_count: int
    fusion_count: int
    creator_count: int
    vote_count: int
    dislike_count: int
    favorite_count: int
    like_count: int
    favorite_pokemon_head: PokemonAnalytics | None
    favorite_pokemon_body: PokemonAnalytics | None
    favorite_creator: CreatorAnalytics | None
    reference_family_count: int
    reference_count: int
    reference_fusion_count: int
    reference_proposer_count: int


class UserAnalytics(BaseModel):
    rank: int
    created_at: datetime | None
    vote_count: int
    dislike_count: int
    favorite_count: int
    like_count: int
    favorite_pokemon_head: PokemonAnalytics | None
    favorite_pokemon_body: PokemonAnalytics | None
    favorite_creator: CreatorAnalytics | None
    validated_reference_proposal_count: int
    reference_proposal_count: int


class Analytics(BaseModel):
    community: CommunityAnalytics
    user: UserAnalytics
