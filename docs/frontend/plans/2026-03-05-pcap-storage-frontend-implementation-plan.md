# PCAP 存储系统前端实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现 PCAP 存储系统的前端应用，同时修改后端支持用户名密码登录 + JWT Token 认证

**Architecture:** 前端使用 React + Vite + TypeScript + shadcn/ui，后端添加 JWT 认证支持，数据库新增 password_hash 字段

**Tech Stack:** React 18, Vite 5, TypeScript, shadcn/ui, Tailwind CSS, React Query, Axios, JWT (pyjwt), bcrypt (passlib)

---

## 文件结构

### 后端修改

```
pcap-storage/
├── app/
│   ├── models/
│   │   └── user.py              # 新增 password_hash 字段
│   ├── schemas/
│   │   ├── user.py              # 新增 LoginRequest, TokenResponse
│   │   └── auth.py              # 新建: 认证相关 schema
│   ├── services/
│   │   ├── user_service.py      # 新增密码验证方法
│   │   └── auth_service.py      # 新建: JWT token 生成验证
│   ├── api/
│   │   ├── deps.py              # 修改: JWT Bearer 认证
│   │   └── v1/
│   │       └── auth.py          # 新建: 认证路由 /auth/login, /auth/me
│   └── utils/
│       └── permissions.py        # 保持不变
├── alembic/
│   └── versions/
│       └── 002_add_password_hash.py  # 新建: 数据库迁移
└── requirements.txt             # 新增 pyjwt, passlib
```

### 前端新建

```
pcap-storage/frontend/
├── src/
│   ├── api/
│   │   ├── client.ts            # Axios 实例配置
│   │   ├── auth.ts              # 认证 API
│   │   ├── packets.ts           # 数据包 API
│   │   ├── tags.ts              # 标签 API
│   │   ├── users.ts             # 用户 API
│   │   └── stats.ts             # 统计 API
│   ├── components/
│   │   ├── ui/                  # shadcn/ui 组件
│   │   ├── Layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── AppLayout.tsx
│   │   └── DataTable.tsx
│   ├── features/
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx
│   │   │   └── useAuth.ts
│   │   ├── packets/
│   │   │   ├── PacketListPage.tsx
│   │   │   ├── PacketDetailPage.tsx
│   │   │   ├── UploadPage.tsx
│   │   │   └── hooks/
│   │   ├── tags/
│   │   │   ├── TagManagementPage.tsx
│   │   │   └── hooks/
│   │   ├── users/
│   │   │   ├── UserManagementPage.tsx
│   │   │   └── hooks/
│   │   └── stats/
│   │       ├── StatsPage.tsx
│   │       └── hooks/
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   └── usePermission.ts
│   ├── lib/
│   │   ├── utils.ts
│   │   └── permissions.ts
│   ├── types/
│   │   └── index.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
└── index.html
```

---

## 第一部分：后端修改

### Task 1: 添加依赖

**Files:**
- Modify: `pcap-storage/requirements.txt`

- [ ] **Step 1: 添加依赖**

```txt
pyjwt==2.8.0
passlib[bcrypt]==1.7.4
python-jose[cryptography]==3.3.0
```

- [ ] **Step 2: 安装依赖**

Run: `cd pcap-storage && pip3 install -r requirements.txt`
Expected: Successfully installed pyjwt passlib python-jose

- [ ] **Step 3: 提交**

```bash
git add pcap-storage/requirements.txt
git commit -m "chore: add JWT and bcrypt dependencies"
```

---

### Task 2: 修改 User 模型

**Files:**
- Modify: `pcap-storage/app/models/user.py`

- [ ] **Step 1: 添加 password_hash 字段**

```python
import uuid
import secrets
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Boolean
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=True)  # 新增
    api_key = Column(String(64), unique=True, nullable=True)  # 改为 nullable
    role = Column(String(20), nullable=False, default="user")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    is_active = Column(Boolean, default=True)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if not self.api_key and not self.password_hash:
            self.api_key = secrets.token_hex(32)
```

- [ ] **Step 2: 提交**

```bash
git add pcap-storage/app/models/user.py
git commit -m "feat: add password_hash field to User model"
```

---

### Task 3: 创建认证 Schema

