"""
Centralized environment-driven configuration for Scoutly AI.
No credentials or production URLs are hardcoded.
"""

import os
from dataclasses import dataclass, field
from typing import List


def _split_csv(val: str) -> List[str]:
    return [x.strip() for x in (val or "").split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    app_env: str = field(default_factory=lambda: os.environ.get("APP_ENV", "development"))
    frontend_url: str = field(default_factory=lambda: os.environ.get("FRONTEND_URL", ""))
    secret_key: str = field(default_factory=lambda: os.environ.get("SECRET_KEY", ""))
    allowed_origins: List[str] = field(
        default_factory=lambda: _split_csv(
            os.environ.get(
                "ALLOWED_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,https://scoutly-ai-b2b-research-data-scrapp-ashen.vercel.app",
            )
        )
    )
    allowed_origin_regex: str = field(
        default_factory=lambda: os.environ.get("ALLOWED_ORIGIN_REGEX", r"https://.*\.vercel\.app")
    )
    api_auth_token: str = field(default_factory=lambda: os.environ.get("API_AUTH_TOKEN", ""))
    mtls_header: str = field(default_factory=lambda: os.environ.get("MTLS_CLIENT_CERT_HEADER", "X-Client-Cert-Verify"))
    require_mtls: bool = field(default_factory=lambda: os.environ.get("REQUIRE_MTLS", "false").lower() == "true")

    # Proxy configuration (direct + env-swappable pools, e.g., anyIP / datacenter / residential / mobile)
    proxy_mode: str = field(default_factory=lambda: os.environ.get("PROXY_MODE", "direct").lower())
    proxy_pool_datacenter: List[str] = field(default_factory=lambda: _split_csv(os.environ.get("PROXY_POOL_DATACENTER", "")))
    proxy_pool_residential: List[str] = field(default_factory=lambda: _split_csv(os.environ.get("PROXY_POOL_RESIDENTIAL", "")))
    proxy_pool_mobile: List[str] = field(default_factory=lambda: _split_csv(os.environ.get("PROXY_POOL_MOBILE", "")))
    proxy_cooldown_seconds: int = field(default_factory=lambda: int(os.environ.get("PROXY_COOLDOWN_SECONDS", "60")))
    proxy_quarantine_seconds: int = field(default_factory=lambda: int(os.environ.get("PROXY_QUARANTINE_SECONDS", "300")))

    # Rate limits & concurrency
    max_concurrent_requests: int = field(default_factory=lambda: int(os.environ.get("MAX_CONCURRENT_REQUESTS", "6")))
    per_domain_rate_limit_rps: float = field(default_factory=lambda: float(os.environ.get("PER_DOMAIN_RATE_LIMIT_RPS", "1.0")))
    request_timeout_seconds: float = field(default_factory=lambda: float(os.environ.get("REQUEST_TIMEOUT_SECONDS", "12.0")))
    circuit_failure_threshold: int = field(default_factory=lambda: int(os.environ.get("CIRCUIT_FAILURE_THRESHOLD", "3")))
    circuit_reset_seconds: float = field(default_factory=lambda: float(os.environ.get("CIRCUIT_RESET_SECONDS", "60.0")))
    executor_max_workers: int = field(default_factory=lambda: int(os.environ.get("EXECUTOR_MAX_WORKERS", "2")))

    # SERP / fallback provider (authorized APIs only)
    serp_provider: str = field(default_factory=lambda: os.environ.get("SERP_PROVIDER", "disabled").lower())
    serper_api_key: str = field(default_factory=lambda: os.environ.get("SERPER_API_KEY", ""))
    google_cse_api_key: str = field(default_factory=lambda: os.environ.get("GOOGLE_CSE_API_KEY", ""))
    google_cse_cx: str = field(default_factory=lambda: os.environ.get("GOOGLE_CSE_CX", ""))
    google_places_api_key: str = field(default_factory=lambda: os.environ.get("GOOGLE_PLACES_API_KEY", ""))


def get_settings() -> Settings:
    return Settings()
