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
