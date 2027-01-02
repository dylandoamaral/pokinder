from datetime import datetime
from enum import Enum
from uuid import UUID

from sqlalchemy import ForeignKey, Index, PrimaryKeyConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.utils.sqlalchemy import (
    BaseTable,
    build_created_at_column,
    read_only,
    write_only,
)


class VoteType(Enum):
    LIKED = 0
    DISLIKED = 1
    FAVORITE = 2

    def to_score(self):
        if self == VoteType.LIKED:
            return 100
        if self == VoteType.DISLIKED:
            return 0
        if self == VoteType.FAVORITE:
            return 200
        raise ValueError("Invalid vote type")


class Vote(BaseTable):
    __tablename__ = "vote"  # type: ignore[assignment]

    __table_args__ = (
        PrimaryKeyConstraint("account_id", "fusion_id", name="pk_account_fusion"),
        # NOTE: Used for analytics.
        Index("index_vote_vote_type", "vote_type"),
        # NOTE: Used for explore_dependency_postgres.list_history.
        Index("index_vote_account_id_created_at", "account_id", "created_at"),
        # NOTE: Used when deleting a fusion.
        Index("index_vote_fusion_id", "fusion_id"),
    )

    account_id: Mapped[UUID] = mapped_column(nullable=False)
    fusion_id: Mapped[UUID] = mapped_column(ForeignKey("fusion.id"), nullable=False, info=write_only)
    vote_type: Mapped[VoteType] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = build_created_at_column()

    fusion = relationship("Fusion", lazy="joined", info=read_only)
