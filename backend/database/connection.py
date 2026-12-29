"""
Database connection and session management for Scoutly AI.
Uses SQLite by default for zero-config local persistence and supports PostgreSQL
via DATABASE_URL (automatically normalizes legacy postgres:// scheme for SQLAlchemy 2).
"""

import os
import hashlib
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from database.models import Base

_raw_db_url = os.environ.get("DATABASE_URL", "sqlite:///scoutly.db").strip()
if _raw_db_url.startswith("postgres://"):
    _raw_db_url = "postgresql://" + _raw_db_url[len("postgres://"):]
DB_PATH = _raw_db_url

engine = create_engine(
    DB_PATH,
    connect_args={"check_same_thread": False} if DB_PATH.startswith("sqlite") else {},
    pool_pre_ping=True,
    echo=False,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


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
