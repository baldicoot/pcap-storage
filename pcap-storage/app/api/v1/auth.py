from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse
from app.schemas.user import UserCreate
from app.services.auth_service import AuthService
from app.services.user_service import UserService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    db: Session = Depends(get_db)
):
    auth_service = AuthService(db)
    user = auth_service.authenticate_user(data.username, data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    access_token = auth_service.create_access_token(
        user_id=str(user.id),
        username=user.username,
        role=user.role
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse(
            id=str(user.id),
            username=user.username,
            role=user.role,
            api_key=user.api_key or "",
            created_at=user.created_at,
            is_active=user.is_active
        )
    )


@router.post("/register", response_model=UserResponse)
async def register(
    data: UserCreate,
    password: str,
    db: Session = Depends(get_db)
):
    service = UserService(db)
    existing = service.get_user_by_username(data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = service.create_user_with_password(data, password)
    return UserResponse(
        id=str(user.id),
        username=user.username,
        role=user.role,
        created_at=user.created_at,
        is_active=user.is_active
    )
