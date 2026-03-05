from fastapi import APIRouter, Depends
from sqlalchemy import func
from app.api.deps import db_dependency, CurrentUser
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.models.user import User
from app.utils.permissions import Action, check_permission, get_role_from_string

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("")
async def get_stats(
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.VIEW_STATS):
        raise HTTPException(status_code=403, detail="Not authorized")

    total_packets = db.query(func.count(Packet.id)).filter(Packet.deleted_at == None).scalar()
    total_size = db.query(func.sum(Packet.file_size)).filter(Packet.deleted_at == None).scalar() or 0
    total_users = db.query(func.count(User.id)).filter(User.is_active == True).scalar()
    total_tags = db.query(func.count(Tag.id)).scalar()

    # Packets by user
    user_stats = db.query(
        User.id,
        User.username,
        func.count(Packet.id).label("count"),
        func.sum(Packet.file_size).label("total_size")
    ).outerjoin(Packet, User.id == Packet.uploaded_by).filter(
        User.is_active == True,
        Packet.deleted_at == None
    ).group_by(User.id, User.username).all()

    packets_by_user = [
        {
            "user_id": str(us.id),
            "username": us.username,
            "count": us.count or 0,
            "total_size": us.total_size or 0
        }
        for us in user_stats
    ]

    # Top tags
    tag_stats = db.query(
        Tag.id,
        Tag.name,
        func.count(PacketTag.packet_id).label("usage_count")
    ).outerjoin(PacketTag, Tag.id == PacketTag.tag_id).group_by(Tag.id, Tag.name).order_by(
        func.count(PacketTag.packet_id).desc()
    ).limit(10).all()

    top_tags = [
        {"tag_id": str(t.id), "name": t.name, "usage_count": t.usage_count}
        for t in tag_stats
    ]

    return {
        "total_packets": total_packets,
        "total_size_bytes": total_size,
        "total_users": total_users,
        "total_tags": total_tags,
        "packets_by_user": packets_by_user,
        "top_tags": top_tags
    }