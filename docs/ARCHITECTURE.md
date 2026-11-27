# CloudVault – Architectural Blueprint & Database Specification

CloudVault is an enterprise-grade cloud file management platform built on a decoupled architecture separating high-speed metadata processing (PostgreSQL) from encrypted blob storage (Amazon Web Services S3).

---

## 1. System Architecture Diagram

```
                                  +------------------------------------+
                                  |         React 18 + Vite SPA        |
                                  |     (Tailwind CSS, Lucide Icons)   |
                                  +------------------------------------+
                                             |              ^
                 1. REST API Requests (JWT)  |              | 4. Direct Presigned
                                             v              |    Stream Access
                                  +------------------------------------+
                                  |      FastAPI Backend Gateway       |
                                  |  (Pydantic, SQLAlchemy, SlowAPI)   |
                                  +------------------------------------+
                                       /                         \
                                      /                           \
         2. Metadata CRUD & Audits   /                             \ 3. Boto3 SDK Ops
                                    v                               v
                     +-----------------------+           +----------------------+
                     |  PostgreSQL Database  |           | Amazon S3 Bucket     |
                     |  - Users              |           | - users/{id}/*       |
                     |  - Files & Folders    |           | - SSE-S3 AES-256     |
                     |  - Shares & Perms     |           | - Presigned URLs     |
                     |  - Storage & Activity |           +----------------------+
                     +-----------------------+
```

---

## 2. Database Schema (PostgreSQL ERD)

```mermaid
erDiagram
    USERS ||--o{ FILES : owns
    USERS ||--o{ FOLDERS : owns
    USERS ||--o{ SHARED_LINKS : creates
    USERS ||--o{ FILE_PERMISSIONS : grants
    USERS ||--o{ FILE_PERMISSIONS : receives
    USERS ||--o| STORAGE_USAGE : tracks
    USERS ||--o{ ACTIVITY_LOGS : performs
    FOLDERS ||--o{ FOLDERS : contains
    FOLDERS ||--o{ FILES : contains
    FILES ||--o{ SHARED_LINKS : shared_via
    FILES ||--o{ FILE_PERMISSIONS : permission_for

    USERS {
        int id PK
        string email UK
        string username UK
        string hashed_password
        string full_name
        string role
        boolean is_active
        bigint storage_quota_bytes
        bigint storage_used_bytes
        timestamp created_at
        timestamp updated_at
    }

    FOLDERS {
        int id PK
        string name
        int parent_id FK
        int user_id FK
        boolean is_deleted
        timestamp deleted_at
        timestamp created_at
        timestamp updated_at
    }

    FILES {
        int id PK
        string original_name
        string stored_filename
        string s3_key UK
        string s3_bucket
        bigint file_size
        string mime_type
        string file_extension
        string checksum_sha256
        boolean is_starred
        boolean is_deleted
        timestamp deleted_at
        int user_id FK
        int folder_id FK
        timestamp created_at
        timestamp updated_at
    }

    SHARED_LINKS {
        int id PK
        int file_id FK
        int created_by_user_id FK
        string share_token UK
        string permission
        timestamp expires_at
        boolean is_active
        int access_count
        string password_hash
        timestamp created_at
    }

    FILE_PERMISSIONS {
        int id PK
        int file_id FK
        int granted_by_user_id FK
        int shared_with_user_id FK
        string permission
        timestamp created_at
    }

    STORAGE_USAGE {
        int id PK
        int user_id FK
        bigint used_bytes
        int total_files
        int total_folders
        bigint quota_bytes
        timestamp last_calculated_at
    }

    ACTIVITY_LOGS {
        int id PK
        int user_id FK
        string action
        string resource_type
        int resource_id
        string details
        string ip_address
        timestamp created_at
    }
```

---

## 3. Storage & Recycle Bin Lifecycle

```
[ Upload File ] ---> [ Active Storage (PostgreSQL & S3) ]
                             |
                   User clicks "Delete"
                             v
                     [ Recycle Bin ] (is_deleted = True)
                       /         \
    User clicks "Restore"       User clicks "Delete Forever" or "Empty Bin"
                     /             \
[ Active Storage Restored ]     [ Permanent Purge from S3 & PostgreSQL ]
(Quota recalculated)            (Quota freed)
```
