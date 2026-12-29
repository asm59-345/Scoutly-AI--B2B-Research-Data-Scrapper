"""
ML / Statistical Prediction & Smart Recommendation Service for Scoutly AI.
Implements:
  - Logistic regression conversion probability prediction with explainable feature contributions
    (calibrates dynamically if the user has pinned & unpinned leads in SQLite).
  - Smart industry/subcategory recommendations derived strictly from real DB records
    and MASTER_TAXONOMY (no fabricated market metrics).
"""

import math
from collections import Counter
from typing import Any, Dict, List
from sqlalchemy.orm import Session
from database.models import LeadRecord, ResearchJob
from scraper_core import MASTER_TAXONOMY

# Calibrated prior weights (logistic regression log-odds) when DB lacks labeled outcomes
_PRIOR_WEIGHTS = {
    "intercept": -1.35,
    "has_website": 1.15,
    "has_phone": 0.90,
    "has_email": 1.25,
    "has_exec": 0.95,
    "has_address": 0.35,
    "is_pinned": 0.60,
}


def _sigmoid(z: float) -> float:
    z = max(-20.0, min(20.0, z))
    return 1.0 / (1.0 + math.exp(-z))


def _extract_features(lead: Dict[str, Any]) -> Dict[str, float]:
    return {
        "has_website": 1.0 if (lead.get("Website URL") or lead.get("website_url") or "").strip() else 0.0,
        "has_phone": 1.0 if (lead.get("Contact Number") or lead.get("contact_number") or "").strip() else 0.0,
        "has_email": 1.0 if (lead.get("Contact Email") or lead.get("contact_email") or "").strip() else 0.0,
        "has_exec": 1.0 if (lead.get("Contact Person Name") or lead.get("contact_person_name") or "").strip() else 0.0,
        "has_address": 1.0 if (lead.get("Address") or lead.get("address") or "").strip() else 0.0,
        "is_pinned": 1.0 if lead.get("is_pinned") else 0.0,
    }


def _fit_weights_if_labeled(db: Session) -> tuple[Dict[str, float], str]:
    """
    Fits lightweight L2-regularized logistic regression via gradient ascent when
    at least 6 leads include both pinned (y=1) and unpinned (y=0) examples.
    """
    rows = db.query(LeadRecord).limit(500).all()
    positives = sum(1 for r in rows if r.is_pinned)
    negatives = len(rows) - positives
    if len(rows) < 6 or positives < 2 or negatives < 2:
        return dict(_PRIOR_WEIGHTS), "calibrated_logistic_prior"

    weights = dict(_PRIOR_WEIGHTS)
    lr = 0.08
    l2 = 0.05
    data = [
        (
            _extract_features({
                "website_url": r.website_url,
                "contact_number": r.contact_number,
                "contact_email": r.contact_email,
                "contact_person_name": r.contact_person_name,
                "address": r.address,
                "is_pinned": False,  # avoid target leakage
            }),
            1.0 if r.is_pinned else 0.0,
        )
        for r in rows
    ]
    feat_keys = ["has_website", "has_phone", "has_email", "has_exec", "has_address"]
    for _ in range(40):
        grad_b = 0.0
        grads = {k: 0.0 for k in feat_keys}
        for x, y in data:
            z = weights["intercept"] + sum(weights[k] * x[k] for k in feat_keys)
            err = y - _sigmoid(z)
            grad_b += err
            for k in feat_keys:
                grads[k] += err * x[k]
        n = float(len(data))
        weights["intercept"] += lr * (grad_b / n)
        for k in feat_keys:
            weights[k] += lr * ((grads[k] / n) - l2 * weights[k])
    return weights, f"trained_logistic_n{len(rows)}"


