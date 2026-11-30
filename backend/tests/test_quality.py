from datetime import datetime, timezone

from app.evaluators.quality import QualityEvaluator
from app.schemas import TestCaseResponse


def _tc(**overrides):
    now = datetime.now(timezone.utc)
    data = dict(id="t1", project_id="p1", name="Get user by id returns 200", description="Fetches an existing user.",
                category="functional", method="GET", endpoint="/users/{id}", endpoint_path="/users/{id}",
                path_params={"id": 1}, expected_status_code=200,
                assertions=[{"type": "status_code", "expected_value": 200}], priority="high",
                status="validated", created_at=now, updated_at=now)
    data.update(overrides)
    return TestCaseResponse(**data)


def test_scores_are_bounded():
    s = QualityEvaluator().evaluate_test(_tc())
    for v in (s.correctness, s.consistency, s.coverage, s.usability, s.overall_score):
        assert 0 <= v <= 100


def test_missing_path_params_lowers_consistency():
    good = QualityEvaluator().evaluate_test(_tc())
    bad = QualityEvaluator().evaluate_test(_tc(path_params={}))
    assert bad.consistency < good.consistency


def test_ui_category_is_accepted():
    s = QualityEvaluator().evaluate_test(_tc(category="ui"))
    assert s.consistency == 100
