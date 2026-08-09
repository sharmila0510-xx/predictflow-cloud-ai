import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./predictflow.db"
    UPLOAD_DIR: str = "./data/uploads"
    MODEL_DIR: str = "./data/models"
    GCS_BUCKET: str | None = os.getenv("GCS_BUCKET", None)
    
    class Config:
        env_file = ".env"

settings = Settings()

# Ensure local data directories exist
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.MODEL_DIR, exist_ok=True)
