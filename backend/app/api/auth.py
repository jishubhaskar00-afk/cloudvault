from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import (
    create_access_token,
    generate_random_token,
    hash_password,
    verify_password,
)
from app.models.entities import (
    StoragePlan,
    StorageUsage,
    User,
    UserProfile,
    UserSubscription,
)
from app.models.enums import UserRole
from app.schemas.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UpdateProfileRequest,
)
from app.services.access import log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_user(user: User, db: Session) -> dict:
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user.id).first()
    plan = sub.plan if sub else db.query(StoragePlan).filter(StoragePlan.name == "FREE").first()
    usage = db.query(StorageUsage).filter(StorageUsage.user_id == user.id).first()
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.profile.full_name if user.profile else user.email.split("@")[0],
        "avatar_url": user.profile.avatar_url if user.profile else None,
        "bio": user.profile.bio if user.profile else None,
        "role": user.role.value,
        "is_verified": user.is_verified,
        "created_at": user.created_at.isoformat(),
        "plan": {
            "name": plan.name if plan else "FREE",
            "display_name": plan.display_name if plan else "Free Plan",
            "quota_bytes": int(plan.quota_bytes) if plan else 5 * 1024 * 1024 * 1024,
        },
        "storage": {
            "used_bytes": int(usage.used_bytes) if usage else 0,
            "reserved_bytes": int(usage.reserved_bytes) if usage else 0,
        },
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    free_plan = db.query(StoragePlan).filter(StoragePlan.name == "FREE").first()
    if not free_plan:
        free_plan = StoragePlan(
            name="FREE",
            display_name="Free Plan",
            quota_bytes=5 * 1024 * 1024 * 1024,
            price_monthly_usd=0,
            max_file_size_bytes=100 * 1024 * 1024,
            version_retention_days=14,
        )
        db.add(free_plan)
        db.flush()

    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=UserRole.STANDARD,
        is_verified=True,
        is_active=True,
    )
    db.add(user)
    db.flush()

    db.add(UserProfile(user_id=user.id, full_name=payload.full_name))
    db.add(UserSubscription(user_id=user.id, plan_id=free_plan.id, status="ACTIVE"))
    db.add(StorageUsage(user_id=user.id, used_bytes=0, reserved_bytes=0))
    log_audit(db, user.id, "USER_REGISTERED", "USER", user.id)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": user.id, "role": user.role.value})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user, db)}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.is_suspended or not user.is_active:
        raise HTTPException(status_code=403, detail="Account has been suspended")

    log_audit(db, user.id, "USER_LOGIN", "USER", user.id)
    db.commit()

    token = create_access_token({"sub": user.id, "role": user.role.value})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user, db)}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"user": _serialize_user(current_user, db)}


@router.put("/profile")
def update_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = current_user.profile
    if not profile:
        profile = UserProfile(user_id=current_user.id, full_name=payload.full_name or "User")
        db.add(profile)
    if payload.full_name is not None:
        profile.full_name = payload.full_name
    if payload.avatar_url is not None:
        profile.avatar_url = payload.avatar_url
    if payload.bio is not None:
        profile.bio = payload.bio
    db.commit()
    db.refresh(current_user)
    return {"user": _serialize_user(current_user, db)}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user:
        token = generate_random_token(24)
        user.reset_token = token
        user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=1)
        db.commit()
        return {"message": "Password reset instructions sent", "reset_token_preview": token}
    return {"message": "If an account exists, password reset instructions have been sent"}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == payload.token).first()
    if not user or not user.reset_token_expires:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    exp = user.reset_token_expires
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp:
        raise HTTPException(status_code=400, detail="Reset token has expired")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    log_audit(db, user.id, "PASSWORD_RESET", "USER", user.id)
    db.commit()
    return {"message": "Password reset successful"}
