from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    PROJECT_NAME: str = "CloudVault"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = f"sqlite:///{(ROOT_DIR / 'backend' / 'cloudvault.db').as_posix()}"
    REDIS_URL: str = "redis://localhost:6379/0"

    JWT_SECRET: str = "cloudvault-super-secret-jwt-key-change-in-production-32chars"
    AUTH_SECRET: str = "cloudvault-auth-secret-change-in-production-32chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "ap-south-1"
    AWS_S3_BUCKET: str = "cloudvault-storage-bucket"

    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"

    SMTP_HOST: str = "smtp.mailtrap.io"
    SMTP_PORT: int = 2525
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "CloudVault <no-reply@cloudvault.app>"

    LOCAL_STORAGE_DIR: str = str(ROOT_DIR / "backend" / "storage_data")
    MAX_UPLOAD_SIZE_BYTES: int = 500 * 1024 * 1024  # 500 MB per file
    PRESIGNED_URL_EXPIRE_SECONDS: int = 900  # 15 minutes
    RECYCLE_BIN_RETENTION_DAYS: int = 30

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
