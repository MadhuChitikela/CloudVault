# CloudVault – Secure Cloud File Management System

CloudVault is an enterprise-grade cloud file management application built for secure file uploading, storage, hierarchical folder organization, rich previewing, sharing, and storage tracking. It features an **AWS S3 object storage backend**, **PostgreSQL metadata management**, a **FastAPI REST API**, and a modern **React 18 + Vite + Tailwind CSS** frontend.

---

## 🌟 Key Features

* **Authentication & Authorization**:
  * Secure user registration and login with bcrypt password hashing.
  * Role-Based Access Control (`admin`, `user`).
  * JWT access tokens (HMAC-SHA256) with automatic session expiry handling.
  * Multi-tenant tenant isolation: Users can only access objects they own or have been explicitly granted permission to view/download.
* **AWS S3 Object Storage**:
  * Native Boto3 Python SDK integration.
  * Server-Side Encryption at rest using AES-256 (`ServerSideEncryption='AES256'`).
  * Unique randomized UUID storage keys (`users/{user_id}/{year}/{month}/{uuid}.{ext}`).
  * Secure presigned URLs with short-lived expiration for downloads and in-browser previews.
  * Fallback local S3 emulation mode for offline and development environments.
* **File Management**:
  * Drag-and-drop file upload with live progress tracking.
  * Multi-file batch uploads with quota pre-validation.
  * Allowed extensions validation (PDF, DOCX, XLSX, PPTX, JPG, PNG, TXT, ZIP, CSV, MP4, etc.).
  * File renaming, moving between folders, favorite/starring, and searching.
  * In-browser rich file previews (PDFs, Images, Code and Text syntax highlighting with copy button, Office document metadata).
  * Filter by file type and sort by date, size, or name.
* **Hierarchical Folder Management**:
  * Create, rename, and delete nested folders.
  * Interactive breadcrumb navigation.
  * Cycle-prevention when moving folders.
  * Recursive cascade soft-deletion and restoration.
* **File Sharing & Permissions**:
  * Generate public shareable links with configurable expiration (1 hr, 24 hrs, 7 days, 30 days, never).
  * Set link permissions: `View Only` or `Can Download`.
  * Optional password protection on shared links.
  * Direct user-to-user sharing by email address.
  * "Shared by Me" and "Shared with Me" management views.
  * Public recipient access viewer with token validation and download capabilities.
* **Storage Quota & Recycle Bin**:
  * Storage usage tracking and quota management (default 500 MB, configurable per user).
  * Warning alert banners when storage reaches 80% and 95%.
  * Soft-deletion into Recycle Bin with one-click restore.
  * Permanent deletion purging both database records and actual AWS S3 objects.
  * "Empty Recycle Bin" one-click action.
* **Audit & Activity Logs**:
  * Comprehensive activity logging for file uploads, downloads, deletions, shares, and logins.
* **System Settings & Administrator Console**:
  * Live S3 connectivity test.
  * Admin console to view all users, manage user roles, and adjust storage quotas.

---

## 🏗️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Axios, Lucide React Icons |
| **Backend** | Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2, SlowAPI, Pytest |
| **Database** | PostgreSQL (Production/Docker), SQLite (Local Dev Fallback) |
| **Cloud Storage** | AWS S3, Boto3 Python SDK, Presigned URLs, LocalStack / MinIO compatible |
| **DevOps** | Docker, Docker Compose, Nginx, Multi-stage builds |

---

## 📂 Repository Structure

