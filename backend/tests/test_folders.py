import pytest


@pytest.fixture
def auth_headers(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "folderuser@cloudvault.io",
            "username": "folderuser",
            "full_name": "Folder User",
            "password": "Password123!"
        }
    )
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_and_list_folders(client, auth_headers):
    # Create Root Folder
    res = client.post(
        "/api/v1/folders",
        json={"name": "Projects", "parent_id": None},
        headers=auth_headers
    )
    assert res.status_code == 201
    f_data = res.json()
    assert f_data["name"] == "Projects"
    parent_id = f_data["id"]

    # Create Subfolder
    res_sub = client.post(
        "/api/v1/folders",
        json={"name": "2026 Q1", "parent_id": parent_id},
        headers=auth_headers
    )
    assert res_sub.status_code == 201
    sub_data = res_sub.json()
    assert sub_data["parent_id"] == parent_id

    # List root folders
    list_res = client.get("/api/v1/folders", headers=auth_headers)
    assert list_res.status_code == 200
    root_names = [f["name"] for f in list_res.json()]
    assert "Projects" in root_names

    # Check breadcrumbs of subfolder
    sub_detail = client.get(f"/api/v1/folders/{sub_data['id']}", headers=auth_headers)
    assert sub_detail.status_code == 200
    breadcrumbs = sub_detail.json()["breadcrumbs"]
    names = [b["name"] for b in breadcrumbs]
    assert "All Files" in names
    assert "Projects" in names
    assert "2026 Q1" in names


def test_rename_and_delete_folder(client, auth_headers):
    res = client.post(
        "/api/v1/folders",
        json={"name": "TempFolder", "parent_id": None},
        headers=auth_headers
    )
    f_id = res.json()["id"]

    # Rename
    rename_res = client.patch(
        f"/api/v1/folders/{f_id}/rename",
        json={"name": "RenamedFolder"},
        headers=auth_headers
    )
    assert rename_res.status_code == 200
    assert rename_res.json()["name"] == "RenamedFolder"

    # Soft Delete
    del_res = client.delete(f"/api/v1/folders/{f_id}", headers=auth_headers)
    assert del_res.status_code == 200

    # Ensure it no longer shows in active list
    list_res = client.get("/api/v1/folders", headers=auth_headers)
    active_ids = [f["id"] for f in list_res.json()]
    assert f_id not in active_ids
