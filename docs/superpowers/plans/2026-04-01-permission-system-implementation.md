# 权限系统重构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现基于角色层级的数据包可见性控制，添加权限装饰器模式，增强前端权限管理

**Architecture:**
- 后端新增 `PacketVisibility` 模型关联 `Packet`，通过 `hidden_from_roles` 控制数据包对不同角色的可见性
- 后端添加权限装饰器 `@require_action(Action.XXX)` 集中管理 API 权限
- 前端增强 `usePermission` hook，添加 `canViewPacket` 函数判断数据包可见性
- 统计 API 按当前用户可见范围计算

**Tech Stack:** FastAPI, SQLAlchemy, Alembic, React, TypeScript

---

## File Structure

### 后端新增文件
- `pcap-storage/app/models/packet_visibility.py` - PacketVisibility 模型
- `pcap-storage/app/utils/permission_decorators.py` - 权限装饰器

### 后端修改文件
- `pcap-storage/app/models/packet.py` - 添加 PacketVisibility 关系
- `pcap-storage/app/services/packet_service.py` - 添加可见性过滤/创建逻辑
- `pcap-storage/app/api/v1/packets.py` - 更新上传/列表 API，新增可见性管理 API
- `pcap-storage/app/api/v1/stats.py` - 按可见范围过滤统计数据
- `pcap-storage/app/schemas/packet.py` - 添加 PacketVisibilitySchema

### 前端修改文件
- `pcap-storage/frontend/src/hooks/usePermission.ts` - 添加 canViewPacket 函数
- `pcap-storage/frontend/src/features/packets/UploadPage.tsx` - 添加可见性配置 UI
- `pcap-storage/frontend/src/types/index.ts` - 添加可见性相关类型

### 数据库迁移
- `pcap-storage/alembic/versions/006_add_packet_visibilities.py`

---

## Task 1: 创建 PacketVisibility 模型

**Files:**
- Create: `pcap-storage/app/models/packet_visibility.py`
- Modify: `pcap-storage/app/models/__init__.py`

- [ ] **Step 1: 创建 PacketVisibility 模型**

```python
# pcap-storage/app/models/packet_visibility.py
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
from app.database import Base


class PacketVisibility(Base):
    __tablename__ = "packet_visibilities"

    packet_id = Column(UUID(as_uuid=True), ForeignKey("packets.id", ondelete="CASCADE"), primary_key=True)
    hidden_from_roles = Column(ARRAY(String), default=[])
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    packet = relationship("Packet", back_populates="visibility")
```

- [ ] **Step 2: 更新 models/__init__.py 导出**

在 `__init__.py` 中添加:
```python
from app.models.packet_visibility import PacketVisibility
```

- [ ] **Step 3: 在 Packet 模型中添加关系**

在 `pcap-storage/app/models/packet.py` 的 `Packet` 类中添加:
```python
visibility = relationship("PacketVisibility", back_populates="packet", uselist=False)
```

---

## Task 2: 数据库迁移

**Files:**
- Create: `pcap-storage/alembic/versions/006_add_packet_visibilities.py`

- [ ] **Step 1: 创建 Alembic 迁移文件**

```python
# pcap-storage/alembic/versions/006_add_packet_visibilities.py
"""add packet visibilities table"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '006'
down_revision = '005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'packet_visibilities',
        sa.Column('packet_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('packets.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('hidden_from_roles', postgresql.ARRAY(sa.String()), default=[]),
        sa.Column('created_at', sa.DateTime(), default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), default=sa.func.now(), onupdate=sa.func.now())
    )
    op.create_index('idx_packet_visibilities_packet_id', 'packet_visibilities', ['packet_id'])


def downgrade() -> None:
    op.drop_index('idx_packet_visibilities_packet_id', table_name='packet_visibilities')
    op.drop_table('packet_visibilities')
```

- [ ] **Step 2: 运行迁移**

Run: `cd pcap-storage && alembic upgrade head`
Expected: `006_add_packet_visibilities` migration applied

---

## Task 3: 创建权限装饰器

**Files:**
- Create: `pcap-storage/app/utils/permission_decorators.py`

- [ ] **Step 1: 创建权限装饰器文件**

```python
# pcap-storage/app/utils/permission_decorators.py
from functools import wraps
from typing import Callable
from fastapi import HTTPException, status
from app.utils.permissions import Action, check_permission, get_role_from_string, Role

def require_action(action: Action) -> Callable:
    """
    Action 级别权限装饰器
    验证当前用户是否具有指定操作的权限
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

            user_role = get_role_from_string(current_user.role)
            if not check_permission(user_role, action):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

            return await func(*args, **kwargs)
        return wrapper
    return decorator


def require_roles(allowed_roles: list[Role]) -> Callable:
    """
    角色级别权限装饰器
    验证当前用户是否属于指定角色列表
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

            user_role = get_role_from_string(current_user.role)
            if user_role not in allowed_roles:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

            return await func(*args, **kwargs)
        return wrapper
    return decorator
```

