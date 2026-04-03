import pytest


def test_create_tag_as_user(client, user_headers):
    response = client.post(
        "/api/v1/tags",
        json={"name": "test-tag-user"},
        headers=user_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "test-tag-user"


def test_create_tag_as_power_user(client, admin_headers):
    response = client.post(
        "/api/v1/tags",
        json={"name": "test-tag"},
        headers=admin_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "test-tag"


def test_list_tags(client, admin_headers):
    client.post(
        "/api/v1/tags",
        json={"name": "tag1"},
        headers=admin_headers
    )
    response = client.get(
        "/api/v1/tags",
        headers=admin_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
