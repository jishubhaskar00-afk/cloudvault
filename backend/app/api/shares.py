from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import generate_random_token, hash_password, verify_password
from app.models.entities import (
    File,
    FileShare,
    Folder,
    ShareInvitation,
    ShareLink,
    User,
)
from app.models.enums import ActivityAction, SharePermission
from app.schemas.schemas import (
    ShareEmailRequest,
    ShareLinkAccessRequest,
    ShareLinkCreateRequest,
)
from app.services.access import (
    create_notification,
    log_activity,
    log_audit,
    require_file_access,
)
from app.storage.s3_service import storage_service

router = APIRouter(prefix="/shares", tags=["Sharing"])


@router.post("/email", status_code=status.HTTP_201_CREATED)
def share_via_email(
    payload: ShareEmailRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.file_id and not payload.folder_id:
        raise HTTPException(status_code=400, detail="Either file_id or folder_id is required")

    target_name = ""
    if payload.file_id:
        f = require_file_access(db, payload.file_id, current_user.id, [SharePermission.OWNER])
        target_name = f.name
    elif payload.folder_id:
        folder = (
            db.query(Folder)
            .filter(Folder.id == payload.folder_id, Folder.owner_id == current_user.id, Folder.is_deleted == False)
            .first()
        )
        if not folder:
            raise HTTPException(status_code=404, detail="Folder not found or not owned by you")
        target_name = folder.name

    recipient = db.query(User).filter(User.email == payload.recipient_email.lower()).first()
    if recipient:
        if recipient.id == current_user.id:
            raise HTTPException(status_code=400, detail="Cannot share with yourself")
        existing = (
            db.query(FileShare)
            .filter(
                FileShare.file_id == payload.file_id,
                FileShare.folder_id == payload.folder_id,
                FileShare.shared_with_id == recipient.id,
            )
            .first()
        )
        if existing:
            existing.permission = payload.permission
        else:
            existing = FileShare(
                file_id=payload.file_id,
                folder_id=payload.folder_id,
                shared_by_id=current_user.id,
                shared_with_id=recipient.id,
                permission=payload.permission,
            )
            db.add(existing)
        create_notification(
            db,
            recipient.id,
            "File Shared With You",
            f"{current_user.email} shared '{target_name}' with you as {payload.permission.value}.",
            "SHARE",
            "/shared",
        )
        log_activity(db, current_user.id, ActivityAction.SHARED, file_id=payload.file_id, details=recipient.email)
        db.commit()
        return {"status": "shared", "recipient_email": recipient.email, "permission": payload.permission.value}

    # Recipient not registered yet -> create invitation
    inv = ShareInvitation(
        recipient_email=payload.recipient_email.lower(),
        file_id=payload.file_id,
        folder_id=payload.folder_id,
        invited_by_id=current_user.id,
        permission=payload.permission,
    )
    db.add(inv)
    db.commit()
    return {"status": "invited", "recipient_email": payload.recipient_email.lower()}


@router.get("/shared-with-me")
def get_shared_with_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    shares = db.query(FileShare).filter(FileShare.shared_with_id == current_user.id).all()
    shared_files = []
    shared_folders = []
    for s in shares:
        if s.file_id and s.file and not s.file.is_deleted:
            shared_files.append(
                {
                    "share_id": s.id,
                    "permission": s.permission.value,
                    "shared_by": s.shared_by.email if s.shared_by else "Owner",
                    "file": {
                        "id": s.file.id,
                        "name": s.file.name,
                        "extension": s.file.extension,
                        "mime_type": s.file.mime_type,
                        "category": s.file.category,
                        "size_bytes": int(s.file.size_bytes),
                        "updated_at": s.file.updated_at.isoformat(),
                    },
                }
            )
        elif s.folder_id and s.folder and not s.folder.is_deleted:
            shared_folders.append(
                {
                    "share_id": s.id,
                    "permission": s.permission.value,
                    "shared_by": s.shared_by.email if s.shared_by else "Owner",
                    "folder": {
                        "id": s.folder.id,
                        "name": s.folder.name,
                        "color": s.folder.color,
                        "updated_at": s.folder.updated_at.isoformat(),
                    },
                }
            )
    return {"files": shared_files, "folders": shared_folders}


@router.post("/link", status_code=status.HTTP_201_CREATED)
def create_share_link(
    payload: ShareLinkCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.file_id:
        raise HTTPException(status_code=400, detail="file_id is required for shareable link")
    f = require_file_access(db, payload.file_id, current_user.id, [SharePermission.OWNER])

    token = generate_random_token(24)
    expires_at = (
        datetime.now(timezone.utc) + timedelta(hours=payload.expires_in_hours)
        if payload.expires_in_hours
        else None
    )
    pw_hash = hash_password(payload.password) if payload.password else None

    link = ShareLink(
        token=token,
        file_id=f.id,
        created_by_id=current_user.id,
        permission=payload.permission,
        allow_download=payload.allow_download,
        password_hash=pw_hash,
        expires_at=expires_at,
        is_active=True,
    )
    db.add(link)
    log_audit(db, current_user.id, "SHARE_LINK_CREATED", "FILE", f.id)
    db.commit()
    db.refresh(link)

    return {
        "link": {
            "id": link.id,
            "token": link.token,
            "allow_download": link.allow_download,
            "has_password": bool(link.password_hash),
            "expires_at": link.expires_at.isoformat() if link.expires_at else None,
            "is_active": link.is_active,
        }
    }


@router.get("/file/{file_id}/links")
def list_file_links(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    f = require_file_access(db, file_id, current_user.id, [SharePermission.OWNER])
    links = db.query(ShareLink).filter(ShareLink.file_id == f.id).order_by(ShareLink.created_at.desc()).all()
    return {
        "links": [
            {
                "id": l.id,
                "token": l.token,
                "allow_download": l.allow_download,
                "has_password": bool(l.password_hash),
                "expires_at": l.expires_at.isoformat() if l.expires_at else None,
                "is_active": l.is_active,
                "access_count": l.access_count,
            }
            for l in links
        ]
    }


@router.delete("/link/{link_id}")
def revoke_share_link(
    link_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    link = db.query(ShareLink).filter(ShareLink.id == link_id, ShareLink.created_by_id == current_user.id).first()
    if not link:
        raise HTTPException(status_code=404, detail="Share link not found")
    link.is_active = False
    log_audit(db, current_user.id, "SHARE_LINK_REVOKED", "SHARE_LINK", link.id)
    db.commit()
    return {"message": "Share link revoked immediately"}


def _validate_public_link(token: str, password: str | None, db: Session) -> ShareLink:
    link = db.query(ShareLink).filter(ShareLink.token == token).first()
    if not link or not link.is_active:
        raise HTTPException(status_code=404, detail="Share link is invalid or has been revoked")
    if link.expires_at:
        exp = link.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > exp:
            raise HTTPException(status_code=410, detail="This share link has expired")
    if link.password_hash:
        if not password or not verify_password(password, link.password_hash):
            raise HTTPException(status_code=401, detail="Password required or incorrect")
    return link


@router.post("/public/{token}")
def access_public_link(
    token: str,
    payload: ShareLinkAccessRequest,
    db: Session = Depends(get_db),
):
    link = _validate_public_link(token, payload.password, db)
    file = db.query(File).filter(File.id == link.file_id, File.is_deleted == False).first()
    if not file:
        raise HTTPException(status_code=404, detail="Shared file no longer exists")
    link.access_count += 1
    db.commit()
    return {
        "file": {
            "id": file.id,
            "name": file.name,
            "extension": file.extension,
            "mime_type": file.mime_type,
            "category": file.category,
            "size_bytes": int(file.size_bytes),
            "updated_at": file.updated_at.isoformat(),
        },
        "allow_download": link.allow_download,
    }


@router.get("/public/{token}/download")
def download_public_link(
    token: str,
    password: str | None = None,
    db: Session = Depends(get_db),
):
    link = _validate_public_link(token, password, db)
    if not link.allow_download:
        raise HTTPException(status_code=403, detail="Downloads are disabled for this shared link")
    file = db.query(File).filter(File.id == link.file_id, File.is_deleted == False).first()
    if not file:
        raise HTTPException(status_code=404, detail="Shared file not found")
    data = storage_service.read_bytes(file.s3_key)
    return Response(
        content=data,
        media_type=file.mime_type,
        headers={"Content-Disposition": f'attachment; filename="{file.name}"'},
    )
