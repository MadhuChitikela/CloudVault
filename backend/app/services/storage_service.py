import os
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi import HTTPException, status

from app.models.file import File
from app.models.folder import Folder
from app.models.user import User
from app.models.storage import StorageUsage


class StorageService:
    @staticmethod
    def check_quota(user: User, additional_bytes: int):
        """Ensure user does not exceed their storage quota."""
        new_usage = user.storage_used_bytes + additional_bytes
        if new_usage > user.storage_quota_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Storage quota exceeded. Available: {user.storage_quota_bytes - user.storage_used_bytes} bytes, Attempted to add: {additional_bytes} bytes."
            )

    @staticmethod
    def update_usage(db: Session, user: User, delta_bytes: int):
        """Atomically update user storage used bytes."""
        user.storage_used_bytes = max(0, user.storage_used_bytes + delta_bytes)
        
        # Also sync or create StorageUsage record
        record = db.query(StorageUsage).filter(StorageUsage.user_id == user.id).first()
        if not record:
            total_files = db.query(File).filter(File.user_id == user.id, File.is_deleted == False).count()
            total_folders = db.query(Folder).filter(Folder.user_id == user.id, Folder.is_deleted == False).count()
            record = StorageUsage(
                user_id=user.id,
                used_bytes=user.storage_used_bytes,
                total_files=total_files,
                total_folders=total_folders,
                quota_bytes=user.storage_quota_bytes
            )
            db.add(record)
        else:
            record.used_bytes = user.storage_used_bytes
            record.total_files = db.query(File).filter(File.user_id == user.id, File.is_deleted == False).count()
            record.total_folders = db.query(Folder).filter(Folder.user_id == user.id, Folder.is_deleted == False).count()
            record.quota_bytes = user.storage_quota_bytes

        db.commit()

    @staticmethod
    def recalculate_storage(db: Session, user_id: int):
        """Recalculate actual storage consumption from active files."""
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return
        
        total_used = db.query(func.coalesce(func.sum(File.file_size), 0)).filter(
            File.user_id == user_id,
            File.is_deleted == False
        ).scalar()
        
        total_files = db.query(File).filter(File.user_id == user_id, File.is_deleted == False).count()
        total_folders = db.query(Folder).filter(Folder.user_id == user_id, Folder.is_deleted == False).count()

        user.storage_used_bytes = total_used
        
        record = db.query(StorageUsage).filter(StorageUsage.user_id == user_id).first()
        if not record:
            record = StorageUsage(
                user_id=user_id,
                used_bytes=total_used,
                total_files=total_files,
                total_folders=total_folders,
                quota_bytes=user.storage_quota_bytes
            )
            db.add(record)
        else:
            record.used_bytes = total_used
            record.total_files = total_files
            record.total_folders = total_folders
            record.quota_bytes = user.storage_quota_bytes
        
        db.commit()

    @staticmethod
    def get_file_type_breakdown(db: Session, user_id: int) -> List[Dict[str, Any]]:
        """Categorize files into Documents, Images, Spreadsheets, Presentations, Archives, Media, Code/Text, Others."""
        files = db.query(File).filter(File.user_id == user_id, File.is_deleted == False).all()
        
        categories = {
            "Documents": {"extensions": {"pdf", "doc", "docx", "txt", "rtf", "odt", "md"}, "count": 0, "size": 0, "color": "#3B82F6"},
            "Images": {"extensions": {"jpg", "jpeg", "png", "gif", "svg", "webp", "bmp", "ico"}, "count": 0, "size": 0, "color": "#10B981"},
            "Spreadsheets": {"extensions": {"xls", "xlsx", "csv", "ods"}, "count": 0, "size": 0, "color": "#14B8A6"},
            "Presentations": {"extensions": {"ppt", "pptx", "odp", "key"}, "count": 0, "size": 0, "color": "#F59E0B"},
            "Archives": {"extensions": {"zip", "rar", "7z", "tar", "gz", "bz2"}, "count": 0, "size": 0, "color": "#8B5CF6"},
            "Media": {"extensions": {"mp4", "mp3", "wav", "avi", "mov", "mkv"}, "count": 0, "size": 0, "color": "#EC4899"},
            "Code & Data": {"extensions": {"json", "xml", "py", "js", "html", "css", "sql", "sh"}, "count": 0, "size": 0, "color": "#6366F1"},
            "Others": {"extensions": set(), "count": 0, "size": 0, "color": "#64748B"}
        }

        for f in files:
            ext = f.file_extension.lower().lstrip(".")
            matched = False
            for cat_name, cat_data in categories.items():
                if ext in cat_data["extensions"]:
                    cat_data["count"] += 1
                    cat_data["size"] += f.file_size
                    matched = True
                    break
            if not matched:
                categories["Others"]["count"] += 1
                categories["Others"]["size"] += f.file_size

        result = []
        for cat_name, cat_data in categories.items():
            result.append({
                "category": cat_name,
                "count": cat_data["count"],
                "size_bytes": cat_data["size"],
                "color": cat_data["color"]
            })
        return result


storage_service = StorageService()
