from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.entities import Folder, File, RecycleBinItem, User
from app.models.enums import ActivityAction
from app.schemas.schemas import FolderCreateRequest, FolderUpdateRequest
from app.services.access import log_activity

router = APIRouter(prefix="/folders", tags=["Folders"])


def _serialize_folder(folder: Folder) -> dict:
    return {
        "id": folder.id,
        "name": folder.name,
        "parent_id": folder.parent_id,
        "color": folder.color,
        "owner_id": folder.owner_id,
        "is_deleted": folder.is_deleted,
        "created_at": folder.created_at.isoformat(),
        "updated_at": folder.updated_at.isoformat(),
    }


@router.get("")
def list_folders(
    parent_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Folder).filter(
        Folder.owner_id == current_user.id,
        Folder.is_deleted == False,
    )
    if parent_id:
        query = query.filter(Folder.parent_id == parent_id)
    else:
        query = query.filter(Folder.parent_id.is_(None))

    folders = query.order_by(Folder.name.asc()).all()

    # Build breadcrumb trail
    breadcrumbs = []
    curr = parent_id
    while curr:
        f = db.query(Folder).filter(Folder.id == curr, Folder.owner_id == current_user.id).first()
        if not f:
            break
        breadcrumbs.insert(0, {"id": f.id, "name": f.name})
        curr = f.parent_id

    return {
        "folders": [_serialize_folder(f) for f in folders],
        "breadcrumbs": breadcrumbs,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_folder(
    payload: FolderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.parent_id:
        parent = (
            db.query(Folder)
            .filter(
                Folder.id == payload.parent_id,
                Folder.owner_id == current_user.id,
                Folder.is_deleted == False,
            )
            .first()
        )
        if not parent:
            raise HTTPException(status_code=404, detail="Parent folder not found")

    folder = Folder(
        name=payload.name.strip(),
        owner_id=current_user.id,
        parent_id=payload.parent_id,
        color=payload.color or "#4F46E5",
    )
    db.add(folder)
    db.flush()
    log_activity(db, current_user.id, ActivityAction.FOLDER_CREATED, folder_id=folder.id, details=folder.name)
    db.commit()
    db.refresh(folder)
    return {"folder": _serialize_folder(folder)}


@router.patch("/{folder_id}")
def update_folder(
    folder_id: str,
    payload: FolderUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = (
        db.query(Folder)
        .filter(Folder.id == folder_id, Folder.owner_id == current_user.id, Folder.is_deleted == False)
        .first()
    )
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    if payload.name is not None:
        folder.name = payload.name.strip()
    if payload.color is not None:
        folder.color = payload.color
    if payload.parent_id is not None:
        if payload.parent_id == folder.id:
            raise HTTPException(status_code=400, detail="Folder cannot be its own parent")
        folder.parent_id = payload.parent_id or None
    db.commit()
    db.refresh(folder)
    return {"folder": _serialize_folder(folder)}


@router.delete("/{folder_id}")
def soft_delete_folder(
    folder_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = (
        db.query(Folder)
        .filter(Folder.id == folder_id, Folder.owner_id == current_user.id, Folder.is_deleted == False)
        .first()
    )
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    now = datetime.now(timezone.utc)
    folder.is_deleted = True
    folder.deleted_at = now
    db.add(
        RecycleBinItem(
            user_id=current_user.id,
            item_type="FOLDER",
            item_id=folder.id,
            item_name=folder.name,
            deleted_at=now,
            purge_after=now + timedelta(days=settings.RECYCLE_BIN_RETENTION_DAYS),
        )
    )
    db.commit()
    return {"message": "Folder moved to Recycle Bin"}


@router.post("/{folder_id}/restore")
def restore_folder(
    folder_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = (
        db.query(Folder)
        .filter(Folder.id == folder_id, Folder.owner_id == current_user.id, Folder.is_deleted == True)
        .first()
    )
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found in Recycle Bin")

    folder.is_deleted = False
    folder.deleted_at = None
    db.query(RecycleBinItem).filter(
        RecycleBinItem.item_type == "FOLDER", RecycleBinItem.item_id == folder.id
    ).delete()
    db.commit()
    return {"folder": _serialize_folder(folder)}