---

## Task 4: 更新 PacketService 添加可见性逻辑

**Files:**
- Modify: `pcap-storage/app/services/packet_service.py`

- [ ] **Step 1: 添加可见性辅助函数到 PacketService**

在 `PacketService` 类中添加:

```python
def get_role_hierarchy(self) -> dict:
    """角色层级: admin > power_user > user > readonly"""
    return {"admin": 4, "power_user": 3, "user": 2, "readonly": 1}


def can_see_packet(self, uploader_id: str, uploader_role: str, viewer_id: str, viewer_role: str, hidden_from_roles: list) -> bool:
    """判断 viewer 能否看到 uploader 上传的数据包"""
    # 1. 自己上传的始终可见
    if uploader_id == viewer_id:
        return True

    # 2. 如果有显式配置，覆盖默认规则
    if hidden_from_roles:
        return viewer_role not in hidden_from_roles

    # 3. 使用层级默认规则
    hierarchy = self.get_role_hierarchy()
    return hierarchy.get(viewer_role, 0) >= hierarchy.get(uploader_role, 0)


def create_packet_visibility(self, packet_id: str, hidden_from_roles: list) -> "PacketVisibility":
    """创建数据包可见性记录"""
    from app.models.packet_visibility import PacketVisibility
    visibility = PacketVisibility(
        packet_id=packet_id,
        hidden_from_roles=hidden_from_roles or []
    )
    self.db.add(visibility)
    self.db.commit()
    return visibility


def get_packet_visibility(self, packet_id: str) -> Optional["PacketVisibility"]:
    """获取数据包可见性记录"""
    from app.models.packet_visibility import PacketVisibility
    return self.db.query(PacketVisibility).filter(PacketVisibility.packet_id == packet_id).first()


def update_packet_visibility(self, packet_id: str, hidden_from_roles: list) -> Optional["PacketVisibility"]:
    """更新数据包可见性记录"""
    from app.models.packet_visibility import PacketVisibility
    visibility = self.get_packet_visibility(packet_id)
    if not visibility:
        visibility = PacketVisibility(packet_id=packet_id)
        self.db.add(visibility)
    visibility.hidden_from_roles = hidden_from_roles or []
    self.db.commit()
    self.db.refresh(visibility)
    return visibility
```

- [ ] **Step 2: 修改 list_packets 方法添加可见性过滤**

```python
def list_packets(self, skip: int = 0, limit: int = 20,
                 tags: Optional[List[str]] = None,
                 start_date: Optional[datetime] = None,
                 end_date: Optional[datetime] = None,
                 current_user_id: Optional[str] = None,
                 current_user_role: Optional[str] = None) -> Tuple[List[Packet], int]:
    query = self.db.query(Packet).filter(Packet.deleted_at == None)

    # ... existing tag/date filtering ...

    # 获取所有数据包及其可见性
    all_packets = query.order_by(Packet.created_at.desc()).all()

    # 按可见性过滤
    filtered_packets = []
    for p in all_packets:
        visibility = self.get_packet_visibility(str(p.id))
        hidden_from_roles = visibility.hidden_from_roles if visibility else []
        if self.can_see_packet(
            uploader_id=str(p.uploaded_by) if p.uploaded_by else "",
            uploader_role=self._get_uploader_role(p.uploaded_by),
            viewer_id=current_user_id or "",
            viewer_role=current_user_role or "readonly",
            hidden_from_roles=hidden_from_roles
        ):
            filtered_packets.append(p)

    # 分页
    total = len(filtered_packets)
    packets = filtered_packets[skip:skip + limit]
    return packets, total


def _get_uploader_role(self, uploader_id) -> str:
    """获取上传者角色"""
    if not uploader_id:
        return "readonly"
    from app.models.user import User
    user = self.db.query(User).filter(User.id == uploader_id).first()
    return user.role if user else "readonly"
```

---

## Task 5: 更新 Schemas 添加可见性相关 Schema

**Files:**
- Modify: `pcap-storage/app/schemas/packet.py`

- [ ] **Step 1: 添加 PacketVisibilitySchema**

```python
class PacketVisibilitySchema(BaseModel):
    packet_id: str
    hidden_from_roles: List[str] = []

    model_config = ConfigDict(from_attributes=True)


class PacketVisibilityUpdate(BaseModel):
    hidden_from_roles: List[str] = []


class PacketUploadRequest(BaseModel):
    description: Optional[str] = None
    hidden_from_roles: List[str] = []
```

