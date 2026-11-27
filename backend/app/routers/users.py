from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.core.database import get_db
from app.core.security import get_current_user, get_current_admin_user, verify_password, get_password_hash
from app.models.user import User
from app.models.storage import StorageUsage
from app.schemas.user import UserProfileUpdate, UserPasswordChange, UserDetailResponse, UserAdminUpdate
from app.schemas.auth import UserOut
from app.services.activity_service import activity_service

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/profile", response_model=UserDetailResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserDetailResponse.model_validate(current_user)


@router.put("/profile", response_model=UserDetailResponse)
def update_profile(
    profile_data: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if profile_data.email and profile_data.email.lower() != current_user.email:
        existing = db.query(User).filter(User.email == profile_data.email.lower()).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email is already used by another account")
        current_user.email = profile_data.email.lower()

    if profile_data.full_name:
        current_user.full_name = profile_data.full_name.strip()

    db.commit()
    db.refresh(current_user)
    return UserDetailResponse.model_validate(current_user)


@router.put("/change-password")
def change_password(
    pwd_data: UserPasswordChange,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not verify_password(pwd_data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password does not match")

    current_user.hashed_password = get_password_hash(pwd_data.new_password)
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="PASSWORD_CHANGE",
        resource_type="auth",
        resource_id=current_user.id,
        details="Password changed successfully",
        ip_address=client_ip
    )

    return {"message": "Password updated successfully"}


@router.get("/search", response_model=List[UserOut])
def search_users(
    q: str = Query(..., min_length=2),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    search_pattern = f"%{q.strip().lower()}%"
    users = db.query(User).filter(
        User.id != current_user.id,
        User.is_active == True,
        or_(
            User.email.ilike(search_pattern),
            User.username.ilike(search_pattern),
            User.full_name.ilike(search_pattern)
        )
    ).limit(10).all()

    return [UserOut.model_validate(u) for u in users]


# Admin Management Endpoints
@router.get("/admin/all", response_model=List[UserDetailResponse])
def admin_list_users(
    db: Session = Depends(get_db),
    admin_user: User = Depends(get_current_admin_user)
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [UserDetailResponse.model_validate(u) for u in users]


@router.put("/admin/{user_id}/quota", response_model=UserDetailResponse)
def admin_update_user_quota(
    user_id: int,
    quota_update: UserAdminUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(get_current_admin_user)
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    if quota_update.storage_quota_bytes is not None:
        target.storage_quota_bytes = quota_update.storage_quota_bytes
    if quota_update.role is not None:
        target.role = quota_update.role
    if quota_update.is_active is not None:
        target.is_active = quota_update.is_active

    db.commit()
    db.refresh(target)

    # Sync StorageUsage table
    rec = db.query(StorageUsage).filter(StorageUsage.user_id == target.id).first()
    if rec and quota_update.storage_quota_bytes is not None:
        rec.quota_bytes = quota_update.storage_quota_bytes
        db.commit()

    return UserDetailResponse.model_validate(target)
