from typing import List, Optional
from pydantic import BaseModel
from app.schemas.file import FileResponse
from app.schemas.activity import ActivityLogResponse


class FileTypeStat(BaseModel):
    category: str
    count: int
    size_bytes: int
    color: str


class StorageSummary(BaseModel):
    storage_used_bytes: int
    storage_quota_bytes: int
    usage_percentage: float
    total_files: int
    total_folders: int
    total_shared_files: int
    warning_level: str  # "normal", "warning" (>80%), "critical" (>95%)


class DashboardResponse(BaseModel):
    storage: StorageSummary
    file_type_stats: List[FileTypeStat]
    recent_files: List[FileResponse]
    recent_activities: List[ActivityLogResponse]
