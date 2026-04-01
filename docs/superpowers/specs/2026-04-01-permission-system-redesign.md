# 权限系统重构设计方案

## 概述

重构 PCAP Storage 系统的权限控制，实现基于角色层级的数据包可见性控制，并增强前端权限管理能力。

---

## 一、角色与操作权限定义

### 1.1 角色定义（保持不变）

| 角色 | 说明 |
|------|------|
| `ADMIN` | 管理员 |
| `POWER_USER` | 高级用户 |
| `USER` | 普通用户 |
| `READONLY` | 只读用户 |

### 1.2 操作权限定义（保持不变）

| Action | 说明 |
|--------|------|
| `UPLOAD_PACKET` | 上传数据包 |
| `DOWNLOAD_PACKET` | 下载数据包 |
| `LIST_PACKETS` | 列出数据包 |
| `VIEW_PACKET_DETAIL` | 查看数据包详情 |
| `TAG_PACKET` | 给数据包打标签 |
| `DELETE_PACKET` | 删除数据包 |
| `CREATE_TAG` | 创建标签 |
| `DELETE_TAG` | 删除标签 |
| `MANAGE_USERS` | 管理用户 |
| `VIEW_STATS` | 查看统计 |

### 1.3 权限矩阵（保持不变）

| 权限 | ADMIN | POWER_USER | USER | READONLY |
|------|:-----:|:----------:|:----:|:--------:|
| 上传数据包 | ✓ | ✓ | ✓ | ✗ |
| 下载数据包 | ✓ | ✓ | ✓ | ✓ |
| 列出数据包 | ✓ | ✓ | ✓ | ✓ |
| 查看数据包详情 | ✓ | ✓ | ✓ | ✓ |
| 给数据包打标签 | ✓ | ✓ | ✓ | ✗ |
| 删除数据包 | ✓ | ✓ | ✗ | ✗ |
| 创建标签 | ✓ | ✓ | ✗ | ✗ |
| 删除标签 | ✓ | ✗ | ✗ | ✗ |
| 管理用户 | ✓ | ✗ | ✗ | ✗ |
| 查看统计 | ✓ | ✓ | ✓ | ✓ |

---

## 二、数据包可见性控制

### 2.1 新建数据包可见性表

```python
# app/models/packet_visibility.py
class PacketVisibility(Base):
    __tablename__ = "packet_visibilities"

    packet_id = Column(UUID(as_uuid=True), ForeignKey("packets.id", ondelete="CASCADE"), primary_key=True)
    hidden_from_roles = Column(ARRAY(String), default=[])  # e.g. ["user", "readonly"]
```

### 2.2 层级默认规则

| 上传者角色 | 默认可见范围 |
|-----------|-------------|
| 管理员 | 所有人（包括管理员自己） |
| 高级用户 | 高级用户 + 普通用户 + 只读用户 |
| 普通用户 | 普通用户 + 只读用户 |
| 只读用户 | 只读用户自己 |

### 2.3 可见性判断逻辑

```python
def can_see_packet(uploader_id: str, uploader_role: str, viewer_id: str, viewer_role: str, hidden_from_roles: List[str]) -> bool:
    """
    判断 viewer 能否看到 uploader 上传的数据包
    """
    # 1. 自己上传的始终可见
    if uploader_id == viewer_id:
        return True

    # 2. 如果有显式配置，覆盖默认规则
    if hidden_from_roles:
        return viewer_role not in hidden_from_roles

    # 3. 使用层级默认规则
    role_hierarchy = {"admin": 4, "power_user": 3, "user": 2, "readonly": 1}
    return role_hierarchy.get(viewer_role, 0) >= role_hierarchy.get(uploader_role, 0)
```

### 2.4 上传者可配置的可见性

- 管理员：可设置不让 `power_user` / `user` / `readonly` 看到
- 高级用户：可设置不让 `user` / `readonly` 看到
- 普通用户：可设置不让 `readonly` 看到
- 只读用户：无法配置（只能上传数据包，但只能自己看到）

---

## 三、后端 API 变更

### 3.1 上传数据包 API

**Endpoint**: `POST /api/v1/packets/upload`

**变更**：
- 请求体新增可选字段 `hidden_from_roles: List[str]`
- 上传时自动创建 `PacketVisibility` 记录

**请求示例**：
```json
{
  "file": "<binary>",
  "description": "optional description",
  "hidden_from_roles": ["readonly"]
}
```

### 3.2 列出数据包 API

**Endpoint**: `GET /api/v1/packets`

**变更**：
- 后端根据当前用户角色 + 数据包的 `hidden_from_roles` 自动过滤
- 仅返回当前用户有权查看的数据包

### 3.3 更新数据包可见性 API（新增）

**Endpoint**: `PATCH /api/v1/packets/{packet_id}/visibility`

**权限**：仅数据包上传者或管理员可修改

**请求体**：
```json
{
  "hidden_from_roles": ["user", "readonly"]
}
```

**响应**：
```json
{
  "packet_id": "xxx",
  "hidden_from_roles": ["user", "readonly"]
}
```

### 3.4 查看数据包可见性 API（新增）

**Endpoint**: `GET /api/v1/packets/{packet_id}/visibility`

**响应**：
```json
{
  "packet_id": "xxx",
  "hidden_from_roles": ["readonly"]
}
```

### 3.5 标签权限变更

标签对所有登录用户可见（不分角色）。

---

