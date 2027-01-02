"""Recompute fusion scores

Revision ID: b7e4f1a92d58
Revises: a5d2c8f17b36
Create Date: 2027-01-02 13:00:00.000000

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7e4f1a92d58"
down_revision: Union[str, None] = "a5d2c8f17b36"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # NOTE: waits for the votes in progress and blocks the next ones, they all update or lock their fusion first. The
    # fusions can still be read.
    op.execute("LOCK TABLE fusion IN EXCLUSIVE MODE")
    op.execute("""
        UPDATE fusion
        SET vote_count = scores.count, vote_score = scores.score
        FROM (
            SELECT
                fusion.id,
                COUNT(vote.fusion_id) AS count,
                COALESCE(ROUND(AVG(
                    CASE vote.vote_type
                        WHEN 'LIKED' THEN 100
                        WHEN 'FAVORITE' THEN 200
                        WHEN 'DISLIKED' THEN 0
                    END
                )), 0) AS score
            FROM fusion
            LEFT JOIN vote ON vote.fusion_id = fusion.id
            GROUP BY fusion.id
        ) AS scores
        WHERE fusion.id = scores.id
            AND (fusion.vote_count, fusion.vote_score) IS DISTINCT FROM (scores.count, scores.score)
        """)


def downgrade() -> None:
    """Keep the recomputed scores, the previous ones were the same values with accumulated errors."""
