from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field
from app.models.enums import SharePermission, UserRole


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None


class FolderCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    parent_id: Optional[str] = None
    color: Optional[str] = "#4F46E5"


class FolderUpdateRequest(BaseModel):
    name: Optional[str] = None
    parent_id: Optional[str] = None
    color: Optional[str] = None


class UploadInitRequest(BaseModel):
    file_name: str
    mime_type: str
    size_bytes: int = Field(..., gt=0)
    folder_id: Optional[str] = None


class UploadCompleteRequest(BaseModel):
    session_id: str
    checksum: Optional[str] = None


class FileUpdateRequest(BaseModel):
    name: Optional[str] = None
    folder_id: Optional[str] = None


class ShareEmailRequest(BaseModel):
    recipient_email: EmailStr
    file_id: Optional[str] = None
    folder_id: Optional[str] = None
    permission: SharePermission = SharePermission.VIEWER


class ShareLinkCreateRequest(BaseModel):
    file_id: Optional[str] = None
    folder_id: Optional[str] = None
    permission: SharePermission = SharePermission.VIEWER
    allow_download: bool = True
    password: Optional[str] = None
    expires_in_hours: Optional[int] = None


class ShareLinkAccessRequest(BaseModel):
    password: Optional[str] = None


class AdminPlanUpdateRequest(BaseModel):
    plan_name: str
