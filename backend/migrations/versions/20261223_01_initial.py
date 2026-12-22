"""initial stockpilot schema

Revision ID: 20261223_01
Revises:
"""
from alembic import op
import sqlalchemy as sa

revision = "20261223_01"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "stores",
        sa.Column("store_id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("city", sa.String(255), nullable=False),
        sa.Column("region", sa.String(255), nullable=False),
        sa.Column("status", sa.String(64), nullable=False),
    )
    op.create_table(
        "suppliers",
        sa.Column("supplier_id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("contact_email", sa.String(255), nullable=False),
        sa.Column("region", sa.String(255), nullable=False),
        sa.Column("contract_status", sa.String(64), nullable=False),
        sa.Column("reference_reliability_score", sa.Float(), nullable=False),
    )
    op.create_table(
        "inventory_records",
        sa.Column("inventory_record_id", sa.String(64), primary_key=True),
        sa.Column("product_id", sa.String(64), nullable=False),
        sa.Column("record_date", sa.Date(), nullable=False),
        sa.Column("store_id", sa.String(64), sa.ForeignKey("stores.store_id"), nullable=False),
        sa.Column("current_stock", sa.Integer(), nullable=False),
        sa.Column("daily_demand", sa.Integer(), nullable=False),
        sa.Column("lead_time_days", sa.Integer(), nullable=False),
        sa.Column("supplier_reliability_score", sa.Float(), nullable=False),
        sa.Column("promotion_active", sa.Boolean(), nullable=False),
        sa.Column("weather_impact", sa.String(32), nullable=False),
        sa.Column("stockout_risk", sa.String(32), nullable=False),
        sa.Column("product_name", sa.String(255), nullable=False),
        sa.Column("category", sa.String(128), nullable=False),
        sa.Column("supplier_id", sa.String(64), sa.ForeignKey("suppliers.supplier_id"), nullable=False),
        sa.Column("supplier_name", sa.String(255), nullable=False),
        sa.Column("safety_stock_units", sa.Integer(), nullable=False),
        sa.Column("reorder_point_units", sa.Integer(), nullable=False),
        sa.Column("days_of_stock_cover", sa.Float(), nullable=False),
        sa.Column("estimated_days_until_stockout", sa.Integer(), nullable=False),
        sa.Column("stock_status", sa.String(64), nullable=False),
        sa.Column("replenishment_priority", sa.String(64), nullable=False),
        sa.Column("recommended_reorder_qty", sa.Integer(), nullable=False),
        sa.Column("assistant_context", sa.Text(), nullable=False),
        sa.Column("embedding_model", sa.String(255)),
        sa.Column("context_hash", sa.String(64)),
        sa.UniqueConstraint("product_id", "store_id", "record_date", name="uq_inventory_product_store_date"),
    )
    op.create_index("ix_inventory_product_store_date", "inventory_records", ["product_id", "store_id", "record_date"])
    op.create_index("ix_inventory_store", "inventory_records", ["store_id"])
    op.create_index("ix_inventory_supplier", "inventory_records", ["supplier_id"])
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(255), unique=True, nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "sessions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("token_hash", sa.String(64), unique=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
    )
    op.create_table(
        "import_batches",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("filenames", sa.Text(), nullable=False),
        sa.Column("checksums", sa.Text(), nullable=False),
        sa.Column("row_counts", sa.Text(), nullable=False),
        sa.Column("outcome", sa.String(32), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table("import_batches")
    op.drop_table("sessions")
    op.drop_table("users")
    op.drop_index("ix_inventory_supplier", "inventory_records")
    op.drop_index("ix_inventory_store", "inventory_records")
    op.drop_index("ix_inventory_product_store_date", "inventory_records")
    op.drop_table("inventory_records")
    op.drop_table("suppliers")
    op.drop_table("stores")
