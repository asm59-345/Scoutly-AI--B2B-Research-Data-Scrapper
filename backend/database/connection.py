"""
Database connection and session management for Scoutly AI.
Uses PostgreSQL in production via DATABASE_URL (automatically normalizes legacy
postgres:// scheme for SQLAlchemy 2) and falls back to SQLite for local dev.
"""

import os
import hashlib
import logging
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from database.models import Base

logger = logging.getLogger("scoutly.db")

_app_env = os.environ.get("APP_ENV", "development").strip().lower()
_raw_db_url = os.environ.get("DATABASE_URL", "").strip()

if _raw_db_url.startswith("postgres://"):
    _raw_db_url = "postgresql://" + _raw_db_url[len("postgres://"):]

if not _raw_db_url:
    if _app_env == "production":
        logger.warning(
            "DATABASE_URL is not set in production mode; falling back to local SQLite "
            "(ephemeral on container hosts). Set DATABASE_URL to PostgreSQL for persistence."
        )
    DB_PATH = "sqlite:///scoutly.db"
else:
    DB_PATH = _raw_db_url

IS_SQLITE = DB_PATH.startswith("sqlite")
IS_POSTGRES = DB_PATH.startswith("postgresql")

engine = create_engine(
    DB_PATH,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=True,
    pool_recycle=300 if not IS_SQLITE else -1,
    echo=False,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db_dialect() -> str:
    if IS_POSTGRES:
        return "postgresql"
    if IS_SQLITE:
        return "sqlite"
    return DB_PATH.split(":", 1)[0]


def init_db():
    """Initializes and creates all core + extended database tables if missing."""
    import database.models_extended  # noqa: F401
    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Dependency that yields a database session and safely closes it upon completion."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def generate_lead_dedup_key(firm_name: str, city: str, website_url: str = "") -> str:
    """
    Computes a deterministic SHA256 deduplication key based on normalized business attributes:
    Normalized Name + Normalized City + Normalized Hostname.
    """
    norm_name = "".join(e for e in (firm_name or "").lower() if e.isalnum())
    norm_city = "".join(e for e in (city or "").lower() if e.isalnum())
    norm_web = "".join(e for e in (website_url or "").lower() if e.isalnum())
    raw = f"{norm_name}::{norm_city}::{norm_web}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()
