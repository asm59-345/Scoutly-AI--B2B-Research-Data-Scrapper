"""
Provider-agnostic ProxyManager for Scoutly AI.
Supports direct mode plus env-swappable datacenter, residential, and mobile pools
(e.g., anyIP or custom gateways), health checks, cooldowns, 403/429 quarantine,
per-domain rate limits, jittered backoff, Retry-After parsing, and UA/header rotation.
Never attempts to solve or bypass CAPTCHAs or anti-bot challenges.
"""

import hashlib
import random
import threading
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional
from core.config import get_settings
from core.metrics import metrics

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0",
]

ACCEPT_LANGUAGES = [
    "en-US,en;q=0.9",
    "en-IN,en;q=0.9,hi;q=0.7",
    "en-GB,en;q=0.9",
]


@dataclass
class ProxyNode:
    proxy_id: str
    url: str
    tier: str  # direct | datacenter | residential | mobile
    healthy: bool = True
    cooldown_until: float = 0.0
    quarantined_until: float = 0.0
    failures: int = 0
    successes: int = 0
    last_status: Optional[int] = None
    last_used: float = 0.0

    def is_available(self, now: float) -> bool:
        return self.healthy and now >= self.cooldown_until and now >= self.quarantined_until

    def public_summary(self, now: float) -> Dict:
        return {
            "proxy_id": self.proxy_id,
            "tier": self.tier,
            "healthy": self.healthy,
            "available": self.is_available(now),
            "in_cooldown": now < self.cooldown_until,
            "quarantined": now < self.quarantined_until,
            "failures": self.failures,
            "successes": self.successes,
            "last_status": self.last_status,
        }


def _mask_proxy_id(url: str, tier: str) -> str:
    if not url:
        return "direct"
    digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:8]
    return f"{tier}_{digest}"


def parse_retry_after(header_value: Optional[str], default: float = 2.0, cap: float = 60.0) -> float:
    if not header_value:
        return default
    raw = str(header_value).strip()
    try:
        secs = float(raw)
        return max(0.5, min(cap, secs))
    except ValueError:
        return default


def compute_jittered_backoff(attempt: int, base: float = 0.6, cap: float = 30.0) -> float:
    exp = min(cap, base * (2 ** max(0, attempt)))
    return round(random.uniform(exp * 0.5, exp * 1.25), 3)


class ProxyManager:
    def __init__(
        self,
        datacenter: Optional[List[str]] = None,
        residential: Optional[List[str]] = None,
        mobile: Optional[List[str]] = None,
        mode: Optional[str] = None,
        cooldown_seconds: Optional[int] = None,
        quarantine_seconds: Optional[int] = None,
        per_domain_rps: Optional[float] = None,
    ):
        cfg = get_settings()
        self.mode = (mode or cfg.proxy_mode or "direct").lower()
        self.cooldown_seconds = cooldown_seconds if cooldown_seconds is not None else cfg.proxy_cooldown_seconds
        self.quarantine_seconds = quarantine_seconds if quarantine_seconds is not None else cfg.proxy_quarantine_seconds
        self.per_domain_rps = per_domain_rps if per_domain_rps is not None else cfg.per_domain_rate_limit_rps
        self._lock = threading.Lock()
        self._rr_index = 0
        self._domain_last_req: Dict[str, float] = {}
        self.nodes: List[ProxyNode] = []

        pools = [
            ("datacenter", datacenter if datacenter is not None else cfg.proxy_pool_datacenter),
            ("residential", residential if residential is not None else cfg.proxy_pool_residential),
            ("mobile", mobile if mobile is not None else cfg.proxy_pool_mobile),
        ]
        for tier, urls in pools:
            for u in urls:
                if u.strip():
                    self.nodes.append(ProxyNode(proxy_id=_mask_proxy_id(u, tier), url=u.strip(), tier=tier))

        if not self.nodes or self.mode == "direct":
            self.nodes.insert(0, ProxyNode(proxy_id="direct", url="", tier="direct"))

    def select_proxy(self, preferred_tier: Optional[str] = None) -> ProxyNode:
        now = time.monotonic()
        with self._lock:
            candidates = [n for n in self.nodes if n.is_available(now)]
            if preferred_tier:
                tiered = [n for n in candidates if n.tier == preferred_tier]
                if tiered:
                    candidates = tiered
            if not candidates:
                # Fallback to direct node if all proxies quarantined
                direct = next((n for n in self.nodes if n.tier == "direct"), None)
                if direct:
                    return direct
                return min(self.nodes, key=lambda n: max(n.cooldown_until, n.quarantined_until))
            node = candidates[self._rr_index % len(candidates)]
            self._rr_index += 1
            node.last_used = now
            return node

    def record_outcome(
        self,
        proxy_id: str,
        status_code: Optional[int] = None,
        error: bool = False,
        retry_after_header: Optional[str] = None,
    ) -> float:
        """Records request result; returns suggested backoff delay in seconds."""
        now = time.monotonic()
        delay = 0.0
        with self._lock:
            node = next((n for n in self.nodes if n.proxy_id == proxy_id), None)
            if not node:
                return 0.0
            node.last_status = status_code
            if status_code in (403, 429):
                metrics.inc("scoutly_block_events_total", labels={"status": str(status_code), "tier": node.tier})
                node.failures += 1
                ra = parse_retry_after(retry_after_header, default=float(self.quarantine_seconds))
                node.quarantined_until = now + max(ra, float(self.cooldown_seconds))
                delay = parse_retry_after(retry_after_header, default=compute_jittered_backoff(node.failures))
            elif error or (status_code is not None and status_code >= 500):
                node.failures += 1
                node.cooldown_until = now + self.cooldown_seconds
                delay = compute_jittered_backoff(node.failures)
            else:
                node.successes += 1
                node.failures = max(0, node.failures - 1)
                node.healthy = True
        return delay

    def domain_wait_seconds(self, domain: str) -> float:
        if self.per_domain_rps <= 0:
            return 0.0
        min_interval = 1.0 / self.per_domain_rps
        now = time.monotonic()
        with self._lock:
            last = self._domain_last_req.get(domain, 0.0)
            wait = max(0.0, (last + min_interval) - now)
            self._domain_last_req[domain] = now + wait
            return wait

    def build_headers(self, extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
        headers = {
            "User-Agent": random.choice(USER_AGENTS),
            "Accept-Language": random.choice(ACCEPT_LANGUAGES),
            "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
            "DNT": "1",
        }
        if extra:
            headers.update(extra)
        return headers

    def status_report(self) -> Dict:
        now = time.monotonic()
        with self._lock:
            return {
                "mode": self.mode,
                "per_domain_rps": self.per_domain_rps,
                "nodes": [n.public_summary(now) for n in self.nodes],
            }


proxy_manager = ProxyManager()
