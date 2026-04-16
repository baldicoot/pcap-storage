import secrets
from typing import Optional, List
from sqlalchemy.orm import Session
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate
from app.services.auth_service import AuthService


class UserService:
    def __init__(self, db: Session):
        self.db = db

    def create_user(self, user_data: UserCreate) -> User:
        user = User(
            username=user_data.username,
            role=user_data.role,
            api_key=secrets.token_hex(32)
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def get_user_by_id(self, user_id: str) -> Optional[User]:
        return self.db.query(User).filter(User.id == user_id).first()

    def get_user_by_username(self, username: str) -> Optional[User]:
        return self.db.query(User).filter(User.username == username).first()

    def get_user_by_api_key(self, api_key: str) -> Optional[User]:
        return self.db.query(User).filter(User.api_key == api_key, User.is_active == True).first()

    def list_users(self, skip: int = 0, limit: int = 100, include_inactive: bool = False) -> List[User]:
        query = self.db.query(User)
        if not include_inactive:
            query = query.filter(User.is_active == True)
        return query.offset(skip).limit(limit).all()

    def update_user(self, user_id: str, user_data: UserUpdate) -> Optional[User]:
        user = self.get_user_by_id(user_id)
        if not user:
            return None
        if user_data.role is not None:
            user.role = user_data.role
        if user_data.is_active is not None:
            user.is_active = user_data.is_active
        self.db.commit()
        self.db.refresh(user)
        return user

    def delete_user(self, user_id: str) -> bool:
        user = self.get_user_by_id(user_id)
        if not user:
            return False
        user.is_active = False
        self.db.commit()
        return True

    def permanent_delete_user(self, user_id: str) -> bool:
        """物理删除用户"""
        user = self.get_user_by_id(user_id)
        if not user:
            return False
        self.db.delete(user)
        self.db.commit()
        return True

    def create_user_with_password(self, user_data: UserCreate, password: str) -> User:
        """创建用户并设置密码"""
        auth_service = AuthService(self.db)
        user = User(
            username=user_data.username,
            role=user_data.role,
            api_key=secrets.token_hex(32),
            password_hash=auth_service.hash_password(password)
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def set_user_password(self, user_id: str, password: str) -> bool:
        """设置用户密码"""
        user = self.get_user_by_id(user_id)
        if not user:
            return False
        auth_service = AuthService(self.db)
        user.password_hash = auth_service.hash_password(password)
        self.db.commit()
        return True