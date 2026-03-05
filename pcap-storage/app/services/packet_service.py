import hashlib
import os
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.config import get_settings


class PacketService:
    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()

    def save_file(self, file_content: bytes, original_filename: str) -> Tuple[str, int, str]:
        os.makedirs(self.settings.storage_path, exist_ok=True)
        file_id = str(uuid.uuid4())
        ext = os.path.splitext(original_filename)[1] or ".pcap"
        base_filename = os.path.splitext(original_filename)[0]
        stored_filename = f"{file_id}_{base_filename}{ext}"
        filepath = os.path.join(self.settings.storage_path, stored_filename)

        with open(filepath, "wb") as f:
            f.write(file_content)

        checksum = hashlib.sha256(file_content).hexdigest()
        return filepath, len(file_content), checksum

    def create_packet(self, filename: str, filepath: str, file_size: int, checksum: str,
                      description: Optional[str], uploaded_by: Optional[str]) -> Packet:
        packet = Packet(
            filename=filename,
            filepath=filepath,
            file_size=file_size,
            checksum=checksum,
            description=description,
            uploaded_by=uploaded_by
        )
        self.db.add(packet)
        self.db.commit()
        self.db.refresh(packet)
        return packet

    def get_packet_by_id(self, packet_id: str) -> Optional[Packet]:
        return self.db.query(Packet).filter(Packet.id == packet_id, Packet.deleted_at == None).first()

    def list_packets(self, skip: int = 0, limit: int = 20,
                     tags: Optional[List[str]] = None,
                     start_date: Optional[datetime] = None,
                     end_date: Optional[datetime] = None) -> Tuple[List[Packet], int]:
        query = self.db.query(Packet).filter(Packet.deleted_at == None)

        if tags:
            for tag_name in tags:
                query = query.filter(
                    Packet.id.in_(
                        self.db.query(PacketTag.packet_id)
                        .join(Tag, PacketTag.tag_id == Tag.id)
                        .filter(Tag.name == tag_name)
                    )
                )

        if start_date:
            query = query.filter(Packet.created_at >= start_date)
        if end_date:
            query = query.filter(Packet.created_at <= end_date)

        total = query.count()
        packets = query.order_by(Packet.created_at.desc()).offset(skip).limit(limit).all()
        return packets, total

    def update_packet(self, packet_id: str, description: Optional[str]) -> Optional[Packet]:
        packet = self.get_packet_by_id(packet_id)
        if not packet:
            return None
        if description is not None:
            packet.description = description
        packet.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(packet)
        return packet

    def soft_delete_packet(self, packet_id: str) -> bool:
        packet = self.get_packet_by_id(packet_id)
        if not packet:
            return False
        packet.deleted_at = datetime.now(timezone.utc)
        self.db.commit()
        return True

    def add_tag_to_packet(self, packet_id: str, tag_id: str) -> bool:
        packet = self.get_packet_by_id(packet_id)
        if not packet:
            return False
        tag = self.db.query(Tag).filter(Tag.id == tag_id).first()
        if not tag:
            return False

        existing = self.db.query(PacketTag).filter(
            PacketTag.packet_id == packet_id,
            PacketTag.tag_id == tag_id
        ).first()
        if existing:
            return True

        packet_tag = PacketTag(packet_id=packet_id, tag_id=tag_id)
        self.db.add(packet_tag)
        self.db.commit()
        return True

    def remove_tag_from_packet(self, packet_id: str, tag_id: str) -> bool:
        packet_tag = self.db.query(PacketTag).filter(
            PacketTag.packet_id == packet_id,
            PacketTag.tag_id == tag_id
        ).first()
        if not packet_tag:
            return False
        self.db.delete(packet_tag)
        self.db.commit()
        return True

    def get_packet_tags(self, packet_id: str) -> List[str]:
        tags = self.db.query(Tag).join(PacketTag, Tag.id == PacketTag.tag_id).filter(
            PacketTag.packet_id == packet_id
        ).all()
        return [tag.name for tag in tags]

    def delete_file(self, filepath: str) -> bool:
        try:
            if os.path.exists(filepath):
                os.remove(filepath)
            return True
        except Exception:
            return False