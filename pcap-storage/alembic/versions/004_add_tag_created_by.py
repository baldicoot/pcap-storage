"""add created_by to tags

Revision ID: 004
Revises: 003
Create Date: 2026-03-09
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = '004'
down_revision = '003'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('tags', sa.Column('created_by', UUID(as_uuid=True), nullable=True))
    op.create_index('idx_tags_created_by', 'tags', ['created_by'])
    op.create_index('idx_tags_created_at', 'tags', ['created_at'])


def downgrade():
    op.drop_index('idx_tags_created_at', 'tags')
    op.drop_index('idx_tags_created_by', 'tags')
    op.drop_column('tags', 'created_by')
