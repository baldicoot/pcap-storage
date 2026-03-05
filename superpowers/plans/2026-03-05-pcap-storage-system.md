# PCAP 数据包存储系统实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个 PCAP 数据包存储系统，后端使用 FastAPI 实现，支持多用户并发访问和数据包的多标签管理。

**Architecture:** 使用 FastAPI 构建 RESTful API，数据存储采用 PostgreSQL（元数据）+ 本地文件系统（PCAP 文件），认证使用 API Key 方式，数据库迁移使用 Alembic。

**Tech Stack:** Python 3.10+, FastAPI, SQLAlchemy, Alembic, PostgreSQL, Pydantic, pytest

---

## 文件结构

```
pcap-storage/
├── alembic/
│   ├── versions/
│   │   └── 001_initial_schema.py
│   └── env.py
├── alembic.ini
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py
│   │   ├── packet.py
│   │   └── tag.py
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── user.py
│   │   ├── packet.py
│   │   └── tag.py
│   ├── api/
│   │   ├── __init__.py
│   │   ├── deps.py
│   │   └── v1/
│   │       ├── __init__.py
│   │       ├── packets.py
│   │       ├── tags.py
│   │       ├── users.py
│   │       └── stats.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── packet_service.py
│   │   ├── tag_service.py
│   │   └── user_service.py
│   └── utils/
│       ├── __init__.py
│       └── permissions.py
├── tests/
│   ├── __init__.py
│   ├── conftest.py
│   ├── test_packets.py
│   ├── test_tags.py
│   └── test_users.py
├── requirements.txt
├── .env.example
└── README.md
```

---

## Task 1: 项目初始化

**Files:**
- Create: `pcap-storage/requirements.txt`
- Create: `pcap-storage/.env.example`
- Create: `pcap-storage/README.md`

- [ ] **Step 1: 创建 requirements.txt**

```txt
fastapi==0.109.0
uvicorn[standard]==0.27.0
sqlalchemy==2.0.25
alembic==1.13.1
psycopg2-binary==2.9.9
pydantic==2.5.3
pydantic-settings==2.1.0
python-multipart==0.0.6
slowapi==0.1.9
pytest==7.4.4
pytest-asyncio==0.23.3
httpx==0.26.0
```

- [ ] **Step 2: 创建 .env.example**

```env
DATABASE_URL=postgresql://user:password@localhost:5432/pcap_storage
STORAGE_PATH=/data/pcaps
API_V1_PREFIX=/api/v1
SECRET_KEY=your-secret-key-here
MAX_FILE_SIZE=10737418240
```

- [ ] **Step 3: 创建 README.md**

```markdown
# PCAP Storage System

PCAP 数据包存储系统，后端使用 FastAPI 实现。

## 快速开始

1. 安装依赖: `pip install -r requirements.txt`
2. 配置环境变量，复制 `.env.example` 为 `.env` 并修改
3. 初始化数据库: `alembic upgrade head`
4. 启动服务: `uvicorn app.main:app --reload`
```

- [ ] **Step 4: Commit**

```bash
cd pcap-storage && git init && git add requirements.txt .env.example README.md
git commit -m "docs: initial project setup"
```

---

## Task 2: 配置和数据库连接

**Files:**
- Create: `pcap-storage/app/__init__.py`
- Create: `pcap-storage/app/config.py`
- Create: `pcap-storage/app/database.py`

- [ ] **Step 1: 创建 app/__init__.py**

```python
```

- [ ] **Step 2: 创建 app/config.py**

```python
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    database_url: str
    storage_path: str = "/data/pcaps"
    api_v1_prefix: str = "/api/v1"
    secret_key: str
    max_file_size: int = 10737418240  # 10GB

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache
def get_settings() -> Settings:
    return Settings()
```

- [ ] **Step 3: 创建 app/database.py**

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import get_settings

settings = get_settings()

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 4: 创建测试验证配置**

Run: `python -c "from app.config import get_settings; print(get_settings().database_url)"`
Expected: 输出数据库 URL

- [ ] **Step 5: Commit**

```bash
git add app/__init__.py app/config.py app/database.py
git commit -m "feat: add configuration and database connection"
```

---

## Task 3: 数据库模型

**Files:**
- Create: `pcap-storage/app/models/__init__.py`
- Create: `pcap-storage/app/models/user.py`
- Create: `pcap-storage/app/models/packet.py`
- Create: `pcap-storage/app/models/tag.py`

