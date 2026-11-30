"""End-to-end API tests against the real FastAPI app (in-process, temp SQLite)."""
import json
import os

import pytest
from fastapi.testclient import TestClient

from app.main import app

SAMPLE_SPEC = os.path.join(os.path.dirname(__file__), "..", "..", "examples", "sample_api", "openapi.json")


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    assert client.get("/api/health").status_code == 200


def test_project_spec_generate_flow(client):
    project = client.post("/api/projects", json={"name": "Sample", "base_url": "http://localhost:8001"}).json()
    pid = project["id"]

    renamed = client.patch(f"/api/projects/{pid}", json={"name": "Sample API"})
    assert renamed.status_code == 200 and renamed.json()["name"] == "Sample API"

    with open(SAMPLE_SPEC) as f:
        spec = client.post(f"/api/projects/{pid}/specs", json={"raw_spec": f.read(), "format": "json"})
    assert spec.status_code == 201
    spec_id = spec.json()["id"]
    assert spec.json()["endpoint_count"] > 0

    tests = client.post(f"/api/specs/{spec_id}/generate-tests")
    assert tests.status_code == 201 and len(tests.json()) > 0

    coverage = client.get(f"/api/projects/{pid}/coverage").json()
    assert coverage["endpoint_coverage_pct"] == 100.0
    assert coverage["parameter_coverage_pct"] <= 100.0


def test_create_and_update_manual_test(client):
    pid = client.post("/api/projects", json={"name": "Manual"}).json()["id"]
    created = client.post(f"/api/projects/{pid}/tests", json={
        "name": "List users", "category": "functional", "method": "get", "endpoint": "/users",
        "expected_status_code": 200,
    })
    assert created.status_code == 201
    tc = created.json()
    assert tc["method"] == "GET" and tc["status"] == "validated"

    updated = client.put(f"/api/tests/{tc['id']}", json={"endpoint_path": "/v2/users"})
    assert updated.json()["endpoint_path"] == "/v2/users"


def test_ui_test_case_can_be_listed(client):
    pid = client.post("/api/projects", json={"name": "UI"}).json()["id"]
    created = client.post(f"/api/projects/{pid}/tests", json={
        "name": "Login page renders", "category": "ui", "method": "GET", "endpoint": "/login",
        "body": {"steps": []},
    })
    assert created.status_code == 201
    assert client.get(f"/api/projects/{pid}/tests").status_code == 200


def test_invalid_spec_returns_400(client):
    pid = client.post("/api/projects", json={"name": "Bad"}).json()["id"]
    res = client.post(f"/api/projects/{pid}/specs", json={"raw_spec": "not json", "format": "json"})
    assert res.status_code == 400
