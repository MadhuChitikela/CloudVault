from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, EmailStr


class ShareLinkCreate(BaseModel):
    file_id: int
    permission: str = Field(default="view", pattern="^(view|download)$")
    expires_in_hours: Optional[int] = Field(None, ge=1, le=8760)  # up to 1 year
    password: Optional[str] = None


class ShareLinkResponse(BaseModel):
    id: int
    file_id: int
    file_name: str
    file_size: int
    mime_type: str
    share_token: str
    share_url: str
    permission: str
    expires_at: Optional[datetime]
    is_active: bool
    access_count: int
    has_password: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ShareUserCreate(BaseModel):
    file_id: int
    target_email: EmailStr
    permission: str = Field(default="view", pattern="^(view|download)$")


class FilePermissionResponse(BaseModel):
    id: int
    file_id: int
    file_name: str
    file_size: int
    mime_type: str
    shared_with_email: str
    shared_with_name: str
    granted_by_name: str
    permission: str
    created_at: datetime

    class Config:
        from_attributes = True


class PublicFileAccessRequest(BaseModel):
    password: Optional[str] = None


class PublicShareInfoResponse(BaseModel):
    file_name: str
    file_size: int
    mime_type: str
    file_extension: str
    permission: str
    expires_at: Optional[datetime]
    created_by_name: str
    is_password_required: bool
    download_url: Optional[str] = None
    view_url: Optional[str] = None
    text_content: Optional[str] = None