- [ ] **Step 1: 创建 app/models/__init__.py**

```python
from app.models.user import User
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag

__all__ = ["User", "Packet", "PacketTag", "Tag"]
```

- [ ] **Step 2: 创建 app/models/user.py**

```python
import uuid
import secrets
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Boolean
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String(50), unique=True, nullable=False, index=True)
    api_key = Column(String(64), unique=True, nullable=False)
    role = Column(String(20), nullable=False, default="user")
    created_at = Column(DateTime, default=datetime.utcnow)
    is_active = Column(Boolean, default=True)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if not self.api_key:
            self.api_key = secrets.token_hex(32)
```

- [ ] **Step 3: 创建 app/models/packet.py**

```python
import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, BigInteger, Text, ForeignKey, Index, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class Packet(Base):
    __tablename__ = "packets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    filename = Column(String(255), nullable=False)
    filepath = Column(String(500), nullable=False)
    file_size = Column(BigInteger, nullable=False)
    checksum = Column(String(64), nullable=True)
    description = Column(Text, nullable=True)
    uploaded_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("idx_packets_uploaded_by", "uploaded_by"),
        Index("idx_packets_created_at", "created_at"),
        Index("idx_packets_deleted_at", "deleted_at"),
        CheckConstraint("file_size > 0 AND file_size <= 10737418240", name="chk_file_size"),
    )


class PacketTag(Base):
    __tablename__ = "packet_tags"

    packet_id = Column(UUID(as_uuid=True), ForeignKey("packets.id", ondelete="CASCADE"), primary_key=True)
    tag_id = Column(UUID(as_uuid=True), ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("idx_packet_tags_tag_id", "tag_id"),
    )
```

- [ ] **Step 4: 创建 app/models/tag.py**

```python
import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Tag(Base):
    __tablename__ = "tags"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(50), unique=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
```

- [ ] **Step 5: 验证模型导入**

Run: `python -c "from app.models import User, Packet, Tag; print('Models imported successfully')"`
Expected: Models imported successfully

- [ ] **Step 6: Commit**

```bash
git add app/models/
git commit -m "feat: add database models"
```

---

## Task 4: Alembic 数据库迁移

**Files:**
- Create: `pcap-storage/alembic.ini`
- Create: `pcap-storage/alembic/env.py`
- Create: `pcap-storage/alembic/script.py.mako`
- Create: `pcap-storage/alembic/versions/001_initial_schema.py`

- [ ] **Step 1: 创建 alembic.ini**

```ini
[alembic]
script_location = alembic
prepend_sys_path = .
sqlalchemy.url = %(DATABASE_URL)s

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic

[logger_root]
level = WARN
handlers = console

[logger_sqlalchemy]
level = WARN
handlers =
qualname = sqlalchemy.engine

[logger_alembic]
level = INFO
handlers =
qualname = alembic

[handler_console]
class = StreamHandler
args = (sys.stderr,)
level = NOTSET
formatter = generic

[formatter_generic]
format = %(levelname)-5.5s [%(name)s] %(message)s
```

- [ ] **Step 2: 创建 alembic/script.py.mako**

```python
"""${message}

Revision ID: ${up_revision}
Revises: ${down_revision | comma,n}
Create Date: ${create_date}
"""
from alembic import op
import sqlalchemy as sa
${imports if imports else ""}

revision = ${repr(up_revision)}
down_revision = ${repr(down_revision)}
branch_labels = ${repr(branch_labels)}
depends_on = ${repr(depends_on)}


def upgrade() -> None:
    ${upgrades if upgrades else "pass"}


def downgrade() -> None:
    ${downgrades if downgrades else "pass"}
```

- [ ] **Step 3: 创建 alembic/env.py**

```python
from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool
from alembic import context
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.database import Base
from app.models import User, Packet, Tag, PacketTag
from app.config import get_settings

config = context.config
settings = get_settings()
config.set_main_option("sqlalchemy.url", settings.database_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
```

- [ ] **Step 3: 创建初始迁移 alembic/versions/001_initial_schema.py**

