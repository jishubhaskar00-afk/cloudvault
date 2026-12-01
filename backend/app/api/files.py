from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, File as FastAPIFile, Form, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.entities import (
    Favorite,
    File,
    FileShare,
    FileVersion,
    Folder,
    RecentFile,
    RecycleBinItem,
    StorageUsage,
    UploadSession,
    User,
)
from app.models.enums import ActivityAction, SharePermission, UploadStatus
from app.schemas.schemas import FileUpdateRequest, UploadCompleteRequest, UploadInitRequest
from app.services.access import (
    check_and_reserve_quota,
    finalize_upload_quota,
    log_activity,
    log_audit,
    require_file_access,
)
from app.storage.s3_service import (
    generate_s3_key,
    storage_service,
    validate_file_type,
)

router = APIRouter(prefix="/files", tags=["Files"])


def serialize_file(file: File, db: Session, user_id: str) -> dict:
    is_fav = (
        db.query(Favorite)
        .filter(Favorite.user_id == user_id, Favorite.file_id == file.id)
        .first()
        is not None
    )
    share_count = db.query(FileShare).filter(FileShare.file_id == file.id).count()
    return {
        "id": file.id,
        "name": file.name,
        "extension": file.extension,
        "mime_type": file.mime_type,
        "category": file.category,
        "size_bytes": int(file.size_bytes),
        "current_version_number": file.current_version_number,
        "owner_id": file.owner_id,
        "owner_name": file.owner.profile.full_name if file.owner and file.owner.profile else "Owner",
        "folder_id": file.folder_id,
        "is_favorite": is_fav,
        "is_shared": share_count > 0,
        "is_deleted": file.is_deleted,
        "created_at": file.created_at.isoformat(),
        "updated_at": file.updated_at.isoformat(),
    }


