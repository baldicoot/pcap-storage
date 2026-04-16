# PCAP Storage System

PCAP 数据包存储与管理系统 - 基于 FastAPI 后端和 React + Vite + TypeScript 前端，用于存储、管理和分析网络数据包捕获（PCAP）文件。

## 系统架构

```
pcap-storage/
├── app/                    # FastAPI 后端
│   ├── api/v1/            # API 路由（认证、数据包、标签、用户、统计）
│   ├── models/             # SQLAlchemy 模型
│   ├── schemas/            # Pydantic 请求/响应 schema
│   ├── services/           # 业务逻辑层
│   ├── utils/              # 工具函数（权限等）
│   └── main.py             # FastAPI 应用入口
├── frontend/               # React + Vite + TypeScript 前端
│   └── src/
│       ├── api/            # Axios API 客户端
│       ├── components/     # 共享 UI 组件
│       ├── features/       # 功能页面
│       └── hooks/          # 自定义 React Hooks
├── alembic/                # 数据库迁移
├── scripts/                # 开发部署脚本
├── deploy/                 # 生产部署配置
│   ├── systemd/            # systemd 服务单元文件
│   └── nginx/              # Nginx 反向代理配置
├── Dockerfile              # Docker 镜像构建
├── docker-compose.yml      # Docker Compose 编排
└── DEPLOY.md               # 详细部署文档
```

## 技术栈

- **后端**: FastAPI, SQLAlchemy, Alembic, PostgreSQL, Pydantic, bcrypt/passlib
- **前端**: React 18, React Router 6, TanStack Query, Axios, TailwindCSS, Lucide icons
- **测试**: pytest + PostgreSQL (test_pcap_storage)

## 快速开始

### 环境要求

- Python 3.12+
- PostgreSQL 14+
- Node.js 18+

### Docker 部署（推荐新手使用）

```bash
# 1. 配置环境变量
cp .env.docker.example .env
# 编辑 .env，设置 SECRET_KEY 和 POSTGRES_PASSWORD

# 2. 启动
docker compose up -d

# 3. 访问
# http://localhost:8000
# 默认账号: admin / admin（首次登录后请立即修改密码）
```

### 手动安装与启动

```bash
# 1. 安装后端依赖
pip install -r requirements.txt

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 配置数据库连接和 SECRET_KEY

# 3. 初始化数据库
alembic upgrade head
python scripts/init_db.py  # 创建默认 admin 用户

# 4. 启动后端服务
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 5. 安装前端依赖（新开终端）
cd frontend
npm install

# 6. 启动前端开发服务器
npm run dev -- --host 0.0.0.0
```

访问 http://localhost:3000，默认管理员账户: `admin` / `admin`

> **生产部署**: 详见 [DEPLOY.md](DEPLOY.md)，包含 Docker 部署、Nginx 配置、Systemd 进程管理等完整指南。

## 核心功能

### 数据管理
- **数据列表**: 搜索、筛选、排序、批量下载
- **数据上传**: 支持 .pcap/.pcapng/.cap 格式，可配置可见性和标签
- **标签管理**: 流式卡片布局，支持搜索、排序、权限控制删除
- **可见性配置**: 控制数据包对不同角色的可见性

### 用户与权限
- **角色层级**: admin > power_user > user > readonly
- **权限规则**:
  - 自己创建的资源可直接删除
  - 非自己创建的资源，删除者角色级别必须 **严格大于** 创建者（禁止同级互删）
  - readonly 用户仅可查看、下载

### API 认证
- JWT Bearer Token 认证
- Token 存储在 `localStorage`，axios 拦截器自动添加
- 文件下载使用 `packetsApi.download()` 确保携带认证头

## 开发指南

### 后端开发

```bash
# 数据库迁移
alembic upgrade head          # 升级到最新版本
alembic current               # 查看当前版本
alembic history               # 查看迁移历史
alembic revision --autogenerate -m "描述"  # 创建新迁移

# 运行测试
pytest tests/ -v

# 代码检查
ruff check
mypy
```

### 前端开发

```bash
cd frontend

# 开发服务器（自动代理 /api 到 localhost:8000）
npm run dev -- --host 0.0.0.0

# 构建与预览
npm run build
npm run preview

# 类型检查
cd .. && npx tsc --noEmit
```

### 便捷脚本

```bash
bash scripts/setup_backend.sh   # 安装后端依赖并初始化数据库
bash scripts/setup_frontend.sh  # 安装前端依赖
bash scripts/dev.sh             # 同时启动前后端开发服务器
bash scripts/deploy.sh          # 生产部署
```

## 前端页面说明

- **数据统计**: 仪表盘，展示数据包统计、协议分布、热门标签、用户贡献、操作日志
- **数据列表**: 数据包列表，支持搜索、筛选、排序、批量下载、标签管理
- **标签列表**: 流式卡片布局，显示创建者信息，支持搜索、排序和删除
- **数据上传**: 上传数据包，标签选择使用下拉框（支持搜索、多选、折叠显示）
- **用户管理**: 用户管理，角色管理、启用/禁用

## 数据库模型

- **User**: username, password_hash, role, is_active, last_login
- **Packet**: filename, original_filename, protocol, size, uploaded_by, tags
- **PacketVisibility**: packet_id, hidden_from_roles
- **Tag**: name, created_by, created_at
- **OperationLog**: user_id, action, resource_type, resource_id, ip_address

## 已知问题与解决方案

### bcrypt 版本兼容性
- **问题**: bcrypt 4.1+ 移除了 `__about__` 属性，导致 passlib 1.7.4 报错 `module 'bcrypt' has no attribute '__about__'`
- **解决**: requirements.txt 中锁定 `bcrypt==4.0.1`

### 文件下载认证
- **问题**: `window.open` 下载不会携带 JWT Token
- **解决**: 使用 `packetsApi.download()` 方法，通过 axios 获取 blob

## 项目文档

- [DEPLOY.md](DEPLOY.md) - 详细部署指南（Docker / 手动 / Nginx / Systemd）
- [CLAUDE.md](CLAUDE.md) - Claude Code 工作指南
- 后端 API 文档: http://localhost:8000/docs (Swagger UI)

## 许可证

MIT
