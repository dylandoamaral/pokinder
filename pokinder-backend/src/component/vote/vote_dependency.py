from typing import Protocol, runtime_checkable
from uuid import UUID

from src.component.vote.vote_model import VoteAdd


@runtime_checkable
class VoteDependency(Protocol):
    async def upsert(self, account_id: UUID, vote_add: VoteAdd) -> bool:
        """Return True when the vote is new, False when it replaces a previous one."""
