import io
import pytest


@pytest.fixture
def auth_headers(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "storageuser@cloudvault.io",
            "username": "storageuser",
            "full_name": "Storage Quota User",
            "password": "Password123!"
        }
    )
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_dashboard_and_storage_stats(client, auth_headers):
    # Upload 2 different files (PDF and TXT)
    f1 = io.BytesIO(b"%PDF sample content for storage stats")
    f2 = io.BytesIO(b"Simple text notes data")

    client.post(
        "/api/v1/files/upload",
        files=[("files", ("annual_report.pdf", f1, "application/pdf"))],
        headers=auth_headers
    )
    client.post(
        "/api/v1/files/upload",
        files=[("files", ("quick_notes.txt", f2, "text/plain"))],
        headers=auth_headers
    )

    # Fetch dashboard summary
    dash_res = client.get("/api/v1/dashboard", headers=auth_headers)
    assert dash_res.status_code == 200
    dash_data = dash_res.json()
    assert dash_data["storage"]["total_files"] == 2
    assert dash_data["storage"]["storage_used_bytes"] > 0
    assert len(dash_data["recent_files"]) == 2
    assert len(dash_data["recent_activities"]) >= 2

    # Fetch storage analytics breakdown
    analytics_res = client.get("/api/v1/dashboard/analytics", headers=auth_headers)
    assert analytics_res.status_code == 200
    analytics_data = analytics_res.json()
    assert "breakdown" in analytics_data
    assert len(analytics_data["largest_files"]) == 2


def test_recycle_bin_empty_and_permanent_delete(client, auth_headers):
    # Upload a file and delete it
    f = io.BytesIO(b"Data to be trashed")
    up = client.post(
        "/api/v1/files/upload",
        files=[("files", ("trash_target.txt", f, "text/plain"))],
        headers=auth_headers
    )
    file_id = up.json()[0]["id"]

    # Delete (soft)
    client.delete(f"/api/v1/files/{file_id}", headers=auth_headers)

    # Empty recycle bin
    empty_res = client.delete("/api/v1/recycle-bin/empty", headers=auth_headers)
    assert empty_res.status_code == 200

    # Ensure recycle bin is empty
    bin_res = client.get("/api/v1/recycle-bin", headers=auth_headers)
    assert bin_res.status_code == 200
    assert len(bin_res.json()["files"]) == 0
