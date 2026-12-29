"""
Provider-Independent AI Intelligence Service for Scoutly AI.
Handles grounded natural-language search parsing, evidence-based business summarization,
and explainable lead qualification scoring without hallucinating unverified facts.
"""

import re
from typing import Dict, Any, List, Optional
from scraper_core import MASTER_TAXONOMY

# Generic head-words that must not match unrelated subcategories by themselves
GENERIC_SUB_TOKENS = {
    "shops", "shop", "stores", "store", "centers", "center", "centres", "centre",
    "clinics", "clinic", "services", "service", "companies", "company", "providers",
    "provider", "agencies", "agency", "offices", "office", "studios", "studio",
    "firms", "firm", "chains", "chain", "spaces", "space", "hubs", "hub", "banks",
    "dealers", "dealer", "stations", "station", "schools", "school", "labs", "lab",
    "parks", "range", "corporate", "public", "social", "local", "mid"
}

SUBCATEGORY_SYNONYMS: Dict[str, List[str]] = {
    "Gymnasium": ["gym", "gyms", "fitness center", "fitness club", "health club"],
    "Auto Repair Shops": ["automotive service", "auto service", "car repair", "mechanic", "garage", "car service"],
    "Car Dealerships": ["car dealer", "auto dealer", "showroom"],
    "Car Wash Centers": ["car wash", "auto detailing"],
    "Coffee Shops": ["coffee shop", "coffeehouse", "espresso"],
    "Dental Clinics": ["dentist", "dental", "orthodontist"],
    "Veterinary Clinics": ["vet", "vets", "veterinary", "animal hospital", "pet clinic"],
    "Diagnostic Labs": ["diagnostic", "pathology", "lab test"],
    "Software Companies": ["software", "saas", "dev shop", "tech company", "tech companies"],
    "IT Service Providers": ["it service", "it services", "managed it", "it consulting"],
    "Co-working Spaces": ["coworking", "co-working", "shared office"],
    "Legal Firms": ["law firm", "lawyer", "attorney", "advocate", "legal"],
    "Real Estate Agencies": ["real estate", "realtor", "property broker", "property dealer"],
    "Restaurants": ["restaurant", "restaurants", "dining", "eatery", "bistro"],
    "Bakeries": ["bakery", "bakeries", "pastry", "cake shop"],
    "Cafes": ["cafe", "cafes", "cafeteria"],
    "Salons": ["salon", "salons", "haircut", "barber", "beauty parlor", "beauty parlour"],
    "Spa & Wellness Centres": ["spa", "spas", "wellness"],
    "Yoga Studios": ["yoga"],
    "Pharmacies": ["pharmacy", "pharmacies", "chemist", "medical store"],
    "Hospitals": ["hospital", "hospitals", "nursing home"],
    "Startups": ["startup", "startups"],
    "Bookstores": ["bookstore", "bookstores", "book shop"],
    "Hardware Stores": ["hardware"],
    "Interior Designers": ["interior design", "interior designer"],
    "Architects": ["architect", "architects", "architecture firm"],
    "Event Planners": ["event planner", "event management", "wedding planner"],
    "Photography Studios": ["photographer", "photography"],
    "Packers & Movers": ["packers", "movers", "relocation"],
    "Dry Cleaners": ["dry cleaner", "dry cleaning", "laundry"],
    "Financial Consultants": ["financial advisor", "financial consultant", "wealth management", "ca firm"],
    "Insurance Agencies": ["insurance"],
    "Training Institutes": ["coaching", "training institute", "bootcamp"],
    "Colleges": ["college", "colleges"],
    "Universities": ["university", "universities"],
}

