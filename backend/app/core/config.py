import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "CloudVault"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = "cloudvault-super-secret-key-change-in-production-2026-xyz123!"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database (PostgreSQL by default, SQLite fallback for seamless standalone execution)
    DATABASE_URL: str = "sqlite:///./cloudvault.db"
    
    # AWS S3 Configuration
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "us-east-1"
    AWS_S3_BUCKET_NAME: str = "cloudvault-secure-storage"
    AWS_S3_ENDPOINT_URL: str = ""  # For LocalStack / MinIO e.g. http://localhost:4566
    S3_PRESIGNED_EXPIRATION_SECONDS: int = 3600  # 1 hour
    
    # Local fallback for S3 storage when running without active AWS credentials
    LOCAL_STORAGE_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "storage_bucket"))
    
    # Storage Limits
    STORAGE_DEFAULT_QUOTA_BYTES: int = 500 * 1024 * 1024  # 500 MB
    MAX_FILE_SIZE_BYTES: int = 100 * 1024 * 1024  # 100 MB max single file upload
    
    # Allowed File Extensions
    ALLOWED_EXTENSIONS: List[str] = [
        "pdf", "docx", "xlsx", "pptx", "jpg", "jpeg", "png", "txt", "zip",
        "csv", "svg", "webp", "gif", "json", "md", "mp4", "mp3"
    ]
    
    # Rate Limiting
    RATE_LIMIT_LOGIN: str = "10/minute"
    RATE_LIMIT_UPLOAD: str = "30/minute"
    RATE_LIMIT_DEFAULT: str = "120/minute"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