```python
"""initial schema

Revision ID: 001
Revises:
Create Date: 2026-03-05

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '001'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create users table
    op.create_table(
        'users',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('username', sa.String(50), nullable=False),
        sa.Column('api_key', sa.String(64), nullable=False),
        sa.Column('role', sa.String(20), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_users_username', 'users', ['username'], unique=True)
    op.create_index('ix_users_api_key', 'users', ['api_key'], unique=True)
    op.create_index('ix_users_is_active', 'users', ['is_active'])

    # Create tags table
    op.create_table(
        'tags',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(50), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_tags_name', 'tags', ['name'], unique=True)

    # Create packets table
    op.create_table(
        'packets',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('filename', sa.String(255), nullable=False),
        sa.Column('filepath', sa.String(500), nullable=False),
        sa.Column('file_size', sa.BigInteger(), nullable=False),
        sa.Column('checksum', sa.String(64), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('uploaded_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('deleted_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ondelete='SET NULL')
    )
    op.create_index('idx_packets_uploaded_by', 'packets', ['uploaded_by'])
    op.create_index('idx_packets_created_at', 'packets', ['created_at'])
    op.create_index('idx_packets_deleted_at', 'packets', ['deleted_at'])
    op.create_check_constraint('chk_file_size', 'packets', 'file_size > 0 AND file_size <= 10737418240')

    # Create packet_tags table
    op.create_table(
        'packet_tags',
        sa.Column('packet_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('tag_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('packet_id', 'tag_id'),
        sa.ForeignKeyConstraint(['packet_id'], ['packets.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['tag_id'], ['tags.id'], ondelete='CASCADE')
    )
    op.create_index('idx_packet_tags_tag_id', 'packet_tags', ['tag_id'])


def downgrade() -> None:
    op.drop_table('packet_tags')
    op.drop_table('packets')
    op.drop_table('tags')
    op.drop_table('users')
```

- [ ] **Step 4: Commit**

```bash
git add alembic.ini alembic/
git commit -m "feat: add alembic migration setup"
```

---

## Task 5: Pydantic Schemas

**Files:**
- Create: `pcap-storage/app/schemas/__init__.py`
- Create: `pcap-storage/app/schemas/user.py`
- Create: `pcap-storage/app/schemas/packet.py`
- Create: `pcap-storage/app/schemas/tag.py`

- [ ] **Step 1: 创建 app/schemas/__init__.py**

```python
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.schemas.packet import PacketCreate, PacketResponse, PacketUpdate, PacketListResponse
from app.schemas.tag import TagCreate, TagResponse

__all__ = [
    "UserCreate", "UserResponse", "UserUpdate",
    "PacketCreate", "PacketResponse", "PacketUpdate", "PacketListResponse",
    "TagCreate", "TagResponse"
]
```

- [ ] **Step 2: 创建 app/schemas/user.py**

```python
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class UserBase(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)


class UserCreate(UserBase):
    role: str = Field(default="user")


class UserUpdate(BaseModel):
    role: Optional[str] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: str
    role: str
    api_key: str
    created_at: datetime
    is_active: bool

    class Config:
        from_attributes = True
```

- [ ] **Step 3: 创建 app/schemas/packet.py**

```python
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class PacketBase(BaseModel):
    filename: str
    description: Optional[str] = None


class PacketCreate(PacketBase):
    pass


class PacketUpdate(BaseModel):
    description: Optional[str] = None


class PacketResponse(PacketBase):
    id: str
    file_size: int
    checksum: Optional[str]
    uploaded_by: Optional[str]
    created_at: datetime
    updated_at: datetime
    tags: List[str] = []

    class Config:
        from_attributes = True


class PacketListResponse(BaseModel):
    items: List[PacketResponse]
    total: int
    page: int
    page_size: int
```

- [ ] **Step 4: 创建 app/schemas/tag.py**

```python
from datetime import datetime
from pydantic import BaseModel, Field


class TagBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)


class TagCreate(TagBase):
    pass


class TagResponse(TagBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True
```

- [ ] **Step 5: 验证 schemas**

Run: `python -c "from app.schemas import UserCreate, PacketResponse, TagCreate; print('Schemas imported')"`
Expected: Schemas imported

- [ ] **Step 6: Commit**

```bash
git add app/schemas/
git commit -m "feat: add pydantic schemas"
```

---

## Task 6: 权限工具

**Files:**
- Create: `pcap-storage/app/utils/__init__.py`
- Create: `pcap-storage/app/utils/permissions.py`

- [ ] **Step 1: 创建 app/utils/__init__.py**

```python
from app.utils.permissions import Role, check_permission

__all__ = ["Role", "check_permission"]
```

