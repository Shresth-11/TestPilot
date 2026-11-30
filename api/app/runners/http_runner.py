import json
import logging
import time
from typing import Any
import httpx

from app.config import settings
from app.runners.base import BaseRunner
from app.schemas import Assertion, TestCaseResponse, TestExecutionResult
from app.security import validate_target_url

logger = logging.getLogger(__name__)


class HTTPTestRunner(BaseRunner):
    """Executes HTTP API test cases using httpx, measuring performance and verifying assertions."""

    async def run(self, test_case: TestCaseResponse | Any, base_url: str) -> TestExecutionResult:
        # Build target URL by combining base_url and path_params
        endpoint_path = getattr(test_case, "endpoint_path", getattr(test_case, "endpoint", ""))
        headers = dict(getattr(test_case, "headers", {}) or {})
        query_params = dict(getattr(test_case, "query_params", {}) or {})
        path_params = dict(getattr(test_case, "path_params", {}) or {})
        body = getattr(test_case, "body", None)
        method = getattr(test_case, "method", "GET").upper()
        expected_status = getattr(test_case, "expected_status_code", 200)
        assertions: list[Assertion] = [
            a if isinstance(a, Assertion) else Assertion(**a)
            for a in (getattr(test_case, "assertions", []) or [])
        ]
        test_id = getattr(test_case, "id", "adhoc_test")

        # Interpolate path params into endpoint path
        target_path = endpoint_path
        for k, v in path_params.items():
            target_path = target_path.replace(f"{{{k}}}", str(v))

        full_url = base_url.rstrip("/") + "/" + target_path.lstrip("/")

        # Validate URL for SSRF protection
        try:
            validate_target_url(full_url)
        except ValueError as err:
            return TestExecutionResult(
                test_id=test_id,
                status="error",
                expected_status_code=expected_status,
                error=f"SSRF Prevention: {str(err)}",
            )

        start_time = time.perf_counter()
        actual_status = None
        response_headers = None
        response_body = None
        error_msg = None

        try:
            async with httpx.AsyncClient(timeout=settings.HTTP_TIMEOUT_SECONDS) as client:
                res = await client.request(
                    method=method,
                    url=full_url,
                    headers=headers if headers else None,
                    params=query_params if query_params else None,
                    # `body is not None` so an intentionally empty {} / [] body is still sent.
                    json=body if body is not None and isinstance(body, (dict, list)) else None,
                    content=body if isinstance(body, str) else None,
                )
                elapsed_ms = (time.perf_counter() - start_time) * 1000.0
                actual_status = res.status_code
                response_headers = dict(res.headers)

                try:
                    response_body = res.json()
                except Exception:
                    response_body = res.text

        except httpx.TimeoutException:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            error_msg = f"Test execution timed out after {settings.HTTP_TIMEOUT_SECONDS} seconds."
        except httpx.RequestError as err:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            error_msg = f"Connection error calling {full_url}: {str(err)}"
        except Exception as err:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            error_msg = f"Unexpected execution error: {str(err)}"

        if error_msg:
            return TestExecutionResult(
                test_id=test_id,
                status="failed",
                actual_status_code=actual_status,
                expected_status_code=expected_status,
                response_time_ms=elapsed_ms,
                response_headers=response_headers,
                response_body=response_body,
                assertions_passed=0,
                assertions_failed=len(assertions) or 1,
                error=error_msg,
            )

        # Assertion evaluation
        passed_count = 0
        failed_count = 0
        assertion_failures = []

        # Default status code check if no status_code assertion is present
        has_status_assertion = any(a.type == "status_code" for a in assertions)
        if not has_status_assertion:
            if actual_status == expected_status:
                passed_count += 1
            else:
                failed_count += 1
                assertion_failures.append(
                    f"Expected status code {expected_status}, but received {actual_status}."
                )

        for assertion in assertions:
            is_pass, reason = self._evaluate_assertion(assertion, actual_status, elapsed_ms, response_headers, response_body)
            if is_pass:
                passed_count += 1
            else:
                failed_count += 1
                assertion_failures.append(reason)

        overall_status = "passed" if failed_count == 0 else "failed"
        combined_error = "; ".join(assertion_failures) if assertion_failures else None

        return TestExecutionResult(
            test_id=test_id,
            status=overall_status,
            actual_status_code=actual_status,
            expected_status_code=expected_status,
            response_time_ms=elapsed_ms,
            response_headers=response_headers,
            response_body=response_body,
            assertions_passed=passed_count,
            assertions_failed=failed_count,
            error=combined_error,
        )

    def _evaluate_assertion(
        self,
        assertion: Assertion,
        actual_status: int | None,
        elapsed_ms: float,
        headers: dict | None,
        body: Any,
    ) -> tuple[bool, str]:
        a_type = assertion.type
        exp_val = assertion.expected_value

        if a_type == "status_code":
            try:
                expected_code = int(exp_val)
            except (TypeError, ValueError):
                return False, f"Assertion invalid: status_code expected value '{exp_val}' is not a number."
            if actual_status == expected_code:
                return True, ""
            return False, f"Assertion failed: expected status code {exp_val}, got {actual_status}."

        if a_type == "response_time_below":
            try:
                limit_ms = float(exp_val)
            except (TypeError, ValueError):
                return False, f"Assertion invalid: response_time_below expected value '{exp_val}' is not a number."
            if elapsed_ms < limit_ms:
                return True, ""
            return False, f"Assertion failed: response time {elapsed_ms:.1f}ms exceeded limit {exp_val}ms."

        if a_type == "header_exists":
            header_name = assertion.target.lower()
            if headers and any(h.lower() == header_name for h in headers.keys()):
                return True, ""
            return False, f"Assertion failed: header '{assertion.target}' was not present in response."

        if a_type in ("json_field_equals", "json_field_exists", "json_field_type"):
            if not isinstance(body, (dict, list)):
                return False, f"Assertion failed: response body is not JSON (got {type(body).__name__})."

            found, val = self._extract_json_field(body, assertion.target)
            if a_type == "json_field_exists":
                # A field that is present with a null value still exists.
                if found:
                    return True, ""
                return False, f"Assertion failed: field '{assertion.target}' not found in response JSON."

            if a_type == "json_field_equals":
                if val == exp_val or str(val) == str(exp_val):
                    return True, ""
                return False, f"Assertion failed: field '{assertion.target}' expected '{exp_val}', got '{val}'."

            if not found:
                return False, f"Assertion failed: field '{assertion.target}' not found in response JSON."

            if a_type == "json_field_type":
                # LLMs write JSON Schema names ("string", "integer"); compare in those terms
                # instead of Python's ("str", "int"), which never matched before.
                expected_type = self.TYPE_ALIASES.get(str(exp_val).lower(), str(exp_val).lower())
                actual_type = self._json_type(val)
                if actual_type == expected_type or (expected_type == "number" and actual_type == "integer"):
                    return True, ""
                return False, f"Assertion failed: field '{assertion.target}' expected type '{expected_type}', got '{actual_type}'."

        # Unknown assertion types used to pass silently.
        return False, f"Assertion failed: unsupported assertion type '{a_type}'."

    TYPE_ALIASES = {
        "str": "string", "string": "string",
        "int": "integer", "integer": "integer",
        "float": "number", "number": "number", "double": "number",
        "bool": "boolean", "boolean": "boolean",
        "dict": "object", "object": "object",
        "list": "array", "array": "array",
        "none": "null", "null": "null", "nonetype": "null",
    }

    @staticmethod
    def _json_type(val: Any) -> str:
        if val is None:
            return "null"
        if isinstance(val, bool):
            return "boolean"
        if isinstance(val, int):
            return "integer"
        if isinstance(val, float):
            return "number"
        if isinstance(val, str):
            return "string"
        if isinstance(val, list):
            return "array"
        if isinstance(val, dict):
            return "object"
        return type(val).__name__

    def _extract_json_field(self, data: Any, field_path: str) -> tuple[bool, Any]:
        """Walks a dotted path (supports list indexes, e.g. ``items.0.id``). Returns (found, value)."""
        curr = data
        for p in field_path.split("."):
            if isinstance(curr, dict) and p in curr:
                curr = curr[p]
            elif isinstance(curr, list) and p.lstrip("-").isdigit() and -len(curr) <= int(p) < len(curr):
                curr = curr[int(p)]
            else:
                return False, None
        return True, curr
