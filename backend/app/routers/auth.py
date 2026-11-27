from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.core.config import settings
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token, get_current_user
from app.core.limiter import limiter
from app.models.user import User
from app.models.storage import StorageUsage
from app.schemas.auth import UserRegister, UserLogin, Token, UserOut
from app.services.activity_service import activity_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def register(request: Request, user_in: UserRegister, db: Session = Depends(get_db)):
    # Check if user already exists
    existing = db.query(User).filter(
        or_(User.email == user_in.email.lower(), User.username == user_in.username.lower())
    ).first()
    if existing:
        if existing.email == user_in.email.lower():
            raise HTTPException(status_code=400, detail="Email already registered")
        raise HTTPException(status_code=400, detail="Username already taken")

    # First user can be made admin, subsequent users normal
    is_first_user = db.query(User).count() == 0
    role = "admin" if is_first_user else "user"

    # Create new user
    user = User(
        email=user_in.email.lower(),
        username=user_in.username.lower(),
        full_name=user_in.full_name,
        hashed_password=get_password_hash(user_in.password),
        role=role,
        storage_quota_bytes=settings.STORAGE_DEFAULT_QUOTA_BYTES,
        storage_used_bytes=0,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Initialize storage record
    storage_rec = StorageUsage(
        user_id=user.id,
        used_bytes=0,
        total_files=0,
        total_folders=0,
        quota_bytes=user.storage_quota_bytes
    )
    db.add(storage_rec)
    db.commit()

    # Log registration activity
    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=user.id,
        action="REGISTER",
        resource_type="auth",
        resource_id=user.id,
        details=f"Account created ({user.email})",
        ip_address=client_ip
    )

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user)
    )


@router.post("/login", response_model=Token)
@limiter.limit("30/minute")
def login(request: Request, login_data: UserLogin, db: Session = Depends(get_db)):
    identifier = login_data.username.strip().lower()
    user = db.query(User).filter(
        or_(User.email == identifier, User.username == identifier)
    ).first()

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username/email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated"
        )

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=user.id,
        action="LOGIN",
        resource_type="auth",
        resource_id=user.id,
        details="User logged in successfully",
        ip_address=client_ip
    )

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user)
    )


@router.get("/me", response_model=UserOut)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.post("/logout")
def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="LOGOUT",
        resource_type="auth",
        resource_id=current_user.id,
        details="User logged out",
        ip_address=client_ip
    )
    return {"message": "Successfully logged out"}