**Files:**
- Create: `pcap-storage/app/schemas/auth.py`

- [ ] **Step 1: 创建 auth schema**

```python
from pydantic import BaseModel, Field
from typing import Optional


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    created_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


# Forward reference
TokenResponse.model_rebuild()
```

- [ ] **Step 2: 修改 user.py schema**

```python
# 在 user.py 中添加
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional


class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    api_key: Optional[str] = None  # 管理员可见
    created_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class UserCreate(UserBase):
    password: Optional[str] = None  # 创建用户时可设置密码
    role: str = Field(default="user")
```

- [ ] **Step 3: 提交**

```bash
git add pcap-storage/app/schemas/auth.py pcap-storage/app/schemas/user.py
git commit -m "feat: add auth schemas for login"
```

---

### Task 4: 创建认证服务

**Files:**
- Create: `pcap-storage/app/services/auth_service.py`

- [ ] **Step 1: 创建 auth service**

```python
from datetime import datetime, timedelta
from typing import Optional
from passlib.context import CryptContext
import jwt
from sqlalchemy.orm import Session
from app.models.user import User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = "your-secret-key-change-in-production"  # 从环境变量获取
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours


class AuthService:
    def __init__(self, db: Session):
        self.db = db

    def hash_password(self, password: str) -> str:
        return pwd_context.hash(password)

    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    def create_access_token(self, user_id: str, username: str, role: str) -> str:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        payload = {
            "sub": user_id,
            "username": username,
            "role": role,
            "exp": expire
        }
        return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

    def decode_token(self, token: str) -> Optional[dict]:
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            return payload
        except jwt.ExpiredSignatureError:
            return None
        except jwt.InvalidTokenError:
            return None

    def authenticate_user(self, username: str, password: str) -> Optional[User]:
        user = self.db.query(User).filter(
            User.username == username,
            User.is_active == True
        ).first()
        if not user:
            return None
        if not user.password_hash:
            return None
        if not self.verify_password(password, user.password_hash):
            return None
        return user
```

- [ ] **Step 2: 修改 user_service.py 添加密码更新方法**

```python
# 在 UserService 类中添加

def create_user_with_password(self, user_data: UserCreate, password: str) -> User:
    """创建用户并设置密码"""
    auth_service = AuthService(self.db)
    user = User(
        username=user_data.username,
        role=user_data.role,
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
```

- [ ] **Step 3: 提交**

```bash
git add pcap-storage/app/services/auth_service.py pcap-storage/app/services/user_service.py
git commit -m "feat: add auth service for password hashing and JWT"
```

---

### Task 5: 创建认证 API 路由

**Files:**
- Create: `pcap-storage/app/api/v1/auth.py`
- Modify: `pcap-storage/app/main.py`

- [ ] **Step 1: 创建 auth 路由**

```python
from typing import List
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
```

- [ ] **Step 2: 修改 main.py 注册 auth 路由**

```python
from app.api.v1 import packets, tags, users, stats, auth  # 添加 auth

# 在 include_router 部分添加
app.include_router(auth.router, prefix=settings.api_v1_prefix)
```

- [ ] **Step 3: 提交**

```bash
git add pcap-storage/app/api/v1/auth.py pcap-storage/app/main.py
git commit -m "feat: add auth endpoints /login and /register"
```

---

### Task 6: 修改认证依赖

**Files:**
- Modify: `pcap-storage/app/api/deps.py`

- [ ] **Step 1: 重写 deps.py 使用 JWT**

```python
from typing import Annotated, Optional
from fastapi import Header, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.services.auth_service import AuthService
from app.utils.permissions import Role, get_role_from_string

db_dependency = Annotated[Session, Depends(get_db)]

security = HTTPBearer()


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security)],
    db: db_dependency
) -> User:
    token = credentials.credentials
    auth_service = AuthService(db)
    payload = auth_service.decode_token(token)

    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token"
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload"
        )

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive"
        )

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

- [ ] **Step 2: 提交**

```bash
git add pcap-storage/app/api/deps.py
git commit -m "feat: switch from API key to JWT Bearer auth"
```

---

### Task 7: 数据库迁移

**Files:**
- Create: `pcap-storage/alembic/versions/002_add_password_hash.py`

- [ ] **Step 1: 创建迁移文件**

```python
"""add password hash to users

Revision ID: 002
Revises: 001
Create Date: 2026-03-05
"""
from alembic import op
import sqlalchemy as sa

