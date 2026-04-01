"""add packet visibilities table"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '006'
down_revision = '005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'packet_visibilities',
        sa.Column('packet_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('packets.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('hidden_from_roles', postgresql.ARRAY(sa.String()), default=[]),
        sa.Column('created_at', sa.DateTime(), default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), default=sa.func.now(), onupdate=sa.func.now())
    )
    op.create_index('idx_packet_visibilities_packet_id', 'packet_visibilities', ['packet_id'])


def downgrade() -> None:
    op.drop_index('idx_packet_visibilities_packet_id', table_name='packet_visibilities')
    op.drop_table('packet_visibilities')
