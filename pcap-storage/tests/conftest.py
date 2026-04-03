import pytest
import jwt
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient
from app.database import Base, get_db
from app.main import app
from app.models.user import User
from app.config import get_settings

# Test database configuration
TEST_DATABASE_URL = "postgresql://postgres:123456@/test_pcap_storage?host=/var/run/postgresql"
ALGORITHM = "HS256"


def _ensure_test_database():
    """Connect to the maintenance 'postgres' DB and create the test DB if it doesn't exist."""
    maintenance_url = "postgresql://postgres:123456@/postgres?host=/var/run/postgresql"
    engine = create_engine(maintenance_url, isolation_level="AUTOCOMMIT")
    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = 'test_pcap_storage'")
        )
        if result.scalar() is None:
            conn.execute(text("CREATE DATABASE test_pcap_storage"))
    engine.dispose()


_ensure_test_database()

engine = create_engine(TEST_DATABASE_URL)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _create_token(user_id: str, username: str, role: str) -> str:
    settings = get_settings()
    payload = {
        "sub": user_id,
        "username": username,
        "role": role,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


@pytest.fixture(scope="function")
def db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db):
    def override_get_db():
        yield db
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def admin_user(db):
    user = User(username="admin", role="admin", api_key="test-admin-key")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def regular_user(db):
    user = User(username="user", role="user", api_key="test-user-key")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def admin_headers(admin_user):
    token = _create_token(str(admin_user.id), admin_user.username, admin_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def user_headers(regular_user):
    token = _create_token(str(regular_user.id), regular_user.username, regular_user.role)
    return {"Authorization": f"Bearer {token}"}
