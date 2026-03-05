from typing import Optional, List
from sqlalchemy.orm import Session
from app.models.tag import Tag


class TagService:
    def __init__(self, db: Session):
        self.db = db

    def create_tag(self, name: str) -> Tag:
        tag = Tag(name=name)
        self.db.add(tag)
        self.db.commit()
        self.db.refresh(tag)
        return tag

    def get_tag_by_id(self, tag_id: str) -> Optional[Tag]:
        return self.db.query(Tag).filter(Tag.id == tag_id).first()

    def get_tag_by_name(self, name: str) -> Optional[Tag]:
        return self.db.query(Tag).filter(Tag.name == name).first()

    def list_tags(self, skip: int = 0, limit: int = 100) -> List[Tag]:
        return self.db.query(Tag).offset(skip).limit(limit).all()

    def delete_tag(self, tag_id: str) -> bool:
        tag = self.get_tag_by_id(tag_id)
        if not tag:
            return False
        self.db.delete(tag)
        self.db.commit()
        return True