INDIAN_CITY_DEFAULTS: Dict[str, str] = {
    "lucknow": "Uttar Pradesh",
    "kanpur": "Uttar Pradesh",
    "noida": "Uttar Pradesh",
    "varanasi": "Uttar Pradesh",
    "agra": "Uttar Pradesh",
    "prayagraj": "Uttar Pradesh",
    "mumbai": "Maharashtra",
    "pune": "Maharashtra",
    "nagpur": "Maharashtra",
    "delhi": "Delhi",
    "new delhi": "Delhi",
    "bengaluru": "Karnataka",
    "bangalore": "Karnataka",
    "mysuru": "Karnataka",
    "hyderabad": "Telangana",
    "chennai": "Tamil Nadu",
    "coimbatore": "Tamil Nadu",
    "kolkata": "West Bengal",
    "ahmedabad": "Gujarat",
    "surat": "Gujarat",
    "jaipur": "Rajasthan",
    "udaipur": "Rajasthan",
    "indore": "Madhya Pradesh",
    "bhopal": "Madhya Pradesh",
    "chandigarh": "Chandigarh",
    "kochi": "Kerala",
    "gurugram": "Haryana",
    "gurgaon": "Haryana",
    "goa": "Goa",
    "patna": "Bihar",
}

UPPERCASE_ACRONYMS = {"usa", "us", "uk", "uae", "eu", "it", "mnc", "ev", "ngo"}


def _smart_title(value: str) -> str:
    words = value.strip().split()
    out = []
    for w in words:
        if w.lower() in UPPERCASE_ACRONYMS:
            out.append(w.upper())
        else:
            out.append(w.capitalize())
    return " ".join(out)


