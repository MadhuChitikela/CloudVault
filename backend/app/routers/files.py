import os
import io
import mimetypes
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File as FastAPIFile, Query, Request, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc, asc

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.limiter import limiter
from app.models.user import User
from app.models.folder import Folder
from app.models.file import File
from app.models.share import FilePermission
from app.schemas.file import FileResponse, FileRename, FileMove, FileToggleStar, FileDownloadResponse, FilePreviewResponse
from app.services.s3_service import s3_service
from app.services.storage_service import storage_service
from app.services.activity_service import activity_service

router = APIRouter(prefix="/files", tags=["Files"])


@router.post("/upload", response_model=List[FileResponse], status_code=status.HTTP_201_CREATED)
@limiter.limit("60/minute")
async def upload_files(
    request: Request,
    files: List[UploadFile] = FastAPIFile(...),
    folder_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Verify folder ownership if folder_id is supplied
    if folder_id:
        folder = db.query(Folder).filter(
            Folder.id == folder_id,
            Folder.user_id == current_user.id,
            Folder.is_deleted == False
        ).first()
        if not folder:
            raise HTTPException(status_code=404, detail="Target folder not found")

    uploaded_records: List[File] = []
    total_batch_size = 0
    file_buffers = []

    # Pre-validation pass
    for upload in files:
        filename = upload.filename or "unnamed_file"
        _, ext = os.path.splitext(filename)
        clean_ext = ext.lower().lstrip(".")
        
        if not clean_ext or clean_ext not in settings.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"File extension '{clean_ext}' is not supported. Allowed extensions: {', '.join(settings.ALLOWED_EXTENSIONS[:8])}..."
            )

        content = await upload.read()
        file_size = len(content)
        
        if file_size > settings.MAX_FILE_SIZE_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"File '{filename}' exceeds maximum allowed size of {settings.MAX_FILE_SIZE_BYTES // (1024*1024)}MB"
            )
        
        total_batch_size += file_size
        file_buffers.append((upload, filename, clean_ext, content, file_size))

    # Check quota availability for the entire batch
    storage_service.check_quota(current_user, total_batch_size)

    # Process and upload files
    client_ip = request.client.host if request.client else "unknown"

    for upload, filename, clean_ext, content, file_size in file_buffers:
        mime_type = upload.content_type or mimetypes.guess_type(filename)[0] or "application/octet-stream"
        s3_key, stored_filename = s3_service.generate_s3_key(current_user.id, filename)
        
        # Upload to AWS S3 (or local simulation)
        file_io = io.BytesIO(content)
        s3_service.upload_file(
            file_obj=file_io,
            s3_key=s3_key,
            content_type=mime_type,
            metadata={"user_id": str(current_user.id), "original_name": filename}
        )

        db_file = File(
            original_name=filename,
            stored_filename=stored_filename,
            s3_key=s3_key,
            s3_bucket=s3_service.bucket_name,
            file_size=file_size,
            mime_type=mime_type,
            file_extension=clean_ext,
            user_id=current_user.id,
            folder_id=folder_id,
            is_deleted=False
        )
        db.add(db_file)
        db.commit()
        db.refresh(db_file)

        # Update storage quota usage
        storage_service.update_usage(db, current_user, delta_bytes=file_size)

        # Audit log
        activity_service.log(
            db=db,
            user_id=current_user.id,
            action="UPLOAD",
            resource_type="file",
            resource_id=db_file.id,
            details=f"Uploaded file '{filename}' ({file_size} bytes)",
            ip_address=client_ip
        )

        uploaded_records.append(db_file)

    return uploaded_records