- [ ] **Step 2: 创建 app/utils/permissions.py**

```python
from enum import Enum
from typing import Set


class Role(str, Enum):
    ADMIN = "admin"
    POWER_USER = "power_user"
    USER = "user"
    READONLY = "readonly"


# 操作权限定义
class Action(str, Enum):
    UPLOAD_PACKET = "upload_packet"
    DOWNLOAD_PACKET = "download_packet"
    LIST_PACKETS = "list_packets"
    VIEW_PACKET_DETAIL = "view_packet_detail"
    TAG_PACKET = "tag_packet"
    DELETE_PACKET = "delete_packet"
    CREATE_TAG = "create_tag"
    DELETE_TAG = "delete_tag"
    MANAGE_USERS = "manage_users"
    VIEW_STATS = "view_stats"


# 权限矩阵
ROLE_PERMISSIONS: dict[Role, Set[Action]] = {
    Role.ADMIN: {
        Action.UPLOAD_PACKET, Action.DOWNLOAD_PACKET, Action.LIST_PACKETS,
        Action.VIEW_PACKET_DETAIL, Action.TAG_PACKET, Action.DELETE_PACKET,
        Action.CREATE_TAG, Action.DELETE_TAG, Action.MANAGE_USERS, Action.VIEW_STATS
    },
    Role.POWER_USER: {
        Action.UPLOAD_PACKET, Action.DOWNLOAD_PACKET, Action.LIST_PACKETS,
        Action.VIEW_PACKET_DETAIL, Action.TAG_PACKET, Action.DELETE_PACKET,
        Action.CREATE_TAG
    },
    Role.USER: {
        Action.UPLOAD_PACKET, Action.DOWNLOAD_PACKET, Action.LIST_PACKETS,
        Action.VIEW_PACKET_DETAIL, Action.TAG_PACKET
    },
    Role.READONLY: {
        Action.DOWNLOAD_PACKET, Action.LIST_PACKETS, Action.VIEW_PACKET_DETAIL
    },
}


def check_permission(role: Role, action: Action) -> bool:
    return action in ROLE_PERMISSIONS.get(role, set())


def get_role_from_string(role_str: str) -> Role:
    try:
        return Role(role_str)
    except ValueError:
        return Role.READONLY
```

- [ ] **Step 3: 测试权限检查**

Run: `python -c "from app.utils.permissions import Role, Action, check_permission; print(check_permission(Role.ADMIN, Action.DELETE_PACKET))"`
Expected: True

- [ ] **Step 4: Commit**

```bash
git add app/utils/
git commit -m "feat: add permissions utility"
```

---

## Task 7: API 依赖注入

**Files:**
- Create: `pcap-storage/app/api/__init__.py`
- Create: `pcap-storage/app/api/deps.py`

- [ ] **Step 1: 创建 app/api/__init__.py**

```python
```

- [ ] **Step 2: 创建 app/api/deps.py**

```python
from typing import Annotated
from fastapi import Header, HTTPException, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.utils.permissions import Role, get_role_from_string

db_dependency = Annotated[Session, Depends(get_db)]


async def get_current_user(
    x_api_key: Annotated[str, Header()],
    db: db_dependency
) -> User:
    user = db.query(User).filter(User.api_key == x_api_key, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid API key")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(allowed_roles: list[Role]):
    async def role_checker(current_user: CurrentUser) -> User:
        user_role = get_role_from_string(current_user.role)
        if user_role not in allowed_roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return role_checker
```

- [ ] **Step 3: 测试依赖**

Run: `python -c "from app.api.deps import CurrentUser, require_role; print('Deps imported')"`
Expected: Deps imported

- [ ] **Step 4: Commit**

```bash
git add app/api/
git commit -m "feat: add API dependencies"
```

---

## Task 8: 服务层

**Files:**
- Create: `pcap-storage/app/services/__init__.py`
- Create: `pcap-storage/app/services/user_service.py`
- Create: `pcap-storage/app/services/packet_service.py`
- Create: `pcap-storage/app/services/tag_service.py`

- [ ] **Step 1: 创建 app/services/__init__.py**

```python
from app.services.user_service import UserService
from app.services.packet_service import PacketService
from app.services.tag_service import TagService

__all__ = ["UserService", "PacketService", "TagService"]
```

- [ ] **Step 2: 创建 app/services/user_service.py**

