import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
from app.database import Base


class PacketVisibility(Base):
    __tablename__ = "packet_visibilities"

    packet_id = Column(UUID(as_uuid=True), ForeignKey("packets.id", ondelete="CASCADE"), primary_key=True)
    hidden_from_roles = Column(ARRAY(String), default=[])
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    packet = relationship("Packet", back_populates="visibility")