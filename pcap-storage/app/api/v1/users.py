from typing import List
from fastapi import APIRouter, HTTPException, Query, Path, Depends, Request
from app.api.deps import db_dependency, CurrentUser
from app.services.user_service import UserService
from app.services.log_service import LogService, LogAction
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.utils.permissions import Action, check_permission, get_role_from_string

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=List[UserResponse])
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    include_inactive: bool = Query(False, description="Include disabled users"),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = UserService(db)
    users = service.list_users(skip=skip, limit=limit, include_inactive=include_inactive)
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
    request: Request,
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

    if data.password:
        user = service.create_user_with_password(data, data.password)
    else:
        user = service.create_user(data)

    # Log user creation
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.CREATE_USER,
            resource_type="user",
            resource_id=str(user.id),
            resource_name=user.username,
            details=f"Created user '{user.username}' with role '{user.role}'",
            ip_address=client_ip
        )
    except Exception:
        pass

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
    request: Request,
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

    # Log role update
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.UPDATE_USER_ROLE,
            resource_type="user",
            resource_id=str(user_id),
            resource_name=user.username,
            details=f"Updated user '{user.username}' role to '{user.role}'",
            ip_address=client_ip
        )
    except Exception:
        pass

    return UserResponse(
        id=str(user.id),
        username=user.username,
        role=user.role,
        api_key=user.api_key,
        created_at=user.created_at,
        is_active=user.is_active
    )


@router.post("/{user_id}/disable")
async def disable_user(
    request: Request,
    user_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    if str(current_user.id) == user_id:
        raise HTTPException(status_code=400, detail="Cannot disable yourself")

    service = UserService(db)
    user = service.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_active = False
    service.db.commit()

    # Log user disable
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.DISABLE_USER,
            resource_type="user",
            resource_id=str(user_id),
            resource_name=user.username,
            details=f"Disabled user '{user.username}'",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "User disabled"}


@router.post("/{user_id}/enable")
async def enable_user(
    request: Request,
    user_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    service = UserService(db)
    user = service.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_active = True
    service.db.commit()

    # Log user enable
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.ENABLE_USER,
            resource_type="user",
            resource_id=str(user_id),
            resource_name=user.username,
            details=f"Enabled user '{user.username}'",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "User enabled"}


@router.delete("/{user_id}")
async def delete_user(
    request: Request,
    user_id: str = Path(...),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    user_role = get_role_from_string(current_user.role)
    if not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized")

    if str(current_user.id) == user_id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")

    service = UserService(db)
    user = service.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    username = user.username
    success = service.permanent_delete_user(user_id)
    if not success:
        raise HTTPException(status_code=404, detail="User not found")

    # Log user deletion (physical deletion)
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action=LogAction.DELETE_USER,
            resource_type="user",
            resource_id=str(user_id),
            resource_name=username,
            details=f"Deleted user '{username}'",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "User deleted"}
