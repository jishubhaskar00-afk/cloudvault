# CloudVault — Smart Cloud Storage Platform

CloudVault is a full-stack cloud storage and file collaboration SaaS platform built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Python FastAPI**, **SQLAlchemy**, **PostgreSQL**, **Redis**, and **AWS S3**.

## Features
- **Authentication & RBAC**: JWT auth, bcrypt hashing, password reset, Standard User, Collaborator, and Admin roles.
- **File & Folder Management**: Nested folders, breadcrumbs, Grid/List views, drag-and-drop multi-file uploads with progress & retry, copy, rename, move.
- **AWS S3 + Local Blob Store**: Pre-signed URL support for AWS S3 with automatic local encrypted blob store fallback for zero-config local development.
- **Sharing & Permissions**: Email invitations (Viewer/Editor) and shareable links with optional password, expiration, download toggle, and instant revocation.
- **In-Browser Previews & Versioning**: Preview Images (with zoom), PDFs, Text, Video, and Audio; upload new file versions and restore any previous version.
- **Recycle Bin & Storage Analytics**: Soft-delete, restore, permanent delete, quota enforcement, file-type breakdown, and Admin console with audit logs.

## Running Locally (PowerShell)

### 1. Start the FastAPI Backend (Port 8000)
```powershell
Set-Location D:\cloudvault\backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Start the Next.js Frontend (Port 3000 or 3001)
```powershell
Set-Location D:\cloudvault\frontend
npm run dev
```
*(If port 3000 is busy, run `npx next dev -p 3001`.)*

### 3. Demo Accounts (Password: `Password123`)
- **Standard User (Pro 100 GB):** `user@cloudvault.app`
- **Collaborator (Free 5 GB):** `collab@cloudvault.app`
- **Admin (Business 1 TB):** `admin@cloudvault.app`

### 4. Run Backend Tests
```powershell
Set-Location D:\cloudvault\backend
.\.venv\Scripts\pytest.exe -v
```

### 5. Docker Compose (PostgreSQL + Redis + FastAPI + Next.js)
```powershell
Set-Location D:\cloudvault
docker-compose up --build -d
```
