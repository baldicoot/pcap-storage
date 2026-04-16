# CLAUDE.md

本文件为 Claude Code (claude.ai/code) 在此代码仓库中工作时提供指导。

## 项目概述

PCAP 存储系统 - 基于 FastAPI 后端和 React 前端，用于存储和管理网络数据包捕获（PCAP）文件。

## 项目架构

```
pcap-storage/
├── app/                    # FastAPI 后端
│   ├── api/v1/            # API 路由（认证、数据包、标签、用户、统计）
│   ├── models/             # SQLAlchemy 模型（User、Packet、Tag、OperationLog）
│   ├── schemas/            # Pydantic 请求/响应 schema
│   ├── services/           # 业务逻辑层（AuthService、UserService 等）
│   ├── utils/              # 工具函数（权限等）
│   ├── main.py             # FastAPI 应用入口
│   ├── config.py           # 使用 pydantic-settings 的配置
│   └── database.py         # SQLAlchemy 引擎/会话
├── frontend/               # React + Vite + TypeScript 前端
│   ├── src/
│   │   ├── api/            # Axios API 客户端（带拦截器）
│   │   ├── components/     # 共享 UI 组件
│   │   ├── features/       # 功能页面（认证、数据包、标签、用户、统计）
│   │   ├── hooks/          # 自定义 React Hooks（useAuth）
│   │   └── types/          # TypeScript 类型定义
│   └── vite.config.ts      # Vite 配置（/api 代理到后端）
├── alembic/                # 数据库迁移
├── scripts/                # 开发部署脚本
├── deploy/                 # 生产部署配置（systemd、nginx）
├── tests/                  # 后端测试
├── Dockerfile              # Docker 镜像构建
├── docker-compose.yml      # Docker Compose 编排
└── DEPLOY.md               # 详细部署文档
```

### 架构决策
- 重大决策需记录在ARCHITECTURE.md中，说明背景与权衡
- 在多个方案中做选择时，需说明所选方案与替代方案的理由
- 架构决策在实现前需经过设计评审

## 开发命令

### 后端
```bash
# 安装依赖
pip install -r requirements.txt

# 启动开发服务器（热重载）
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 运行数据库迁移
alembic upgrade head
alembic current                    # 查看当前迁移版本
alembic history                   # 查看迁移历史

# 运行测试
pytest tests/ -v
```

### 前端
```bash
cd frontend
npm install

# 启动开发服务器（/api 请求代理到 localhost:8000）
npm run dev -- --host 0.0.0.0

# 生产环境构建
npm run build

# 预览生产构建
npm run preview
```

### 便捷脚本
```bash
# 安装前后端依赖并初始化数据库
bash scripts/setup_backend.sh
bash scripts/setup_frontend.sh

# 启动开发服务器（同时运行前后端）
bash scripts/dev.sh

# 生产部署
bash scripts/deploy.sh
```

## 后端 API 结构

- Base URL: `/api/v1`
- 认证: `POST /api/v1/auth/login`, `POST /api/v1/auth/register`
- 数据包: `/api/v1/packets` 增删改查，上传 `POST /api/v1/packets/upload`（支持同时指定标签 `tags` 和可见性 `hidden_from_roles`）
- 标签: `/api/v1/tags` 增删改查
- 用户: `/api/v1/users` 增删改查
- 统计: `/api/v1/stats`
- 健康检查: `GET /health`

### 认证方式
JWT Bearer Token 认证。Token 放在 `Authorization: Bearer <token>` 请求头中。
- 后端依赖：`CurrentUser`（来自 `app.api.deps`）
- 前端：Token 存储在 `localStorage.getItem('token')`，由 axios 拦截器自动添加
- 测试：使用 `jwt.encode` 生成 Bearer Token 进行接口认证

### 基于角色的访问控制
角色定义在 `app/utils/permissions.py`：`Role.ADMIN`、`Role.POWER_USER`、`Role.USER`、`Role.READONLY`
- 使用 `check_permission()` 进行端点权限检查
- **数据包删除/标签删除**：采用统一的角色层级规则
  - 自己创建/上传的资源可直接删除
  - 非自己创建/上传的资源，删除者角色级别必须 **严格大于** 创建者角色级别（禁止同级互删）
