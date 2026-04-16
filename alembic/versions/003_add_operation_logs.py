"""add operation logs

Revision ID: 003
Revises: 002
Create Date: 2026-03-09
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = '003'
down_revision = '002'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'operation_logs',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', UUID(as_uuid=True), nullable=False),
        sa.Column('username', sa.String(100), nullable=False),
        sa.Column('action', sa.String(50), nullable=False),
        sa.Column('resource_type', sa.String(50), nullable=False),
        sa.Column('resource_id', sa.String(100), nullable=True),
        sa.Column('resource_name', sa.String(255), nullable=True),
        sa.Column('details', sa.Text(), nullable=True),
        sa.Column('ip_address', sa.String(45), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )
    op.create_index('idx_operation_logs_user_id', 'operation_logs', ['user_id'])
    op.create_index('idx_operation_logs_created_at', 'operation_logs', ['created_at'])
    op.create_index('idx_operation_logs_action', 'operation_logs', ['action'])


def downgrade():
    op.drop_index('idx_operation_logs_action', 'operation_logs')
    op.drop_index('idx_operation_logs_created_at', 'operation_logs')
    op.drop_index('idx_operation_logs_user_id', 'operation_logs')
    op.drop_table('operation_logs')
