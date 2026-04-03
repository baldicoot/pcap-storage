from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class TagBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)


class TagCreate(TagBase):
    pass


class TagResponse(TagBase):
    id: str
    created_by: str | None = None
    created_by_username: str | None = None
    created_by_role: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
