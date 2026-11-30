import pytest

from app import security
from app.config import settings


@pytest.fixture(autouse=True)
def block_local(monkeypatch):
    monkeypatch.setattr(settings, "ALLOW_LOCAL_TARGETS", False)


@pytest.mark.parametrize("url", [
    "http://localhost:8000/x",
    "http://127.0.0.1/x",
    "http://10.0.0.5/x",
    "http://192.168.1.10/x",
    "http://169.254.169.254/latest/meta-data",  # cloud metadata endpoint
    "http://[::1]/x",
])
def test_private_targets_are_blocked(url):
    with pytest.raises(ValueError):
        security.validate_target_url(url)


def test_hostname_resolving_to_private_ip_is_blocked(monkeypatch):
    monkeypatch.setattr(security.socket, "getaddrinfo", lambda *a, **k: [(2, 1, 6, "", ("10.1.2.3", 80))])
    with pytest.raises(ValueError):
        security.validate_target_url("http://internal.example.com/x")


def test_public_ip_is_allowed():
    security.validate_target_url("http://93.184.216.34/x")


def test_bad_scheme_is_rejected():
    with pytest.raises(ValueError):
        security.validate_target_url("file:///etc/passwd")


def test_local_allowed_when_enabled(monkeypatch):
    monkeypatch.setattr(settings, "ALLOW_LOCAL_TARGETS", True)
    security.validate_target_url("http://localhost:8001/users")
