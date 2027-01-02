from uuid import UUID

from sqlalchemy import case, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.fusion.fusion_table import Fusion
from src.component.vote.vote_model import VoteAdd

from .vote_dependency import VoteDependency
from .vote_table import Vote, VoteType


class VoteDependencyPostgres(VoteDependency):
    def __init__(self, session: AsyncSession):
        self.session = session

    async def __update_fusion_score(self, fusion_id: UUID) -> None:
        """Compute the score from the votes, because updating the previous average accumulates its rounding errors."""
        vote_score = case(*((Vote.vote_type == vote_type, vote_type.to_score()) for vote_type in VoteType))
        scores = (
            select(func.count().label("count"), func.round(func.avg(vote_score)).label("score"))
            .where(Vote.fusion_id == fusion_id)
            .subquery()
        )

        await self.session.execute(
            update(Fusion).where(Fusion.id == fusion_id).values(vote_count=scores.c.count, vote_score=scores.c.score)
        )

    async def upsert(self, account_id: UUID, vote_add: VoteAdd) -> bool:
        # NOTE: the fusion is locked until the commit, otherwise simultaneous votes would compute a score without each other.
        await self.session.execute(
            select(Fusion.id).where(Fusion.id == vote_add.fusion_id).with_for_update(key_share=True)
        )

        new_vote = await self.session.scalar(
            insert(Vote)
            .values(account_id=account_id, fusion_id=vote_add.fusion_id, vote_type=vote_add.vote_type)
            .on_conflict_do_nothing(index_elements=[Vote.account_id, Vote.fusion_id])
            .returning(Vote.account_id)
        )
        is_new_vote = new_vote is not None

        if not is_new_vote:
            await self.session.execute(
                update(Vote)
                .where(Vote.account_id == account_id, Vote.fusion_id == vote_add.fusion_id)
                .values(vote_type=vote_add.vote_type)
            )

        await self.__update_fusion_score(vote_add.fusion_id)
        await self.session.commit()

        return is_new_vote


def use_vote_dependency_postgres(db_session: AsyncSession) -> VoteDependency:
    return VoteDependencyPostgres(db_session)
