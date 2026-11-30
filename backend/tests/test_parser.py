import json

import pytest

from app.parsers.openapi_parser import OpenAPIParser


def _spec(paths, components=None):
    return json.dumps({"openapi": "3.0.3", "info": {"title": "T", "version": "1"}, "paths": paths,
                       "components": components or {}})


def test_parses_sample_api():
    with open(os.path.join(os.path.dirname(__file__), "..", "..", "examples", "sample_api", "openapi.json")) as f:
        endpoints = OpenAPIParser(f.read()).parse_endpoints()
    assert endpoints and all(e.path.startswith("/") for e in endpoints)


def test_self_referencing_schema_does_not_recurse_forever():
    spec = _spec(
        {"/nodes": {"get": {"responses": {"200": {"description": "ok", "content": {
            "application/json": {"schema": {"$ref": "#/components/schemas/Node"}}}}}}}},
        {"schemas": {"Node": {"type": "object", "properties": {
            "children": {"type": "array", "items": {"$ref": "#/components/schemas/Node"}}}}}},
    )
    [ep] = OpenAPIParser(spec).parse_endpoints()
    assert ep.responses[0].schema_def["type"] == "object"


def test_yaml_numeric_openapi_version_is_accepted():
    parser = OpenAPIParser("openapi: 3.0\ninfo:\n  title: Y\npaths: {}\n", "yaml")
    assert parser.get_title() == "Y"


def test_rejects_swagger_2():
    with pytest.raises(ValueError):
        OpenAPIParser(json.dumps({"swagger": "2.0", "paths": {}}))


def test_operation_params_override_path_params_and_default_response_is_skipped():
    spec = _spec({"/items/{id}": {
        "parameters": [{"name": "id", "in": "path", "required": True, "schema": {"type": "string"}}],
        "get": {
            "parameters": [{"name": "id", "in": "path", "required": True, "schema": {"type": "integer"}}],
            "responses": {"200": {"description": "ok"}, "default": {"description": "error"}},
        },
    }})
    [ep] = OpenAPIParser(spec).parse_endpoints()
    assert [p.param_type for p in ep.parameters] == ["integer"]
    assert [r.status_code for r in ep.responses] == [200]


import os  # noqa: E402  (used by test_parses_sample_api)
