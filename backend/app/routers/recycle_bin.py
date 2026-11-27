from datetime import datetime
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.folder import Folder
from app.models.file import File
from app.schemas.file import FileResponse
from app.schemas.folder import FolderResponse
from app.services.s3_service import s3_service
from app.services.storage_service import storage_service
from app.services.activity_service import activity_service

router = APIRouter(prefix="/recycle-bin", tags=["Recycle Bin"])


@router.get("")
def list_recycle_bin(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """Retrieve all soft-deleted files and folders."""
    files = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == True
    ).order_by(File.deleted_at.desc()).all()

    folders = db.query(Folder).filter(
        Folder.user_id == current_user.id,
        Folder.is_deleted == True
    ).order_by(Folder.deleted_at.desc()).all()

    return {
        "files": [FileResponse.model_validate(f) for f in files],
        "folders": [FolderResponse.model_validate(f) for f in folders],
        "total_items": len(files) + len(folders)
    }


@router.post("/files/{file_id}/restore")
def restore_file(
    request: Request,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.user_id == current_user.id,
        File.is_deleted == True
    ).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found in Recycle Bin")

    # If folder was deleted, move restored file to root
    if file.folder_id:
        parent_folder = db.query(Folder).filter(
            Folder.id == file.folder_id,
            Folder.is_deleted == False
        ).first()
        if not parent_folder:
            file.folder_id = None

    # Check if storage quota allows restoring file
    storage_service.check_quota(current_user, file.file_size)

    file.is_deleted = False
    file.deleted_at = None
    db.commit()

    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="RESTORE",
        resource_type="file",
        resource_id=file.id,
        details=f"Restored file '{file.original_name}'",
        ip_address=client_ip
    )

    return {"message": f"File '{file.original_name}' restored successfully"}


@router.post("/folders/{folder_id}/restore")
def restore_folder(
    request: Request,
    folder_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folder = db.query(Folder).filter(
        Folder.id == folder_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == True
    ).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found in Recycle Bin")

    def restore_recursive(f_id: int):
        f = db.query(Folder).filter(Folder.id == f_id).first()
        if f:
            f.is_deleted = False
            f.deleted_at = None
            # Restore files
            db.query(File).filter(File.folder_id == f_id, File.is_deleted == True).update({
                File.is_deleted: False,
                File.deleted_at: None
            })
            # Restore subfolders
            subs = db.query(Folder).filter(Folder.parent_id == f_id, Folder.is_deleted == True).all()
            for sub in subs:
                restore_recursive(sub.id)

    restore_recursive(folder_id)
    db.commit()

    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="RESTORE",
        resource_type="folder",
        resource_id=folder.id,
        details=f"Restored folder '{folder.name}' and contents",
        ip_address=client_ip
    )

    return {"message": f"Folder '{folder.name}' restored successfully"}


@router.delete("/files/{file_id}/permanent")
def delete_file_permanent(
    request: Request,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.user_id == current_user.id,
        File.is_deleted == True
    ).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found in Recycle Bin")

    # Delete actual file from AWS S3 object storage
    s3_service.delete_file(file.s3_key)

    filename = file.original_name
    db.delete(file)
    db.commit()

    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="PERMANENT_DELETE",
        resource_type="file",
        resource_id=file_id,
        details=f"Permanently deleted '{filename}' from S3 and database",
        ip_address=client_ip
    )

    return {"message": f"File '{filename}' permanently deleted"}


@router.delete("/folders/{folder_id}/permanent")
def delete_folder_permanent(
    request: Request,
    folder_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folder = db.query(Folder).filter(
        Folder.id == folder_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == True
    ).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found in Recycle Bin")

    # Delete files in this folder and subfolders from S3
    def delete_recursive(f_id: int):
        files = db.query(File).filter(File.folder_id == f_id).all()
        for f in files:
            s3_service.delete_file(f.s3_key)
            db.delete(f)
        
        subs = db.query(Folder).filter(Folder.parent_id == f_id).all()
        for sub in subs:
            delete_recursive(sub.id)
            db.delete(sub)

    delete_recursive(folder_id)
    folder_name = folder.name
    db.delete(folder)
    db.commit()

    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="PERMANENT_DELETE",
        resource_type="folder",
        resource_id=folder_id,
        details=f"Permanently deleted folder '{folder_name}' and all contents",
        ip_address=client_ip
    )

    return {"message": f"Folder '{folder_name}' permanently deleted"}


@router.delete("/empty")
def empty_recycle_bin(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    files = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == True
    ).all()

    for f in files:
        s3_service.delete_file(f.s3_key)
        db.delete(f)

    folders = db.query(Folder).filter(
        Folder.user_id == current_user.id,
        Folder.is_deleted == True
    ).all()

    for fldr in folders:
        db.delete(fldr)

    db.commit()
    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="PERMANENT_DELETE",
        resource_type="recycle_bin",
        resource_id=None,
        details=f"Emptied Recycle Bin ({len(files)} files, {len(folders)} folders)",
        ip_address=client_ip
    )

    return {"message": f"Recycle Bin emptied successfully ({len(files)} files removed)"}
