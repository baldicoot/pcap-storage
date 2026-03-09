from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import or_, cast
from sqlalchemy.dialects.postgresql import UUID
from app.models.tag import Tag
from app.models.user import User


class TagService:
    def __init__(self, db: Session):
        self.db = db

    def create_tag(self, name: str, created_by: Optional[str] = None) -> Tag:
        tag = Tag(name=name, created_by=created_by)
        self.db.add(tag)
        self.db.commit()
        self.db.refresh(tag)
        return tag

    def get_tag_by_id(self, tag_id: str) -> Optional[Tag]:
        return self.db.query(Tag).filter(Tag.id == tag_id).first()

    def get_tag_by_name(self, name: str) -> Optional[Tag]:
        return self.db.query(Tag).filter(Tag.name == name).first()

    def list_tags(
        self,
        skip: int = 0,
        limit: int = 100,
        search: Optional[str] = None,
        search_by_username: Optional[str] = None
    ) -> List[Tag]:
        query = self.db.query(Tag)

        if search:
            query = query.filter(Tag.name.ilike(f"%{search}%"))

        if search_by_username:
            query = query.join(User, Tag.created_by == User.id).filter(
                User.username.ilike(f"%{search_by_username}%")
            )

        return query.order_by(Tag.created_at.desc()).offset(skip).limit(limit).all()

    def delete_tag(self, tag_id: str) -> bool:
        tag = self.get_tag_by_id(tag_id)
        if not tag:
            return False
        self.db.delete(tag)
        self.db.commit()
        return True
