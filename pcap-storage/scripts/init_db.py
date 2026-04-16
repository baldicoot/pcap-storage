#!/usr/bin/env python
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.database import engine, Base, SessionLocal
from app.models import User, Packet, Tag, PacketTag
from app.services.auth_service import AuthService


def init_db():
    Base.metadata.create_all(bind=engine)
    print("Database initialized successfully")


def create_default_admin():
    """Create default admin user if not exists"""
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.username == "admin").first()
        if existing:
            print("Admin user already exists")
            return

        auth_service = AuthService(db)
        admin = User(
            username="admin",
            role="admin",
            password_hash=auth_service.hash_password("admin")
        )
        db.add(admin)
        db.commit()
        print("Default admin user created: username=admin, password=admin")
        print("WARNING: Please change the default password immediately after first login!")
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
    create_default_admin()
