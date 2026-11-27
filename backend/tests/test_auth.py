def test_register_user(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@cloudvault.io",
            "username": "testuser",
            "full_name": "Test Engineer",
            "password": "Password123!"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "testuser@cloudvault.io"
    assert data["user"]["username"] == "testuser"


def test_register_duplicate_email(client):
    # First registration
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@cloudvault.io",
            "username": "testuser",
            "full_name": "Test Engineer",
            "password": "Password123!"
        }
    )
    # Duplicate registration
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@cloudvault.io",
            "username": "anotheruser",
            "full_name": "Another Person",
            "password": "Password123!"
        }
    )
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"].lower()


def test_login_success(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@cloudvault.io",
            "username": "testuser",
            "full_name": "Test Engineer",
            "password": "Password123!"
        }
    )
    response = client.post(
        "/api/v1/auth/login",
        json={
            "username": "testuser@cloudvault.io",
            "password": "Password123!"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["username"] == "testuser"


def test_login_invalid_password(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@cloudvault.io",
            "username": "testuser",
            "full_name": "Test Engineer",
            "password": "Password123!"
        }
    )
    response = client.post(
        "/api/v1/auth/login",
        json={
            "username": "testuser@cloudvault.io",
            "password": "WrongPassword!"
        }
    )
    assert response.status_code == 401


def test_get_current_user_me(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@cloudvault.io",
            "username": "testuser",
            "full_name": "Test Engineer",
            "password": "Password123!"
        }
    )
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "testuser", "password": "Password123!"}
    )
    token = login_resp.json()["access_token"]

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert me_resp.status_code == 200
    data = me_resp.json()
    assert data["username"] == "testuser"
    assert data["storage_quota_bytes"] > 0
