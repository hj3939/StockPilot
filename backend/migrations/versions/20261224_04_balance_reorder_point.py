"""add reorder points to operational balances

Revision ID: 20261224_04
Revises: 20261224_03
"""
from alembic import op
import sqlalchemy as sa

revision = "20261224_04"
down_revision = "20261224_03"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("inventory_balances", sa.Column("reorder_point", sa.Numeric(14, 3), nullable=True))
    op.execute(sa.text("""
        WITH latest AS (
            SELECT store_id, product_id, reorder_point_units,
                   row_number() OVER (
                       PARTITION BY product_id, store_id
                       ORDER BY record_date DESC, inventory_record_id DESC
                   ) AS row_rank
            FROM inventory_records
        )
        UPDATE inventory_balances AS balance
        SET reorder_point = latest.reorder_point_units
        FROM latest
        WHERE latest.row_rank = 1
          AND latest.store_id = balance.store_id
          AND latest.product_id = balance.product_id
    """))


def downgrade():
    op.drop_column("inventory_balances", "reorder_point")
