import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text, Index
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class OperationLog(Base):
    __tablename__ = "operation_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=False)
    username = Column(String(100), nullable=False)
    action = Column(String(50), nullable=False)  # upload, delete, login, logout, create_tag, delete_tag, etc.
    resource_type = Column(String(50), nullable=False)  # packet, tag, user
    resource_id = Column(String(100), nullable=True)
    resource_name = Column(String(255), nullable=True)
    details = Column(Text, nullable=True)
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_operation_logs_user_id", "user_id"),
        Index("idx_operation_logs_created_at", "created_at"),
        Index("idx_operation_logs_action", "action"),
    )