revision = '002'
down_revision = '001'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('users', sa.Column('password_hash', sa.String(255), nullable=True))
    # 将现有用户的 api_key 设为 required
    op.alter_column('users', 'api_key', nullable=False)


def downgrade():
    op.drop_column('users', 'password_hash')
    op.alter_column('users', 'api_key', nullable=True)
```

- [ ] **Step 2: 提交**

```bash
git add pcap-storage/alembic/versions/002_add_password_hash.py
git commit -m "feat: add database migration for password_hash"
```

---

## 第二部分：前端实现

### Task 8: 初始化前端项目

**Files:**
- Create: `pcap-storage/frontend/` (所有新文件)

- [ ] **Step 1: 创建 Vite 项目**

Run: `cd pcap-storage && npm create vite@latest frontend -- --template react-ts`
Expected: Scaffolding completed

- [ ] **Step 2: 安装依赖**

Run: `cd pcap-storage/frontend && npm install`
Expected: Dependencies installed

- [ ] **Step 3: 安装项目依赖**

Run: `npm install react-router-dom @tanstack/react-query axios react-hook-form @hookform/resolvers zod sonner lucide-react clsx tailwind-merge class-variance-authority`
Expected: Dependencies installed

- [ ] **Step 4: 提交**

```bash
git add -A
git commit -m "feat: initialize Vite React TypeScript project"
```

---

### Task 9: 配置 Tailwind CSS

**Files:**
- Create: `frontend/tailwind.config.js`
- Create: `frontend/postcss.config.js`
- Modify: `frontend/index.css`

- [ ] **Step 1: 安装 Tailwind**

Run: `cd pcap-storage/frontend && npm install -D tailwindcss postcss autoprefixer && npx tailwindcss init -p`

- [ ] **Step 2: 配置 tailwind.config.js**

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 3: 配置 index.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 222.2 84% 4.9%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 221.2 83.2% 53.3%;
    --radius: 0.5rem;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

- [ ] **Step 4: 提交**

```bash
git add frontend/tailwind.config.js frontend/postcss.config.js frontend/index.css
git commit -m "feat: configure Tailwind CSS"
```

---

### Task 10: 设置 shadcn/ui

**Files:**
- Create: `frontend/src/lib/utils.ts`
- Create: `frontend/components.json`

- [ ] **Step 1: 初始化 shadcn/ui**

Run: `npx shadcn-ui@latest init`
Expected: Select default options

- [ ] **Step 2: 安装基础组件**

Run: `npx shadcn-ui@latest add button input label card table dialog toast sonner`
Expected: Components installed in src/components/ui/

- [ ] **Step 3: 提交**

```bash
git add -A
git commit -m "feat: set up shadcn/ui components"
```

---

### Task 11: 创建 API 客户端

**Files:**
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/types/index.ts`
- Create: `frontend/src/api/auth.ts`
- Create: `frontend/src/api/packets.ts`
- Create: `frontend/src/api/tags.ts`
- Create: `frontend/src/api/users.ts`
- Create: `frontend/src/api/stats.ts`

- [ ] **Step 1: 创建 API client**

```typescript
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
```

- [ ] **Step 2: 创建 types**

```typescript
export type UserRole = 'admin' | 'power_user' | 'user' | 'readonly';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  created_at: string;
  is_active: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Packet {
  id: string;
  filename: string;
  filepath: string;
  file_size: number;
  checksum: string;
  description?: string;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface Tag {
  id: string;
  name: string;
  created_at: string;
}

export interface Stats {
  total_packets: number;
  total_size_bytes: number;
  total_users: number;
  total_tags: number;
  packets_by_user: Array<{
    user_id: string;
    username: string;
    count: number;
    total_size: number;
  }>;
  top_tags: Array<{
    tag_id: string;
    name: string;
    usage_count: number;
  }>;
}
```

- [ ] **Step 3: 创建 auth API**

