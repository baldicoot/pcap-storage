import pytest


def test_create_tag_requires_power_user(client, regular_user):
    response = client.post(
        "/api/v1/tags",
        json={"name": "test-tag"},
        headers={"X-API-Key": regular_user.api_key}
    )
    assert response.status_code == 403


def test_create_tag_as_power_user(client, admin_user):
    response = client.post(
        "/api/v1/tags",
        json={"name": "test-tag"},
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "test-tag"


def test_list_tags(client, admin_user):
    client.post(
        "/api/v1/tags",
        json={"name": "tag1"},
        headers={"X-API-Key": admin_user.api_key}
    )
    response = client.get(
        "/api/v1/tags",
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
