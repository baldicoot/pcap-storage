# PCAP 数据包存储系统设计文档

## 概述

构建一个 PCAP 数据包存储系统，后端使用 FastAPI 实现，支持多用户并发访问和数据包的多标签管理。

## 符号定义

- `user+` = User, Power User, Admin（即普通用户及以上角色）
- `power_user+` = Power User, Admin
- `readonly+` = Readonly, User, Power User, Admin

## 系统架构

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│   客户端    │────▶│   FastAPI 后端   │────▶│ PostgreSQL  │
│  (API调用)  │     │                  │     │  (元数据)   │
└─────────────┘     └──────────────────┘     └─────────────┘
                            │
                            ▼
                    ┌──────────────────┐
                    │  本地文件系统     │
                    │  /data/pcaps/    │
                    │  (PCAP文件)      │
                    └──────────────────┘
```

## 技术栈

- **后端框架**: FastAPI
- **数据库**: PostgreSQL
- **文件存储**: 本地文件系统
- **认证方式**: API Key (Header: X-API-Key)
- **Python 版本**: 3.10+

## 数据库设计

### users 表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| username | VARCHAR(50) | 用户名，唯一 |
| api_key | VARCHAR(64) | API密钥 |
| role | ENUM | admin/power_user/user/readonly |
| created_at | TIMESTAMP | 创建时间 |
| is_active | BOOLEAN | 是否启用 |

### packets 表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| filename | VARCHAR(255) | 原始文件名 |
| filepath | VARCHAR(500) | 文件存储路径 |
| file_size | BIGINT | 文件大小(字节)，最大 10GB |
| checksum | VARCHAR(64) | SHA256 校验和 |
| description | TEXT | 描述 |
| uploaded_by | UUID | 上传用户ID，外键 ON DELETE SET NULL |
| created_at | TIMESTAMP | 上传时间 |
| updated_at | TIMESTAMP | 更新时间 |
| deleted_at | TIMESTAMP | 软删除时间，为 NULL 表示未删除 |

**索引:**
- `idx_packets_uploaded_by` ON `uploaded_by`
- `idx_packets_created_at` ON `created_at`
- `idx_packets_deleted_at` ON `deleted_at`

**约束:**
- `CHECK (file_size > 0 AND file_size <= 10737418240)`

### tags 表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| name | VARCHAR(50) | 标签名，唯一 |
| created_at | TIMESTAMP | 创建时间 |

### packet_tags 表（多对多关系）
| 字段 | 类型 | 说明 |
|------|------|------|
| packet_id | UUID | 数据包ID，外键 ON DELETE CASCADE |
| tag_id | UUID | 标签ID，外键 ON DELETE CASCADE |
| created_at | TIMESTAMP | 关联时间 |

**主键:** `PRIMARY KEY (packet_id, tag_id)`

**索引:**
- `idx_packet_tags_tag_id` ON `tag_id`

## 权限系统

### 角色定义
- **Admin**: 管理员，可管理用户、查看/操作所有数据包
- **Power User**: 高级用户，可上传、下载、标签所有数据包
- **User**: 普通用户，可上传、下载、标签自己的数据包
- **Readonly**: 只读用户，只能查看和下载

### 权限矩阵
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

## API 接口设计

### 认证
所有请求携带 `X-API-Key` Header

### 数据包接口
| 方法 | 路径 | 权限 | 说明 |
|------|------|------|------|
| POST | /api/v1/packets/upload | user+ | 上传PCAP文件 |
| GET | /api/v1/packets | readonly+ | 列表查询（分页、标签筛选） |
| GET | /api/v1/packets/{id} | readonly+ | 获取数据包详情 |
| GET | /api/v1/packets/{id}/download | user+ | 下载PCAP文件 |
| PATCH | /api/v1/packets/{id} | user+ | 更新数据包描述 |
| DELETE | /api/v1/packets/{id} | power_user+ | 删除数据包（软删除） |
| POST | /api/v1/packets/{id}/tags | user+ | 添加标签 |
| DELETE | /api/v1/packets/{id}/tags/{tag_id} | user+ | 移除标签关联 |
| GET | /api/v1/packets/{id}/tags | readonly+ | 获取数据包的所有标签 |

### 标签接口
| 方法 | 路径 | 权限 | 说明 |
|------|------|------|------|
| GET | /api/v1/tags | readonly+ | 标签列表 |
| POST | /api/v1/tags | power_user+ | 创建标签 |
| DELETE | /api/v1/tags/{id} | admin | 删除标签（级联删除关联） |

### 用户管理接口（仅admin）
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/v1/users | 用户列表 |
| POST | /api/v1/users | 创建用户 |
| PUT | /api/v1/users/{id}/role | 修改用户角色 |
| DELETE | /api/v1/users/{id} | 删除用户（软删除） |
| GET | /api/v1/stats | GET 数据统计 |

### 查询参数
- **分页**: `page` (默认 1), `page_size` (默认 20, 最大 100)
- **标签筛选**: `tags` (多个标签用逗号分隔，支持 AND 逻辑)
- **时间筛选**: `start_date`, `end_date`

### 限流配置
- 默认限制: 100 请求/分钟/IP
- 上传接口: 10 请求/分钟/IP

## 项目结构

```
pcap-storage/
├── alembic/                    # 数据库迁移
│   ├── versions/              # 迁移版本
│   └── env.py
├── alembic.ini
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI 入口
│   ├── config.py            # 配置管理
│   ├── database.py          # 数据库连接
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py          # User 模型
│   │   ├── packet.py        # Packet 模型
│   │   └── tag.py           # Tag 模型
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── user.py          # Pydantic schemas
│   │   ├── packet.py
│   │   └── tag.py
│   ├── api/
│   │   ├── __init__.py
│   │   ├── deps.py          # 依赖注入（认证）
│   │   ├── v1/
│   │   │   ├── __init__.py
│   │   │   ├── packets.py   # 数据包接口
│   │   │   ├── tags.py      # 标签接口
│   │   │   ├── users.py     # 用户接口
│   │   │   └── stats.py     # 统计接口
│   │   └── auth.py          # 认证相关
│   ├── services/
│   │   ├── __init__.py
│   │   ├── packet_service.py
│   │   ├── tag_service.py
│   │   └── user_service.py
│   └── utils/
│       ├── __init__.py
│       └── permissions.py   # 权限检查
├── tests/
│   ├── __init__.py
│   ├── conftest.py         # pytest 配置
│   ├── test_packets.py
│   ├── test_tags.py
│   └── test_users.py
├── requirements.txt
├── .env.example
└── README.md
```

## 文件存储策略

- PCAP 文件存储在 `/data/pcaps/` 目录下
- 文件命名格式: `{uuid}_{original_filename}.pcap`
- 支持的文件扩展名: `.pcap`, `.pcapng`, `.cap`
- 最大文件大小: 10GB
- 上传后计算 SHA256 校验和存储

## 环境变量

```
DATABASE_URL=postgresql://user:password@localhost:5432/pcap_storage
STORAGE_PATH=/data/pcaps
API_V1_PREFIX=/api/v1
SECRET_KEY=<生成的安全密钥>
MAX_FILE_SIZE=10737418240  # 10GB in bytes
```

## 统计接口返回数据结构

```json
{
  "total_packets": 12345,
  "total_size_bytes": 6789012345678,
  "total_users": 50,
  "total_tags": 200,
  "packets_by_user": [
    {"user_id": "uuid", "username": "string", "count": 100, "total_size": 123456}
  ],
  "top_tags": [
    {"tag_id": "uuid", "name": "string", "usage_count": 500}
  ]
}
```
