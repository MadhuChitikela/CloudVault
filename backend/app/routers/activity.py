from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.activity import ActivityLog
from app.schemas.activity import ActivityLogResponse

router = APIRouter(prefix="/activity", tags=["Activity"])


@router.get("", response_model=List[ActivityLogResponse])
def get_user_activity(
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    logs = db.query(ActivityLog).filter(
        ActivityLog.user_id == current_user.id
    ).order_by(ActivityLog.created_at.desc()).offset(offset).limit(limit).all()

    return [ActivityLogResponse.model_validate(l) for l in logs]
