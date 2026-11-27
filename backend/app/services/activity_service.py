from typing import Optional
from sqlalchemy.orm import Session
from app.models.activity import ActivityLog


class ActivityService:
    @staticmethod
    def log(
        db: Session,
        user_id: int,
        action: str,
        resource_type: str,
        resource_id: Optional[int] = None,
        details: Optional[str] = None,
        ip_address: Optional[str] = None
    ) -> ActivityLog:
        """Create an audit activity log entry."""
        log_entry = ActivityLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details=details,
            ip_address=ip_address
        )
        db.add(log_entry)
        db.commit()
        db.refresh(log_entry)
        return log_entry


activity_service = ActivityService()