```
.
├── docker-compose.yml              # Multi-container orchestration (DB, Backend, Frontend, MinIO)
├── .env.example                    # Sample environment configuration
├── README.md                       # Master project documentation
├── docs/
│   ├── AWS_S3_SETUP.md             # AWS S3 setup & IAM least-privilege policy guide
│   └── ARCHITECTURE.md             # Database ERD & system architecture blueprint
├── backend/
│   ├── Dockerfile                  # Production container definition for FastAPI
│   ├── requirements.txt            # Python dependencies
│   ├── .env                        # Active backend environment variables
│   ├── app/
│   │   ├── main.py                 # FastAPI application root & seed data
│   │   ├── core/
│   │   │   ├── config.py           # Pydantic BaseSettings
│   │   │   ├── database.py         # SQLAlchemy engine & session factory
│   │   │   ├── security.py         # Bcrypt & JWT verification
│   │   │   └── limiter.py          # SlowAPI rate limiting configuration
│   │   ├── models/                 # SQLAlchemy ORM models
│   │   │   ├── user.py             # Users table
│   │   │   ├── folder.py           # Folders table (self-referential)
│   │   │   ├── file.py             # Files table
│   │   │   ├── share.py            # SharedLink & FilePermission tables
│   │   │   ├── storage.py          # StorageUsage table
│   │   │   └── activity.py         # ActivityLog audit table
│   │   ├── schemas/                # Pydantic validation schemas
│   │   ├── routers/                # REST API endpoint handlers
│   │   │   ├── auth.py             # /api/v1/auth
│   │   │   ├── files.py            # /api/v1/files
│   │   │   ├── folders.py          # /api/v1/folders
│   │   │   ├── shares.py           # /api/v1/share
│   │   │   ├── recycle_bin.py      # /api/v1/recycle-bin
│   │   │   ├── dashboard.py        # /api/v1/dashboard
│   │   │   ├── users.py            # /api/v1/users
│   │   │   ├── activity.py         # /api/v1/activity
│   │   │   └── health.py           # /api/v1/health
│   │   └── services/
│   │       ├── s3_service.py       # Boto3 S3 upload, presigned URLs, & delete
│   │       ├── storage_service.py  # Quota calculations & file categorization
│   │       └── activity_service.py # Audit trail logging
│   └── tests/                      # Pytest automated test suite (13 passing tests)
└── frontend/
    ├── Dockerfile                  # Production multi-stage Nginx container
    ├── nginx.conf                  # Nginx SPA router & API proxy configuration
    ├── package.json
    ├── vite.config.js              # Vite dev server with proxy to backend
    ├── index.html
    └── src/
        ├── App.jsx                 # Route guards & main router
        ├── context/
        │   ├── AuthContext.jsx     # User state & JWT persistence
        │   └── ToastContext.jsx    # Toast notification engine
        ├── services/
        │   └── api.js              # Axios HTTP client with JWT interceptor
        ├── utils/
        │   └── formatters.jsx      # File size, date, and Lucide icon formatters
        ├── components/
        │   ├── layout/             # Sidebar, Header, AppLayout
        │   ├── files/              # UploadModal, PreviewModal, ShareModal, MoveModal, FileCard, FileRow, Breadcrumb
        │   └── common/             # ActivityModal, DeleteConfirmModal
        └── pages/                  # All 11 CloudVault Pages + Public Share Viewer
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── MyFiles.jsx
            ├── FolderView.jsx
            ├── RecentFiles.jsx
            ├── SharedFiles.jsx
            ├── RecycleBin.jsx
            ├── StorageAnalytics.jsx
            ├── UserProfile.jsx
            ├── Settings.jsx
            └── SharedLinkAccess.jsx
```

---

## ⚡ Quickstart Guide

### Option 1: Run with Docker Compose (Recommended)

To run the complete full-stack environment including PostgreSQL, MinIO (Local S3), FastAPI, and React:

```bash
docker-compose up --build
```

Access points:
* **Frontend Web App**: [http://localhost:3000](http://localhost:3000)
* **Backend REST API**: [http://localhost:8000](http://localhost:8000)
* **Interactive API Swagger Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
* **MinIO Storage Console**: [http://localhost:9001](http://localhost:9001) (`minioadmin` / `minioadminpassword`)

---

### Option 2: Local Development Setup

#### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start backend server
uvicorn app.main:app --reload --port 8000
```

#### 2. Frontend Setup

In a new terminal window:

```bash
cd frontend

# Install npm dependencies
npm install

# Start Vite development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🔑 Pre-Seeded Demo Accounts

The application automatically seeds the following test accounts on initial launch:

| Role | Username / Email | Password | Storage Quota |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@cloudvault.io` | `Admin123!` | 1 GB (1,024 MB) |
| **Standard User** | `user@cloudvault.io` | `User123!` | 500 MB |

> *Tip: The login page includes one-click "Quick Demo Accounts" autofill buttons for fast testing.*

---

## 🧪 Automated Testing

CloudVault includes an end-to-end unit and integration test suite using Pytest covering authentication, S3 presigned URL generation, file validation, folder nesting, quota enforcement, and public share security:

```bash
cd backend
pytest tests -v
```

All 13 test suites pass cleanly:
```
backend/tests/test_auth.py::test_register_user PASSED
backend/tests/test_auth.py::test_register_duplicate_email PASSED
backend/tests/test_auth.py::test_login_success PASSED
backend/tests/test_auth.py::test_login_invalid_password PASSED
backend/tests/test_auth.py::test_get_current_user_me PASSED
backend/tests/test_files.py::test_upload_and_download_file PASSED
backend/tests/test_files.py::test_upload_invalid_extension PASSED
backend/tests/test_folders.py::test_create_and_list_folders PASSED
backend/tests/test_folders.py::test_rename_and_delete_folder PASSED
backend/tests/test_shares.py::test_public_share_link_and_access PASSED
backend/tests/test_shares.py::test_share_with_user_permission PASSED
backend/tests/test_storage.py::test_dashboard_and_storage_stats PASSED
backend/tests/test_storage.py::test_recycle_bin_empty_and_permanent_delete PASSED
```

---

## 🛡️ Security Architecture & AWS Configuration

For complete details on configuring production AWS S3 buckets, CORS policies, and least-privilege IAM policies, refer to:
* **[AWS S3 Setup Guide](docs/AWS_S3_SETUP.md)**
* **[Architecture & Database Blueprint](docs/ARCHITECTURE.md)**
