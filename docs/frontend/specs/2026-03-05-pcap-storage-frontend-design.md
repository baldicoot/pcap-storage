# PCAP 存储系统前端设计文档

## 概述

基于 React + Vite + TypeScript 构建 PCAP 存储系统的前端应用，使用 shadcn/ui + Tailwind CSS 作为 UI 组件库，通过 React Query 实现数据获取和缓存。

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | React 18 + Vite + TypeScript |
| UI 组件 | shadcn/ui + Tailwind CSS |
| 路由 | React Router v6 |
| 数据层 | React Query (TANStack Query) |
| HTTP 客户端 | Axios |
| 图标 | Lucide React |
| 表单 | React Hook Form + Zod |
| 通知 | Sonner (Toast) |

## 认证方案

### 登录流程

```
用户输入用户名 + 密码
        │
        ▼
  POST /api/v1/auth/login
        │
        ▼
  后端验证，返回 JWT Token + 用户信息
        │
        ▼
  前端存储 Token 到 localStorage
        │
        ▼
  后续请求携带 Authorization: Bearer <token>
        │
        ▼
  跳转到首页
```

### localStorage 结构

```typescript
{
  token: string,           // JWT Token
  user: {                 // 用户信息
    id: string,
    username: string,
    role: 'admin' | 'power_user' | 'user' | 'readonly'
  }
}
```

### 后端 API 需求

- `POST /api/v1/auth/login` — 用户名密码登录，返回 Token
- `GET /api/v1/auth/me` — 获取当前用户信息

## 项目结构

```
src/
├── api/                    # API 调用层
│   ├── client.ts          # Axios 实例配置
│   ├── auth.ts            # 认证相关 API
│   ├── packets.ts         # 数据包 API
│   ├── tags.ts            # 标签 API
│   ├── users.ts           # 用户 API
│   └── stats.ts           # 统计 API
│
├── components/            # 通用 UI 组件
│   ├── ui/               # shadcn/ui 组件
│   ├── Layout/           # 布局组件
│   │   ├── Sidebar.tsx   # 侧边栏
│   │   ├── Header.tsx    # 顶部栏
│   │   └── AppLayout.tsx # 主布局
│   └── DataTable.tsx     # 通用数据表格
│
├── features/              # 按功能模块组织
│   ├── auth/             # 登录模块
│   │   ├── LoginPage.tsx
│   │   └── useAuth.ts
│   ├── packets/          # 数据包模块
│   │   ├── PacketListPage.tsx
│   │   ├── PacketDetailPage.tsx
│   │   ├── UploadPage.tsx
│   │   └── hooks/
│   ├── tags/             # 标签模块
│   │   ├── TagManagementPage.tsx
│   │   └── hooks/
│   ├── users/            # 用户管理模块
│   │   ├── UserManagementPage.tsx
│   │   └── hooks/
│   └── stats/            # 统计模块
│       ├── StatsPage.tsx
│       └── hooks/
│
├── hooks/                # 自定义 hooks
│   ├── useAuth.ts        # 认证状态
│   └── usePermission.ts  # 权限检查
│
├── lib/                  # 工具函数
│   ├── utils.ts          # 通用工具
│   └── permissions.ts    # 权限常量
│
├── types/                # TypeScript 类型定义
│   └── index.ts
│
├── App.tsx               # 根组件
├── main.tsx             # 入口文件
└── index.css            # 全局样式
```

## 页面结构

| 页面 | 路由 | 权限 | 功能 |
|------|------|------|------|
| 登录页 | `/login` | 公开 | 用户名密码登录 |
| 数据包列表 | `/packets` | readonly+ | 列表查询、标签筛选、分页 |
| 数据包详情 | `/packets/:id` | readonly+ | 详情查看、下载、标签管理 |
| 上传数据包 | `/packets/upload` | user+ | 文件上传 |
| 标签管理 | `/tags` | power_user+ | 标签 CRUD |
| 用户管理 | `/users` | admin | 用户 CRUD、角色修改 |
| 统计面板 | `/stats` | admin | 数据统计仪表板 |

## 布局设计

### Desktop (≥1024px)
- 侧边栏展开（宽度 256px）
- 主内容区自适应

### Tablet (768-1023px)
- 侧边栏可折叠（hover 展开）

### Mobile (<768px)
- 底部 Tab 导航
- 侧边栏隐藏（汉堡菜单触发）

## 权限矩阵

| 操作 | Admin | Power User | User | Readonly |
|------|-------|------------|------|----------|
| 上传数据包 | ✓ | ✓ | ✓ | ✗ |
| 下载数据包 | ✓ | ✓ | ✓ | ✓ |
| 查看数据包列表 | ✓ | ✓ | ✓ | ✓ |
| 查看数据包详情 | ✓ | ✓ | ✓ | ✓ |
| 给数据包打标签 | ✓ | ✓ | ✓ | ✗ |
| 删除数据包 | ✓ | ✓ | ✗ | ✗ |
| 创建标签 | ✓ | ✓ | ✗ | ✗ |
| 删除标签 | ✓ | ✗ | ✗ | ✗ |
| 管理用户 | ✓ | ✗ | ✗ | ✗ |
| 查看统计 | ✓ | ✗ | ✗ | ✗ |

## 错误处理

### HTTP 错误响应

| 状态码 | 处理方式 |
|--------|----------|
| 401 Unauthorized | 清除 Token，跳转登录页，显示"登录已过期" |
| 403 Forbidden | 显示"权限不足"提示 |
| 404 Not Found | 显示"资源不存在" |
| 429 Rate Limited | 显示"请求过于频繁，请稍后重试" |
| 500 Server Error | 显示"服务器错误，请联系管理员" |
| 网络错误 | 显示"网络连接失败" |

### 加载状态

| 场景 | 处理方式 |
|------|----------|
| 页面加载 | 骨架屏 (Skeleton) |
| 数据提交 | 按钮显示 loading + 禁用 |
| 列表加载 | 表格显示骨架行 |
| 文件上传 | 进度条 + 百分比 |

### Toast 通知

使用 Sonner：
- 成功: 绿色，操作成功
- 错误: 红色，操作失败
- 警告: 黄色，警告信息

## 后端修改需求

### 1. 用户表修改

新增字段：
- `password_hash` — 密码哈希（使用 bcrypt 或类似）

### 2. 新增认证接口

```
POST /api/v1/auth/login
Request: { username: string, password: string }
Response: { access_token: string, token_type: "bearer", user: User }

GET /api/v1/auth/me
Headers: Authorization: Bearer <token>
Response: User
```

### 3. 现有 API Header 调整

所有需要认证的 API，从 `X-API-Key` Header 改为 `Authorization: Bearer <token>` Header。

## 环境变量

```env
VITE_API_URL=http://localhost:8000
```

## 依赖包

```json
{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.x",
    "@tanstack/react-query": "^5.x",
    "axios": "^1.x",
    "react-hook-form": "^7.x",
    "@hookform/resolvers": "^3.x",
    "zod": "^3.x",
    "sonner": "^1.x",
    "lucide-react": "^0.x",
    "clsx": "^2.x",
    "tailwind-merge": "^2.x",
    "class-variance-authority": "^0.7.x"
  },
  "devDependencies": {
    "@types/react": "^18.x",
    "@types/react-dom": "^18.x",
    "@vitejs/plugin-react": "^4.x",
    "typescript": "^5.x",
    "vite": "^5.x",
    "tailwindcss": "^3.x",
    "autoprefixer": "^10.x",
    "postcss": "^8.x"
  }
}
```
