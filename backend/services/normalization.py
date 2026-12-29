"""
Deterministic normalization and cross-source entity verification for Scoutly AI.
Zero fabricated contacts, addresses, or ratings: missing fields remain empty strings.
"""

import re
import urllib.parse
from typing import Dict, Any, List, Tuple
from schemas.intelligence import NormalizedLead
from services.ai_service import AIService


def normalize_phone(raw: str) -> str:
    if not raw:
        return ""
    cleaned = re.sub(r"[^\d+]", "", str(raw).strip())
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 7 or len(digits) > 15:
        return ""
    if cleaned.startswith("+"):
        return "+" + digits
    return digits


def normalize_url(raw: str) -> str:
    if not raw:
        return ""
    s = str(raw).strip()
    if not s:
        return ""
    if not s.startswith(("http://", "https://")):
        s = "https://" + s
    try:
        parsed = urllib.parse.urlparse(s)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            return ""
        host = parsed.netloc.lower()
        if host.startswith("www."):
            host = host[4:]
        path = parsed.path.rstrip("/")
        return f"{parsed.scheme}://{host}{path}"
    except Exception:
        return ""


def extract_domain(url: str) -> str:
    norm = normalize_url(url)
    if not norm:
        return ""
    try:
        return urllib.parse.urlparse(norm).netloc.lower()
    except Exception:
        return ""


def normalize_address(raw: str) -> str:
    if not raw:
        return ""
    cleaned = re.sub(r"[\uE000-\uF8FF]", " ", str(raw))  # strip Google Maps icon glyphs
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,;-")
    return cleaned


def normalize_email(raw: str) -> str:
    if not raw:
        return ""
    val = str(raw).strip().lower()
    if re.match(r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$", val):
        if any(bad in val for bad in (".png", ".jpg", ".jpeg", "example.com", "w3.org")):
            return ""
        return val
    return ""


def normalize_raw_lead(
    raw: Dict[str, Any],
    source: str,
    target_city: str = "",
    target_state: str = "",
    target_country: str = "",
    category: str = "",
    source_url: str = "",
) -> NormalizedLead:
    firm = re.sub(r"\s+", " ", str(raw.get("Firm Name") or raw.get("firm_name") or raw.get("name") or "")).strip()
    phone = normalize_phone(raw.get("Contact Number") or raw.get("contact_number") or raw.get("phone") or "")
    email = normalize_email(raw.get("Contact Email") or raw.get("contact_email") or raw.get("email") or "")
    person = re.sub(r"\s+", " ", str(raw.get("Contact Person Name") or raw.get("contact_person_name") or "")).strip()
    addr = normalize_address(raw.get("Address") or raw.get("address") or "")
    web = normalize_url(raw.get("Website URL") or raw.get("website_url") or raw.get("website") or "")

    flags: List[str] = []
    if target_city and addr:
        if target_city.strip().lower() not in addr.lower():
            flags.append("geo_variance")
    if source == "serp_fallback":
        flags.append("unverified_source")

    score_info = AIService.calculate_lead_score({
        "Website URL": web,
        "Contact Number": phone,
        "Contact Email": email,
        "Contact Person Name": person,
    })

    return NormalizedLead(
        firm_name=firm,
        contact_number=phone,
        contact_email=email,
        contact_person_name=person,
        address=addr,
        website_url=web,
        category=category or str(raw.get("category") or ""),
        city=target_city or str(raw.get("city") or ""),
        state=target_state or str(raw.get("state") or ""),
        country=target_country or str(raw.get("country") or ""),
        source=source,
        source_url=source_url or str(raw.get("source_url") or web or ""),
        confidence_score=float(score_info["score"]),
        verification_status=score_info["verification_status"],
        flags=sorted(set(flags)),
    )


def _name_key(firm_name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (firm_name or "").lower())


def is_incomplete(lead: NormalizedLead) -> bool:
    return not (lead.website_url and (lead.contact_number or lead.contact_email))


def cross_verify_and_merge(
    primary: NormalizedLead,
    fallback: NormalizedLead,
) -> Tuple[NormalizedLead, List[str]]:
    """
    Cross-verifies a primary (Maps/Places) entity against a fallback (SERP) candidate.
    Preserves primary values when confirmed; flags conflicts instead of silently overwriting.
    """
    flags = set(primary.flags)
    flags.discard("unverified_source")

    # Phone conflict check
    phone = primary.contact_number or fallback.contact_number
    if primary.contact_number and fallback.contact_number:
        if primary.contact_number[-7:] != fallback.contact_number[-7:]:
            flags.add("phone_conflict")

    # Website conflict check
    web = primary.website_url or fallback.website_url
    if primary.website_url and fallback.website_url:
        if extract_domain(primary.website_url) != extract_domain(fallback.website_url):
            flags.add("website_conflict")

    email = primary.contact_email or fallback.contact_email
    person = primary.contact_person_name or fallback.contact_person_name
    addr = primary.address or fallback.address

    score_info = AIService.calculate_lead_score({
        "Website URL": web,
        "Contact Number": phone,
        "Contact Email": email,
        "Contact Person Name": person,
    })

    merged = primary.model_copy(update={
        "contact_number": phone,
        "contact_email": email,
        "contact_person_name": person,
        "address": addr,
        "website_url": web,
        "source": "merged",
        "confidence_score": float(score_info["score"]),
        "verification_status": score_info["verification_status"],
        "flags": sorted(flags),
    })
    return merged, sorted(flags)


def match_fallback_candidate(primary: NormalizedLead, candidates: List[NormalizedLead]) -> NormalizedLead | None:
    p_name = _name_key(primary.firm_name)
    p_dom = extract_domain(primary.website_url)
    for c in candidates:
        c_dom = extract_domain(c.website_url)
        if p_dom and c_dom and p_dom == c_dom:
            return c
        c_name = _name_key(c.firm_name)
        if p_name and c_name and (p_name == c_name or p_name in c_name or c_name in p_name):
            return c
    return None
