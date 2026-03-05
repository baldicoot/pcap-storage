import pytest


def test_upload_packet_requires_auth(client):
    response = client.post("/api/v1/packets/upload")
    assert response.status_code == 401


def test_list_packets_requires_auth(client):
    response = client.get("/api/v1/packets")
    assert response.status_code == 401


def test_upload_with_auth(client, admin_user, tmp_path):
    from app.config import get_settings
    settings = get_settings()
    settings.storage_path = str(tmp_path)

    file_content = b"fake pcap content"
    response = client.post(
        "/api/v1/packets/upload",
        files={"file": ("test.pcap", file_content, "application/octet-stream")},
        data={"description": "test packet"},
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["filename"] == "test.pcap"
    assert data["description"] == "test packet"


def test_list_packets_with_auth(client, admin_user):
    response = client.get(
        "/api/v1/packets",
        headers={"X-API-Key": admin_user.api_key}
    )
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total" in data
