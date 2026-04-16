import hashlib
import os
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.models.packet_visibility import PacketVisibility
from app.config import get_settings


class PacketService:
    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()

    def get_role_hierarchy(self) -> dict:
        """角色层级: admin > power_user > user > readonly"""
        return {"admin": 4, "power_user": 3, "user": 2, "readonly": 1}

    def _get_uploader_role(self, uploader_id) -> str:
        """获取上传者角色"""
        if not uploader_id:
            return "readonly"
        from app.models.user import User
        user = self.db.query(User).filter(User.id == uploader_id).first()
        return user.role if user else "readonly"

    def can_see_packet(self, uploader_id: str, uploader_role: str, viewer_id: str, viewer_role: str, hidden_from_roles: list) -> bool:
        """判断 viewer 能否看到 uploader 上传的数据包"""
        # 1. 自己上传的始终可见
        if uploader_id == viewer_id:
            return True

        # 2. 如果有显式配置，覆盖默认规则
        if hidden_from_roles:
            return viewer_role not in hidden_from_roles

        # 3. 使用层级默认规则
        hierarchy = self.get_role_hierarchy()
        return hierarchy.get(viewer_role, 0) >= hierarchy.get(uploader_role, 0)

    def can_delete_packet_by_role(self, deleter_role: str, uploader_id: Optional[str]) -> bool:
        """
        判断 deleter 能否删除 uploader_id 上传的数据包
        规则：只能删除自己上传的或比自己权限低的用户上传的数据包
        """
        # 获取上传者角色
        uploader_role = self._get_uploader_role(uploader_id)

        hierarchy = self.get_role_hierarchy()
        deleter_level = hierarchy.get(deleter_role, 0)
        uploader_level = hierarchy.get(uploader_role, 0)

        # 只有当删除者角色级别 > 上传者角色级别时，才能删除
        # 即：只能删除比自己权限低的用户的数据包（自己上传的在调用方单独判断）
        return deleter_level > uploader_level

    def create_packet_visibility(self, packet_id: str, hidden_from_roles: list) -> "PacketVisibility":
        """创建数据包可见性记录"""
        visibility = PacketVisibility(
            packet_id=packet_id,
            hidden_from_roles=hidden_from_roles or []
        )
        self.db.add(visibility)
        self.db.commit()
        return visibility

    def get_packet_visibility(self, packet_id: str) -> Optional["PacketVisibility"]:
        """获取数据包可见性记录"""
        return self.db.query(PacketVisibility).filter(PacketVisibility.packet_id == packet_id).first()

    def update_packet_visibility(self, packet_id: str, hidden_from_roles: list) -> Optional["PacketVisibility"]:
        """更新数据包可见性记录"""
        visibility = self.get_packet_visibility(packet_id)
        if not visibility:
            visibility = PacketVisibility(packet_id=packet_id)
            self.db.add(visibility)
        visibility.hidden_from_roles = hidden_from_roles or []
        self.db.commit()
        self.db.refresh(visibility)
        return visibility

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
                     end_date: Optional[datetime] = None,
                     current_user_id: Optional[str] = None,
                     current_user_role: Optional[str] = None) -> Tuple[List[Packet], int]:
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

        # Apply visibility filtering if current_user parameters are provided
        if current_user_id is not None and current_user_role is not None:
            # Get all visibilities in one query for efficiency
            all_visibilities = {v.packet_id: v.hidden_from_roles for v in
                                 self.db.query(PacketVisibility).all()}
            hierarchy = self.get_role_hierarchy()

            def can_view(packet: Packet) -> bool:
                uploader_id = packet.uploaded_by
                uploader_role = self._get_uploader_role(uploader_id)
                viewer_id = current_user_id
                viewer_role = current_user_role

                # 1. 自己上传的始终可见
                if uploader_id == viewer_id:
                    return True

                # 2. 如果有显式配置，覆盖默认规则
                hidden_from_roles = all_visibilities.get(packet.id, [])
                if hidden_from_roles:
                    return viewer_role not in hidden_from_roles

                # 3. 使用层级默认规则
                return hierarchy.get(viewer_role, 0) >= hierarchy.get(uploader_role, 0)

            # Filter packets by visibility
            all_packets = query.order_by(Packet.created_at.desc()).all()
            visible_packets = [p for p in all_packets if can_view(p)]
            total = len(visible_packets)
            packets = visible_packets[skip:skip + limit]
            return packets, total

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