from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class FolderCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    parent_id: Optional[int] = None


class FolderRename(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)


class FolderMove(BaseModel):
    parent_id: Optional[int] = None


class BreadcrumbItem(BaseModel):
    id: Optional[int] = None
    name: str


class FolderResponse(BaseModel):
    id: int
    name: str
    parent_id: Optional[int]
    user_id: int
    is_deleted: bool
    created_at: datetime
    updated_at: datetime
    item_count: Optional[int] = 0

    class Config:
        from_attributes = True
