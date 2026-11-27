import secrets
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, get_password_hash, verify_password
from app.models.user import User
from app.models.file import File
from app.models.share import SharedLink, FilePermission
from app.schemas.share import (
    ShareLinkCreate, ShareLinkResponse,
    ShareUserCreate, FilePermissionResponse,
    PublicShareInfoResponse, PublicFileAccessRequest
)
from app.services.s3_service import s3_service
from app.services.activity_service import activity_service

router = APIRouter(prefix="/share", tags=["File Sharing"])


@router.post("/links", response_model=ShareLinkResponse, status_code=status.HTTP_201_CREATED)
def create_shareable_link(
    request: Request,
    share_in: ShareLinkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == share_in.file_id,
        File.user_id == current_user.id,
        File.is_deleted == False
    ).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found or access denied")

    token = secrets.token_urlsafe(24)
    expires_at = None
    if share_in.expires_in_hours:
        expires_at = datetime.utcnow() + timedelta(hours=share_in.expires_in_hours)

    pwd_hash = None
    if share_in.password and share_in.password.strip():
        pwd_hash = get_password_hash(share_in.password.strip())

    shared_link = SharedLink(
        file_id=file.id,
        created_by_user_id=current_user.id,
        share_token=token,
        permission=share_in.permission,
        expires_at=expires_at,
        password_hash=pwd_hash,
        is_active=True,
        access_count=0
    )
    db.add(shared_link)
    db.commit()
    db.refresh(shared_link)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="SHARE_LINK",
        resource_type="share",
        resource_id=shared_link.id,
        details=f"Created share link for '{file.original_name}' (permission: {share_in.permission})",
        ip_address=client_ip
    )

    base_url = str(request.base_url).rstrip("/")
    # Public link pointing to frontend share route
    share_url = f"{base_url}/share/{token}"

    return ShareLinkResponse(
        id=shared_link.id,
        file_id=file.id,
        file_name=file.original_name,
        file_size=file.file_size,
        mime_type=file.mime_type,
        share_token=token,
        share_url=share_url,
        permission=shared_link.permission,
        expires_at=shared_link.expires_at,
        is_active=shared_link.is_active,
        access_count=shared_link.access_count,
        has_password=bool(shared_link.password_hash),
        created_at=shared_link.created_at
    )


@router.get("/links", response_model=List[ShareLinkResponse])
def list_my_share_links(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    links = db.query(SharedLink).join(File).filter(
        SharedLink.created_by_user_id == current_user.id,
        SharedLink.is_active == True,
        File.is_deleted == False
    ).order_by(SharedLink.created_at.desc()).all()

    base_url = str(request.base_url).rstrip("/")
    result = []
    for l in links:
        result.append(
            ShareLinkResponse(
                id=l.id,
                file_id=l.file.id,
                file_name=l.file.original_name,
                file_size=l.file.file_size,
                mime_type=l.file.mime_type,
                share_token=l.share_token,
                share_url=f"{base_url}/share/{l.share_token}",
                permission=l.permission,
                expires_at=l.expires_at,
                is_active=l.is_active,
                access_count=l.access_count,
                has_password=bool(l.password_hash),
                created_at=l.created_at
            )
        )
    return result


@router.delete("/links/{link_id}")
def revoke_share_link(
    request: Request,
    link_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    link = db.query(SharedLink).filter(
        SharedLink.id == link_id,
        SharedLink.created_by_user_id == current_user.id
    ).first()
    if not link:
        raise HTTPException(status_code=404, detail="Shared link not found")

    link.is_active = False
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="REVOKE_SHARE",
        resource_type="share",
        resource_id=link.id,
        details=f"Revoked share link #{link.id}",
        ip_address=client_ip
    )

    return {"message": "Shared link has been revoked"}


@router.post("/permissions", response_model=FilePermissionResponse, status_code=status.HTTP_201_CREATED)
def share_with_user(
    request: Request,
    share_in: ShareUserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == share_in.file_id,
        File.user_id == current_user.id,
        File.is_deleted == False
    ).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    target_user = db.query(User).filter(User.email == share_in.target_email.lower()).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user with this email does not exist")

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot share a file with yourself")

    # Check if already shared
    existing = db.query(FilePermission).filter(
        FilePermission.file_id == file.id,
        FilePermission.shared_with_user_id == target_user.id
    ).first()
    if existing:
        existing.permission = share_in.permission
        db.commit()
        db.refresh(existing)
        perm_record = existing
    else:
        perm_record = FilePermission(
            file_id=file.id,
            granted_by_user_id=current_user.id,
            shared_with_user_id=target_user.id,
            permission=share_in.permission
        )
        db.add(perm_record)
        db.commit()
        db.refresh(perm_record)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="SHARE_USER",
        resource_type="file",
        resource_id=file.id,
        details=f"Shared '{file.original_name}' with {target_user.email} ({share_in.permission})",
        ip_address=client_ip
    )

    return FilePermissionResponse(
        id=perm_record.id,
        file_id=file.id,
        file_name=file.original_name,
        file_size=file.file_size,
        mime_type=file.mime_type,
        shared_with_email=target_user.email,
        shared_with_name=target_user.full_name,
        granted_by_name=current_user.full_name,
        permission=perm_record.permission,
        created_at=perm_record.created_at
    )


