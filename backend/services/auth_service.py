"""
Secure Auth, Session & Plan Quota Service for Scoutly AI.
Uses PBKDF2-SHA256 password hashing (stdlib, zero extra deps) and SHA-256 hashed
session tokens stored in SQLite. Supports real env-configured OAuth redirects
for Google, LinkedIn, and GitHub without hardcoding credentials.
"""

import hashlib
import hmac
import os
import secrets
import uuid
import urllib.parse
import datetime
from typing import Dict, Any, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from database.models import User, ResearchJob, LeadRecord
from database.models_extended import AuthUserRecord, AuthSessionRecord

PLAN_CATALOG: Dict[str, Dict[str, Any]] = {
    "starter": {"id": "starter", "name": "Starter", "monthly_price": 0, "annual_price": 0, "lead_quota": 100, "job_quota": 15},
    "growth": {"id": "growth", "name": "Growth", "monthly_price": 49, "annual_price": 39, "lead_quota": 2500, "job_quota": 200},
    "enterprise": {"id": "enterprise", "name": "Enterprise", "monthly_price": 199, "annual_price": 159, "lead_quota": 25000, "job_quota": 2000},
}


def _utc_now() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


def hash_password(password: str, salt: Optional[str] = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), 120_000)
    return f"{salt_hex}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, expected_hex = stored.split("$", 1)
        computed = hash_password(password, salt_hex).split("$", 1)[1]
        return secrets.compare_digest(computed, expected_hex)
    except Exception:
        return False


