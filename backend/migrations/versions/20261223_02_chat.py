"""add assistant embeddings and traces

Revision ID: 20261223_02
Revises: 20261223_01
"""
from alembic import op
import sqlalchemy as sa

revision = "20261223_02"
down_revision = "20261223_01"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute("ALTER TABLE inventory_records ADD COLUMN IF NOT EXISTS embedding vector(384)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_inventory_embedding ON inventory_records USING hnsw (embedding vector_cosine_ops)")
    op.create_table(
        "assistant_traces",
        sa.Column("request_id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("tools_called", sa.Text(), nullable=False),
        sa.Column("model", sa.String(255), nullable=False),
        sa.Column("prompt_version", sa.String(64), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("token_use", sa.Text(), nullable=False),
        sa.Column("outcome", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table("assistant_traces")
    op.execute("DROP INDEX IF EXISTS ix_inventory_embedding")
    op.execute("ALTER TABLE inventory_records DROP COLUMN IF EXISTS embedding")
