import json
from typing import Dict, List, Optional
from fastapi import HTTPException, WebSocket, status
from sqlalchemy.orm import Session
from app.models.entities import (
    File,
    Folder,
    FileShare,
    FileActivity,
    AuditLog,
    Notification,
    StorageUsage,
    UserSubscription,
    StoragePlan,
)
from app.models.enums import ActivityAction, SharePermission


class NotificationWSManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.setdefault(user_id, []).append(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket):
        conns = self.active_connections.get(user_id, [])
        if websocket in conns:
            conns.remove(websocket)

    async def send_personal(self, user_id: str, payload: dict):
        for ws in list(self.active_connections.get(user_id, [])):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(user_id, ws)


ws_manager = NotificationWSManager()


def get_user_quota_bytes(db: Session, user_id: str) -> int:
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    if sub and sub.plan:
        return int(sub.plan.quota_bytes)
    free_plan = db.query(StoragePlan).filter(StoragePlan.name == "FREE").first()
    return int(free_plan.quota_bytes) if free_plan else 5 * 1024 * 1024 * 1024


def check_and_reserve_quota(db: Session, user_id: str, size_bytes: int) -> StorageUsage:
    usage = db.query(StorageUsage).filter(StorageUsage.user_id == user_id).first()
    if not usage:
        usage = StorageUsage(user_id=user_id, used_bytes=0, reserved_bytes=0)
        db.add(usage)
        db.flush()

    quota = get_user_quota_bytes(db, user_id)
    if usage.used_bytes + usage.reserved_bytes + size_bytes > quota:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Storage quota exceeded. Please delete unused files or upgrade your CloudVault plan.",
        )
    usage.reserved_bytes += size_bytes
    db.flush()
    return usage


def finalize_upload_quota(db: Session, user_id: str, reserved_bytes: int, actual_bytes: int) -> None:
    usage = db.query(StorageUsage).filter(StorageUsage.user_id == user_id).first()
    if usage:
        usage.reserved_bytes = max(0, usage.reserved_bytes - reserved_bytes)
        usage.used_bytes += actual_bytes
        db.flush()


def get_file_permission_for_user(db: Session, file: File, user_id: str) -> Optional[SharePermission]:
    if file.owner_id == user_id:
        return SharePermission.OWNER
    share = (
        db.query(FileShare)
        .filter(FileShare.file_id == file.id, FileShare.shared_with_id == user_id)
        .first()
    )
    if share:
        return share.permission
    # Check parent folder share
    curr_folder_id = file.folder_id
    while curr_folder_id:
        fshare = (
            db.query(FileShare)
            .filter(FileShare.folder_id == curr_folder_id, FileShare.shared_with_id == user_id)
            .first()
        )
        if fshare:
            return fshare.permission
        folder = db.query(Folder).filter(Folder.id == curr_folder_id).first()
        curr_folder_id = folder.parent_id if folder else None
    return None


def require_file_access(
    db: Session, file_id: str, user_id: str, min_roles: List[SharePermission]
) -> File:
    file = db.query(File).filter(File.id == file_id, File.is_deleted == False).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    perm = get_file_permission_for_user(db, file, user_id)
    if not perm or perm not in min_roles:
        raise HTTPException(status_code=403, detail="You do not have permission to access this file")
    return file


def log_activity(
    db: Session,
    user_id: Optional[str],
    action: ActivityAction,
    file_id: Optional[str] = None,
    folder_id: Optional[str] = None,
    details: Optional[str] = None,
) -> None:
    db.add(
        FileActivity(
            user_id=user_id,
            file_id=file_id,
            folder_id=folder_id,
            action=action,
            details=details,
        )
    )


def log_audit(
    db: Session,
    user_id: Optional[str],
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    metadata: Optional[dict] = None,
) -> None:
    db.add(
        AuditLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            metadata_json=json.dumps(metadata) if metadata else None,
        )
    )


def create_notification(
    db: Session, user_id: str, title: str, message: str, ntype: str = "INFO", link: Optional[str] = None
) -> Notification:
    notif = Notification(user_id=user_id, title=title, message=message, type=ntype, link=link)
    db.add(notif)
    db.flush()
    return notif
