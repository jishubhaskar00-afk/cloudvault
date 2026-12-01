from fastapi import APIRouter, Depends, File as FastAPIFile, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.entities import File, FileVersion, User
from app.models.enums import ActivityAction, SharePermission
from app.services.access import (
    check_and_reserve_quota,
    finalize_upload_quota,
    log_activity,
    require_file_access,
)
from app.storage.s3_service import generate_s3_key, storage_service, validate_file_type

router = APIRouter(prefix="/versions", tags=["File Versions"])


@router.get("/{file_id}")
def list_versions(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db,
        file_id,
        current_user.id,
        [SharePermission.OWNER, SharePermission.EDITOR, SharePermission.VIEWER],
    )
    versions = (
        db.query(FileVersion)
        .filter(FileVersion.file_id == file.id)
        .order_by(FileVersion.version_number.desc())
        .all()
    )
    return {
        "file_id": file.id,
        "current_version_number": file.current_version_number,
        "versions": [
            {
                "id": v.id,
                "version_number": v.version_number,
                "size_bytes": int(v.size_bytes),
                "mime_type": v.mime_type,
                "checksum": v.checksum,
                "is_current": v.version_number == file.current_version_number,
                "created_at": v.created_at.isoformat(),
            }
            for v in versions
        ],
    }


@router.post("/{file_id}", status_code=status.HTTP_201_CREATED)
async def upload_new_version(
    file_id: str,
    uploaded_file: UploadFile = FastAPIFile(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db, file_id, current_user.id, [SharePermission.OWNER, SharePermission.EDITOR]
    )
    filename = uploaded_file.filename or file.name
    ext, _ = validate_file_type(filename)
    content = await uploaded_file.read()
    size_bytes = len(content)
    if size_bytes == 0:
        raise HTTPException(status_code=400, detail="Empty file")

    check_and_reserve_quota(db, file.owner_id, size_bytes)
    new_key = generate_s3_key(file.owner_id, ext)
    mime_type = uploaded_file.content_type or file.mime_type
    checksum = storage_service.save_bytes(new_key, content, mime_type)

    next_ver = file.current_version_number + 1
    version = FileVersion(
        file_id=file.id,
        version_number=next_ver,
        s3_key=new_key,
        size_bytes=size_bytes,
        mime_type=mime_type,
        checksum=checksum,
        uploaded_by_id=current_user.id,
    )
    db.add(version)
    file.current_version_number = next_ver
    file.s3_key = new_key
    file.size_bytes = size_bytes
    file.mime_type = mime_type
    file.checksum = checksum

    finalize_upload_quota(db, file.owner_id, size_bytes, size_bytes)
    log_activity(
        db, current_user.id, ActivityAction.VERSION_UPLOADED, file_id=file.id, details=f"v{next_ver}"
    )
    db.commit()
    return {"version_number": next_ver, "version_id": version.id}


@router.post("/{file_id}/restore/{version_id}")
def restore_version(
    file_id: str,
    version_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db, file_id, current_user.id, [SharePermission.OWNER, SharePermission.EDITOR]
    )
    target = (
        db.query(FileVersion)
        .filter(FileVersion.id == version_id, FileVersion.file_id == file.id)
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Version not found")

    file.s3_key = target.s3_key
    file.size_bytes = target.size_bytes
    file.mime_type = target.mime_type
    file.checksum = target.checksum
    file.current_version_number = target.version_number

    log_activity(
        db,
        current_user.id,
        ActivityAction.VERSION_RESTORED,
        file_id=file.id,
        details=f"Restored v{target.version_number}",
    )
    db.commit()
    return {"message": f"Restored to version {target.version_number}"}


@router.get("/{file_id}/download/{version_id}")
def download_version(
    file_id: str,
    version_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = require_file_access(
        db, file_id, current_user.id, [SharePermission.OWNER, SharePermission.EDITOR, SharePermission.VIEWER]
    )
    ver = (
        db.query(FileVersion)
        .filter(FileVersion.id == version_id, FileVersion.file_id == file.id)
        .first()
    )
    if not ver:
        raise HTTPException(status_code=404, detail="Version not found")
    data = storage_service.read_bytes(ver.s3_key)
    return Response(
        content=data,
        media_type=ver.mime_type,
        headers={"Content-Disposition": f'attachment; filename="v{ver.version_number}_{file.name}"'},
    )
