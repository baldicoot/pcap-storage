# PCAP Storage System

PCAP 数据包存储系统，后端使用 FastAPI 实现。

## 快速开始

### 安装依赖

```bash
pip install -r requirements.txt
```

### 配置环境变量

复制 `.env.example` 为 `.env` 并修改数据库连接等配置。

### 初始化数据库

```bash
alembic upgrade head
```

查看迁移状态：
```bash
alembic current                    # 检查当前迁移版本
alembic history                   # 查看迁移历史
```

### 启动服务

```bash
# 开发模式（热重载）
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 生产模式
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

服务启动后访问 http://localhost:8000

API 文档：http://localhost:8000/docs

### 运行测试

```bash
pytest tests/ -v
```

## 问题排查记录

### admin 用户无法登录 (2026-04-03)

**问题现象：** 使用 admin/admin 登录时浏览器返回 `net::ERR_CONNECTION_REFUSED`

**根本原因：**
1. **bcrypt 版本兼容问题**：`bcrypt 5.0.0` 与 `passlib 1.7.4` 不兼容，导致无法创建用户和密码验证
2. **数据库无 admin 用户**：初始化脚本未创建默认管理员账户
3. **前端 API 配置错误**：`.env` 中 `VITE_API_URL=http://localhost:8000` 导致浏览器直接请求 localhost:8000，当用户从其他机器访问前端时会连接到自己电脑的 localhost，而非服务器

**解决方案：**
1. `requirements.txt` 中锁定 `bcrypt==4.3.0` 以兼容 passlib
2. `init_db.py` 添加 `create_default_admin()` 函数，首次初始化时自动创建 admin 用户
3. `scripts/setup_backend.sh` 在迁移后调用 `init_db.py`
4. `frontend/.env` 中 `VITE_API_URL=` 留空，让请求通过 Vite 代理转发

**涉及文件：**
- `requirements.txt` - 添加 bcrypt 版本约束
- `scripts/init_db.py` - 添加默认管理员创建逻辑
- `scripts/setup_backend.sh` - 调用 init_db.py
- `app/api/v1/auth.py` - 修复 register API 参数问题
- `app/main.py` - CORS 配置添加多个允许的来源 IP
- `frontend/.env` - API URL 改为空（使用代理）
