import pytest


def test_create_user_requires_admin(client, regular_user):
    response = client.post(
        "/api/v1/users",
        json={"username": "newuser", "role": "user"},
        headers={"X-API-Key": regular_user.api_key}
    )
    assert response.status_code == 403


def test_create_user_as_admin(client, admin_user):
    response = client.post(
        "/api/v1/users",
        json={"username": "newuser", "role": "user"},
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == "newuser"
    assert "api_key" in data


def test_list_users_as_admin(client, admin_user, regular_user):
    response = client.get(
        "/api/v1/users",
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 2
