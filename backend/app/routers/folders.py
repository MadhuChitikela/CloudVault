from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.folder import Folder
from app.models.file import File
from app.schemas.folder import FolderCreate, FolderRename, FolderMove, FolderResponse, BreadcrumbItem
from app.services.activity_service import activity_service
from app.services.storage_service import storage_service

router = APIRouter(prefix="/folders", tags=["Folders"])


def get_folder_breadcrumbs(db: Session, folder_id: Optional[int], user_id: int) -> List[BreadcrumbItem]:
    """Trace breadcrumbs from current folder up to root."""
    breadcrumbs = [BreadcrumbItem(id=None, name="All Files")]
    if not folder_id:
        return breadcrumbs

    chain = []
    curr_id = folder_id
    visited = set()

    while curr_id and curr_id not in visited:
        visited.add(curr_id)
        f = db.query(Folder).filter(
            Folder.id == curr_id,
            Folder.user_id == user_id,
            Folder.is_deleted == False
        ).first()
        if not f:
            break
        chain.append(BreadcrumbItem(id=f.id, name=f.name))
        curr_id = f.parent_id

    # Reverse chain so root is at the beginning
    breadcrumbs.extend(reversed(chain))
    return breadcrumbs


def is_descendant(db: Session, parent_id: int, child_id: int, user_id: int) -> bool:
    """Check if child_id is inside or equal to parent_id tree (cycle detection)."""
    if parent_id == child_id:
        return True
    
    curr_id = child_id
    visited = set()
    while curr_id and curr_id not in visited:
        visited.add(curr_id)
        f = db.query(Folder).filter(
            Folder.id == curr_id,
            Folder.user_id == user_id
        ).first()
        if not f:
            break
        if f.parent_id == parent_id:
            return True
        curr_id = f.parent_id
    return False


@router.post("", response_model=FolderResponse, status_code=status.HTTP_201_CREATED)
def create_folder(
    request: Request,
    folder_in: FolderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if folder_in.parent_id:
        parent = db.query(Folder).filter(
            Folder.id == folder_in.parent_id,
            Folder.user_id == current_user.id,
            Folder.is_deleted == False
        ).first()
        if not parent:
            raise HTTPException(status_code=404, detail="Parent folder not found")

    # Check for duplicate folder name in same parent
    existing = db.query(Folder).filter(
        Folder.name == folder_in.name.strip(),
        Folder.parent_id == folder_in.parent_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="A folder with this name already exists in this location")

    new_folder = Folder(
        name=folder_in.name.strip(),
        parent_id=folder_in.parent_id,
        user_id=current_user.id,
        is_deleted=False
    )
    db.add(new_folder)
    db.commit()
    db.refresh(new_folder)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="CREATE_FOLDER",
        resource_type="folder",
        resource_id=new_folder.id,
        details=f"Created folder '{new_folder.name}'",
        ip_address=client_ip
    )

    storage_service.recalculate_storage(db, current_user.id)

    resp = FolderResponse.model_validate(new_folder)
    resp.item_count = 0
    return resp


@router.get("", response_model=List[FolderResponse])
def list_folders(
    parent_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folders = db.query(Folder).filter(
        Folder.user_id == current_user.id,
        Folder.parent_id == parent_id,
        Folder.is_deleted == False
    ).order_by(Folder.name.asc()).all()

    result = []
    for f in folders:
        # Count subfolders and files
        files_count = db.query(File).filter(File.folder_id == f.id, File.is_deleted == False).count()
        subfolders_count = db.query(Folder).filter(Folder.parent_id == f.id, Folder.is_deleted == False).count()
        
        folder_item = FolderResponse.model_validate(f)
        folder_item.item_count = files_count + subfolders_count
        result.append(folder_item)

    return result


@router.get("/tree")
def get_folder_tree(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve full active folder tree for navigation and moving files."""
    folders = db.query(Folder).filter(
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).order_by(Folder.name.asc()).all()

    return [
        {
            "id": f.id,
            "name": f.name,
            "parent_id": f.parent_id
        }
        for f in folders
    ]


@router.get("/{folder_id}")
def get_folder_details(
    folder_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folder = db.query(Folder).filter(
        Folder.id == folder_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    breadcrumbs = get_folder_breadcrumbs(db, folder_id, current_user.id)
    files_count = db.query(File).filter(File.folder_id == folder.id, File.is_deleted == False).count()
    subfolders_count = db.query(Folder).filter(Folder.parent_id == folder.id, Folder.is_deleted == False).count()

    resp = FolderResponse.model_validate(folder)
    resp.item_count = files_count + subfolders_count

    return {
        "folder": resp,
        "breadcrumbs": breadcrumbs
    }


@router.patch("/{folder_id}/rename", response_model=FolderResponse)
def rename_folder(
    request: Request,
    folder_id: int,
    rename_data: FolderRename,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folder = db.query(Folder).filter(
        Folder.id == folder_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    old_name = folder.name
    folder.name = rename_data.name.strip()
    folder.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(folder)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="RENAME",
        resource_type="folder",
        resource_id=folder.id,
        details=f"Renamed folder from '{old_name}' to '{folder.name}'",
        ip_address=client_ip
    )

    resp = FolderResponse.model_validate(folder)
    return resp


@router.patch("/{folder_id}/move", response_model=FolderResponse)
def move_folder(
    request: Request,
    folder_id: int,
    move_data: FolderMove,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folder = db.query(Folder).filter(
        Folder.id == folder_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    if move_data.parent_id is not None:
        if move_data.parent_id == folder_id:
            raise HTTPException(status_code=400, detail="Cannot move folder into itself")
        
        # Cycle prevention
        if is_descendant(db, folder_id, move_data.parent_id, current_user.id):
            raise HTTPException(status_code=400, detail="Cannot move folder into one of its subfolders")

        parent = db.query(Folder).filter(
            Folder.id == move_data.parent_id,
            Folder.user_id == current_user.id,
            Folder.is_deleted == False
        ).first()
        if not parent:
            raise HTTPException(status_code=404, detail="Target destination folder not found")

    folder.parent_id = move_data.parent_id
    folder.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(folder)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="MOVE",
        resource_type="folder",
        resource_id=folder.id,
        details=f"Moved folder '{folder.name}'",
        ip_address=client_ip
    )

    return FolderResponse.model_validate(folder)


@router.delete("/{folder_id}")
def delete_folder(
    request: Request,
    folder_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    folder = db.query(Folder).filter(
        Folder.id == folder_id,
        Folder.user_id == current_user.id,
        Folder.is_deleted == False
    ).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    # Recursive soft delete folder and all children
    def soft_delete_folder_recursive(f_id: int):
        f = db.query(Folder).filter(Folder.id == f_id).first()
        if f:
            f.is_deleted = True
            f.deleted_at = datetime.utcnow()
            # Mark contained files as deleted
            db.query(File).filter(File.folder_id == f_id).update({
                File.is_deleted: True,
                File.deleted_at: datetime.utcnow()
            })
            # Find subfolders
            subs = db.query(Folder).filter(Folder.parent_id == f_id, Folder.is_deleted == False).all()
            for sub in subs:
                soft_delete_folder_recursive(sub.id)

    soft_delete_folder_recursive(folder_id)
    db.commit()

    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="DELETE",
        resource_type="folder",
        resource_id=folder_id,
        details=f"Moved folder '{folder.name}' and contents to Recycle Bin",
        ip_address=client_ip
    )

    return {"message": f"Folder '{folder.name}' moved to Recycle Bin"}
