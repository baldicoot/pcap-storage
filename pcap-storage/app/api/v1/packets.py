from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, HTTPException, UploadFile, File, Query, Depends, Path
from fastapi.responses import FileResponse
from app.api.deps import db_dependency, CurrentUser
from app.services.packet_service import PacketService
from app.schemas.packet import PacketResponse, PacketUpdate, PacketListResponse
from app.utils.permissions import Action, check_permission, get_role_from_string

router = APIRouter(prefix="/packets", tags=["packets"])

ALLOWED_EXTENSIONS = {".pcap", ".pcapng", ".cap"}
MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024  # 10GB


@router.post("/upload", response_model=PacketResponse)
async def upload_packet(
    file: UploadFile = File(...),
    description: Optional[str] = None,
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

    return PacketResponse(
        id=str(packet.id),
        filename=packet.filename,
        file_size=packet.file_size,
        checksum=packet.checksum,
        description=packet.description,
        uploaded_by=str(packet.uploaded_by) if packet.uploaded_by else None,
        created_at=packet.created_at,
        updated_at=packet.updated_at,
        tags=[]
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
        end_date=end_date
    )

    items = []
    for p in packets:
        p_tags = service.get_packet_tags(str(p.id))
        items.append(PacketResponse(
            id=str(p.id),
            filename=p.filename,
            file_size=p.file_size,
            checksum=p.checksum,
            description=p.description,
            uploaded_by=str(p.uploaded_by) if p.uploaded_by else None,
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
    return PacketResponse(
        id=str(packet.id),
        filename=packet.filename,
        file_size=packet.file_size,
        checksum=packet.checksum,
        description=packet.description,
        uploaded_by=str(packet.uploaded_by) if packet.uploaded_by else None,
        created_at=packet.created_at,
        updated_at=packet.updated_at,
        tags=p_tags
    )


@router.get("/{packet_id}/download")
async def download_packet(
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
    return PacketResponse(
        id=str(packet.id),
        filename=packet.filename,
        file_size=packet.file_size,
        checksum=packet.checksum,
        description=packet.description,
        uploaded_by=str(packet.uploaded_by) if packet.uploaded_by else None,
        created_at=packet.created_at,
        updated_at=packet.updated_at,
        tags=p_tags
    )


@router.delete("/{packet_id}")
async def delete_packet(
    packet_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.DELETE_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to delete packet")

    service = PacketService(db)
    success = service.soft_delete_packet(packet_id)
    if not success:
        raise HTTPException(status_code=404, detail="Packet not found")
    return {"message": "Packet deleted"}


@router.post("/{packet_id}/tags")
async def add_tag_to_packet(
    packet_id: str = Path(...),
    tag_id: str = Query(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.TAG_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to tag packet")

    service = PacketService(db)
    success = service.add_tag_to_packet(packet_id, tag_id)
    if not success:
        raise HTTPException(status_code=404, detail="Packet or tag not found")
    return {"message": "Tag added to packet"}


@router.delete("/{packet_id}/tags/{tag_id}")
async def remove_tag_from_packet(
    packet_id: str = Path(...),
    tag_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.TAG_PACKET):
        raise HTTPException(status_code=403, detail="Not authorized to untag packet")

    service = PacketService(db)
    success = service.remove_tag_from_packet(packet_id, tag_id)
    if not success:
        raise HTTPException(status_code=404, detail="Packet-tag association not found")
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