```python
import secrets
from typing import Optional, List
from sqlalchemy.orm import Session
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate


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

    def list_users(self, skip: int = 0, limit: int = 100) -> List[User]:
        return self.db.query(User).filter(User.is_active == True).offset(skip).limit(limit).all()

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
```

- [ ] **Step 3: 创建 app/services/tag_service.py**

```python
from typing import Optional, List
from sqlalchemy.orm import Session
from app.models.tag import Tag


class TagService:
    def __init__(self, db: Session):
        self.db = db

    def create_tag(self, name: str) -> Tag:
        tag = Tag(name=name)
        self.db.add(tag)
        self.db.commit()
        self.db.refresh(tag)
        return tag

    def get_tag_by_id(self, tag_id: str) -> Optional[Tag]:
        return self.db.query(Tag).filter(Tag.id == tag_id).first()

    def get_tag_by_name(self, name: str) -> Optional[Tag]:
        return self.db.query(Tag).filter(Tag.name == name).first()

    def list_tags(self, skip: int = 0, limit: int = 100) -> List[Tag]:
        return self.db.query(Tag).offset(skip).limit(limit).all()

    def delete_tag(self, tag_id: str) -> bool:
        tag = self.get_tag_by_id(tag_id)
        if not tag:
            return False
        self.db.delete(tag)
        self.db.commit()
        return True
```

- [ ] **Step 4: 创建 app/services/packet_service.py**

```python
import hashlib
import os
import uuid
from datetime import datetime
from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.config import get_settings


class PacketService:
    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()

    def save_file(self, file_content: bytes, original_filename: str) -> Tuple[str, int, str]:
        os.makedirs(self.settings.storage_path, exist_ok=True)
        file_id = str(uuid.uuid4())
        ext = os.path.splitext(original_filename)[1] or ".pcap"
        stored_filename = f"{file_id}_{original_filename}{ext}"
        filepath = os.path.join(self.settings.storage_path, stored_filename)

        with open(filepath, "wb") as f:
            f.write(file_content)

        checksum = hashlib.sha256(file_content).hexdigest()
        return filepath, len(file_content), checksum

    def create_packet(self, filename: str, filepath: str, file_size: int, checksum: str,
                      description: Optional[str], uploaded_by: Optional[str]) -> Packet:
        packet = Packet(
            filename=filename,
            filepath=filepath,
            file_size=file_size,
            checksum=checksum,
            description=description,
            uploaded_by=uploaded_by
        )
        self.db.add(packet)
        self.db.commit()
        self.db.refresh(packet)
        return packet

    def get_packet_by_id(self, packet_id: str) -> Optional[Packet]:
        return self.db.query(Packet).filter(Packet.id == packet_id, Packet.deleted_at == None).first()

    def list_packets(self, skip: int = 0, limit: int = 20,
                     tags: Optional[List[str]] = None,
                     start_date: Optional[datetime] = None,
                     end_date: Optional[datetime] = None) -> Tuple[List[Packet], int]:
        query = self.db.query(Packet).filter(Packet.deleted_at == None)

        if tags:
            for tag_name in tags:
                query = query.filter(
                    Packet.id.in_(
                        self.db.query(PacketTag.packet_id)
                        .join(Tag, PacketTag.tag_id == Tag.id)
                        .filter(Tag.name == tag_name)
                    )
                )

        if start_date:
            query = query.filter(Packet.created_at >= start_date)
        if end_date:
            query = query.filter(Packet.created_at <= end_date)

        total = query.count()
        packets = query.order_by(Packet.created_at.desc()).offset(skip).limit(limit).all()
        return packets, total

    def update_packet(self, packet_id: str, description: Optional[str]) -> Optional[Packet]:
        packet = self.get_packet_by_id(packet_id)
        if not packet:
            return None
        if description is not None:
            packet.description = description
        packet.updated_at = datetime.utcnow()
        self.db.commit()
        self.db.refresh(packet)
        return packet

    def soft_delete_packet(self, packet_id: str) -> bool:
        packet = self.get_packet_by_id(packet_id)
        if not packet:
            return False
        packet.deleted_at = datetime.utcnow()
        self.db.commit()
        return True

    def add_tag_to_packet(self, packet_id: str, tag_id: str) -> bool:
        packet = self.get_packet_by_id(packet_id)
        if not packet:
            return False
        tag = self.db.query(Tag).filter(Tag.id == tag_id).first()
        if not tag:
            return False

        existing = self.db.query(PacketTag).filter(
            PacketTag.packet_id == packet_id,
            PacketTag.tag_id == tag_id
        ).first()
        if existing:
            return True

        packet_tag = PacketTag(packet_id=packet_id, tag_id=tag_id)
        self.db.add(packet_tag)
        self.db.commit()
        return True

    def remove_tag_from_packet(self, packet_id: str, tag_id: str) -> bool:
        packet_tag = self.db.query(PacketTag).filter(
            PacketTag.packet_id == packet_id,
            PacketTag.tag_id == tag_id
        ).first()
        if not packet_tag:
            return False
        self.db.delete(packet_tag)
        self.db.commit()
        return True

    def get_packet_tags(self, packet_id: str) -> List[str]:
        tags = self.db.query(Tag).join(PacketTag, Tag.id == PacketTag.tag_id).filter(
            PacketTag.packet_id == packet_id
        ).all()
        return [tag.name for tag in tags]

    def delete_file(self, filepath: str) -> bool:
        try:
            if os.path.exists(filepath):
                os.remove(filepath)
            return True
        except Exception:
            return False
```

