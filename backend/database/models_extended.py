"""
Additive ORM tables for raw snapshots, versioned entity history, audit trails,
and soft-delete markers. Does NOT alter or destroy any existing tables/columns.
"""

import datetime
from sqlalchemy import Column, String, Integer, Text, DateTime, Float
from database.models import Base


def _utc_now() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


class RawSnapshotRecord(Base):
    __tablename__ = "raw_snapshots"

    id = Column(String(64), primary_key=True)
    entity_dedup_key = Column(String(255), nullable=True, index=True)
    source = Column(String(64), nullable=False, index=True)
    source_url = Column(String(500), default="", nullable=False)
    content_hash = Column(String(64), nullable=False, index=True)
    proxy_id = Column(String(64), default="direct", nullable=False)
    geo = Column(String(128), default="", nullable=False)
    raw_payload = Column(Text, default="", nullable=False)
    captured_at = Column(DateTime, default=_utc_now, nullable=False)


class EntityVersionRecord(Base):
    __tablename__ = "entity_versions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    lead_id = Column(String(64), nullable=False, index=True)
    dedup_key = Column(String(255), nullable=False, index=True)
    version = Column(Integer, nullable=False, default=1)
    source = Column(String(64), nullable=False)
    snapshot_hash = Column(String(64), nullable=False)
    confidence_score = Column(Float, default=0.0, nullable=False)
    flags_json = Column(Text, default="[]", nullable=False)
    payload_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=_utc_now, nullable=False)


class SoftDeleteMarker(Base):
    __tablename__ = "soft_deleted_leads"

    lead_id = Column(String(64), primary_key=True)
    reason = Column(String(255), default="user_deleted", nullable=False)
    deleted_at = Column(DateTime, default=_utc_now, nullable=False)


class IntelligenceAuditEvent(Base):
    __tablename__ = "intelligence_audit_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    action = Column(String(100), nullable=False, index=True)
    resource_type = Column(String(64), nullable=False)
    resource_id = Column(String(64), nullable=True)
    details_redacted = Column(Text, default="", nullable=False)
    created_at = Column(DateTime, default=_utc_now, nullable=False)


class UserReviewRecord(Base):
    __tablename__ = "user_reviews"

    id = Column(String(64), primary_key=True)
    author_name = Column(String(120), nullable=False)
    role_or_company = Column(String(160), default="", nullable=False)
    rating = Column(Integer, nullable=False)  # 1 to 5
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime, default=_utc_now, nullable=False)


class AuthUserRecord(Base):
    __tablename__ = "auth_users"

    id = Column(String(64), primary_key=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), default="", nullable=False)
    password_hash = Column(String(255), default="", nullable=False)
    provider = Column(String(40), default="email", nullable=False)  # email | google | linkedin | github
    plan_id = Column(String(40), default="starter", nullable=False)  # starter | growth | enterprise
    billing_cycle = Column(String(20), default="annual", nullable=False)  # monthly | annual
    created_at = Column(DateTime, default=_utc_now, nullable=False)


class AuthSessionRecord(Base):
    __tablename__ = "auth_sessions"

    token_hash = Column(String(64), primary_key=True)
    user_id = Column(String(64), nullable=False, index=True)
    created_at = Column(DateTime, default=_utc_now, nullable=False)
