import httpx
import pytest

from app.config import settings
from app.runners.http_runner import HTTPTestRunner
from app.schemas import Assertion


def _eval(assertion, body=None, status=200, headers=None, elapsed=10.0):
    return HTTPTestRunner()._evaluate_assertion(Assertion(**assertion), status, elapsed, headers or {}, body)


def test_json_field_type_uses_json_schema_names():
    assert _eval({"type": "json_field_type", "target": "name", "expected_value": "string"}, {"name": "x"})[0]
    assert _eval({"type": "json_field_type", "target": "age", "expected_value": "integer"}, {"age": 3})[0]
    assert _eval({"type": "json_field_type", "target": "age", "expected_value": "number"}, {"age": 3})[0]
    assert not _eval({"type": "json_field_type", "target": "age", "expected_value": "string"}, {"age": 3})[0]


def test_json_field_exists_with_null_value():
    assert _eval({"type": "json_field_exists", "target": "deleted_at"}, {"deleted_at": None})[0]
    assert not _eval({"type": "json_field_exists", "target": "missing"}, {"a": 1})[0]


def test_nested_and_list_paths():
    body = {"items": [{"id": 7}]}
    assert _eval({"type": "json_field_equals", "target": "items.0.id", "expected_value": 7}, body)[0]


def test_bad_expected_values_fail_instead_of_crashing():
    assert not _eval({"type": "status_code", "expected_value": "abc"})[0]
    assert not _eval({"type": "response_time_below", "expected_value": None})[0]


@pytest.mark.asyncio
async def test_run_against_mock_transport(monkeypatch):
    monkeypatch.setattr(settings, "ALLOW_LOCAL_TARGETS", True)

    def handler(request: httpx.Request):
        assert request.url.path == "/users/42"
        return httpx.Response(200, json={"id": 42, "email": "a@b.c"})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw))

    class TC:
        id = "t"
        endpoint_path = "/users/{id}"
        method = "GET"
        path_params = {"id": 42}
        expected_status_code = 200
        assertions = [{"type": "json_field_equals", "target": "id", "expected_value": 42}]

    result = await HTTPTestRunner().run(TC(), "http://localhost:8001")
    assert result.status == "passed", result.error
    assert result.assertions_passed == 2