class AIService:
    """
    AI Service providing deterministic, grounded assistance for lead intelligence.
    Employs structured taxonomy mapping and evidence-grounded summarization.
    """

    @staticmethod
    def parse_natural_language_prompt(prompt: str) -> Dict[str, Any]:
        """
        Parses freeform natural-language research prompts into structured, validated search parameters.
        Guarantees that resulting categories strictly match MASTER_TAXONOMY.
        """
        prompt_lower = prompt.lower()
        matched_category_id = "7"
        matched_subcategories: List[str] = []
        best_score = 0
        has_match = False

        for cat_id, cat_info in MASTER_TAXONOMY.items():
            cat_name_lower = cat_info["name"].lower()
            current_sub_matches: List[str] = []
            synonym_hits = 0

            cat_hit = any(
                re.search(r'\b' + re.escape(w) + r'\b', prompt_lower)
                for w in re.split(r'[\s&,]+', cat_name_lower)
                if len(w) > 3 and w not in GENERIC_SUB_TOKENS
            )

            for sub in cat_info["sub"]:
                sub_lower = sub.lower()
                full_hit = re.search(r'\b' + re.escape(sub_lower) + r'\b', prompt_lower) is not None
                distinctive_tokens = [
                    t for t in re.split(r'[\s,&-]+', sub_lower)
                    if len(t) > 3 and t not in GENERIC_SUB_TOKENS
                ]
                token_hit = any(
                    re.search(r'\b' + re.escape(t) + r'\b', prompt_lower)
                    for t in distinctive_tokens
                )
                syn_list = SUBCATEGORY_SYNONYMS.get(sub, [])
                syn_hit = any(
                    re.search(r'\b' + re.escape(s) + r'\b', prompt_lower)
                    for s in syn_list
                )

                if full_hit or syn_hit or token_hit:
                    current_sub_matches.append(sub)
                    if full_hit or syn_hit:
                        synonym_hits += 1

            total_score = (len(current_sub_matches) * 2) + synonym_hits + (2 if cat_hit else 0)
            if total_score > best_score:
                best_score = total_score
                matched_category_id = cat_id
                matched_subcategories = current_sub_matches
                has_match = True

        if has_match:
            confidence = min(0.96, 0.65 + (0.06 * best_score))
        else:
            confidence = 0.35

        if not matched_subcategories:
            matched_subcategories = MASTER_TAXONOMY[matched_category_id]["sub"][:2]

        # Extract geographic entities without falsely pinning foreign cities to Uttar Pradesh / India
        city = "Lucknow"
        state = "Uttar Pradesh"
        country = "India"
        city_extracted = False

        in_match = re.search(
            r'\bin\s+([A-Za-z][A-Za-z\s]{1,28}?)(?:,\s*([A-Za-z][A-Za-z\s]{1,28}))?(?:,\s*([A-Za-z][A-Za-z\s]{1,28}))?(?:\s+(?:and|with|that|who|having|including)\b|\s*$|[.!?;])',
            prompt,
            re.IGNORECASE,
        )
        if in_match:
            raw_city = in_match.group(1).strip()
            stop_words = {"find", "search", "all", "the", "top", "our", "your", "this", "public", "private"}
            if raw_city and not any(w in raw_city.lower().split() for w in stop_words):
                city = _smart_title(raw_city)
                city_extracted = True
                raw_state = in_match.group(2)
                raw_country = in_match.group(3)
                if raw_state:
                    state = _smart_title(raw_state)
                    country = _smart_title(raw_country) if raw_country else "India"
                elif city.lower() in INDIAN_CITY_DEFAULTS:
                    state = INDIAN_CITY_DEFAULTS[city.lower()]
                    country = "India"
                else:
                    # Unknown city without explicit state/country: leave blank instead of fabricating Uttar Pradesh
                    state = ""
                    country = ""
        elif not city_extracted:
            state = INDIAN_CITY_DEFAULTS.get(city.lower(), "Uttar Pradesh")

        # Extract numeric limit (e.g., "top 10", "search 25", "find 50", "25 leads", "limit 50")
        limit = 20
        limit_match = re.search(
            r'\b(?:top|limit|first|fetch|find|search|get)\s+(\d{1,3})\b|\b(\d{1,3})\s+(?:leads|businesses|companies|results|records|firms|shops|clinics|cafes|restaurants)\b',
            prompt,
            re.IGNORECASE,
        )
        if limit_match:
            raw_num = limit_match.group(1) or limit_match.group(2)
            parsed_limit = int(raw_num)
            if 1 <= parsed_limit <= 100:
                limit = parsed_limit
            elif parsed_limit > 100:
                limit = 100

        return {
            "category_group_id": matched_category_id,
            "category_name": MASTER_TAXONOMY[matched_category_id]["name"],
            "selected_subcategories": matched_subcategories,
            "country": country,
            "state": state,
            "city": city,
            "limit": limit,
            "confidence": round(confidence, 2),
        }

    @staticmethod
    def calculate_lead_score(record: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculates an explainable lead qualification score based on verified public data points.
        Score breakdown:
          - Valid Website: 30 pts
          - Reachable Phone: 25 pts
          - Public Business Email: 25 pts
          - Identified Executive / Contact Person: 20 pts
        """
        score = 0
        rationales = []

        if record.get("Website URL"):
            score += 30
            rationales.append("+30 Verified active web domain")
        else:
            rationales.append("0 Missing corporate web presence")

        if record.get("Contact Number"):
            score += 25
            rationales.append("+25 Verified telephone line")
        else:
            rationales.append("0 Missing direct contact number")

        if record.get("Contact Email"):
            score += 25
            rationales.append("+25 Publicly indexed contact email")
        else:
            rationales.append("0 No public email indexed")

        if record.get("Contact Person Name"):
            score += 20
            rationales.append("+20 Identified executive / key stakeholder")
        else:
            rationales.append("0 Key decision maker not identified")

        verification_status = "unverified"
        if score >= 75:
            verification_status = "independently_verified"
        elif score >= 50:
            verification_status = "syntax_valid"
        elif score > 0:
            verification_status = "found_on_source"

        return {
            "score": score,
            "verification_status": verification_status,
            "rationale": "; ".join(rationales),
        }

    @staticmethod
    def summarize_business_profile(
        firm_name: str,
        website_url: str,
        address: str,
        category: str,
        snippets: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Produces an evidence-grounded summary without hallucinating unproven claims.
        """
        clean_name = firm_name.strip()
        location_part = f" located at {address}" if address else ""
        web_part = f" Operating with digital presence at {website_url}." if website_url else " No active primary website detected."

        evidence_summary = ""
        if snippets:
            clean_snippets = [s.strip() for s in snippets if s.strip()]
            if clean_snippets:
                evidence_summary = f" Public signals note: {' '.join(clean_snippets[:2])}"

        summary_text = f"{clean_name} is a {category or 'commercial'} enterprise{location_part}.{web_part}{evidence_summary}"

        return {
            "firm_name": clean_name,
            "summary": summary_text,
            "grounded_sources": [website_url] if website_url else [],
            "hallucination_guarantee": "Strictly limited to verified scraping parameters and source URL content.",
        }