## 四、统计 API 变更

### 4.1 Endpoint

`GET /api/v1/stats`

### 4.2 统计范围

| 统计项 | 计算方式 |
|--------|---------|
| `total_packets` | 当前用户可见的数据包数量 |
| `total_size_bytes` | 当前用户可见的数据包总存储量 |
| `packets_by_user` | 仅显示当前用户有权查看的用户统计数据 |
| `top_tags` | 基于可见数据包计算的标签使用排名 |
| `protocol_stats` | 基于可见数据包计算的协议分布 |

### 4.3 按用户统计可见性

| 查看者角色 | packets_by_user 显示内容 |
|-----------|------------------------|
| 管理员 | 所有用户的统计数据 |
| 高级用户 | power_user + user + readonly + 自己 |
| 普通用户 | user + readonly + 自己 |
| 只读用户 | 只有自己 |

### 4.4 操作日志可见性

| 查看者角色 | operation_logs 显示内容 |
|-----------|----------------------|
| 管理员 | 所有操作日志 |
| 其他角色 | 仅显示与当前用户相关的数据包操作日志 |

---

## 五、权限装饰器设计

### 5.1 后端装饰器

```python
# app/utils/permission_decorators.py
from functools import wraps
from fastapi import HTTPException, status
from app.utils.permissions import Action, check_permission, get_role_from_string

def require_action(action: Action):
    """
    Action 级别权限装饰器
    验证当前用户是否具有指定操作的权限
    """
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(status_code=401, detail="Not authenticated")

            user_role = get_role_from_string(current_user.role)
            if not check_permission(user_role, action):
                raise HTTPException(status_code=403, detail="Insufficient permissions")

            return await func(*args, **kwargs)
        return wrapper
    return decorator

def require_roles(allowed_roles: list[Role]):
    """
    角色级别权限装饰器
    验证当前用户是否属于指定角色列表
    """
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(status_code=401, detail="Not authenticated")

            user_role = get_role_from_string(current_user.role)
            if user_role not in allowed_roles:
                raise HTTPException(status_code=403, detail="Insufficient permissions")

            return await func(*args, **kwargs)
        return wrapper
    return decorator
```

### 5.2 前端权限 Hook

```typescript
// frontend/src/hooks/usePermission.ts
import { useAuth } from './useAuth';
import { hasPermission } from '@/lib/permissions';
import { UserRole } from '@/types';

export function usePermission(action: string): boolean {
  const { user } = useAuth();
  if (!user) return false;
  return hasPermission(user.role, action);
}

// 角色层级常量
export const ROLE_HIERARCHY: Record<UserRole, number> = {
  admin: 4,
  power_user: 3,
  user: 2,
  readonly: 1,
};

// 判断 viewer 能否看到 uploader 的数据包
export function canViewPacket(
  uploadedById: string,
  uploadedByRole: UserRole,
  viewerId: string,
  viewerRole: UserRole,
  hiddenFromRoles: string[] = []
): boolean {
  // 自己上传的始终可见
  if (uploadedById === viewerId) return true;

  // 显式配置覆盖默认规则
  if (hiddenFromRoles.length > 0) {
    return !hiddenFromRoles.includes(viewerRole);
  }

  // 层级默认规则
  return ROLE_HIERARCHY[viewerRole] >= ROLE_HIERARCHY[uploadedByRole];
}
```

---

## 六、数据库迁移

### 6.1 新建表

```sql
-- 创建 packet_visibilities 表
CREATE TABLE packet_visibilities (
    packet_id UUID PRIMARY KEY REFERENCES packets(id) ON DELETE CASCADE,
    hidden_from_roles TEXT[] DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 为 packet_id 添加索引
CREATE INDEX idx_packet_visibilities_packet_id ON packet_visibilities(packet_id);
```

### 6.2 迁移策略

- Alembic 自动迁移
- 上传数据包时自动创建对应的 `PacketVisibility` 记录

---

## 七、实施步骤

1. **数据库迁移** - 新建 `packet_visibilities` 表
2. **后端权限模块重构** - 添加 `permission_decorators.py` 装饰器
3. **后端数据包服务** - 添加可见性过滤逻辑 `PacketService`
4. **后端 API 端点** - 更新上传/列表/统计接口，新增可见性管理接口
5. **前端类型定义** - 添加可见性相关类型
6. **前端权限 Hook** - 增强可见性判断 `usePermission.ts`
7. **前端上传页面** - 添加可见性配置 UI
8. **前端数据包列表/详情** - 处理无权限访问场景
9. **测试验证** - 全流程权限测试

---

## 八、文件变更清单

### 后端新增文件
- `app/models/packet_visibility.py` - 数据包可见性模型
- `app/utils/permission_decorators.py` - 权限装饰器

### 后端修改文件
- `app/models/packet.py` - 添加与 PacketVisibility 的关系
- `app/services/packet_service.py` - 添加可见性过滤逻辑
- `app/api/v1/packets.py` - 更新 API 端点
- `app/api/v1/stats.py` - 更新统计逻辑
- `app/schemas/packet.py` - 添加可见性 schema

### 前端新增/修改文件
- `frontend/src/hooks/usePermission.ts` - 增强可见性判断
- `frontend/src/features/packets/UploadPage.tsx` - 添加可见性配置
- `frontend/src/types/index.ts` - 添加相关类型

### 数据库迁移
- `alembic/versions/xxxx_add_packet_visibilities.py`
