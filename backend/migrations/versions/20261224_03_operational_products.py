"""add operational products, balances, and store transfers

Revision ID: 20261224_03
Revises: 20261223_02
"""
from alembic import op
import sqlalchemy as sa

revision = "20261224_03"
down_revision = "20261223_02"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "products",
        sa.Column("product_id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("category", sa.String(128), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "inventory_balances",
        sa.Column("store_id", sa.String(64), sa.ForeignKey("stores.store_id"), primary_key=True),
        sa.Column("product_id", sa.String(64), sa.ForeignKey("products.product_id"), primary_key=True),
        sa.Column("quantity", sa.Numeric(14, 3), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "stock_transfers",
        sa.Column("transfer_id", sa.String(64), primary_key=True),
        sa.Column("product_id", sa.String(64), sa.ForeignKey("products.product_id"), nullable=False),
        sa.Column("from_store_id", sa.String(64), sa.ForeignKey("stores.store_id"), nullable=False),
        sa.Column("to_store_id", sa.String(64), sa.ForeignKey("stores.store_id"), nullable=False),
        sa.Column("quantity", sa.Numeric(14, 3), nullable=False),
        sa.Column("reason", sa.String(500)),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("quantity > 0", name="ck_stock_transfer_positive_quantity"),
        sa.CheckConstraint("from_store_id <> to_store_id", name="ck_stock_transfer_distinct_stores"),
    )
    op.create_index("ix_stock_transfers_product_id", "stock_transfers", ["product_id"])
    op.create_index("ix_stock_transfers_from_store_id", "stock_transfers", ["from_store_id"])
    op.create_index("ix_stock_transfers_to_store_id", "stock_transfers", ["to_store_id"])
    op.create_index("ix_stock_transfers_created_at", "stock_transfers", ["created_at"])

    op.execute(sa.text("""
        INSERT INTO products (product_id, name, category)
        SELECT DISTINCT ON (product_id) product_id, product_name, category
        FROM inventory_records
        ORDER BY product_id, record_date DESC, inventory_record_id DESC
    """))
    op.execute(sa.text("""
        INSERT INTO inventory_balances (store_id, product_id, quantity)
        SELECT store_id, product_id, current_stock
        FROM (
            SELECT store_id, product_id, current_stock,
                   row_number() OVER (
                       PARTITION BY product_id, store_id
                       ORDER BY record_date DESC, inventory_record_id DESC
                   ) AS row_rank
            FROM inventory_records
        ) latest
        WHERE row_rank = 1
    """))


def downgrade():
    op.drop_table("stock_transfers")
    op.drop_table("inventory_balances")
    op.drop_table("products")