- [ ] **Step 2: 更新 PacketResponse 添加 hidden_from_roles**

```python
class PacketResponse(PacketBase):
    # ... existing fields ...
    hidden_from_roles: List[str] = []
```

---

## Task 6: 更新 Packets API

**Files:**
- Modify: `pcap-storage/app/api/v1/packets.py`

- [ ] **Step 1: 更新 upload_packet 端点**

修改 `upload_packet` 函数:
- 添加 `hidden_from_roles: List[str] = []` 参数
- 上传后创建 PacketVisibility 记录

```python
@router.post("/upload", response_model=PacketResponse)
async def upload_packet(
    request: Request,
    file: UploadFile = File(...),
    description: Optional[str] = None,
    hidden_from_roles: List[str] = Query(default=[]),
    db: db_dependency = None,
    current_user: CurrentUser = None
):
    # ... existing upload logic ...

    # 创建可见性记录
    service.create_packet_visibility(str(packet.id), hidden_from_roles)

    return PacketResponse(
        # ... existing fields ...,
        hidden_from_roles=hidden_from_roles
    )
```

- [ ] **Step 2: 更新 list_packets 端点**

传递 current_user 信息给 service:
```python
packets, total = service.list_packets(
    skip=skip, limit=page_size,
    tags=tag_list,
    start_date=start_date,
    end_date=end_date,
    current_user_id=str(current_user.id),
    current_user_role=current_user.role
)
```

- [ ] **Step 3: 添加 get_packet_visibility 端点**

```python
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

    # 检查是否有权查看
    visibility = service.get_packet_visibility(packet_id)
    hidden = visibility.hidden_from_roles if visibility else []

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
```

- [ ] **Step 4: 添加 update_packet_visibility 端点**

```python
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

    # 权限检查: 仅上传者或管理员可修改
    is_uploader = str(packet.uploaded_by) == str(current_user.id)
    user_role = get_role_from_string(current_user.role)

    if not is_uploader and not check_permission(user_role, Action.MANAGE_USERS):
        raise HTTPException(status_code=403, detail="Not authorized to update visibility")

    visibility = service.update_packet_visibility(packet_id, data.hidden_from_roles if data else [])

    return PacketVisibilitySchema(
        packet_id=packet_id,
        hidden_from_roles=visibility.hidden_from_roles
    )
```

---

## Task 7: 更新 Stats API

**Files:**
- Modify: `pcap-storage/app/api/v1/stats.py`

- [ ] **Step 1: 更新 stats 端点按可见性过滤**

修改 `get_stats` 函数，根据当前用户角色过滤统计数据

---

## Task 8: 前端类型定义

**Files:**
- Modify: `pcap-storage/frontend/src/types/index.ts`

- [ ] **Step 1: 添加 PacketVisibility 类型**

```typescript
export interface PacketVisibility {
  packet_id: string;
  hidden_from_roles: UserRole[];
}

export interface PacketUploadRequest {
  description?: string;
  hidden_from_roles: UserRole[];
}

export interface Packet extends Packet {
  hidden_from_roles: UserRole[];
}
```

---

## Task 9: 前端权限 Hook 增强

**Files:**
- Modify: `pcap-storage/frontend/src/hooks/usePermission.ts`

- [ ] **Step 1: 添加 canViewPacket 函数**

```typescript
import { useAuth } from './useAuth';
import { hasPermission } from '@/lib/permissions';
import { UserRole, Packet } from '@/types';

export function usePermission(action: string): boolean {
  const { user } = useAuth();
  if (!user) return false;
  return hasPermission(user.role, action);
}

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  admin: 4,
  power_user: 3,
  user: 2,
  readonly: 1,
};

export function canViewPacket(
  uploadedById: string,
  uploadedByRole: UserRole,
  viewerId: string,
  viewerRole: UserRole,
  hiddenFromRoles: UserRole[] = []
): boolean {
  if (uploadedById === viewerId) return true;

  if (hiddenFromRoles.length > 0) {
    return !hiddenFromRoles.includes(viewerRole);
  }

  return ROLE_HIERARCHY[viewerRole] >= ROLE_HIERARCHY[uploadedByRole];
}
```

---

## Task 10: 前端上传页面添加可见性配置

**Files:**
- Modify: `pcap-storage/frontend/src/features/packets/UploadPage.tsx`

- [ ] **Step 1: 添加可见性配置 UI**

添加多选下拉组件让用户选择哪些角色不能看到数据包

---

## Task 11: 提交所有变更

- [ ] **Step 1: 提交所有变更**

Run: `git add -A && git commit -m "feat: implement role-based packet visibility control"`