@router.get("/shared-with-me", response_model=List[FilePermissionResponse])
def list_shared_with_me(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    perms = db.query(FilePermission).join(File).filter(
        FilePermission.shared_with_user_id == current_user.id,
        File.is_deleted == False
    ).order_by(FilePermission.created_at.desc()).all()

    return [
        FilePermissionResponse(
            id=p.id,
            file_id=p.file.id,
            file_name=p.file.original_name,
            file_size=p.file.file_size,
            mime_type=p.file.mime_type,
            shared_with_email=current_user.email,
            shared_with_name=current_user.full_name,
            granted_by_name=p.granted_by.full_name,
            permission=p.permission,
            created_at=p.created_at
        )
        for p in perms
    ]


@router.delete("/permissions/{perm_id}")
def remove_file_permission(
    perm_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    perm = db.query(FilePermission).join(File).filter(
        FilePermission.id == perm_id,
        File.user_id == current_user.id
    ).first()
    if not perm:
        raise HTTPException(status_code=404, detail="Permission entry not found")

    db.delete(perm)
    db.commit()
    return {"message": "Access permission revoked"}


# Public link endpoints (no auth token required, verifies share token)
@router.get("/public/{share_token}", response_model=PublicShareInfoResponse)
def get_public_share_info(
    share_token: str,
    db: Session = Depends(get_db)
):
    link = db.query(SharedLink).join(File).filter(
        SharedLink.share_token == share_token,
        SharedLink.is_active == True,
        File.is_deleted == False
    ).first()

    if not link:
        raise HTTPException(status_code=404, detail="Shared link is invalid or has been revoked")

    # Check expiration
    if link.expires_at and link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=410, detail="This shared link has expired")

    file = link.file
    has_pwd = bool(link.password_hash)

    # If no password required, generate download & view URLs immediately
    download_url = None
    view_url = None
    text_content = None

    if not has_pwd:
        link.access_count += 1
        db.commit()

        if link.permission in ["download", "view"]:
            view_url = s3_service.generate_presigned_view_url(file.s3_key, file.mime_type)
        if link.permission == "download":
            download_url = s3_service.generate_presigned_download_url(file.s3_key, file.original_name)

        if file.file_extension in ["txt", "md", "json", "py", "js", "html", "css", "csv"] and file.file_size <= 200 * 1024:
            raw = s3_service.get_file_content(file.s3_key)
            if raw:
                try:
                    text_content = raw.decode("utf-8", errors="replace")
                except Exception:
                    pass

    return PublicShareInfoResponse(
        file_name=file.original_name,
        file_size=file.file_size,
        mime_type=file.mime_type,
        file_extension=file.file_extension,
        permission=link.permission,
        expires_at=link.expires_at,
        created_by_name=link.created_by.full_name,
        is_password_required=has_pwd,
        download_url=download_url,
        view_url=view_url,
        text_content=text_content
    )


@router.post("/public/{share_token}/verify-password", response_model=PublicShareInfoResponse)
def verify_public_share_password(
    share_token: str,
    req: PublicFileAccessRequest,
    db: Session = Depends(get_db)
):
    link = db.query(SharedLink).join(File).filter(
        SharedLink.share_token == share_token,
        SharedLink.is_active == True,
        File.is_deleted == False
    ).first()

    if not link:
        raise HTTPException(status_code=404, detail="Shared link is invalid or has been revoked")

    if link.expires_at and link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=410, detail="This shared link has expired")

    if link.password_hash:
        if not req.password or not verify_password(req.password, link.password_hash):
            raise HTTPException(status_code=401, detail="Incorrect password for shared file")

    link.access_count += 1
    db.commit()

    file = link.file
    view_url = s3_service.generate_presigned_view_url(file.s3_key, file.mime_type)
    download_url = None
    if link.permission == "download":
        download_url = s3_service.generate_presigned_download_url(file.s3_key, file.original_name)

    text_content = None
    if file.file_extension in ["txt", "md", "json", "py", "js", "html", "css", "csv"] and file.file_size <= 200 * 1024:
        raw = s3_service.get_file_content(file.s3_key)
        if raw:
            try:
                text_content = raw.decode("utf-8", errors="replace")
            except Exception:
                pass

    return PublicShareInfoResponse(
        file_name=file.original_name,
        file_size=file.file_size,
        mime_type=file.mime_type,
        file_extension=file.file_extension,
        permission=link.permission,
        expires_at=link.expires_at,
        created_by_name=link.created_by.full_name,
        is_password_required=False,
        download_url=download_url,
        view_url=view_url,
        text_content=text_content
    )
