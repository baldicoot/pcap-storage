# PCAP Storage System

PCAP 数据包存储系统，后端使用 FastAPI 实现。

## 快速开始

1. 安装依赖: `pip install -r requirements.txt`
2. 配置环境变量，复制 `.env.example` 为 `.env` 并修改
3. 初始化数据库: `alembic upgrade head`
4. 启动服务: `uvicorn app.main:app --reload`