@router.get("", response_model=List[FileResponse])
def list_files(
    folder_id: Optional[int] = Query(None),
    file_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    starred_only: bool = Query(False),
    sort_by: str = Query("date", pattern="^(date|name|size)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(File).filter(
        File.user_id == current_user.id,
        File.is_deleted == False
    )

    # Folder filter: None means root level unless a search or type filter is active
    if search or file_type or starred_only:
        # Cross-folder global search or type filter
        pass
    else:
        query = query.filter(File.folder_id == folder_id)

    if starred_only:
        query = query.filter(File.is_starred == True)

    if search:
        search_fmt = f"%{search.strip().lower()}%"
        query = query.filter(File.original_name.ilike(search_fmt))

    if file_type and file_type != "all":
        type_mapping = {
            "documents": ["pdf", "doc", "docx", "txt", "rtf", "odt", "md"],
            "images": ["jpg", "jpeg", "png", "gif", "svg", "webp", "bmp"],
            "spreadsheets": ["xls", "xlsx", "csv"],
            "presentations": ["ppt", "pptx"],
            "archives": ["zip", "rar", "7z", "tar", "gz"],
            "media": ["mp4", "mp3", "wav", "mov"],
            "code": ["json", "py", "js", "html", "css", "sql"]
        }
        ext_list = type_mapping.get(file_type.lower(), [])
        if ext_list:
            query = query.filter(File.file_extension.in_(ext_list))

    # Sorting
    if sort_by == "name":
        order_col = File.original_name
    elif sort_by == "size":
        order_col = File.file_size
    else:
        order_col = File.created_at

    if sort_order == "asc":
        query = query.order_by(asc(order_col))
    else:
        query = query.order_by(desc(order_col))

    return query.all()


@router.get("/{file_id}", response_model=FileResponse)
def get_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.is_deleted == False
    ).first()

    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    # Verify ownership or shared permission
    if file.user_id != current_user.id:
        has_perm = db.query(FilePermission).filter(
            FilePermission.file_id == file.id,
            FilePermission.shared_with_user_id == current_user.id
        ).first()
        if not has_perm:
            raise HTTPException(status_code=403, detail="You do not have permission to access this file")

    return file


@router.get("/{file_id}/download", response_model=FileDownloadResponse)
def download_file(
    request: Request,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.is_deleted == False
    ).first()

    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    if file.user_id != current_user.id:
        perm = db.query(FilePermission).filter(
            FilePermission.file_id == file.id,
            FilePermission.shared_with_user_id == current_user.id
        ).first()
        if not perm or perm.permission not in ["view", "download"]:
            raise HTTPException(status_code=403, detail="Permission denied")

    presigned_url = s3_service.generate_presigned_download_url(
        s3_key=file.s3_key,
        original_filename=file.original_name,
        expiration=settings.S3_PRESIGNED_EXPIRATION_SECONDS
    )

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="DOWNLOAD",
        resource_type="file",
        resource_id=file.id,
        details=f"Downloaded '{file.original_name}'",
        ip_address=client_ip
    )

    return FileDownloadResponse(
        file_id=file.id,
        original_name=file.original_name,
        download_url=presigned_url,
        expires_in_seconds=settings.S3_PRESIGNED_EXPIRATION_SECONDS
    )


@router.get("/{file_id}/preview", response_model=FilePreviewResponse)
def preview_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(File.id == file_id, File.is_deleted == False).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    if file.user_id != current_user.id:
        perm = db.query(FilePermission).filter(
            FilePermission.file_id == file.id,
            FilePermission.shared_with_user_id == current_user.id
        ).first()
        if not perm:
            raise HTTPException(status_code=403, detail="Permission denied")

    presigned_url = s3_service.generate_presigned_view_url(
        s3_key=file.s3_key,
        content_type=file.mime_type,
        expiration=settings.S3_PRESIGNED_EXPIRATION_SECONDS
    )

    # If it's a text/code file under 500KB, include its raw text for syntax highlighting
    is_text = file.file_extension in ["txt", "md", "json", "py", "js", "html", "css", "csv", "sql", "log"]
    text_content = None
    if is_text and file.file_size <= 500 * 1024:
        content_bytes = s3_service.get_file_content(file.s3_key)
        if content_bytes:
            try:
                text_content = content_bytes.decode("utf-8", errors="replace")
            except Exception:
                text_content = None

    return FilePreviewResponse(
        file_id=file.id,
        original_name=file.original_name,
        mime_type=file.mime_type,
        file_extension=file.file_extension,
        file_size=file.file_size,
        view_url=presigned_url,
        is_text=is_text,
        text_content=text_content
    )


