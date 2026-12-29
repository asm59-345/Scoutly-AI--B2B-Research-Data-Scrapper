"""
Contract and regression tests for FastAPI endpoints.
Uses an isolated temporary SQLite database so tests never pollute scoutly.db.
"""

import tempfile
from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from database.models import Base
from database.connection import get_db
from main import app

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
_test_engine = create_engine(f"sqlite:///{_tmp_db.name}", connect_args={"check_same_thread": False})
_TestSession = sessionmaker(autocommit=False, autoflush=False, bind=_test_engine)
Base.metadata.create_all(bind=_test_engine)


def _override_get_db():
    db = _TestSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = _override_get_db
client = TestClient(app)


def test_get_categories_contract():
    response = client.get("/api/categories")
    assert response.status_code == 200
    data = response.json()
    assert "1" in data and "7" in data
    assert data["7"]["name"] == "Corporate & Tech"
    assert "IT Service Providers" in data["7"]["sub"]


def test_scrape_start_validation():
    invalid_payload = {
        "category_group_id": "7",
        "selected_subcategories": [],
        "country": "India",
        "city": "Lucknow",
    }
    assert client.post("/api/scrape/start", json=invalid_payload).status_code == 400

    valid_payload = {
        "category_group_id": "7",
        "selected_subcategories": ["Startups"],
        "country": "India",
        "state": "Uttar Pradesh",
        "city": "Lucknow",
        "limit": 5,
        "headless": True,
    }
    with patch("main.run_async_scraper_pipeline"):
        response = client.post("/api/scrape/start", json=valid_payload)
        assert response.status_code == 200
        data = response.json()
        assert data["job_id"].startswith("JOB_")
        assert data["status"] == "Initiated"

        # Cancel route works on queued job
        cancel_res = client.post(f"/api/v1/jobs/{data['job_id']}/cancel")
        assert cancel_res.status_code == 200


def test_scrape_status_contract():
    response = client.get("/api/scrape/status/JOB_NONEXISTENT_9999")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "Not Found"
    assert "logs" in data and "records" in data


def test_health_check_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["database"] == "sqlite_connected"


def test_parse_prompt_endpoint():
    res = client.post("/api/v1/research/parse-prompt", json={
        "prompt": "Find top cafes and bakeries in Lucknow"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["category_group_id"] == "1"
    assert data["city"] == "Lucknow"


def test_parse_prompt_edge_cases():
    dental = client.post("/api/v1/research/parse-prompt", json={
        "prompt": "Search 25 dental clinics in New Delhi, Delhi, India"
    }).json()
    assert dental["selected_subcategories"] == ["Dental Clinics"]
    assert dental["limit"] == 25

    coffee = client.post("/api/v1/research/parse-prompt", json={
        "prompt": "I need bakeries and coffee shops"
    }).json()
    assert "Wine Shops" not in coffee["selected_subcategories"]
    assert "Coffee Shops" in coffee["selected_subcategories"]

    austin = client.post("/api/v1/research/parse-prompt", json={
        "prompt": "Hospitals in Austin"
    }).json()
    assert austin["city"] == "Austin"
    assert austin["state"] == ""
    assert austin["country"] == ""


def test_bulk_action_validation():
    res = client.post("/api/v1/leads/bulk-action", json={
        "lead_ids": ["id-1"],
        "action": "invalid_action",
    })
    assert res.status_code == 422

    res_tag = client.post("/api/v1/leads/bulk-action", json={
        "lead_ids": ["id-1"],
        "action": "tag",
        "tag_value": "",
    })
    assert res_tag.status_code == 400


def test_exports_list_and_traversal_blocked():
    res = client.get("/api/v1/exports")
    assert res.status_code == 200
    assert isinstance(res.json(), list)

    bad = client.get("/api/v1/exports/..secret.xlsx")
    assert bad.status_code == 400


def test_saved_searches_crud():
    created = client.post("/api/v1/saved-searches", json={
        "name": "Lucknow Auto",
        "prompt": "auto repair in Lucknow",
        "search_parameters": {"city": "Lucknow", "limit": 20},
    })
    assert created.status_code == 200
    sid = created.json()["id"]

    listed = client.get("/api/v1/saved-searches")
    assert listed.status_code == 200
    assert any(item["id"] == sid for item in listed.json())

    deleted = client.delete(f"/api/v1/saved-searches/{sid}")
    assert deleted.status_code == 200
