from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class PacketBase(BaseModel):
    filename: str
    description: Optional[str] = None


class PacketCreate(PacketBase):
    pass


class PacketUpdate(BaseModel):
    description: Optional[str] = None


class PacketResponse(PacketBase):
    id: str
    file_size: int
    checksum: Optional[str]
    uploaded_by: Optional[str]
    uploaded_by_username: Optional[str] = None
    uploaded_by_role: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    tags: List[str] = []
    hidden_from_roles: List[str] = []

    model_config = ConfigDict(from_attributes=True)


class PacketVisibilitySchema(BaseModel):
    packet_id: str
    hidden_from_roles: List[str] = []

    model_config = ConfigDict(from_attributes=True)


class PacketVisibilityUpdate(BaseModel):
    hidden_from_roles: List[str] = []


class PacketUploadRequest(BaseModel):
    description: Optional[str] = None
    hidden_from_roles: List[str] = []


class PacketListResponse(BaseModel):
    items: List[PacketResponse]
    total: int
    page: int
    page_size: int
