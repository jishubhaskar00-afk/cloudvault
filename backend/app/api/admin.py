from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_admin
from app.models.entities import (
    AuditLog,
    File,
    FileShare,
    StoragePlan,
    StorageUsage,
    User,
    UserSubscription,
)
from app.schemas.schemas import AdminPlanUpdateRequest
from app.services.access import log_audit

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats")
def get_admin_stats(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_suspended == False, User.is_active == True).count()
    total_files = db.query(File).filter(File.is_deleted == False).count()
    total_shares = db.query(FileShare).count()
    total_storage_bytes = db.query(func.sum(StorageUsage.used_bytes)).scalar() or 0

    plan_dist = (
        db.query(StoragePlan.name, func.count(UserSubscription.id))
        .join(UserSubscription, UserSubscription.plan_id == StoragePlan.id)
        .group_by(StoragePlan.name)
        .all()
    )

    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_files": total_files,
        "total_shares": total_shares,
        "total_storage_bytes": int(total_storage_bytes),
        "plan_distribution": [{"plan": r[0], "count": r[1]} for r in plan_dist],
    }


@router.get("/users")
def list_users(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        sub = u.subscription
        usage = u.storage_usage
        result.append(
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.profile.full_name if u.profile else u.email,
                "role": u.role.value,
                "is_suspended": u.is_suspended,
                "plan_name": sub.plan.name if sub and sub.plan else "FREE",
                "used_bytes": int(usage.used_bytes) if usage else 0,
                "created_at": u.created_at.isoformat(),
            }
        )
    return {"users": result}


@router.patch("/users/{user_id}/suspend")
def toggle_suspend_user(
    user_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot suspend your own admin account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_suspended = not user.is_suspended
    log_audit(db, admin.id, "USER_SUSPENSION_TOGGLED", "USER", user.id, {"suspended": user.is_suspended})
    db.commit()
    return {"user_id": user.id, "is_suspended": user.is_suspended}


@router.patch("/users/{user_id}/plan")
def update_user_plan(
    user_id: str,
    payload: AdminPlanUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    plan = db.query(StoragePlan).filter(StoragePlan.name == payload.plan_name.upper()).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Storage plan not found")
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    if not sub:
        sub = UserSubscription(user_id=user_id, plan_id=plan.id, status="ACTIVE")
        db.add(sub)
    else:
        sub.plan_id = plan.id
    log_audit(db, admin.id, "USER_PLAN_UPDATED", "USER", user_id, {"plan": plan.name})
    db.commit()
    return {"user_id": user_id, "plan": plan.name}


@router.get("/audit-logs")
def get_audit_logs(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
    return {
        "logs": [
            {
                "id": l.id,
                "user_id": l.user_id,
                "action": l.action,
                "resource_type": l.resource_type,
                "resource_id": l.resource_id,
                "metadata": l.metadata_json,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ]
    }
