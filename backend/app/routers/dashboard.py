from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.file import File
from app.models.folder import Folder
from app.models.share import SharedLink
from app.models.activity import ActivityLog
from app.schemas.dashboard import DashboardResponse, StorageSummary, FileTypeStat
from app.schemas.file import FileResponse
from app.schemas.activity import ActivityLogResponse
from app.services.storage_service import storage_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Calculate storage metrics
    used = current_user.storage_used_bytes
    quota = current_user.storage_quota_bytes
    percentage = round((used / quota * 100) if quota > 0 else 0, 2)
    
    warning_level = "normal"
    if percentage >= 95:
        warning_level = "critical"
    elif percentage >= 80:
        warning_level = "warning"

    total_files = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == False
    ).count()

    total_folders = db.query(Folder).filter(
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).count()

    total_shared = db.query(SharedLink).filter(
        SharedLink.created_by_user_id == current_user.id,
        SharedLink.is_active == True
    ).count()

    storage_summary = StorageSummary(
        storage_used_bytes=used,
        storage_quota_bytes=quota,
        usage_percentage=percentage,
        total_files=total_files,
        total_folders=total_folders,
        total_shared_files=total_shared,
        warning_level=warning_level
    )

    # File type breakdown
    stats_raw = storage_service.get_file_type_breakdown(db, current_user.id)
    file_type_stats = [FileTypeStat(**item) for item in stats_raw]

    # Recent uploaded files
    recent_files_db = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == False
    ).order_by(File.created_at.desc()).limit(8).all()
    recent_files = [FileResponse.model_validate(f) for f in recent_files_db]

    # Recent activities
    recent_acts_db = db.query(ActivityLog).filter(
        ActivityLog.user_id == current_user.id
    ).order_by(ActivityLog.created_at.desc()).limit(10).all()
    recent_activities = [ActivityLogResponse.model_validate(a) for a in recent_acts_db]

    return DashboardResponse(
        storage=storage_summary,
        file_type_stats=file_type_stats,
        recent_files=recent_files,
        recent_activities=recent_activities
    )


@router.get("/analytics")
def get_storage_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    stats_raw = storage_service.get_file_type_breakdown(db, current_user.id)
    
    # Top largest files
    largest_files = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == False
    ).order_by(File.file_size.desc()).limit(10).all()

    # Starred files count
    starred_count = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_starred == True,
        File.is_deleted == False
    ).count()

    # In trash count
    trash_files_count = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == True
    ).count()

    return {
        "storage_used_bytes": current_user.storage_used_bytes,
        "storage_quota_bytes": current_user.storage_quota_bytes,
        "available_bytes": max(0, current_user.storage_quota_bytes - current_user.storage_used_bytes),
        "usage_percentage": round((current_user.storage_used_bytes / current_user.storage_quota_bytes * 100) if current_user.storage_quota_bytes > 0 else 0, 2),
        "breakdown": stats_raw,
        "largest_files": [FileResponse.model_validate(f) for f in largest_files],
        "starred_count": starred_count,
        "trash_files_count": trash_files_count
    }
