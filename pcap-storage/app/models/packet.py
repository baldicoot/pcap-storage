import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, BigInteger, Text, ForeignKey, Index, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class Packet(Base):
    __tablename__ = "packets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    filename = Column(String(255), nullable=False)
    filepath = Column(String(500), nullable=False)
    file_size = Column(BigInteger, nullable=False)
    checksum = Column(String(64), nullable=True)
    description = Column(Text, nullable=True)
    uploaded_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    deleted_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("idx_packets_uploaded_by", "uploaded_by"),
        Index("idx_packets_created_at", "created_at"),
        Index("idx_packets_deleted_at", "deleted_at"),
        CheckConstraint("file_size > 0 AND file_size <= 10737418240", name="chk_file_size"),
    )

    visibility = relationship("PacketVisibility", back_populates="packet", uselist=False)


class PacketTag(Base):
    __tablename__ = "packet_tags"

    packet_id = Column(UUID(as_uuid=True), ForeignKey("packets.id", ondelete="CASCADE"), primary_key=True)
    tag_id = Column(UUID(as_uuid=True), ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_packet_tags_tag_id", "tag_id"),
    )
