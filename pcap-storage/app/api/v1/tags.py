from fastapi import APIRouter, HTTPException, Query, Path
from typing import List
from app.api.deps import db_dependency, CurrentUser
from app.services.tag_service import TagService
from app.schemas.tag import TagCreate, TagResponse
from app.utils.permissions import Action, check_permission, get_role_from_string

router = APIRouter(prefix="/tags", tags=["tags"])


@router.get("", response_model=List[TagResponse])
async def list_tags(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.VIEW_PACKET_DETAIL):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = TagService(db)
    tags = service.list_tags(skip=skip, limit=limit)
    return [
        TagResponse(id=str(t.id), name=t.name, created_at=t.created_at)
        for t in tags
    ]


@router.post("", response_model=TagResponse)
async def create_tag(
    data: TagCreate,
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.CREATE_TAG):
        raise HTTPException(status_code=403, detail="Not authorized to create tag")

    service = TagService(db)
    existing = service.get_tag_by_name(data.name)
    if existing:
        raise HTTPException(status_code=400, detail="Tag already exists")

    tag = service.create_tag(data.name)
    return TagResponse(id=str(tag.id), name=tag.name, created_at=tag.created_at)


@router.delete("/{tag_id}")
async def delete_tag(
    tag_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.DELETE_TAG):
        raise HTTPException(status_code=403, detail="Not authorized to delete tag")

    service = TagService(db)
    success = service.delete_tag(tag_id)
    if not success:
        raise HTTPException(status_code=404, detail="Tag not found")
    return {"message": "Tag deleted"}