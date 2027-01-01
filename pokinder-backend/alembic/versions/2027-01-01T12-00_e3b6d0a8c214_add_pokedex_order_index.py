"""Add pokedex order index

Revision ID: e3b6d0a8c214
Revises: c7a91e4d5f08
Create Date: 2027-01-01 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e3b6d0a8c214"
down_revision: Union[str, None] = "c7a91e4d5f08"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

INDEX_NAME = "index_fusion_denormalized_pokedex_order"


def _drop_index() -> None:
    op.drop_index(INDEX_NAME, table_name="fusion_denormalized", postgresql_concurrently=True, if_exists=True)


def upgrade() -> None:
    # NOTE: CONCURRENTLY doesn't block the reads but can't run inside a transaction.
    with op.get_context().autocommit_block():
        # NOTE: an interrupted concurrent creation leaves an invalid index, which is replaced when running again.
        _drop_index()
        op.create_index(
            INDEX_NAME,
            "fusion_denormalized",
            ["head_pokedex_id", "body_pokedex_id", "path", "id"],
            postgresql_concurrently=True,
        )


def downgrade() -> None:
    with op.get_context().autocommit_block():
        _drop_index()