- [ ] **Step 5: 验证服务层**

Run: `python -c "from app.services import UserService, PacketService, TagService; print('Services imported')"`
Expected: Services imported

- [ ] **Step 6: Commit**

```bash
git add app/services/
git commit -m "feat: add service layer"
```

---

## Task 9: API v1 路由 - Packets

**Files:**
- Create: `pcap-storage/app/api/v1/__init__.py`
- Create: `pcap-storage/app/api/v1/packets.py`

- [ ] **Step 1: 创建 app/api/v1/__init__.py**

```python
```

- [ ] **Step 2: 创建 app/api/v1/packets.py**

```python
from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, HTTPException, UploadFile, File, Query, Depends, Path
from fastapi.responses import FileResponse
from app.api.deps import db_dependency, CurrentUser
from app.services.packet_service import PacketService
from app.services.tag_service import TagService
from app.schemas.packet import PacketResponse, PacketUpdate, PacketListResponse
from app.utils.permissions import Role, Action, check_permission, get_role_from_string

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
```

- [ ] **Step 3: Commit**

```bash
git add app/api/v1/packets.py
git commit -m "feat: add packets API endpoints"
```

---

## Task 10: API v1 路由 - Tags, Users, Stats

**Files:**
- Create: `pcap-storage/app/api/v1/tags.py`
- Create: `pcap-storage/app/api/v1/users.py`
- Create: `pcap-storage/app/api/v1/stats.py`

- [ ] **Step 1: 创建 app/api/v1/tags.py**

```python
from fastapi import APIRouter, HTTPException, Query, Path, Depends
from typing import List
from app.api.deps import db_dependency, CurrentUser
from app.services.tag_service import TagService
from app.schemas.tag import TagCreate, TagResponse
from app.utils.permissions import Role, Action, check_permission, get_role_from_string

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
```

- [ ] **Step 2: 创建 app/api/v1/users.py**

```python
from typing import List
from fastapi import APIRouter, HTTPException, Query, Path, Depends
from app.api.deps import db_dependency, CurrentUser
from app.services.user_service import UserService
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.utils.permissions import Role, Action, check_permission, get_role_from_string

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
```

- [ ] **Step 3: 创建 app/api/v1/stats.py**

```python
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.api.deps import db_dependency, CurrentUser
from app.models.packet import Packet, PacketTag
from app.models.tag import Tag
from app.models.user import User
from app.utils.permissions import Role, Action, check_permission, get_role_from_string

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
```

- [ ] **Step 4: Commit**

```bash
git add app/api/v1/tags.py app/api/v1/users.py app/api/v1/stats.py
git commit -m "feat: add tags, users, and stats API endpoints"
```

---

## Task 11: FastAPI 主应用

**Files:**
- Create: `pcap-storage/app/main.py`

- [ ] **Step 1: 创建 app/main.py**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.middleware import SlowAPIMiddleware
from app.api.v1 import packets, tags, users, stats
from app.config import get_settings

settings = get_settings()

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title="PCAP Storage System",
    description="PCAP 数据包存储系统",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(SlowAPIMiddleware)

app.include_router(packets.router, prefix=settings.api_v1_prefix)
app.include_router(tags.router, prefix=settings.api_v1_prefix)
app.include_router(users.router, prefix=settings.api_v1_prefix)
app.include_router(stats.router, prefix=settings.api_v1_prefix)


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

