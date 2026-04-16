from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Query, Path, Depends, Request
from fastapi.responses import FileResponse
from app.api.deps import db_dependency, CurrentUser
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.services.packet_service import PacketService
from app.services.log_service import LogService, LogAction
from app.schemas.packet import PacketResponse, PacketUpdate, PacketListResponse, PacketVisibilitySchema, PacketVisibilityUpdate
from app.utils.permissions import Action, check_permission, get_role_from_string

router = APIRouter(prefix="/packets", tags=["packets"])

ALLOWED_EXTENSIONS = {".pcap", ".pcapng", ".cap"}
MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024  # 10GB


@router.post("/upload", response_model=PacketResponse)
async def upload_packet(
    request: Request,
    file: UploadFile = File(...),
    description: Optional[str] = Form(None),
    hidden_from_roles: List[str] = Query(default=[]),
    tags: List[str] = Query(default=[]),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.UPLOAD_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to upload packets")

    ext = "." + file.filename.split(".")[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed: {ALLOWED_EXTENSIONS}")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 10GB limit")

    service = PacketService(db)
    filepath, file_size, checksum = service.save_file(content, file.filename)
    packet = service.create_packet(
        filename=file.filename,
        filepath=filepath,
        file_size=file_size,
        checksum=checksum,
        description=description,
        uploaded_by=str(current_user.id)
    )

    # Create visibility record
    service.create_packet_visibility(str(packet.id), hidden_from_roles)

    # Add tags
    applied_tags = []
    if tags:
        tag_records = db.query(Tag).filter(Tag.name.in_(tags)).all()
        for tag in tag_records:
            packet_tag = PacketTag(packet_id=str(packet.id), tag_id=str(tag.id))
            db.add(packet_tag)
            applied_tags.append(tag.name)
        db.commit()

    # Log upload
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.UPLOAD_PACKET,
            resource_type="packet",
            resource_id=str(packet.id),
            resource_name=packet.filename,
            details=f"Uploaded packet: {packet.filename} ({file_size} bytes)",
            ip_address=client_ip
        )
    except Exception:
        pass

    return PacketResponse(
        id=str(packet.id),
        filename=packet.filename,
        file_size=packet.file_size,
        checksum=packet.checksum,
        description=packet.description,
        uploaded_by=str(packet.uploaded_by) if packet.uploaded_by else None,
        uploaded_by_username=current_user.username,
        uploaded_by_role=current_user.role,
        created_at=packet.created_at,
        updated_at=packet.updated_at,
        tags=applied_tags,
        hidden_from_roles=hidden_from_roles
    )


@router.get("", response_model=PacketListResponse)
async def list_packets(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    tags: Optional[str] = Query(None),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.LIST_PACKETS):
        raise HTTPException(status_code=403, detail="Not authorized to list packets")

    tag_list = [t.strip() for t in tags.split(",")] if tags else None
    service = PacketService(db)
    skip = (page - 1) * page_size
    packets, total = service.list_packets(
        skip=skip, limit=page_size,
        tags=tag_list,
        start_date=start_date,
        end_date=end_date,
        current_user_id=str(current_user.id),
        current_user_role=current_user.role
    )

    items = []
    for p in packets:
        p_tags = service.get_packet_tags(str(p.id))
        uploaded_by_username = None
        uploaded_by_role = None
        if p.uploaded_by:
            from app.models.user import User
            user = db.query(User).filter(User.id == p.uploaded_by).first()
            if user:
                uploaded_by_username = user.username
                uploaded_by_role = user.role
        items.append(PacketResponse(
            id=str(p.id),
            filename=p.filename,
            file_size=p.file_size,
            checksum=p.checksum,
            description=p.description,
            uploaded_by=str(p.uploaded_by) if p.uploaded_by else None,
            uploaded_by_username=uploaded_by_username,
            uploaded_by_role=uploaded_by_role,
            created_at=p.created_at,
            updated_at=p.updated_at,
            tags=p_tags
        ))

    return PacketListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/{packet_id}", response_model=PacketResponse)
async def get_packet(
    packet_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.VIEW_PACKET_DETAIL):
        raise HTTPException(status_code=403, detail="Not authorized to view packet")

    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    p_tags = service.get_packet_tags(packet_id)
    uploaded_by_username = None
    uploaded_by_role = None
    if packet.uploaded_by:
        from app.models.user import User
        user = db.query(User).filter(User.id == packet.uploaded_by).first()
        if user:
            uploaded_by_username = user.username
            uploaded_by_role = user.role
    return PacketResponse(
        id=str(packet.id),
        filename=packet.filename,
        file_size=packet.file_size,
        checksum=packet.checksum,
        description=packet.description,
        uploaded_by=str(packet.uploaded_by) if packet.uploaded_by else None,
        uploaded_by_username=uploaded_by_username,
        uploaded_by_role=uploaded_by_role,
        created_at=packet.created_at,
        updated_at=packet.updated_at,
        tags=p_tags
    )


@router.get("/{packet_id}/download")
async def download_packet(
    request: Request,
    packet_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.DOWNLOAD_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to download packets")

    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    # Log download
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.DOWNLOAD_PACKET,
            resource_type="packet",
            resource_id=str(packet.id),
            resource_name=packet.filename,
            details=f"Downloaded packet: {packet.filename}",
            ip_address=client_ip
        )
    except Exception:
        pass

    return FileResponse(
        path=packet.filepath,
        filename=packet.filename,
        media_type="application/octet-stream"
    )


