# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PCAP Storage System - a FastAPI backend with a React frontend for storing and managing network packet capture (PCAP) files.

## Architecture

```
pcap-storage/
├── app/                    # FastAPI backend
│   ├── api/v1/            # API routes (auth, packets, tags, users, stats)
│   ├── models/             # SQLAlchemy models (User, Packet, Tag, OperationLog)
│   ├── schemas/            # Pydantic request/response schemas
│   ├── services/           # Business logic layer (AuthService, UserService, etc.)
│   ├── utils/              # Utilities (permissions, etc.)
│   ├── main.py             # FastAPI app entry point
│   ├── config.py           # Settings using pydantic-settings
│   └── database.py         # SQLAlchemy engine/session
├── frontend/               # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── api/            # Axios API client with interceptors
│   │   ├── components/     # Shared UI components
│   │   ├── features/       # Feature-based pages (auth, packets, tags, users, stats)
│   │   ├── hooks/          # Custom React hooks (useAuth)
│   │   └── types/          # TypeScript type definitions
│   └── vite.config.ts      # Vite config with /api proxy to backend
├── alembic/                # Database migrations
└── tests/                  # Backend tests
```

## Development Commands

### Backend
```bash
# Install dependencies
pip install -r requirements.txt

# Start development server with hot reload
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Run database migrations
alembic upgrade head
alembic current                    # Check current migration
alembic history                   # View migration history

# Run tests
pytest tests/ -v
```

### Frontend
```bash
cd frontend
npm install

# Start development server (proxies /api to localhost:8000)
npm run dev -- --host 0.0.0.0

# Build for production
npm run build

# Preview production build
npm run preview
```

## Backend API Structure

- Base URL: `/api/v1`
- Auth: `POST /api/v1/auth/login`, `POST /api/v1/auth/register`
- Packets: CRUD at `/api/v1/packets`, upload at `/api/v1/packets/upload`
- Tags: CRUD at `/api/v1/tags`
- Users: CRUD at `/api/v1/users`
- Stats: `/api/v1/stats`
- Health: `GET /health`

### Authentication
JWT Bearer token authentication. Token is included in `Authorization: Bearer <token>` header.
- Backend dependency: `CurrentUser` from `app.api.deps`
- Frontend: Token stored in `localStorage.getItem('token')`, auto-added by axios interceptor

### Role-Based Access Control
Roles defined in `app/utils/permissions.py`: `Role.ADMIN`, `Role.POWER_USER`, `Role.USER`, `Role.READONLY`
- Use `check_permission()` for permission checking in endpoints

## Database

- Default: PostgreSQL via Unix socket `/var/run/postgresql`
- Migrations managed by Alembic
- Models use SQLAlchemy ORM with PostgreSQL UUID type

### Key Models
- **User**: username, password_hash, api_key, role, is_active
- **Packet**: filename, original_filename, protocol, size, uploaded_by, tags
- **Tag**: name, created_by, created_at
- **OperationLog**: user_id, username, action, resource_type, resource_id, resource_name, details, ip_address, created_at

## Frontend API Client

- Axios instance in `src/api/client.ts`
- Base URL: `${VITE_API_URL}/api/v1` (defaults to relative path for dev proxy)
- Dev server proxies `/api` requests to `http://localhost:8000`

## Frontend Pages

- **LoginPage**: Split-screen login with JWT authentication
- **StatsPage**: Dashboard with packet stats, protocol distribution, top tags, user contributions, operation logs
- **PacketListPage**: Packet list with search, filtering, sorting, tag management
- **PacketDetailPage**: Packet details with metadata and tags
- **UploadPage**: Upload packets with tag assignment
- **TagManagementPage**: Tag list with creator info, searchable and sortable
- **UserManagementPage**: User CRUD with role management, enable/disable

## CORS Configuration

Backend CORS is configured with specific origins (not `*`). Update `app/main.py` if adding new frontend origins.

## Key Dependencies

- Backend: FastAPI, SQLAlchemy, Alembic, PostgreSQL, Pydantic, slowapi (rate limiting), bcrypt/passlib (password hashing)
- Frontend: React 18, React Router 6, TanStack Query, Axios, TailwindCSS, Zod, Lucide icons

## Current Date

2026-03-09