- [ ] **Step 2: 测试应用启动**

Run: `cd pcap-storage && python -c "from app.main import app; print('App created')"`
Expected: App created

- [ ] **Step 3: Commit**

```bash
git add app/main.py
git commit -m "feat: add FastAPI main application"
```

---

## Task 12: 测试

**Files:**
- Create: `pcap-storage/tests/__init__.py`
- Create: `pcap-storage/tests/conftest.py`
- Create: `pcap-storage/tests/test_packets.py`
- Create: `pcap-storage/tests/test_tags.py`
- Create: `pcap-storage/tests/test_users.py`

- [ ] **Step 1: 创建 tests/__init__.py**

```python
```

- [ ] **Step 2: 创建 tests/conftest.py**

```python
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient
from app.database import Base, get_db
from app.main import app
from app.models.user import User

SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def admin_user(db):
    user = User(username="admin", role="admin", api_key="test-admin-key")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def regular_user(db):
    user = User(username="user", role="user", api_key="test-user-key")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
```

- [ ] **Step 3: 创建 tests/test_packets.py**

```python
import pytest
from app.models.packet import Packet


def test_upload_packet_requires_auth(client):
    response = client.post("/api/v1/packets/upload")
    assert response.status_code == 401


def test_list_packets_requires_auth(client):
    response = client.get("/api/v1/packets")
    assert response.status_code == 401


def test_upload_with_auth(client, admin_user, tmp_path):
    from app.config import get_settings
    settings = get_settings()
    settings.storage_path = str(tmp_path)

    file_content = b"fake pcap content"
    response = client.post(
        "/api/v1/packets/upload",
        files={"file": ("test.pcap", file_content, "application/octet-stream")},
        data={"description": "test packet"},
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["filename"] == "test.pcap"
    assert data["description"] == "test packet"


def test_list_packets_with_auth(client, admin_user):
    response = client.get(
        "/api/v1/packets",
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total" in data
```

- [ ] **Step 4: 创建 tests/test_tags.py**

```python
import pytest


def test_create_tag_requires_power_user(client, regular_user):
    response = client.post(
        "/api/v1/tags",
        json={"name": "test-tag"},
        headers={"X-API-Key": regular_user.api_key}
    )
    assert response.status_code == 403


def test_create_tag_as_power_user(client, admin_user):
    response = client.post(
        "/api/v1/tags",
        json={"name": "test-tag"},
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "test-tag"


def test_list_tags(client, admin_user):
    client.post(
        "/api/v1/tags",
        json={"name": "tag1"},
        headers={"X-API-Key": admin_user.api_key}
    )
    response = client.get(
        "/api/v1/tags",
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
```

- [ ] **Step 5: 创建 tests/test_users.py**

```python
import pytest


def test_create_user_requires_admin(client, regular_user):
    response = client.post(
        "/api/v1/users",
        json={"username": "newuser", "role": "user"},
        headers={"X-API-Key": regular_user.api_key}
    )
    assert response.status_code == 403


def test_create_user_as_admin(client, admin_user):
    response = client.post(
        "/api/v1/users",
        json={"username": "newuser", "role": "user"},
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == "newuser"
    assert "api_key" in data


def test_list_users_as_admin(client, admin_user, regular_user):
    response = client.get(
        "/api/v1/users",
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 2
```

- [ ] **Step 6: 运行测试**

Run: `cd pcap-storage && python -m pytest tests/ -v`
Expected: Tests should pass

- [ ] **Step 7: Commit**

```bash
git add tests/
git commit -m "test: add unit tests"
```

---

## Task 13: 最终整合

- [ ] **Step 1: 创建 scripts/init_db.py**

```python
#!/usr/bin/env python
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.database import engine, Base
from app.models import User, Packet, Tag, PacketTag

def init_db():
    Base.metadata.create_all(bind=engine)
    print("Database initialized successfully")

if __name__ == "__main__":
    init_db()
```

- [ ] **Step 2: 验证所有文件存在**

Run: `find pcap-storage -type f -name "*.py" | wc -l`
Expected: 25+ files

- [ ] **Step 3: 最终 commit**

```bash
git add -A && git commit -m "feat: complete PCAP storage system implementation"
```

---

**Plan complete and saved to `docs/superpowers/plans/2026-03-05-pcap-storage-system.md`.**

Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
