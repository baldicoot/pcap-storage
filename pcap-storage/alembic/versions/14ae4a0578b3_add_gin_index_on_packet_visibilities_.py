"""add gin index on packet_visibilities hidden_from_roles

Revision ID: 14ae4a0578b3
Revises: 006
Create Date: 2026-04-01 14:33:03.865459
"""
from alembic import op
import sqlalchemy as sa


revision = '14ae4a0578b3'
down_revision = '006'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        'idx_packet_visibilities_hidden_from_roles',
        'packet_visibilities',
        ['hidden_from_roles'],
        postgresql_using='gin',
        unique=False
    )


def downgrade() -> None:
    op.drop_index(
        'idx_packet_visibilities_hidden_from_roles',
        table_name='packet_visibilities'
    )
