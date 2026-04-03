import logging
from fastapi import APIRouter, HTTPException, Query, Path, Depends, Request
from typing import List, Optional
from app.api.deps import db_dependency, CurrentUser
from app.services.tag_service import TagService
from app.services.log_service import LogService, LogAction
from app.schemas.tag import TagCreate, TagResponse
from app.utils.permissions import Action, check_permission, get_role_from_string

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/tags", tags=["tags"])


@router.get("", response_model=List[TagResponse])
async def list_tags(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    search: Optional[str] = Query(None, description="Search by tag name"),
    username: Optional[str] = Query(None, description="Search by creator username"),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.VIEW_PACKET_DETAIL):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = TagService(db)
    tags = service.list_tags(skip=skip, limit=limit, search=search, search_by_username=username)

    result = []
    for t in tags:
        created_by_username = None
        created_by_role = None
        if t.created_by:
            from app.models.user import User
            user = db.query(User).filter(User.id == t.created_by).first()
            if user:
                created_by_username = user.username
                created_by_role = user.role

        result.append(TagResponse(
            id=str(t.id),
            name=t.name,
            created_by=str(t.created_by) if t.created_by else None,
            created_by_username=created_by_username,
            created_by_role=created_by_role,
            created_at=t.created_at
        ))

    return result


@router.post("", response_model=TagResponse)
async def create_tag(
    request: Request,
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

    # Create tag with creator
    tag = service.create_tag(data.name, created_by=str(current_user.id))

    # Log tag creation - don't fail the request if logging fails
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.CREATE_TAG,
            resource_type="tag",
            resource_id=str(tag.id),
            resource_name=tag.name,
            details=f"Created tag: {tag.name}",
            ip_address=client_ip
        )
        logger.info(f"Tag creation logged: {tag.name} by {current_user.username}")
    except Exception as e:
        logger.error(f"Failed to log tag creation: {e}")

    return TagResponse(
        id=str(tag.id),
        name=tag.name,
        created_by=str(tag.created_by) if tag.created_by else None,
        created_by_username=current_user.username,
        created_by_role=current_user.role,
        created_at=tag.created_at
    )


@router.delete("/{tag_id}")
async def delete_tag(
    request: Request,
    tag_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.DELETE_TAG):
        raise HTTPException(status_code=403, detail="Not authorized to delete tag")

    service = TagService(db)
    tag = service.get_tag_by_id(tag_id)
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")

    # 权限检查：自己创建的标签可直接删除；非自己创建时检查角色层级
    is_creator = str(tag.created_by) == str(current_user.id)
    if not is_creator:
        hierarchy = {"admin": 4, "power_user": 3, "user": 2, "readonly": 1}
        from app.models.user import User
        creator = db.query(User).filter(User.id == tag.created_by).first()
        creator_level = hierarchy.get(creator.role if creator else "readonly", 0)
        deleter_level = hierarchy.get(current_user.role, 0)
        if deleter_level <= creator_level:
            raise HTTPException(status_code=403, detail="Not authorized to delete this tag")

    tag_name = tag.name
    success = service.delete_tag(tag_id)
    if not success:
        raise HTTPException(status_code=404, detail="Tag not found")

    # Log tag deletion
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.DELETE_TAG,
            resource_type="tag",
            resource_id=str(tag_id),
            resource_name=tag_name,
            details=f"Deleted tag: {tag_name}",
            ip_address=client_ip
        )
    except Exception as e:
        logger.error(f"Failed to log tag deletion: {e}")

    return {"message": "Tag deleted"}
