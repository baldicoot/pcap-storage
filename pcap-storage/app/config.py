from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    database_url: str
    storage_path: str = "/data/pcaps"
    api_v1_prefix: str = "/api/v1"
    secret_key: str
    max_file_size: int = 10737418240  # 10GB

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache
def get_settings() -> Settings:
    return Settings()