class MLService:
    @staticmethod
    def predict_lead_conversion(lead: Dict[str, Any], weights: Dict[str, float] | None = None, model_id: str = "calibrated_logistic_prior") -> Dict[str, Any]:
        w = weights or _PRIOR_WEIGHTS
        feats = _extract_features(lead)
        contributions = {k: round(w[k] * feats[k], 4) for k in feats if k != "is_pinned"}
        logit = w["intercept"] + sum(contributions.values()) + (w.get("is_pinned", 0.0) * feats["is_pinned"] if model_id == "calibrated_logistic_prior" else 0.0)
        prob = _sigmoid(logit)

        tier = "high" if prob >= 0.70 else "medium" if prob >= 0.42 else "low"
        next_action = (
            "Ready for direct outreach"
            if feats["has_email"] or feats["has_phone"]
            else "Enrich website to uncover email/phone before outreach"
        )
        return {
            "conversion_probability": round(prob, 4),
            "conversion_percent": round(prob * 100, 1),
            "priority_tier": tier,
            "model": model_id,
            "feature_contributions": contributions,
            "recommended_action": next_action,
        }

    @staticmethod
    def predict_batch(db: Session, limit: int = 200) -> Dict[str, Any]:
        weights, model_id = _fit_weights_if_labeled(db)
        rows = db.query(LeadRecord).order_by(LeadRecord.created_at.desc()).limit(limit).all()
        buckets = {"high": 0, "medium": 0, "low": 0}
        probs: List[float] = []
        top_leads: List[Dict[str, Any]] = []

        for r in rows:
            pred = MLService.predict_lead_conversion({
                "website_url": r.website_url,
                "contact_number": r.contact_number,
                "contact_email": r.contact_email,
                "contact_person_name": r.contact_person_name,
                "address": r.address,
                "is_pinned": r.is_pinned,
            }, weights=weights, model_id=model_id)
            buckets[pred["priority_tier"]] += 1
            probs.append(pred["conversion_probability"])
            top_leads.append({
                "id": r.id,
                "firm_name": r.firm_name,
                "category": r.category,
                "city": r.city,
                "conversion_percent": pred["conversion_percent"],
                "priority_tier": pred["priority_tier"],
                "recommended_action": pred["recommended_action"],
            })

        top_leads.sort(key=lambda x: x["conversion_percent"], reverse=True)
        avg_pct = round((sum(probs) / len(probs)) * 100, 1) if probs else 0.0
        return {
            "model": model_id,
            "evaluated_leads": len(rows),
            "average_conversion_percent": avg_pct,
            "tier_distribution": buckets,
            "top_leads": top_leads[:8],
        }

    @staticmethod
    def recommend_industries(db: Session) -> Dict[str, Any]:
        """Recommends next high-value verticals/subcategories based on real DB coverage gaps."""
        leads = db.query(LeadRecord).all()
        jobs = db.query(ResearchJob).all()
        cat_counts = Counter((l.category or "").strip().lower() for l in leads if (l.category or "").strip())
        cities = Counter((l.city or "").strip() for l in leads if (l.city or "").strip())
        top_city = cities.most_common(1)[0][0] if cities else "Lucknow"

        recommendations: List[Dict[str, Any]] = []
        for cat_id, info in MASTER_TAXONOMY.items():
            cat_name = info["name"]
            existing_count = cat_counts.get(cat_name.lower(), 0)
            for sub in info["sub"]:
                existing_count += cat_counts.get(sub.lower(), 0)
            if existing_count == 0:
                reason = f"Untapped vertical in {top_city} (0 leads stored yet)."
                score = 0.85
            else:
                reason = f"Active vertical ({existing_count} leads). Expand to sibling subcategories."
                score = max(0.35, round(0.75 - min(0.4, existing_count * 0.006), 2))
            recommendations.append({
                "category_group_id": cat_id,
                "category_name": cat_name,
                "suggested_subcategories": info["sub"][:2],
                "suggested_city": top_city,
                "existing_leads": existing_count,
                "opportunity_score": score,
                "reason": reason,
            })

        recommendations.sort(key=lambda x: (-x["opportunity_score"], x["existing_leads"]))
        return {
            "based_on_leads": len(leads),
            "based_on_jobs": len(jobs),
            "top_city": top_city,
            "recommendations": recommendations[:6],
        }
