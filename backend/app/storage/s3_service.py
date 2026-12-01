import hashlib
import os
import uuid
from pathlib import Path
from typing import Optional, Tuple
import boto3
from botocore.exceptions import ClientError
from app.core.config import settings

ALLOWED_EXTENSIONS = {
    # Documents
    "pdf": "document",
    "doc": "document",
    "docx": "document",
    "txt": "document",
    "xls": "document",
    "xlsx": "document",
    "ppt": "document",
    "pptx": "document",
    # Images
    "jpg": "image",
    "jpeg": "image",
    "png": "image",
    "webp": "image",
    "svg": "image",
    # Videos
    "mp4": "video",
    "mov": "video",
    "webm": "video",
    # Audio
    "mp3": "audio",
    "wav": "audio",
    "aac": "audio",
    # Archives
    "zip": "archive",
    "rar": "archive",
}


def validate_file_type(filename: str) -> Tuple[str, str]:
    """Validate extension and return (extension, category). Raises ValueError if disallowed."""
    ext = Path(filename).suffix.lower().lstrip(".")
    if not ext or ext not in ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS.keys()))}"
        )
    return ext, ALLOWED_EXTENSIONS[ext]


def generate_s3_key(user_id: str, extension: str) -> str:
    """Generate a non-guessable random object key preventing path traversal."""
    return f"users/{user_id}/{uuid.uuid4().hex}.{extension}"


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class StorageService:
    def __init__(self):
        self.local_root = Path(settings.LOCAL_STORAGE_DIR).resolve()
        self.local_root.mkdir(parents=True, exist_ok=True)
        self.use_s3 = bool(settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY)
        self._s3_client = None

    @property
    def s3_client(self):
        if self._s3_client is None and self.use_s3:
            self._s3_client = boto3.client(
                "s3",
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=settings.AWS_REGION,
            )
        return self._s3_client

    def _safe_local_path(self, key: str) -> Path:
        # Prevent path traversal
        clean_key = key.lstrip("/").replace("..", "")
        target = (self.local_root / clean_key).resolve()
        if not str(target).startswith(str(self.local_root)):
            raise ValueError("Invalid storage path")
        target.parent.mkdir(parents=True, exist_ok=True)
        return target

    def save_bytes(self, key: str, data: bytes, mime_type: str) -> str:
        if self.use_s3:
            self.s3_client.put_object(
                Bucket=settings.AWS_S3_BUCKET,
                Key=key,
                Body=data,
                ContentType=mime_type,
            )
        else:
            path = self._safe_local_path(key)
            path.write_bytes(data)
        return compute_sha256(data)

    def read_bytes(self, key: str) -> bytes:
        if self.use_s3:
            resp = self.s3_client.get_object(Bucket=settings.AWS_S3_BUCKET, Key=key)
            return resp["Body"].read()
        path = self._safe_local_path(key)
        if not path.exists():
            raise FileNotFoundError(f"Object {key} not found in local store")
        return path.read_bytes()

    def delete_object(self, key: str) -> None:
        if self.use_s3:
            try:
                self.s3_client.delete_object(Bucket=settings.AWS_S3_BUCKET, Key=key)
            except ClientError:
                pass
        else:
            path = self._safe_local_path(key)
            if path.exists():
                path.unlink()

    def copy_object(self, src_key: str, dest_key: str) -> None:
        if self.use_s3:
            self.s3_client.copy_object(
                Bucket=settings.AWS_S3_BUCKET,
                CopySource={"Bucket": settings.AWS_S3_BUCKET, "Key": src_key},
                Key=dest_key,
            )
        else:
            src_path = self._safe_local_path(src_key)
            dest_path = self._safe_local_path(dest_key)
            if src_path.exists():
                dest_path.write_bytes(src_path.read_bytes())

    def create_presigned_upload_url(self, key: str, mime_type: str) -> Optional[str]:
        if not self.use_s3:
            return None
        return self.s3_client.generate_presigned_url(
            "put_object",
            Params={"Bucket": settings.AWS_S3_BUCKET, "Key": key, "ContentType": mime_type},
            ExpiresIn=settings.PRESIGNED_URL_EXPIRE_SECONDS,
        )

    def create_presigned_download_url(
        self, key: str, filename: str, inline: bool = False
    ) -> Optional[str]:
        if not self.use_s3:
            return None
        disposition = f'inline; filename="{filename}"' if inline else f'attachment; filename="{filename}"'
        return self.s3_client.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": settings.AWS_S3_BUCKET,
                "Key": key,
                "ResponseContentDisposition": disposition,
            },
            ExpiresIn=settings.PRESIGNED_URL_EXPIRE_SECONDS,
        )


storage_service = StorageService()
