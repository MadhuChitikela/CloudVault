import io
import pytest


@pytest.fixture
def user_a_headers(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "usera@cloudvault.io",
            "username": "usera",
            "full_name": "Alice User",
            "password": "Password123!"
        }
    )
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def user_b_headers(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "userb@cloudvault.io",
            "username": "userb",
            "full_name": "Bob User",
            "password": "Password123!"
        }
    )
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_public_share_link_and_access(client, user_a_headers):
    # Upload a sample file for User A
    file_bytes = b"Hello from shared cloud vault file!"
    res = client.post(
        "/api/v1/files/upload",
        files=[("files", ("notes.txt", io.BytesIO(file_bytes), "text/plain"))],
        headers=user_a_headers
    )
    file_id = res.json()[0]["id"]

    # Create a public shareable link
    share_res = client.post(
        "/api/v1/share/links",
        json={
            "file_id": file_id,
            "permission": "view",
            "expires_in_hours": 24,
            "password": None
        },
        headers=user_a_headers
    )
    assert share_res.status_code == 201
    share_data = share_res.json()
    token = share_data["share_token"]
    assert token is not None

    # Access public share endpoint without any authentication
    public_res = client.get(f"/api/v1/share/public/{token}")
    assert public_res.status_code == 200
    pub_info = public_res.json()
    assert pub_info["file_name"] == "notes.txt"
    assert pub_info["permission"] == "view"
    assert pub_info["is_password_required"] is False
    assert pub_info["view_url"] is not None

    # Revoke share link
    revoke_res = client.delete(f"/api/v1/share/links/{share_data['id']}", headers=user_a_headers)
    assert revoke_res.status_code == 200

    # Access again - should fail with 404
    after_revoke = client.get(f"/api/v1/share/public/{token}")
    assert after_revoke.status_code == 404


def test_share_with_user_permission(client, user_a_headers, user_b_headers):
    # Upload file for User A
    res = client.post(
        "/api/v1/files/upload",
        files=[("files", ("shared_spec.pdf", io.BytesIO(b"%PDF..."), "application/pdf"))],
        headers=user_a_headers
    )
    file_id = res.json()[0]["id"]

    # Share with User B
    share_user_res = client.post(
        "/api/v1/share/permissions",
        json={
            "file_id": file_id,
            "target_email": "userb@cloudvault.io",
            "permission": "download"
        },
        headers=user_a_headers
    )
    assert share_user_res.status_code == 201

    # User B should see this file in "Shared with me"
    shared_list = client.get("/api/v1/share/shared-with-me", headers=user_b_headers)
    assert shared_list.status_code == 200
    files_shared = shared_list.json()
    assert len(files_shared) >= 1
    shared_file_ids = [f["file_id"] for f in files_shared]
    assert file_id in shared_file_ids
