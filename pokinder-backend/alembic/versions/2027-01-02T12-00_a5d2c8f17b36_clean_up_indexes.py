"""Clean up indexes

Revision ID: a5d2c8f17b36
Revises: e3b6d0a8c214
Create Date: 2027-01-02 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a5d2c8f17b36"
down_revision: Union[str, None] = "e3b6d0a8c214"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# NOTE: covered by the primary key of the table or by a unique constraint starting with the same columns.
REDUNDANT_VOTE_INDEXES = {
    "index_vote_account_id_fusion_id": ["account_id", "fusion_id"],
    "index_vote_account_id": ["account_id"],
}
REDUNDANT_INDEXES = {
    "index_account_id": ("account", ["id"]),
    "index_reference_name": ("reference", ["name"]),
    "index_reference_family_name": ("reference_family", ["name"]),
    # NOTE: not covered by another index but never used, no query filters the view on its path.
    "index_fusion_denormalized_path": ("fusion_denormalized", ["path"]),
}

NEW_VOTE_INDEXES = {
    "index_vote_account_id_created_at": ["account_id", "created_at"],
}
NEW_INDEXES = {
    "index_reference_proposal_status_created_at": ("reference_proposal", ["status", "created_at"]),
    "index_reference_proposal_proposer_id_created_at": ("reference_proposal", ["proposer_id", "created_at"]),
    "index_fusion_denormalized_head_name": ("fusion_denormalized", ["head_name"]),
    "index_fusion_denormalized_body_name": ("fusion_denormalized", ["body_name"]),
}


def _replace_vote_indexes(old: dict[str, list[str]], new: dict[str, list[str]]) -> None:
    # NOTE: CONCURRENTLY doesn't block the votes but can't run inside a transaction. Everything can run again after an
    # interruption, which leaves an invalid index when it happens during a creation.
    with op.get_context().autocommit_block():
        for name, columns in new.items():
            op.drop_index(name, table_name="vote", postgresql_concurrently=True, if_exists=True)
            op.create_index(name, "vote", columns, postgresql_concurrently=True)
        for name in old:
            op.drop_index(name, table_name="vote", postgresql_concurrently=True, if_exists=True)


def _replace_indexes(old: dict[str, tuple[str, list[str]]], new: dict[str, tuple[str, list[str]]]) -> None:
    for name, (table, columns) in new.items():
        op.create_index(name, table, columns)
    for name, (table, _) in old.items():
        op.drop_index(name, table_name=table)


def upgrade() -> None:
    # NOTE: must come first because it commits the current transaction.
    _replace_vote_indexes(REDUNDANT_VOTE_INDEXES, NEW_VOTE_INDEXES)
    _replace_indexes(REDUNDANT_INDEXES, NEW_INDEXES)


def downgrade() -> None:
    _replace_vote_indexes(NEW_VOTE_INDEXES, REDUNDANT_VOTE_INDEXES)
    _replace_indexes(NEW_INDEXES, REDUNDANT_INDEXES)
