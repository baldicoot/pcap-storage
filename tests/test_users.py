import pytest


def test_create_user_requires_admin(client, user_headers):
    response = client.post(
        "/api/v1/users",
        json={"username": "newuser", "role": "user"},
        headers=user_headers
    )
    assert response.status_code == 403


def test_create_user_as_admin(client, admin_headers):
    response = client.post(
        "/api/v1/users",
        json={"username": "newuser", "role": "user"},
        headers=admin_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == "newuser"
    assert "api_key" in data


def test_list_users_as_admin(client, admin_headers, regular_user):
    response = client.get(
        "/api/v1/users",
        headers=admin_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 2
