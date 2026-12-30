"""Initial schema for Thoughts with Smoke MVP.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-12-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "categories",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("color", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("owner_id", "name", name="uq_categories_owner_name"),
    )
    op.create_index("ix_categories_owner_name", "categories", ["owner_id", "name"])

    op.create_table(
        "tags",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("owner_id", "name", name="uq_tags_owner_name"),
    )
    op.create_index("ix_tags_owner_name", "tags", ["owner_id", "name"])

    op.create_table(
        "notes",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("note_type", sa.String(length=20), nullable=False),
        sa.Column(
            "category_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("categories.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("is_pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("note_type IN ('text', 'checklist')", name="valid_note_type"),
    )
    op.create_index("ix_notes_owner_updated_id", "notes", ["owner_id", "updated_at", "id"])
    op.create_index(
        "ix_notes_owner_deleted_archived", "notes", ["owner_id", "deleted_at", "is_archived"]
    )
    op.create_index(
        "ix_notes_owner_pinned",
        "notes",
        ["owner_id", "is_pinned", "deleted_at", "is_archived"],
    )
    op.create_index("ix_notes_category_id", "notes", ["category_id"])

    # Postgres partial index optimizing the hottest query: active unarchived notes per owner
    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            "CREATE INDEX ix_notes_owner_active_updated ON notes (owner_id, updated_at DESC, id DESC) "
            "WHERE deleted_at IS NULL AND is_archived = FALSE"
        )

    op.create_table(
        "note_tags",
        sa.Column(
            "note_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("notes.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
        sa.Column(
            "tag_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("tags.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
    )
    op.create_index("ix_note_tags_tag_id", "note_tags", ["tag_id"])

    op.create_table(
        "checklist_items",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "note_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("notes.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("is_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_checklist_items_note_owner_pos", "checklist_items", ["note_id", "owner_id", "position"]
    )
    op.create_index("ix_checklist_items_owner_id", "checklist_items", ["owner_id"])


def downgrade() -> None:
    op.drop_index("ix_checklist_items_owner_id", table_name="checklist_items")
    op.drop_index("ix_checklist_items_note_owner_pos", table_name="checklist_items")
    op.drop_table("checklist_items")

    op.drop_index("ix_note_tags_tag_id", table_name="note_tags")
    op.drop_table("note_tags")

    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_notes_owner_active_updated")
    op.drop_index("ix_notes_category_id", table_name="notes")
    op.drop_index("ix_notes_owner_pinned", table_name="notes")
    op.drop_index("ix_notes_owner_deleted_archived", table_name="notes")
    op.drop_index("ix_notes_owner_updated_id", table_name="notes")
    op.drop_table("notes")

    op.drop_index("ix_tags_owner_name", table_name="tags")
    op.drop_table("tags")

    op.drop_index("ix_categories_owner_name", table_name="categories")
    op.drop_table("categories")
