"""
SaaS Auth, Billing/Plan Selection, Personalized Dashboard & RAG Support Chatbot Routes.
Kept modular so legacy endpoints remain 100% preserved.
"""

from typing import Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from database.connection import get_db
from services.auth_service import (
    PLAN_CATALOG,
    register_email_user,
    login_email_user,
    get_user_by_token,
    logout_token,
    build_oauth_redirect,
    get_oauth_providers_status,
    select_user_plan,
    build_user_dashboard,
    _public_user,
)
from services.rag_service import RAGChatService

router = APIRouter()


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    full_name: Optional[str] = Field(default="", max_length=120)


class LoginRequest(BaseModel):
    email: str
    password: str


class PlanSelectRequest(BaseModel):
    plan_id: str
    billing_cycle: Optional[str] = "annual"


class ChatAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=600)


@router.get("/api/v1/auth/providers")
def oauth_providers():
    return get_oauth_providers_status()


@router.post("/api/v1/auth/register")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    return register_email_user(db, payload.email, payload.password, payload.full_name or "")


@router.post("/api/v1/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return login_email_user(db, payload.email, payload.password)


@router.post("/api/v1/auth/logout")
def logout(authorization: Optional[str] = Header(default=None), db: Session = Depends(get_db)):
    logout_token(db, authorization)
    return {"status": "signed_out"}


@router.get("/api/v1/auth/me")
def me(authorization: Optional[str] = Header(default=None), db: Session = Depends(get_db)):
    user = get_user_by_token(db, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return _public_user(user)


@router.get("/api/v1/auth/oauth/{provider}")
def oauth_redirect(provider: str):
    return build_oauth_redirect(provider)


@router.get("/api/v1/billing/plans")
def get_plans():
    return list(PLAN_CATALOG.values())


@router.post("/api/v1/billing/select-plan")
def change_plan(
    payload: PlanSelectRequest,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    user = get_user_by_token(db, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Sign in to activate or switch plans.")
    return select_user_plan(db, user, payload.plan_id, payload.billing_cycle or "annual")


@router.get("/api/v1/dashboard/me")
def personal_dashboard(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    user = get_user_by_token(db, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Sign in to view your personal dashboard.")
    return build_user_dashboard(db, user)


@router.post("/api/v1/chat/ask")
def chat_ask(payload: ChatAskRequest, db: Session = Depends(get_db)):
    return RAGChatService.answer_question(db, payload.question)