- 当前各角色可操作范围：
  - `admin`：全部操作（包括管理用户）
  - `power_user`：上传、下载、管理标签、删除数据包/标签（不可删 admin 资源）、查看统计
  - `user`：上传、下载、打标签、**创建/删除标签**、删除自己上传的数据包、查看统计
  - `readonly`：仅查看、下载

## 数据库

- 默认：PostgreSQL，通过 Unix socket `/var/run/postgresql` 连接
- 迁移由 Alembic 管理
- 模型使用 SQLAlchemy ORM 和 PostgreSQL UUID 类型

### 核心模型
- **User**: username, password_hash, api_key, role, is_active
- **Packet**: filename, original_filename, protocol, size, uploaded_by, tags
- **PacketVisibility**: packet_id, hidden_from_roles
- **Tag**: name, created_by, created_at
- **OperationLog**: user_id, username, action, resource_type, resource_id, resource_name, details, ip_address, created_at

## 前端 API 客户端

- Axios 实例位于 `src/api/client.ts`
- Base URL: `${VITE_API_URL}/api/v1`（开发环境使用相对路径代理）
- 开发服务器将 `/api` 请求代理到 `http://localhost:8000`
- **文件下载**：使用 `packetsApi.download()` 方法，通过 axios 获取 blob 并触发浏览器下载，确保携带 JWT Token

## 前端页面

- **LoginPage**: 分屏登录界面，JWT 认证
- **StatsPage**: 仪表盘，展示数据包统计、协议分布、热门标签、用户贡献、操作日志
- **PacketListPage**: 数据列表，支持搜索、筛选、排序、批量下载、标签管理
- **PacketDetailPage**: 数据详情，展示元数据和标签
- **UploadPage**: 上传数据包并分配标签/可见性，标签选择使用下拉框（支持搜索、多选、折叠显示），管理现有标签，显示最近上传记录
- **TagManagementPage**: 标签列表，流式卡片布局，显示创建者信息，支持搜索、排序和删除（受权限控制）
- **UserManagementPage**: 用户管理，角色管理、启用/禁用

### 侧边栏导航
- 数据统计、数据列表、标签列表、数据上传、用户管理

## CORS 配置

CORS 允许的来源通过环境变量 `CORS_ORIGINS` 配置（逗号分隔），定义在 `app/config.py` 中。
生产环境在 `.env` 中设置，无需修改源代码。

## 主要依赖

- 后端：FastAPI、SQLAlchemy、Alembic、PostgreSQL、Pydantic、slowapi（限流）、bcrypt/passlib（密码哈希）
- 前端：React 18、React Router 6、TanStack Query、Axios、TailwindCSS、Zod、Lucide icons

## 开发规则

### 权限与认证代码规则
- 修改权限、认证或基于角色的访问控制代码后，必须运行集成测试
- 在标记任务完成前，需针对每个角色（管理员、普通用户、只读用户）测试创建、更新、删除操作
- 验证所有权限检查端到端可用，包括边缘情况（如删除自身账号）

### 测试环境
- 后端测试使用 PostgreSQL（`test_pcap_storage` 数据库），由 `tests/conftest.py` 在运行时自动创建
- 不再使用 SQLite（与生产数据库一致，避免 UUID 类型兼容性问题）

### 提交前检查清单
- 在git commit前运行代码检查工具(`npm run lint` or `ruff check`)
- 在git commit前运行类型检查器(`tsc --noEmit` or `mypy`)
- 修改权限/认证代码后，确保所有测试通过
- 代码修改后重启后端服务（检查是否有残留进程）

## 当前日期

2026-04-03

## 最近更新

- 标签管理：流式卡片布局，简化时间显示，悬停显示完整时间戳
- 上传页面：标签选择改为下拉框（支持搜索、折叠显示）
- 侧边栏导航：统一标题（数据统计、数据列表、标签列表、数据上传、用户管理）
- 修复数据包下载认证问题（使用 axios blob 下载替代 window.open）
- 部署改进：添加 Dockerfile/docker-compose、CORS 环境变量配置、生产静态文件服务、systemd/nginx 配置、DEPLOY.md 部署文档
