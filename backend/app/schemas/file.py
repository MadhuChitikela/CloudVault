from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class FileRename(BaseModel):
    new_name: str = Field(..., min_length=1, max_length=255)


class FileMove(BaseModel):
    folder_id: Optional[int] = None


class FileToggleStar(BaseModel):
    is_starred: bool


class FileResponse(BaseModel):
    id: int
    original_name: str
    stored_filename: str
    s3_key: str
    file_size: int
    mime_type: str
    file_extension: str
    checksum_sha256: Optional[str] = None
    is_starred: bool
    is_deleted: bool
    deleted_at: Optional[datetime] = None
    user_id: int
    folder_id: Optional[int]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class FileDownloadResponse(BaseModel):
    file_id: int
    original_name: str
    download_url: str
    expires_in_seconds: int


class FilePreviewResponse(BaseModel):
    file_id: int
    original_name: str
    mime_type: str
    file_extension: str
    file_size: int
    view_url: str
    is_text: bool
    text_content: Optional[str] = None