def _hash_token(raw_token: str) -> str:
    secret_key = os.environ.get("SECRET_KEY", "").strip()
    if secret_key:
        return hmac.new(secret_key.encode("utf-8"), raw_token.encode("utf-8"), hashlib.sha256).hexdigest()
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _public_user(u: AuthUserRecord) -> Dict[str, Any]:
    plan = PLAN_CATALOG.get(u.plan_id, PLAN_CATALOG["starter"])
    return {
        "id": u.id,
        "email": u.email,
        "full_name": u.full_name,
        "provider": u.provider,
        "plan_id": plan["id"],
        "plan_name": plan["name"],
        "billing_cycle": u.billing_cycle,
        "lead_quota": plan["lead_quota"],
        "job_quota": plan["job_quota"],
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def _sync_legacy_user(db: Session, auth_user: AuthUserRecord) -> None:
    if not db.query(User).filter(User.id == auth_user.id).first():
        db.add(User(
            id=auth_user.id,
            email=auth_user.email,
            full_name=auth_user.full_name,
            account_tier=auth_user.plan_id,
            created_at=_utc_now(),
        ))


def register_email_user(db: Session, email: str, password: str, full_name: str = "") -> Dict[str, Any]:
    clean_email = email.strip().lower()
    if "@" not in clean_email or len(password) < 6:
        raise HTTPException(status_code=400, detail="Valid email and password (min 6 characters) required.")
    if db.query(AuthUserRecord).filter(AuthUserRecord.email == clean_email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = AuthUserRecord(
        id=f"usr_{uuid.uuid4().hex[:16]}",
        email=clean_email,
        full_name=(full_name or clean_email.split("@")[0]).strip()[:120],
        password_hash=hash_password(password),
        provider="email",
        plan_id="starter",
        billing_cycle="annual",
        created_at=_utc_now(),
    )
    db.add(user)
    _sync_legacy_user(db, user)
    token = secrets.token_urlsafe(32)
    db.add(AuthSessionRecord(token_hash=_hash_token(token), user_id=user.id, created_at=_utc_now()))
    db.commit()
    return {"token": token, "user": _public_user(user)}


def login_email_user(db: Session, email: str, password: str) -> Dict[str, Any]:
    clean_email = email.strip().lower()
    user = db.query(AuthUserRecord).filter(AuthUserRecord.email == clean_email).first()
    if not user or not user.password_hash or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = secrets.token_urlsafe(32)
    db.add(AuthSessionRecord(token_hash=_hash_token(token), user_id=user.id, created_at=_utc_now()))
    db.commit()
    return {"token": token, "user": _public_user(user)}


def get_user_by_token(db: Session, authorization: Optional[str]) -> Optional[AuthUserRecord]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    raw_token = authorization.split(" ", 1)[1].strip()
    if not raw_token:
        return None
    sess = db.query(AuthSessionRecord).filter(AuthSessionRecord.token_hash == _hash_token(raw_token)).first()
    if not sess:
        return None
    return db.query(AuthUserRecord).filter(AuthUserRecord.id == sess.user_id).first()


def logout_token(db: Session, authorization: Optional[str]) -> None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return
    raw_token = authorization.split(" ", 1)[1].strip()
    if not raw_token:
        return
    sess = db.query(AuthSessionRecord).filter(AuthSessionRecord.token_hash == _hash_token(raw_token)).first()
    if sess:
        db.delete(sess)
        db.commit()


def build_oauth_redirect(provider: str) -> Dict[str, Any]:
    p = provider.lower()
    callback = os.environ.get("OAUTH_CALLBACK_URL", "")
    if not callback:
        fe = os.environ.get("FRONTEND_URL", "").strip().rstrip("/")
        callback = f"{fe}/#/auth" if fe else "http://127.0.0.1:5173/#/auth"
    state = secrets.token_urlsafe(16)
    configs = {
        "google": (
            "GOOGLE_CLIENT_ID",
            "https://accounts.google.com/o/oauth2/v2/auth",
            {"response_type": "code", "scope": "openid email profile", "redirect_uri": callback, "state": state},
        ),
        "linkedin": (
            "LINKEDIN_CLIENT_ID",
            "https://www.linkedin.com/oauth/v2/authorization",
            {"response_type": "code", "scope": "openid profile email", "redirect_uri": callback, "state": state},
        ),
        "github": (
            "GITHUB_CLIENT_ID",
            "https://github.com/login/oauth/authorize",
            {"scope": "read:user user:email", "redirect_uri": callback, "state": state},
        ),
    }
    if p not in configs:
        raise HTTPException(status_code=400, detail="Unsupported OAuth provider.")
    env_key, base_url, params = configs[p]
    client_id = os.environ.get(env_key, "").strip()
    if not client_id:
        raise HTTPException(
            status_code=503,
            detail=f"{p.title()} OAuth is not configured yet (set {env_key} in backend environment). Use email sign-in or add credentials.",
        )
    params["client_id"] = client_id
    return {"provider": p, "authorize_url": f"{base_url}?{urllib.parse.urlencode(params)}", "configured": True}


def get_oauth_providers_status() -> Dict[str, bool]:
    return {
        "email": True,
        "google": bool(os.environ.get("GOOGLE_CLIENT_ID", "").strip()),
        "linkedin": bool(os.environ.get("LINKEDIN_CLIENT_ID", "").strip()),
        "github": bool(os.environ.get("GITHUB_CLIENT_ID", "").strip()),
    }


def select_user_plan(db: Session, user: AuthUserRecord, plan_id: str, billing_cycle: str = "annual") -> Dict[str, Any]:
    if plan_id not in PLAN_CATALOG:
        raise HTTPException(status_code=400, detail="Invalid plan_id.")
    cycle = "monthly" if billing_cycle == "monthly" else "annual"
    user.plan_id = plan_id
    user.billing_cycle = cycle
    db.commit()
    stripe_key = bool(os.environ.get("STRIPE_SECRET_KEY", "").strip())
    return {
        "status": "activated",
        "billing_mode": "stripe_ready" if stripe_key else "local_plan_mode",
        "user": _public_user(user),
    }


def build_user_dashboard(db: Session, user: AuthUserRecord) -> Dict[str, Any]:
    user_jobs = db.query(ResearchJob).filter(ResearchJob.user_id == user.id).order_by(ResearchJob.created_at.desc()).limit(20).all()
    user_job_ids = [j.id for j in user_jobs]
    user_leads_count = db.query(LeadRecord).filter(LeadRecord.job_id.in_(user_job_ids)).count() if user_job_ids else 0
    total_workspace_leads = db.query(LeadRecord).count()
    plan = PLAN_CATALOG.get(user.plan_id, PLAN_CATALOG["starter"])

    return {
        "user": _public_user(user),
        "usage": {
            "jobs_used": len(user_jobs),
            "job_quota": plan["job_quota"],
            "leads_used": user_leads_count,
            "lead_quota": plan["lead_quota"],
            "lead_quota_percent": round(min(100.0, (user_leads_count / max(1, plan["lead_quota"])) * 100), 1),
            "workspace_total_leads": total_workspace_leads,
        },
        "recent_jobs": [
            {
                "job_id": j.id,
                "city": j.city,
                "state": j.state,
                "country": j.country,
                "status": j.status,
                "search_limit": j.search_limit,
                "created_at": j.created_at.isoformat() if j.created_at else None,
            }
            for j in user_jobs
        ],
    }
