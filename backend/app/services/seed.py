import json
from sqlalchemy.orm import Session
from app.models.entities import (
    StoragePlan,
    User,
    UserProfile,
    UserSubscription,
    StorageUsage,
    Folder,
)
from app.models.enums import UserRole
from app.core.security import hash_password


DEFAULT_PLANS = [
    {
        "name": "FREE",
        "display_name": "Free Plan",
        "quota_bytes": 5 * 1024 * 1024 * 1024,  # 5 GB
        "price_monthly_usd": 0,
        "max_file_size_bytes": 100 * 1024 * 1024,  # 100 MB
        "version_retention_days": 14,
        "features": ["5 GB Secure Cloud Storage", "Basic File Sharing", "Standard Uploads", "14-Day Version History"],
    },
    {
        "name": "PRO",
        "display_name": "Pro Plan",
        "quota_bytes": 100 * 1024 * 1024 * 1024,  # 100 GB
        "price_monthly_usd": 9,
        "max_file_size_bytes": 2 * 1024 * 1024 * 1024,  # 2 GB
        "version_retention_days": 90,
        "features": ["100 GB Cloud Storage", "Password & Expiry Links", "90-Day Version History", "Priority Previews"],
    },
    {
        "name": "BUSINESS",
        "display_name": "Business Plan",
        "quota_bytes": 1024 * 1024 * 1024 * 1024,  # 1 TB
        "price_monthly_usd": 24,
        "max_file_size_bytes": 5 * 1024 * 1024 * 1024,  # 5 GB
        "version_retention_days": 365,
        "features": ["1 TB Cloud Storage", "Team Shared Folders", "Full Audit Logs", "365-Day Version History"],
    },
]


def seed_initial_data(db: Session) -> None:
    plans_by_name = {}
    for p in DEFAULT_PLANS:
        existing = db.query(StoragePlan).filter(StoragePlan.name == p["name"]).first()
        if not existing:
            existing = StoragePlan(
                name=p["name"],
                display_name=p["display_name"],
                quota_bytes=p["quota_bytes"],
                price_monthly_usd=p["price_monthly_usd"],
                max_file_size_bytes=p["max_file_size_bytes"],
                version_retention_days=p["version_retention_days"],
                features_json=json.dumps(p["features"]),
            )
            db.add(existing)
            db.flush()
        plans_by_name[p["name"]] = existing

    demo_users = [
        {
            "email": "user@cloudvault.app",
            "full_name": "Aarav Mehta",
            "role": UserRole.STANDARD,
            "plan": "PRO",
        },
        {
            "email": "admin@cloudvault.app",
            "full_name": "CloudVault Admin",
            "role": UserRole.ADMIN,
            "plan": "BUSINESS",
        },
        {
            "email": "collab@cloudvault.app",
            "full_name": "Priya Nair",
            "role": UserRole.STANDARD,
            "plan": "FREE",
        },
    ]

    for u_data in demo_users:
        existing_user = db.query(User).filter(User.email == u_data["email"]).first()
        if not existing_user:
            user = User(
                email=u_data["email"],
                password_hash=hash_password("Password123"),
                role=u_data["role"],
                is_verified=True,
                is_active=True,
            )
            db.add(user)
            db.flush()

            db.add(UserProfile(user_id=user.id, full_name=u_data["full_name"]))
            db.add(
                UserSubscription(
                    user_id=user.id,
                    plan_id=plans_by_name[u_data["plan"]].id,
                    status="ACTIVE",
                )
            )
            db.add(StorageUsage(user_id=user.id, used_bytes=0, reserved_bytes=0))

            # Create starter folders for standard demo user
            if u_data["email"] == "user@cloudvault.app":
                f1 = Folder(name="Projects", owner_id=user.id, color="#4F46E5")
                f2 = Folder(name="Documents", owner_id=user.id, color="#2563EB")
                f3 = Folder(name="Media Assets", owner_id=user.id, color="#06B6D4")
                db.add_all([f1, f2, f3])

    db.commit()