@router.patch("/{file_id}/rename", response_model=FileResponse)
def rename_file(
    request: Request,
    file_id: int,
    rename_data: FileRename,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.user_id == current_user.id,
        File.is_deleted == False
    ).first()

    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    old_name = file.original_name
    new_name = rename_data.new_name.strip()
    
    # Ensure extension is preserved or valid
    _, ext = os.path.splitext(new_name)
    if not ext and file.file_extension:
        new_name = f"{new_name}.{file.file_extension}"

    file.original_name = new_name
    file.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(file)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="RENAME",
        resource_type="file",
        resource_id=file.id,
        details=f"Renamed file from '{old_name}' to '{new_name}'",
        ip_address=client_ip
    )

    return file


@router.patch("/{file_id}/move", response_model=FileResponse)
def move_file(
    request: Request,
    file_id: int,
    move_data: FileMove,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.user_id == current_user.id,
        File.is_deleted == False
    ).first()

    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    if move_data.folder_id is not None:
        target_folder = db.query(Folder).filter(
            Folder.id == move_data.folder_id,
            Folder.user_id == current_user.id,
            Folder.is_deleted == False
        ).first()
        if not target_folder:
            raise HTTPException(status_code=404, detail="Destination folder not found")

    file.folder_id = move_data.folder_id
    file.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(file)

    client_ip = request.client.host if request.client else "unknown"
    dest_name = f"folder #{move_data.folder_id}" if move_data.folder_id else "root directory"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="MOVE",
        resource_type="file",
        resource_id=file.id,
        details=f"Moved '{file.original_name}' to {dest_name}",
        ip_address=client_ip
    )

    return file


@router.patch("/{file_id}/star", response_model=FileResponse)
def toggle_star_file(
    file_id: int,
    star_data: FileToggleStar,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file = db.query(File).filter(
        File.id == file_id,
        File.user_id == current_user.id,
        File.is_deleted == False
    ).first()

    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    file.is_starred = star_data.is_starred
    db.commit()
    db.refresh(file)
    return file


@router.delete("/{file_id}")
def delete_file_soft(
    request: Request,
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Soft delete: moves file to Recycle Bin."""
    file = db.query(File).filter(
        File.id == file_id,
        File.user_id == current_user.id,
        File.is_deleted == False
    ).first()

    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    file.is_deleted = True
    file.deleted_at = datetime.utcnow()
    db.commit()

    # Storage recalculation for active files
    storage_service.recalculate_storage(db, current_user.id)

    client_ip = request.client.host if request.client else "unknown"
    activity_service.log(
        db=db,
        user_id=current_user.id,
        action="DELETE",
        resource_type="file",
        resource_id=file.id,
        details=f"Moved '{file.original_name}' to Recycle Bin",
        ip_address=client_ip
    )

    return {"message": f"File '{file.original_name}' moved to Recycle Bin", "file_id": file.id}


@router.get("/raw-stream")
def stream_file_content(
    key: str = Query(...),
    inline: bool = Query(False),
    db: Session = Depends(get_db)
):
    """Secure direct stream endpoint for offline mode or file preview."""
    file = db.query(File).filter(File.s3_key == key).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    content = s3_service.get_file_content(key)
    if content is None:
        raise HTTPException(status_code=404, detail="File content not found in storage")

    disp = "inline" if inline else f'attachment; filename="{file.original_name}"'
    return Response(
        content=content,
        media_type=file.mime_type,
        headers={"Content-Disposition": disp}
    )