```typescript
import { api } from './client';
import { LoginRequest, TokenResponse } from '../types';

export const authApi = {
  login: async (data: LoginRequest): Promise<TokenResponse> => {
    const response = await api.post<TokenResponse>('/auth/login', data);
    return response.data;
  },
};
```

- [ ] **Step 4: 提交**

```bash
git add frontend/src/api/client.ts frontend/src/types/index.ts frontend/src/api/auth.ts
git commit -m "feat: create API client and types"
```

---

### Task 12: 创建认证 Hook 和 Context

**Files:**
- Create: `frontend/src/hooks/useAuth.tsx`
- Create: `frontend/src/lib/permissions.ts`

- [ ] **Step 1: 创建 permissions 工具**

```typescript
import { UserRole } from '../types';

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ['upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
          'tag_packet', 'delete_packet', 'create_tag', 'delete_tag',
          'manage_users', 'view_stats'],
  power_user: ['upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
               'tag_packet', 'delete_packet', 'create_tag'],
  user: ['upload_packet', 'download_packet', 'list_packets', 'view_packet_detail', 'tag_packet'],
  readonly: ['download_packet', 'list_packets', 'view_packet_detail'],
};

export function hasPermission(role: UserRole, action: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(action) ?? false;
}
```

- [ ] **Step 2: 创建 useAuth hook**

```typescript
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
```

- [ ] **Step 3: 提交**

```bash
git add frontend/src/hooks/useAuth.tsx frontend/src/lib/permissions.ts
git commit -m "feat: create auth context and permissions"
```

---

### Task 13: 创建布局组件

**Files:**
- Create: `frontend/src/components/Layout/Sidebar.tsx`
- Create: `frontend/src/components/Layout/Header.tsx`
- Create: `frontend/src/components/Layout/AppLayout.tsx`

- [ ] **Step 1: 创建 Sidebar**

```typescript
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { LayoutGrid, Tags, Users, BarChart3, Upload, FileSearch } from 'lucide-react';

const navigation = [
  { name: '数据包', href: '/packets', icon: FileSearch, permission: 'list_packets' },
  { name: '上传', href: '/packets/upload', icon: Upload, permission: 'upload_packet' },
  { name: '标签', href: '/tags', icon: Tags, permission: 'create_tag' },
  { name: '用户', href: '/users', icon: Users, permission: 'manage_users' },
  { name: '统计', href: '/stats', icon: BarChart3, permission: 'view_stats' },
];

export function Sidebar() {
  const location = useLocation();
  const { user } = useAuth();

  return (
    <div className="flex flex-col w-64 bg-gray-900 text-white">
      <div className="p-4 text-xl font-bold">PCAP Storage</div>
      <nav className="flex-1 px-2 py-4 space-y-1">
        {navigation.map((item) => {
          if (user && !hasPermission(user.role, item.permission)) return null;
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                'flex items-center px-4 py-2 text-sm rounded-lg',
                isActive ? 'bg-blue-600' : 'hover:bg-gray-800'
              )}
            >
              <item.icon className="w-5 h-5 mr-3" />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
```

- [ ] **Step 2: 创建 Header**

```typescript
import { useAuth } from '@/hooks/useAuth';
import { LogOut } from 'lucide-react';

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="flex items-center justify-between h-16 px-6 bg-white border-b">
      <div className="text-sm text-gray-500">
        {user?.username} ({user?.role})
      </div>
      <button
        onClick={logout}
        className="flex items-center px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
      >
        <LogOut className="w-4 h-4 mr-2" />
        登出
      </button>
    </header>
  );
}
```

- [ ] **Step 3: 创建 AppLayout**

```typescript
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export function AppLayout() {
  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex flex-col flex-1">
        <Header />
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 提交**

```bash
git add frontend/src/components/Layout/Sidebar.tsx frontend/src/components/Layout/Header.tsx frontend/src/components/Layout/AppLayout.tsx
git commit -m "feat: create layout components"
```

---

### Task 14: 创建登录页面

**Files:**
- Create: `frontend/src/features/auth/LoginPage.tsx`

- [ ] **Step 1: 创建 LoginPage**

```typescript
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/api/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await authApi.login({ username, password });
      login(response.access_token, response.user);
      navigate('/packets');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: '登录失败',
        description: error.response?.data?.detail || '用户名或密码错误',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl text-center">PCAP Storage</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">用户名</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">密码</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? '登录中...' : '登录'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add frontend/src/features/auth/LoginPage.tsx
