"""
Pydantic v2 schemas for normalized entities, raw snapshots, retrieval requests,
cross-verification conflict flags, and evaluation reports.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RetrieveRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=200)
    category: Optional[str] = ""
    city: str = Field(..., min_length=1, max_length=100)
    state: Optional[str] = ""
    country: Optional[str] = ""
    limit: int = Field(default=10, ge=1, le=50)
    enable_serp_fallback: bool = True
    headless: bool = True


class NormalizedLead(BaseModel):
    firm_name: str
    contact_number: str = ""
    contact_email: str = ""
    contact_person_name: str = ""
    address: str = ""
    website_url: str = ""
    category: str = ""
    city: str = ""
    state: str = ""
    country: str = ""
    source: str = "unknown"  # google_maps | google_places | serp_fallback | merged
    source_url: str = ""
    confidence_score: float = 0.0
    verification_status: str = "unverified"
    flags: List[str] = Field(default_factory=list)  # geo_variance, unverified_source, phone_conflict, website_conflict


class RawSnapshotSchema(BaseModel):
    id: str
    source: str
    source_url: str
    content_hash: str
    proxy_id: str
    geo: str
    captured_at: str
    payload_preview: str = ""


class GuardrailCheckRequest(BaseModel):
    text: str = Field(..., max_length=5000)
    source_url: Optional[str] = ""


class EvalCaseResult(BaseModel):
    name: str
    passed: bool
    metric: str
    score: float
    details: str
