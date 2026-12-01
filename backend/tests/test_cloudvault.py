import io
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ["DATABASE_URL"] = "sqlite:///./test_cloudvault.db"

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import Base, engine, SessionLocal
from app.services.seed import seed_initial_data


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_initial_data(db)
    db.close()

    with TestClient(app) as c:
        yield c

    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    db_path = Path("test_cloudvault.db")
    if db_path.exists():
        db_path.unlink()


def test_auth_register_and_login(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test User", "email": "testuser@cloudvault.app", "password": "Password123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert token

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "testuser@cloudvault.app"


def test_folder_creation_and_nesting(client):
    login = client.post("/api/v1/auth/login", json={"email": "user@cloudvault.app", "password": "Password123"})
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    f1 = client.post("/api/v1/folders", json={"name": "WorkDocs"}, headers=headers)
    assert f1.status_code == 201
    f1_id = f1.json()["folder"]["id"]

    f2 = client.post("/api/v1/folders", json={"name": "Q4 Reports", "parent_id": f1_id}, headers=headers)
    assert f2.status_code == 201

    listing = client.get(f"/api/v1/folders?parent_id={f1_id}", headers=headers)
    assert listing.status_code == 200
    assert len(listing.json()["folders"]) == 1
    assert listing.json()["breadcrumbs"][0]["name"] == "WorkDocs"


def test_file_upload_download_version_and_quota(client):
    login = client.post("/api/v1/auth/login", json={"email": "user@cloudvault.app", "password": "Password123"})
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload v1
    up = client.post(
        "/api/v1/files/upload-direct",
        files={"uploaded_file": ("report.txt", io.BytesIO(b"CloudVault v1 content"), "text/plain")},
        headers=headers,
    )
    assert up.status_code == 201
    file_id = up.json()["file"]["id"]
    assert up.json()["file"]["size_bytes"] == len(b"CloudVault v1 content")

    # Download check
    dl = client.get(f"/api/v1/files/{file_id}/download", headers=headers)
    assert dl.status_code == 200
    assert dl.content == b"CloudVault v1 content"

    # Upload v2
    v2 = client.post(
        f"/api/v1/versions/{file_id}",
        files={"uploaded_file": ("report.txt", io.BytesIO(b"CloudVault v2 updated content"), "text/plain")},
        headers=headers,
    )
    assert v2.status_code == 201
    assert v2.json()["version_number"] == 2

    versions = client.get(f"/api/v1/versions/{file_id}", headers=headers)
    assert len(versions.json()["versions"]) == 2
    v1_id = [v["id"] for v in versions.json()["versions"] if v["version_number"] == 1][0]

    # Restore v1
    restore = client.post(f"/api/v1/versions/{file_id}/restore/{v1_id}", headers=headers)
    assert restore.status_code == 200

    dl_after = client.get(f"/api/v1/files/{file_id}/download", headers=headers)
    assert dl_after.content == b"CloudVault v1 content"


def test_unauthorized_download_and_sharing(client):
    owner_login = client.post("/api/v1/auth/login", json={"email": "user@cloudvault.app", "password": "Password123"})
    owner_headers = {"Authorization": f"Bearer {owner_login.json()['access_token']}"}

    other_login = client.post("/api/v1/auth/login", json={"email": "collab@cloudvault.app", "password": "Password123"})
    other_headers = {"Authorization": f"Bearer {other_login.json()['access_token']}"}

    up = client.post(
        "/api/v1/files/upload-direct",
        files={"uploaded_file": ("secret.txt", io.BytesIO(b"Top Secret"), "text/plain")},
        headers=owner_headers,
    )
    file_id = up.json()["file"]["id"]

    # Unauthorized user cannot download
    unauth = client.get(f"/api/v1/files/{file_id}/download", headers=other_headers)
    assert unauth.status_code == 403

    # Share with collab@cloudvault.app
    share = client.post(
        "/api/v1/shares/email",
        json={"recipient_email": "collab@cloudvault.app", "file_id": file_id, "permission": "VIEWER"},
        headers=owner_headers,
    )
    assert share.status_code == 201

    # Now authorized to download
    auth_dl = client.get(f"/api/v1/files/{file_id}/download", headers=other_headers)
    assert auth_dl.status_code == 200
    assert auth_dl.content == b"Top Secret"


def test_share_link_password_and_revocation(client):
    owner_login = client.post("/api/v1/auth/login", json={"email": "user@cloudvault.app", "password": "Password123"})
    owner_headers = {"Authorization": f"Bearer {owner_login.json()['access_token']}"}

    up = client.post(
        "/api/v1/files/upload-direct",
        files={"uploaded_file": ("public_doc.txt", io.BytesIO(b"Publicly Shared"), "text/plain")},
        headers=owner_headers,
    )
    file_id = up.json()["file"]["id"]

    link_resp = client.post(
        "/api/v1/shares/link",
        json={"file_id": file_id, "password": "MyLinkPassword", "allow_download": True, "expires_in_hours": 24},
        headers=owner_headers,
    )
    assert link_resp.status_code == 201
    link_data = link_resp.json()["link"]
    token = link_data["token"]
    link_id = link_data["id"]

    # Wrong password rejected
    bad_pw = client.post(f"/api/v1/shares/public/{token}", json={"password": "wrong"})
    assert bad_pw.status_code == 401

    # Correct password succeeds
    good_pw = client.post(f"/api/v1/shares/public/{token}", json={"password": "MyLinkPassword"})
    assert good_pw.status_code == 200
    assert good_pw.json()["file"]["name"] == "public_doc.txt"

    # Revoke immediately
    rev = client.delete(f"/api/v1/shares/link/{link_id}", headers=owner_headers)
    assert rev.status_code == 200

    # Revoked link rejected
    after_rev = client.post(f"/api/v1/shares/public/{token}", json={"password": "MyLinkPassword"})
    assert after_rev.status_code == 404


def test_recycle_bin_and_admin_endpoints(client):
    owner_login = client.post("/api/v1/auth/login", json={"email": "user@cloudvault.app", "password": "Password123"})
    owner_headers = {"Authorization": f"Bearer {owner_login.json()['access_token']}"}

    up = client.post(
        "/api/v1/files/upload-direct",
        files={"uploaded_file": ("trash_me.txt", io.BytesIO(b"Delete test"), "text/plain")},
        headers=owner_headers,
    )
    file_id = up.json()["file"]["id"]

    # Soft delete -> restore -> soft delete -> permanent delete
    assert client.delete(f"/api/v1/files/{file_id}", headers=owner_headers).status_code == 200
    assert len(client.get("/api/v1/drive/trash", headers=owner_headers).json()["files"]) >= 1
    assert client.post(f"/api/v1/files/{file_id}/restore", headers=owner_headers).status_code == 200
    assert client.delete(f"/api/v1/files/{file_id}", headers=owner_headers).status_code == 200
    assert client.delete(f"/api/v1/drive/trash/file/{file_id}", headers=owner_headers).status_code == 200

    # Admin stats
    admin_login = client.post("/api/v1/auth/login", json={"email": "admin@cloudvault.app", "password": "Password123"})
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    stats = client.get("/api/v1/admin/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["total_users"] >= 3