@router.get("")
def list_files(
    folder_id: Optional[str] = None,
    category: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(File).filter(File.owner_id == current_user.id, File.is_deleted == False)
    if folder_id:
        query = query.filter(File.folder_id == folder_id)
    elif not category:
        query = query.filter(File.folder_id.is_(None))
    if category and category != "all":
        query = query.filter(File.category == category)

    files = query.order_by(File.updated_at.desc()).all()
    return {"files": [serialize_file(f, db, current_user.id) for f in files]}


@router.post("/upload-init")
def upload_init(
    payload: UploadInitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        ext, category = validate_file_type(payload.file_name)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if payload.size_bytes > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds maximum allowed size")

    check_and_reserve_quota(db, current_user.id, payload.size_bytes)
    s3_key = generate_s3_key(current_user.id, ext)

    session = UploadSession(
        user_id=current_user.id,
        folder_id=payload.folder_id,
        file_name=payload.file_name,
        mime_type=payload.mime_type,
        expected_size_bytes=payload.size_bytes,
        s3_key=s3_key,
        status=UploadStatus.PENDING,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    presigned_url = storage_service.create_presigned_upload_url(s3_key, payload.mime_type)
    return {
        "session_id": session.id,
        "s3_key": s3_key,
        "presigned_upload_url": presigned_url,
        "upload_mode": "s3" if presigned_url else "direct",
    }


@router.post("/upload-complete", status_code=status.HTTP_201_CREATED)
def upload_complete(
    payload: UploadCompleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(UploadSession)
        .filter(UploadSession.id == payload.session_id, UploadSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Upload session not found")
    if session.status == UploadStatus.COMPLETED:
        raise HTTPException(status_code=400, detail="Upload session already completed")

    ext, category = validate_file_type(session.file_name)
    file_rec = File(
        name=session.file_name,
        extension=ext,
        mime_type=session.mime_type,
        category=category,
        size_bytes=session.expected_size_bytes,
        s3_key=session.s3_key,
        checksum=payload.checksum,
        owner_id=current_user.id,
        folder_id=session.folder_id,
        current_version_number=1,
    )
    db.add(file_rec)
    db.flush()

    db.add(
        FileVersion(
            file_id=file_rec.id,
            version_number=1,
            s3_key=session.s3_key,
            size_bytes=session.expected_size_bytes,
            mime_type=session.mime_type,
            checksum=payload.checksum,
            uploaded_by_id=current_user.id,
        )
    )
    session.status = UploadStatus.COMPLETED
    finalize_upload_quota(db, current_user.id, session.expected_size_bytes, session.expected_size_bytes)
    log_activity(db, current_user.id, ActivityAction.UPLOADED, file_id=file_rec.id, details=file_rec.name)
    db.commit()
    db.refresh(file_rec)
    return {"file": serialize_file(file_rec, db, current_user.id)}


@router.post("/upload-direct", status_code=status.HTTP_201_CREATED)
async def upload_direct(
    uploaded_file: UploadFile = FastAPIFile(...),
    folder_id: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filename = uploaded_file.filename or "untitled.txt"
    try:
        ext, category = validate_file_type(filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    content = await uploaded_file.read()
    size_bytes = len(content)
    if size_bytes == 0:
        raise HTTPException(status_code=400, detail="Cannot upload an empty file")
    if size_bytes > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds maximum upload limit")

    if folder_id:
        folder = (
            db.query(Folder)
            .filter(Folder.id == folder_id, Folder.owner_id == current_user.id, Folder.is_deleted == False)
            .first()
        )
        if not folder:
            raise HTTPException(status_code=404, detail="Target folder not found")

    check_and_reserve_quota(db, current_user.id, size_bytes)
    s3_key = generate_s3_key(current_user.id, ext)
    mime_type = uploaded_file.content_type or "application/octet-stream"
    checksum = storage_service.save_bytes(s3_key, content, mime_type)

    file_rec = File(
        name=filename,
        extension=ext,
        mime_type=mime_type,
        category=category,
        size_bytes=size_bytes,
        s3_key=s3_key,
        checksum=checksum,
        owner_id=current_user.id,
        folder_id=folder_id or None,
        current_version_number=1,
    )
    db.add(file_rec)
    db.flush()

    db.add(
        FileVersion(
            file_id=file_rec.id,
            version_number=1,
            s3_key=s3_key,
            size_bytes=size_bytes,
            mime_type=mime_type,
            checksum=checksum,
            uploaded_by_id=current_user.id,
        )
    )
    finalize_upload_quota(db, current_user.id, size_bytes, size_bytes)
    log_activity(db, current_user.id, ActivityAction.UPLOADED, file_id=file_rec.id, details=filename)
    db.commit()
    db.refresh(file_rec)
    return {"file": serialize_file(file_rec, db, current_user.id)}


@router.get("/{file_id}")
def get_file_details(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db,
        file_id,
        current_user.id,
        [SharePermission.OWNER, SharePermission.EDITOR, SharePermission.VIEWER, SharePermission.COMMENTER],
    )
    # Record recent access
    recent = (
        db.query(RecentFile)
        .filter(RecentFile.user_id == current_user.id, RecentFile.file_id == file.id)
        .first()
    )
    if recent:
        recent.accessed_at = datetime.now(timezone.utc)
    else:
        db.add(RecentFile(user_id=current_user.id, file_id=file.id))
    db.commit()
    return {"file": serialize_file(file, db, current_user.id)}


@router.get("/{file_id}/download")
def download_file(
    file_id: str,
    inline: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db,
        file_id,
        current_user.id,
        [SharePermission.OWNER, SharePermission.EDITOR, SharePermission.VIEWER],
    )
    log_activity(db, current_user.id, ActivityAction.DOWNLOADED, file_id=file.id, details=file.name)
    db.commit()

    presigned = storage_service.create_presigned_download_url(file.s3_key, file.name, inline=inline)
    if presigned:
        return {"download_url": presigned}

    try:
        data = storage_service.read_bytes(file.s3_key)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="File blob not found in storage")

    # Never serve potentially dangerous HTML/SVG inline unless explicitly safe
    safe_inline = inline and file.extension in {"png", "jpg", "jpeg", "webp", "pdf", "txt", "mp4", "webm", "mp3", "wav"}
    disp = f'inline; filename="{file.name}"' if safe_inline else f'attachment; filename="{file.name}"'
    return Response(
        content=data,
        media_type=file.mime_type,
        headers={
            "Content-Disposition": disp,
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.patch("/{file_id}")
def update_file(
    file_id: str,
    payload: FileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db, file_id, current_user.id, [SharePermission.OWNER, SharePermission.EDITOR]
    )
    if payload.name is not None:
        file.name = payload.name.strip()
        log_activity(db, current_user.id, ActivityAction.RENAMED, file_id=file.id, details=file.name)
    if payload.folder_id is not None:
        file.folder_id = payload.folder_id or None
        log_activity(db, current_user.id, ActivityAction.MOVED, file_id=file.id)
    db.commit()
    db.refresh(file)
    return {"file": serialize_file(file, db, current_user.id)}


@router.post("/{file_id}/copy", status_code=status.HTTP_201_CREATED)
def copy_file(
    file_id: str,
    folder_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    src = require_file_access(
        db, file_id, current_user.id, [SharePermission.OWNER, SharePermission.EDITOR, SharePermission.VIEWER]
    )
    check_and_reserve_quota(db, current_user.id, src.size_bytes)
    new_key = generate_s3_key(current_user.id, src.extension)
    storage_service.copy_object(src.s3_key, new_key)

    copied = File(
        name=f"Copy of {src.name}",
        extension=src.extension,
        mime_type=src.mime_type,
        category=src.category,
        size_bytes=src.size_bytes,
        s3_key=new_key,
        checksum=src.checksum,
        owner_id=current_user.id,
        folder_id=folder_id if folder_id is not None else src.folder_id,
        current_version_number=1,
    )
    db.add(copied)
    db.flush()
    db.add(
        FileVersion(
            file_id=copied.id,
            version_number=1,
            s3_key=new_key,
            size_bytes=copied.size_bytes,
            mime_type=copied.mime_type,
            checksum=copied.checksum,
            uploaded_by_id=current_user.id,
        )
    )
    finalize_upload_quota(db, current_user.id, src.size_bytes, src.size_bytes)
    log_activity(db, current_user.id, ActivityAction.COPIED, file_id=copied.id, details=copied.name)
    db.commit()
    db.refresh(copied)
    return {"file": serialize_file(copied, db, current_user.id)}


@router.delete("/{file_id}")
def soft_delete_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(db, file_id, current_user.id, [SharePermission.OWNER])
    now = datetime.now(timezone.utc)
    file.is_deleted = True
    file.deleted_at = now
    db.add(
        RecycleBinItem(
            user_id=current_user.id,
            item_type="FILE",
            item_id=file.id,
            item_name=file.name,
            deleted_at=now,
            purge_after=now + timedelta(days=settings.RECYCLE_BIN_RETENTION_DAYS),
        )
    )
    log_activity(db, current_user.id, ActivityAction.DELETED, file_id=file.id, details=file.name)
    db.commit()
    return {"message": "File moved to Recycle Bin"}


@router.post("/{file_id}/restore")
def restore_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = (
        db.query(File)
        .filter(File.id == file_id, File.owner_id == current_user.id, File.is_deleted == True)
        .first()
    )
    if not file:
        raise HTTPException(status_code=404, detail="File not found in Recycle Bin")

    file.is_deleted = False
    file.deleted_at = None
    db.query(RecycleBinItem).filter(
        RecycleBinItem.item_type == "FILE", RecycleBinItem.item_id == file.id
    ).delete()
    log_activity(db, current_user.id, ActivityAction.RESTORED, file_id=file.id, details=file.name)
    db.commit()
    db.refresh(file)
    return {"file": serialize_file(file, db, current_user.id)}