git commit -m "feat: create login page"
```

---

### Task 15: 创建数据包页面

**Files:**
- Create: `frontend/src/features/packets/PacketListPage.tsx`
- Create: `frontend/src/features/packets/PacketDetailPage.tsx`
- Create: `frontend/src/features/packets/UploadPage.tsx`

- [ ] **Step 1: 创建 PacketListPage**

```typescript
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Packet } from '@/types';

export function PacketListPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['packets', page, search],
    queryFn: async () => {
      const response = await api.get('/packets', {
        params: { page, page_size: 20, search }
      });
      return response.data;
    },
  });

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">数据包列表</h1>
      </div>

      <div className="flex gap-4">
        <Input
          placeholder="搜索文件名..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
      </div>

      <div className="bg-white rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>文件名</TableHead>
              <TableHead>大小</TableHead>
              <TableHead>上传者</TableHead>
              <TableHead>时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center">加载中...</TableCell>
              </TableRow>
            ) : data?.items?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center">暂无数据</TableCell>
              </TableRow>
            ) : (
              data?.items?.map((packet: Packet) => (
                <TableRow key={packet.id}>
                  <TableCell>{packet.filename}</TableCell>
                  <TableCell>{formatSize(packet.file_size)}</TableCell>
                  <TableCell>{packet.uploaded_by}</TableCell>
                  <TableCell>{new Date(packet.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Link to={`/packets/${packet.id}`}>
                      <Button variant="ghost" size="sm">详情</Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 创建 PacketDetailPage**

```typescript
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PacketDetailPage() {
  const { id } = useParams();

  const { data: packet, isLoading } = useQuery({
    queryKey: ['packet', id],
    queryFn: async () => {
      const response = await api.get(`/packets/${id}`);
      return response.data;
    },
    enabled: !!id,
  });

  if (isLoading) return <div>加载中...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{packet?.filename}</h1>
        <Button asChild>
          <a href={`${import.meta.env.VITE_API_URL}/api/v1/packets/${id}/download`} download>
            下载
          </a>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>文件信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p><span className="font-medium">大小:</span> {packet?.file_size} bytes</p>
            <p><span className="font-medium">校验和:</span> {packet?.checksum}</p>
            <p><span className="font-medium">上传者:</span> {packet?.uploaded_by}</p>
            <p><span className="font-medium">时间:</span> {new Date(packet?.created_at).toLocaleString()}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>描述</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">{packet?.description || '无描述'}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: 创建 UploadPage**

```typescript
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';

export function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const navigate = useNavigate();
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await api.post('/packets/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    },
    onSuccess: () => {
      toast({ title: '上传成功' });
      navigate('/packets');
    },
    onError: () => {
      toast({ variant: 'destructive', title: '上传失败' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('description', description);
    uploadMutation.mutate(formData);
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">上传数据包</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label>选择文件</Label>
          <Input
            type="file"
            accept=".pcap,.pcapng,.cap"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="space-y-2">
          <Label>描述</Label>
          <textarea
            className="w-full min-h-[100px] p-2 border rounded-md"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!file || uploadMutation.isPending}>
          {uploadMutation.isPending ? '上传中...' : '上传'}
        </Button>
      </form>
    </div>
  );
}
```

- [ ] **Step 4: 提交**

```bash
git add frontend/src/features/packets/PacketListPage.tsx frontend/src/features/packets/PacketDetailPage.tsx frontend/src/features/packets/UploadPage.tsx
git commit -m "feat: create packet pages"
```

---

### Task 16: 创建标签和用户管理页面

**Files:**
- Create: `frontend/src/features/tags/TagManagementPage.tsx`
- Create: `frontend/src/features/users/UserManagementPage.tsx`
- Create: `frontend/src/features/stats/StatsPage.tsx`

- [ ] **Step 1: 创建 TagManagementPage**

```typescript
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';

export function TagManagementPage() {
  const [newTagName, setNewTagName] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: tags } = useQuery({
    queryKey: ['tags'],
    queryFn: async () => {
      const response = await api.get('/tags');
      return response.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      await api.post('/tags', { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      setNewTagName('');
      toast({ title: '标签创建成功' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/tags/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      toast({ title: '标签删除成功' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">标签管理</h1>
        <Dialog>
          <DialogTrigger asChild>
            <Button>新建标签</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新建标签</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate(newTagName);
              }}
              className="space-y-4"
            >
              <Input
                placeholder="标签名称"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
              />
              <Button type="submit" disabled={createMutation.isPending}>
                创建
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>创建时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tags?.map((tag: any) => (
              <TableRow key={tag.id}>
                <TableCell>{tag.name}</TableCell>
                <TableCell>{new Date(tag.created_at).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteMutation.mutate(tag.id)}
                  >
                    删除
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 创建 UserManagementPage**

```typescript
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';

const ROLES = ['admin', 'power_user', 'user', 'readonly'];

export function UserManagementPage() {
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'user' });
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof newUser) => {
      await api.post('/users', { ...data, password: data.password });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setNewUser({ username: '', password: '', role: 'user' });
      toast({ title: '用户创建成功' });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) => {
      await api.put(`/users/${id}/role`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: '角色更新成功' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">用户管理</h1>
        <Dialog>
          <DialogTrigger asChild>
            <Button>新建用户</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新建用户</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate(newUser);
              }}
              className="space-y-4"
            >
              <Input
                placeholder="用户名"
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              />
              <Input
                type="password"
                placeholder="密码"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              />
              <Select
                value={newUser.role}
                onValueChange={(value) => setNewUser({ ...newUser, role: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={createMutation.isPending}>
                创建
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>用户名</TableHead>
              <TableHead>角色</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>创建时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users?.map((user: any) => (
              <TableRow key={user.id}>
                <TableCell>{user.username}</TableCell>
                <TableCell>
                  <Select
                    value={user.role}
                    onValueChange={(value) =>
                      updateRoleMutation.mutate({ id: user.id, role: value })
                    }
                  >
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>{user.is_active ? '启用' : '禁用'}</TableCell>
                <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                <TableCell>-</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: 创建 StatsPage**

```typescript
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function StatsPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const response = await api.get('/stats');
      return response.data;
    },
  });

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  };

  if (isLoading) return <div>加载中...</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">数据统计</h1>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">数据包总数</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total_packets || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">总大小</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatSize(stats?.total_size_bytes || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">用户总数</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total_users || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">标签总数</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total_tags || 0}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 提交**

```bash
git add frontend/src/features/tags/TagManagementPage.tsx frontend/src/features/users/UserManagementPage.tsx frontend/src/features/stats/StatsPage.tsx
git commit -m "feat: create management pages"
```

---

### Task 17: 创建 App 路由

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/main.tsx`

- [ ] **Step 1: 更新 App.tsx**

```typescript
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/Layout/AppLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { PacketListPage } from '@/features/packets/PacketListPage';
import { PacketDetailPage } from '@/features/packets/PacketDetailPage';
import { UploadPage } from '@/features/packets/UploadPage';
import { TagManagementPage } from '@/features/tags/TagManagementPage';
import { UserManagementPage } from '@/features/users/UserManagementPage';
import { StatsPage } from '@/features/stats/StatsPage';
import { Toaster } from '@/components/ui/sonner';

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/packets" />} />
        <Route path="packets" element={<PacketListPage />} />
        <Route path="packets/:id" element={<PacketDetailPage />} />
        <Route path="packets/upload" element={<UploadPage />} />
        <Route path="tags" element={<TagManagementPage />} />
        <Route path="users" element={<UserManagementPage />} />
        <Route path="stats" element={<StatsPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
          <Toaster />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
```

- [ ] **Step 2: 更新 main.tsx**

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 3: 创建 env 文件**

```env
VITE_API_URL=http://localhost:8000
```

- [ ] **Step 4: 提交**

```bash
git add frontend/src/App.tsx frontend/src/main.tsx frontend/.env.example
git commit -m "feat: set up routing and main app structure"
```

---

## 执行方式

**Plan complete. Two execution options:**

1. **Subagent-Driven (recommended)** - 调度独立子 agent 执行每个任务，任务间审查
2. **Inline Execution** - 在当前 session 中批量执行任务，带审查点

**请选择执行方式？**
