from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.api.files import serialize_file
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.entities import (
    Favorite,
    File,
    FileActivity,
    FileShare,
    Folder,
    RecentFile,
    RecycleBinItem,
    StorageUsage,
    User,
)
from app.services.access import get_user_quota_bytes
from app.storage.s3_service import storage_service

router = APIRouter(prefix="/drive", tags=["Drive & Storage"])


@router.get("/search")
def search_drive(
    q: Optional[str] = None,
    category: Optional[str] = None,
    extension: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(File).filter(File.owner_id == current_user.id, File.is_deleted == False)
    if q:
        query = query.filter(File.name.ilike(f"%{q}%"))
    if category and category != "all":
        query = query.filter(File.category == category)
    if extension:
        query = query.filter(File.extension == extension.lower().lstrip("."))

    files = query.order_by(File.updated_at.desc()).limit(100).all()

    f_query = db.query(Folder).filter(Folder.owner_id == current_user.id, Folder.is_deleted == False)
    if q:
        f_query = f_query.filter(Folder.name.ilike(f"%{q}%"))
    folders = f_query.order_by(Folder.name.asc()).limit(50).all() if q else []

    return {
        "files": [serialize_file(f, db, current_user.id) for f in files],
        "folders": [
            {"id": fld.id, "name": fld.name, "color": fld.color, "updated_at": fld.updated_at.isoformat()}
            for fld in folders
        ],
    }


@router.post("/favorite/{file_id}")
def toggle_favorite(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file = db.query(File).filter(File.id == file_id, File.is_deleted == False).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    existing = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.file_id == file.id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"is_favorite": False}

    db.add(Favorite(user_id=current_user.id, file_id=file.id))
    db.commit()
    return {"is_favorite": True}


@router.get("/favorites")
def list_favorites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    favs = db.query(Favorite).filter(Favorite.user_id == current_user.id).all()
    files = [
        serialize_file(f.file, db, current_user.id)
        for f in favs
        if f.file and not f.file.is_deleted
    ]
    return {"files": files}


@router.get("/recent")
def list_recent(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recents = (
        db.query(RecentFile)
        .filter(RecentFile.user_id == current_user.id)
        .order_by(RecentFile.accessed_at.desc())
        .limit(20)
        .all()
    )
    files = [
        serialize_file(r.file, db, current_user.id)
        for r in recents
        if r.file and not r.file.is_deleted
    ]
    if not files:
        # Also include recently uploaded files
        latest = (
            db.query(File)
            .filter(File.owner_id == current_user.id, File.is_deleted == False)
            .order_by(File.updated_at.desc())
            .limit(15)
            .all()
        )
        files = [serialize_file(f, db, current_user.id) for f in latest]
    return {"files": files}


@router.get("/trash")
def list_trash(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted_files = (
        db.query(File)
        .filter(File.owner_id == current_user.id, File.is_deleted == True)
        .order_by(File.deleted_at.desc())
        .all()
    )
    deleted_folders = (
        db.query(Folder)
        .filter(Folder.owner_id == current_user.id, Folder.is_deleted == True)
        .order_by(Folder.deleted_at.desc())
        .all()
    )
    return {
        "files": [serialize_file(f, db, current_user.id) for f in deleted_files],
        "folders": [
            {
                "id": fld.id,
                "name": fld.name,
                "color": fld.color,
                "deleted_at": fld.deleted_at.isoformat() if fld.deleted_at else None,
            }
            for fld in deleted_folders
        ],
    }


@router.delete("/trash/file/{file_id}")
def permanently_delete_file(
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

    # Delete all versions from storage
    freed_bytes = 0
    for v in file.versions:
        storage_service.delete_object(v.s3_key)
        freed_bytes += int(v.size_bytes)

    usage = db.query(StorageUsage).filter(StorageUsage.user_id == current_user.id).first()
    if usage:
        usage.used_bytes = max(0, usage.used_bytes - freed_bytes)

    db.query(RecycleBinItem).filter(
        RecycleBinItem.item_type == "FILE", RecycleBinItem.item_id == file.id
    ).delete()
    db.delete(file)
    db.commit()
    return {"message": "File permanently deleted", "freed_bytes": freed_bytes}


@router.delete("/trash/empty")
def empty_trash(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted_files = (
        db.query(File)
        .filter(File.owner_id == current_user.id, File.is_deleted == True)
        .all()
    )
    freed_bytes = 0
    for file in deleted_files:
        for v in file.versions:
            storage_service.delete_object(v.s3_key)
            freed_bytes += int(v.size_bytes)
        db.delete(file)

    deleted_folders = (
        db.query(Folder)
        .filter(Folder.owner_id == current_user.id, Folder.is_deleted == True)
        .all()
    )
    for fld in deleted_folders:
        db.delete(fld)

    usage = db.query(StorageUsage).filter(StorageUsage.user_id == current_user.id).first()
    if usage:
        usage.used_bytes = max(0, usage.used_bytes - freed_bytes)

    db.query(RecycleBinItem).filter(RecycleBinItem.user_id == current_user.id).delete()
    db.commit()
    return {"message": "Recycle Bin emptied", "freed_bytes": freed_bytes}


@router.get("/storage")
def get_storage_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quota_bytes = get_user_quota_bytes(db, current_user.id)
    usage = db.query(StorageUsage).filter(StorageUsage.user_id == current_user.id).first()
    used_bytes = int(usage.used_bytes) if usage else 0

    breakdown_rows = (
        db.query(File.category, func.sum(File.size_bytes), func.count(File.id))
        .filter(File.owner_id == current_user.id, File.is_deleted == False)
        .group_by(File.category)
        .all()
    )
    breakdown = [
        {"category": row[0], "bytes": int(row[1] or 0), "count": int(row[2] or 0)}
        for row in breakdown_rows
    ]

    largest_files = (
        db.query(File)
        .filter(File.owner_id == current_user.id, File.is_deleted == False)
        .order_by(File.size_bytes.desc())
        .limit(5)
        .all()
    )

    total_files = db.query(File).filter(File.owner_id == current_user.id, File.is_deleted == False).count()
    total_folders = db.query(Folder).filter(Folder.owner_id == current_user.id, Folder.is_deleted == False).count()
    shared_count = db.query(FileShare).filter(FileShare.shared_by_id == current_user.id).count()

    return {
        "quota_bytes": quota_bytes,
        "used_bytes": used_bytes,
        "remaining_bytes": max(0, quota_bytes - used_bytes),
        "percentage": round((used_bytes / quota_bytes) * 100, 2) if quota_bytes > 0 else 0,
        "total_files": total_files,
        "total_folders": total_folders,
        "shared_files_count": shared_count,
        "breakdown": breakdown,
        "largest_files": [serialize_file(f, db, current_user.id) for f in largest_files],
    }


@router.get("/activity")
def get_activity(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(FileActivity)
        .filter(FileActivity.user_id == current_user.id)
        .order_by(FileActivity.created_at.desc())
        .limit(25)
        .all()
    )
    return {
        "activities": [
            {
                "id": a.id,
                "action": a.action.value,
                "details": a.details,
                "file_id": a.file_id,
                "created_at": a.created_at.isoformat(),
            }
            for a in rows
        ]
    }
