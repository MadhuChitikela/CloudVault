import io
import pytest


@pytest.fixture
def auth_headers(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "fileuser@cloudvault.io",
            "username": "fileuser",
            "full_name": "File Test User",
            "password": "Password123!"
        }
    )
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_upload_and_download_file(client, auth_headers):
    # Prepare dummy PDF file
    file_content = b"%PDF-1.4 simulated pdf document data for cloudvault testing"
    files = [
        ("files", ("test_document.pdf", io.BytesIO(file_content), "application/pdf"))
    ]

    res = client.post("/api/v1/files/upload", files=files, headers=auth_headers)
    assert res.status_code == 201
    data = res.json()
    assert len(data) == 1
    file_id = data[0]["id"]
    assert data[0]["original_name"] == "test_document.pdf"
    assert data[0]["file_extension"] == "pdf"
    assert data[0]["file_size"] == len(file_content)

    # Test download URL generation (AWS S3 Presigned URL)
    down_res = client.get(f"/api/v1/files/{file_id}/download", headers=auth_headers)
    assert down_res.status_code == 200
    down_data = down_res.json()
    assert "download_url" in down_data
    assert down_data["file_id"] == file_id

    # Test preview URL generation
    prev_res = client.get(f"/api/v1/files/{file_id}/preview", headers=auth_headers)
    assert prev_res.status_code == 200
    prev_data = prev_res.json()
    assert "view_url" in prev_data

    # Test rename
    rename_res = client.patch(
        f"/api/v1/files/{file_id}/rename",
        json={"new_name": "renamed_document.pdf"},
        headers=auth_headers
    )
    assert rename_res.status_code == 200
    assert rename_res.json()["original_name"] == "renamed_document.pdf"

    # Test soft delete
    del_res = client.delete(f"/api/v1/files/{file_id}", headers=auth_headers)
    assert del_res.status_code == 200

    # Ensure it's in recycle bin
    recycle_res = client.get("/api/v1/recycle-bin", headers=auth_headers)
    assert recycle_res.status_code == 200
    bin_file_ids = [f["id"] for f in recycle_res.json()["files"]]
    assert file_id in bin_file_ids

    # Restore file
    restore_res = client.post(f"/api/v1/recycle-bin/files/{file_id}/restore", headers=auth_headers)
    assert restore_res.status_code == 200

    # Permanent delete
    client.delete(f"/api/v1/files/{file_id}", headers=auth_headers)
    perm_del = client.delete(f"/api/v1/recycle-bin/files/{file_id}/permanent", headers=auth_headers)
    assert perm_del.status_code == 200


def test_upload_invalid_extension(client, auth_headers):
    file_content = b"malicious binary data"
    files = [
        ("files", ("virus.exe", io.BytesIO(file_content), "application/octet-stream"))
    ]
    res = client.post("/api/v1/files/upload", files=files, headers=auth_headers)
    assert res.status_code == 400
    assert "not supported" in res.json()["detail"].lower()
