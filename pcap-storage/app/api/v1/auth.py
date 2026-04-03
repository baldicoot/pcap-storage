from fastapi import APIRouter, HTTPException, Depends, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse
from app.schemas.user import UserCreate, PasswordChange
from app.services.auth_service import AuthService
from app.services.user_service import UserService
from app.services.log_service import LogService, LogAction
from app.api.deps import CurrentUser

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    request: Request,
    db: Session = Depends(get_db)
):
    auth_service = AuthService(db)
    user = auth_service.authenticate_user(data.username, data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    # Update last login time
    from datetime import datetime, timezone
    user.last_login = datetime.now(timezone.utc)
    db.commit()

    access_token = auth_service.create_access_token(
        user_id=str(user.id),
        username=user.username,
        role=user.role
    )

    # Log successful login
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(user.id),
            username=user.username,
            action=LogAction.LOGIN,
            resource_type="user",
            resource_id=str(user.id),
            resource_name=user.username,
            details="User logged in successfully",
            ip_address=client_ip
        )
    except Exception:
        pass  # Don't fail login if logging fails

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse(
            id=str(user.id),
            username=user.username,
            role=user.role,
            api_key=user.api_key or "",
            created_at=user.created_at,
            is_active=user.is_active,
            last_login=user.last_login
        )
    )


@router.post("/register", response_model=UserResponse)
async def register(
    data: UserCreate,
    request: Request,
    db: Session = Depends(get_db)
):
    if not data.password:
        raise HTTPException(status_code=400, detail="Password is required")

    service = UserService(db)
    existing = service.get_user_by_username(data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = service.create_user_with_password(data, data.password)

    # Log user registration
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(user.id),
            username=user.username,
            action=LogAction.CREATE_USER,
            resource_type="user",
            resource_id=str(user.id),
            resource_name=user.username,
            details=f"User registered with role: {user.role}",
            ip_address=client_ip
        )
    except Exception:
        pass  # Don't fail registration if logging fails

    return UserResponse(
        id=str(user.id),
        username=user.username,
        role=user.role,
        api_key=user.api_key or "",
        created_at=user.created_at,
        is_active=user.is_active
    )


@router.post("/change-password")
async def change_password(
    data: PasswordChange,
    request: Request,
    db: Session = Depends(get_db),
    current_user: CurrentUser = None
):
    auth_service = AuthService(db)
    user_service = UserService(db)

    # Verify old password
    user = auth_service.authenticate_user(current_user.username, data.old_password)
    if not user:
        raise HTTPException(status_code=400, detail="旧密码不正确")

    # Change password
    success = user_service.set_user_password(str(current_user.id), data.new_password)
    if not success:
        raise HTTPException(status_code=404, detail="用户不存在")

    # Log password change
    try:
        log_service = LogService(db)
        client_ip = request.client.host if request.client else None
        log_service.log(
            user_id=str(current_user.id),
            username=current_user.username,
            action="change_password",
            resource_type="user",
            resource_id=str(current_user.id),
            resource_name=current_user.username,
            details="User changed password",
            ip_address=client_ip
        )
    except Exception:
        pass

    return {"message": "密码修改成功"}
