# 部署指南

本文档帮助不熟悉项目的人从零完成 PCAP Storage 系统的部署。

## 目录

- [系统要求](#系统要求)
- [方式一：Docker 部署（推荐）](#方式一docker-部署推荐)
- [方式二：手动部署](#方式二手动部署)
- [Nginx 反向代理配置](#nginx-反向代理配置)
- [Systemd 进程管理](#systemd-进程管理)
- [安全注意事项](#安全注意事项)
- [常见问题](#常见问题)

---

## 系统要求

| 组件 | 最低版本 |
|---|---|
| Python | 3.10+ |
| Node.js | 18+ |
| PostgreSQL | 14+ |
| 操作系统 | Linux (Ubuntu 22.04+ / Debian 12+ / CentOS 8+) |

---

## 方式一：Docker 部署（推荐）

**前提条件**：已安装 Docker 和 Docker Compose。

### 1. 获取代码

```bash
git clone <repository-url> pcap-storage
cd pcap-storage
```

### 2. 创建环境配置

```bash
cp .env.docker.example .env
```

编辑 `.env` 文件，**必须修改以下项**：

```bash
# 生成一个安全的密钥
SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_urlsafe(32))")
sed -i "s/your-secret-key-here/$SECRET_KEY/" .env

# 设置你的域名或 IP
# CORS_ORIGINS=https://pcap.example.com
```

### 3. 启动服务

```bash
docker compose up -d
```

### 4. 验证

```bash
# 检查健康状态
curl http://localhost:8000/health

# 查看日志
docker compose logs -f app
```

### 5. 访问

浏览器打开 `http://localhost:8000`，使用默认账号登录：
- 用户名：`admin`
- 密码：`admin`

**登录后请立即修改密码！**

---

## 方式二：手动部署

### 1. 安装系统依赖

```bash
# Ubuntu / Debian
sudo apt update
sudo apt install -y python3 python3-venv python3-pip nodejs npm postgresql

# CentOS / RHEL
sudo dnf install -y python3 python3-pip nodejs postgresql-server
```

### 2. 配置 PostgreSQL

```bash
# 启动 PostgreSQL
sudo systemctl enable --now postgresql

# 创建数据库和用户
sudo -u postgres psql <<EOF
CREATE USER pcap_user WITH PASSWORD 'your_db_password';
CREATE DATABASE pcap_storage OWNER pcap_user;
GRANT ALL PRIVILEGES ON DATABASE pcap_storage TO pcap_user;
EOF

# 验证连接
psql -U pcap_user -d pcap_storage -h localhost -c "SELECT 1;"
```

### 3. 获取代码并配置

```bash
git clone <repository-url> pcap-storage
cd pcap-storage

# 创建环境配置
cp .env.example .env
```

编辑 `.env`：

```bash
# 数据库连接（根据上一步创建的用户填写）
DATABASE_URL=postgresql://pcap_user:your_db_password@localhost:5432/pcap_storage

# 文件存储路径
STORAGE_PATH=/data/pcaps

# JWT 密钥 - 必须修改！
# 生成方式: python3 -c "import secrets; print(secrets.token_urlsafe(32))"
SECRET_KEY=<生成的密钥>

# CORS 允许的来源
CORS_ORIGINS=http://your-server-ip:8000
```

### 4. 创建存储目录

```bash
sudo mkdir -p /data/pcaps
sudo chown $(whoami) /data/pcaps
```

### 5. 安装后端依赖并初始化数据库

```bash
bash scripts/setup_backend.sh
```

此脚本会：
- 创建 Python 虚拟环境
- 安装依赖
- 运行数据库迁移
- 创建默认管理员账号

### 6. 构建前端

```bash
cd frontend
npm install
```

**前后端分离部署时**，需在构建前配置后端地址：

```bash
# 如果前端和后端不在同一域名/端口，需要设置 VITE_API_URL
# （该变量在构建时写入前端代码，运行时无法修改）
echo "VITE_API_URL=https://api.example.com" > .env

npm run build
cd ..
```

如果前后端由同一个 FastAPI 服务提供（即 Nginx 代理到同一 uvicorn），则无需设置 `VITE_API_URL`。

### 7. 启动服务

```bash
bash scripts/deploy.sh
```

---

## Nginx 反向代理配置

生产环境建议在前面加一层 Nginx，提供 HTTPS 和更好的静态文件服务。

参考配置文件：`deploy/nginx/pcap-storage.conf`

### 快速配置

```bash
# 复制配置文件
sudo cp deploy/nginx/pcap-storage.conf /etc/nginx/sites-available/pcap-storage
sudo ln -s /etc/nginx/sites-available/pcap-storage /etc/nginx/sites-enabled/

# 编辑 server_name 和 SSL 证书路径
sudo vim /etc/nginx/sites-available/pcap-storage

# 测试并重载
sudo nginx -t && sudo nginx -s reload
```

使用 Nginx 时，更新 `.env` 中的 CORS 配置：

```bash
CORS_ORIGINS=https://pcap.example.com
```

---

## Systemd 进程管理

使用 systemd 管理后端进程，实现开机自启和自动重启。

参考配置文件：`deploy/systemd/pcap-storage.service`

### 安装步骤

```bash
# 创建专用用户
sudo useradd -r -s /bin/false pcap

# 设置文件权限
sudo cp -r . /opt/pcap-storage
sudo chown -R pcap:pcap /opt/pcap-storage
sudo chown pcap:pcap /data/pcaps

# 安装 systemd 服务
sudo cp deploy/systemd/pcap-storage.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pcap-storage

# 查看状态
sudo systemctl status pcap-storage

# 查看日志
sudo journalctl -u pcap-storage -f
```

---

## 安全注意事项

1. **修改默认密码**：首次登录后立即修改 admin 密码
2. **设置 SECRET_KEY**：使用 `python3 -c "import secrets; print(secrets.token_urlsafe(32))"` 生成强密钥
3. **启用 HTTPS**：生产环境必须使用 HTTPS
4. **限制 CORS**：只添加实际使用的前端域名
5. **数据库密码**：使用强密码，不要使用默认值
6. **文件权限**：确保 `.env` 文件权限为 `600`
7. **防火墙**：只开放 80/443 端口，不要直接暴露 8000 端口

```bash
# 保护 .env 文件
chmod 600 .env
```

---

## 常见问题

### 数据库连接失败

```
ERROR: could not connect to server
```

检查：
1. PostgreSQL 是否运行：`sudo systemctl status postgresql`
2. `pg_hba.conf` 是否允许密码连接
3. `.env` 中 `DATABASE_URL` 格式是否正确

### 前端页面空白

检查：
1. `frontend/dist/` 目录是否存在（需要先 `npm run build`）
2. 如果通过 Nginx 访问，检查 Nginx 配置中 `root` 路径是否正确
3. 浏览器控制台是否有 CORS 错误（检查 `CORS_ORIGINS` 配置）

### 文件上传失败

检查：
1. `STORAGE_PATH` 目录是否存在且可写
2. Nginx 配置中 `client_max_body_size` 是否足够大
3. `.env` 中 `MAX_FILE_SIZE` 设置

### 端口被占用

```bash
# 查看占用端口的进程
sudo lsof -i :8000

# 修改端口
# 编辑 .env 中的 PORT 变量
```