@router.patch("/{packet_id}", response_model=PacketResponse)
async def update_packet(
    packet_id: str = Path(...),
    data: PacketUpdate = None,
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.TAG_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to update packet")

    service = PacketService(db)
    packet = service.update_packet(packet_id, data.description if data else None)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    p_tags = service.get_packet_tags(packet_id)
    uploaded_by_username = None
    uploaded_by_role = None
    if packet.uploaded_by:
        from app.models.user import User
        user = db.query(User).filter(User.id == packet.uploaded_by).first()
        if user:
            uploaded_by_username = user.username
            uploaded_by_role = user.role
    return PacketResponse(
        id=str(packet.id),
        filename=packet.filename,
        file_size=packet.file_size,
        checksum=packet.checksum,
        description=packet.description,
        uploaded_by=str(packet.uploaded_by) if packet.uploaded_by else None,
        uploaded_by_username=uploaded_by_username,
        uploaded_by_role=uploaded_by_role,
        created_at=packet.created_at,
        updated_at=packet.updated_at,
        tags=p_tags
    )


@router.delete("/{packet_id}")
async def delete_packet(
    request: Request,
    packet_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.DELETE_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to delete packet")

    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    # 检查删除权限：只能删除自己上传的或比自己权限低的用户上传的数据包
    is_uploader = str(packet.uploaded_by) == str(current_user.id)
    if not is_uploader:
        # 非上传者，检查角色层级
        if not service.can_delete_packet_by_role(current_user.role, packet.uploaded_by):
            raise HTTPException(status_code=403, detail="Not authorized to delete this packet")

    packet_name = packet.filename
    success = service.soft_delete_packet(packet_id)
    if not success:
        raise HTTPException(status_code=404, detail="Packet not found")

    # Log deletion
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.DELETE_PACKET,
            resource_type="packet",
            resource_id=str(packet_id),
            resource_name=packet_name,
            details=f"Deleted packet: {packet_name}",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "Packet deleted"}


@router.post("/{packet_id}/tags")
async def add_tag_to_packet(
    request: Request,
    packet_id: str = Path(...),
    tag_id: str = Query(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.TAG_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to tag packet")

    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    tag = service.db.query(Tag).filter(Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")

    success = service.add_tag_to_packet(packet_id, tag_id)
    if not success:
        raise HTTPException(status_code=404, detail="Packet or tag not found")

    # Log tag addition
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.ADD_TAG_TO_PACKET,
            resource_type="packet",
            resource_id=str(packet_id),
            resource_name=packet.filename,
            details=f"Added tag '{tag.name}' to packet '{packet.filename}'",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "Tag added to packet"}


@router.delete("/{packet_id}/tags/{tag_id}")
async def remove_tag_from_packet(
    request: Request,
    packet_id: str = Path(...),
    tag_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.TAG_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to untag packet")

    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    tag = service.db.query(Tag).filter(Tag.id == tag_id).first()
    tag_name = tag.name if tag else "unknown"

    success = service.remove_tag_from_packet(packet_id, tag_id)
    if not success:
        raise HTTPException(status_code=404, detail="Packet-tag association not found")

    # Log tag removal
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.REMOVE_TAG_FROM_PACKET,
            resource_type="packet",
            resource_id=str(packet_id),
            resource_name=packet.filename,
            details=f"Removed tag '{tag_name}' from packet '{packet.filename}'",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "Tag removed from packet"}


@router.get("/{packet_id}/tags", response_model=List[str])
async def get_packet_tags(
    packet_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.VIEW_PACKET_DETAIL):
        raise HTTPException(status_code=403, detail="Not authorized to view packet")

    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    return service.get_packet_tags(packet_id)


@router.get("/{packet_id}/visibility", response_model=PacketVisibilitySchema)
async def get_packet_visibility(
    packet_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    visibility = service.get_packet_visibility(packet_id)
    hidden = visibility.hidden_from_roles if visibility else []

    # Check if user can view this packet
    user_role = get_role_from_string(current_user.role)
    if not service.can_see_packet(
        uploader_id=str(packet.uploaded_by) if packet.uploaded_by else "",
        uploader_role=service._get_uploader_role(packet.uploaded_by),
        viewer_id=str(current_user.id),
        viewer_role=current_user.role,
        hidden_from_roles=hidden
    ):
        raise HTTPException(status_code=403, detail="Not authorized to view this packet")

    return PacketVisibilitySchema(
        packet_id=packet_id,
        hidden_from_roles=hidden
    )


@router.patch("/{packet_id}/visibility", response_model=PacketVisibilitySchema)
async def update_packet_visibility(
    packet_id: str = Path(...),
    data: PacketVisibilityUpdate = None,
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    service = PacketService(db)
    packet = service.get_packet_by_id(packet_id)
    if not packet:
        raise HTTPException(status_code=404, detail="Packet not found")

    # Permission check: only uploader or admin can modify
    is_uploader = str(packet.uploaded_by) == str(current_user.id)
    user_role = get_role_from_string(current_user.role)

    if not is_uploader and not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized to update visibility")

    visibility = service.update_packet_visibility(packet_id, data.hidden_from_roles if data else [])

    return PacketVisibilitySchema(
        packet_id=packet_id,
        hidden_from_roles=visibility.hidden_from_roles
    )
