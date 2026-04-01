from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func
from typing import Optional, List
import uuid
from datetime import datetime, timedelta
from app.api.deps import db_dependency, CurrentUser
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.models.user import User
from app.models.operation_log import OperationLog
from app.models.packet_visibility import PacketVisibility
from app.services.packet_service import PacketService
from app.utils.permissions import Action, check_permission, get_role_from_string, Role

router = APIRouter(prefix="/stats", tags=["stats"])


def get_visible_packet_ids(db, current_user_id: str, current_user_role: str) -> set:
    """Get set of packet IDs that the current user can see"""
    service = PacketService(db)
    hierarchy = service.get_role_hierarchy()

    # Get all visibilities in one query for efficiency
    all_visibilities = {v.packet_id: v.hidden_from_roles for v in
                         db.query(PacketVisibility).all()}

    # Get all packets
    all_packets = db.query(Packet).filter(Packet.deleted_at == None).all()

    visible_ids = set()
    for p in all_packets:
        uploader_id = str(p.uploaded_by) if p.uploaded_by else ""
        uploader_role = service._get_uploader_role(p.uploaded_by)

        # Get visibility settings
        hidden_from_roles = all_visibilities.get(p.id, [])

        if service.can_see_packet(
            uploader_id=uploader_id,
            uploader_role=uploader_role,
            viewer_id=current_user_id,
            viewer_role=current_user_role,
            hidden_from_roles=hidden_from_roles
        ):
            visible_ids.add(str(p.id))

    return visible_ids


@router.get("")
async def get_stats(
    days: int = Query(3, ge=1, le=30, description="Number of days for recent logs"),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.VIEW_STATS):
        raise HTTPException(status_code=403, detail="Not authorized")

    # Get visible packet IDs for current user
    visible_packet_ids = get_visible_packet_ids(db, str(current_user.id), current_user.role)

    # Basic stats - filtered by visibility
    total_packets = len(visible_packet_ids)
    total_size_result = db.query(func.sum(Packet.file_size)).filter(
        Packet.deleted_at == None,
        Packet.id.in_(visible_packet_ids)
    ).scalar() or 0
    total_size = total_size_result
    total_users = db.query(func.count(User.id)).filter(User.is_active == True).scalar()
    total_tags = db.query(func.count(Tag.id)).scalar()

    # Get visible packets and calculate packets_by_user based on visibility
    visible_packets = db.query(Packet).filter(
        Packet.deleted_at == None,
        Packet.id.in_(visible_packet_ids)
    ).all()

    # Calculate packets_by_user from visible packets only
    user_packet_stats = {}
    for p in visible_packets:
        if p.uploaded_by:
            uid = str(p.uploaded_by)
            if uid not in user_packet_stats:
                user_packet_stats[uid] = {"count": 0, "total_size": 0}
            user_packet_stats[uid]["count"] += 1
            user_packet_stats[uid]["total_size"] += p.file_size

    # Get usernames for users with visible packets
    packets_by_user = []
    if user_packet_stats:
        user_ids = [uuid.UUID(uid) for uid in user_packet_stats.keys()]
        users = db.query(User).filter(User.id.in_(user_ids), User.is_active == True).all()
        user_map = {str(u.id): u.username for u in users}
        for uid, stats in user_packet_stats.items():
            packets_by_user.append({
                "user_id": uid,
                "username": user_map.get(uid, "Unknown"),
                "count": stats["count"],
                "total_size": stats["total_size"]
            })

    # Top tags - filtered to only include tags used by visible packets
    tag_stats = db.query(
        Tag.id,
        Tag.name,
        func.count(PacketTag.packet_id).label("usage_count")
    ).join(PacketTag, Tag.id == PacketTag.tag_id).filter(
        PacketTag.packet_id.in_(visible_packet_ids)
    ).group_by(Tag.id, Tag.name).order_by(
        func.count(PacketTag.packet_id).desc()
    ).limit(10).all()

    top_tags = [
        {"tag_id": str(t.id), "name": t.name, "usage_count": t.usage_count}
        for t in tag_stats
    ]

    # Protocol stats (placeholder - requires actual pcap parsing)
    protocol_stats = [
        {"protocol": "TCP", "count": 0, "percentage": 0},
        {"protocol": "UDP", "count": 0, "percentage": 0},
        {"protocol": "ICMP", "count": 0, "percentage": 0},
        {"protocol": "HTTP", "count": 0, "percentage": 0},
        {"protocol": "DNS", "count": 0, "percentage": 0},
        {"protocol": "Other", "count": total_packets, "percentage": 100 if total_packets > 0 else 0},
    ]

    # Recent operation logs (last N days) - filtered by visibility for non-admins
    cutoff = datetime.utcnow() - timedelta(days=days)

    # Admin sees all logs, other roles only see logs for visible packets
    if user_role == Role.ADMIN:
        recent_logs = db.query(OperationLog).filter(
            OperationLog.created_at >= cutoff
        ).order_by(OperationLog.created_at.desc()).limit(50).all()
    else:
        # Filter to only show logs for packets the user can see
        recent_logs = db.query(OperationLog).filter(
            OperationLog.created_at >= cutoff,
            # Only include packet-related logs where the packet is visible
            # Non-packet logs (tag, user operations) are visible to all authenticated users
            ((OperationLog.resource_type != "packet") | (OperationLog.resource_id.in_(visible_packet_ids)))
        ).order_by(OperationLog.created_at.desc()).limit(50).all()

    operation_logs = [
        {
            "id": str(log.id),
            "username": log.username,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_name": log.resource_name,
            "details": log.details,
            "created_at": log.created_at.isoformat() if log.created_at else None
        }
        for log in recent_logs
    ]

    return {
        "total_packets": total_packets,
        "total_size_bytes": total_size,
        "total_users": total_users,
        "total_tags": total_tags,
        "packets_by_user": packets_by_user,
        "top_tags": top_tags,
        "protocol_stats": protocol_stats,
        "operation_logs": operation_logs
    }
