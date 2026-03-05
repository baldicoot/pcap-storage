"""add password hash to users

Revision ID: 002
Revises: 001
Create Date: 2026-03-05
"""
from alembic import op
import sqlalchemy as sa

revision = '002'
down_revision = '001'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('users', sa.Column('password_hash', sa.String(255), nullable=True))
    op.alter_column('users', 'api_key', nullable=True)


def downgrade():
    op.drop_column('users', 'password_hash')
    op.alter_column('users', 'api_key', nullable=False)
