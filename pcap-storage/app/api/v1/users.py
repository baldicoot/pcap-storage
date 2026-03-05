from typing import List
from fastapi import APIRouter, HTTPException, Query, Path
from app.api.deps import db_dependency, CurrentUser
from app.services.user_service import UserService
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.utils.permissions import Action, check_permission, get_role_from_string

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=List[UserResponse])
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = UserService(db)
    users = service.list_users(skip=skip, limit=limit)
    return [
        UserResponse(
            id=str(u.id),
            username=u.username,
            role=u.role,
            api_key=u.api_key,
            created_at=u.created_at,
            is_active=u.is_active
        )
        for u in users
    ]


@router.post("", response_model=UserResponse)
async def create_user(
    data: UserCreate,
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = UserService(db)
    existing = service.get_user_by_username(data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = service.create_user(data)
    return UserResponse(
        id=str(user.id),
        username=user.username,
        role=user.role,
        api_key=user.api_key,
        created_at=user.created_at,
        is_active=user.is_active
    )


@router.put("/{user_id}/role", response_model=UserResponse)
async def update_user_role(
    user_id: str = Path(...),
    data: UserUpdate = None,
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = UserService(db)
    user = service.update_user(user_id, data)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return UserResponse(
        id=str(user.id),
        username=user.username,
        role=user.role,
        api_key=user.api_key,
        created_at=user.created_at,
        is_active=user.is_active
    )


@router.delete("/{user_id}")
async def delete_user(
    user_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = UserService(db)
    success = service.delete_user(user_id)
    if not success:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}