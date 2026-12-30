"""Add user_pack_states table to sync cigarette pack count across devices.

Revision ID: 0002_user_pack_states
Revises: 0001_initial_schema
Create Date: 2026-12-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_user_pack_states"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_pack_states",
        sa.Column("owner_id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("smoked_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_smoked", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("smoked_count >= 0 AND smoked_count <= 10", name="valid_smoked_count"),
        sa.CheckConstraint("total_smoked >= 0", name="valid_total_smoked"),
    )


def downgrade() -> None:
    op.drop_table("user_pack_states")
