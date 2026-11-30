import ipaddress
import socket
from urllib.parse import urlparse

from app.config import settings

SENSITIVE_KEYS = {"password", "token", "authorization", "api_key", "apikey", "secret", "bearer"}


def _is_blocked_ip(ip: ipaddress._BaseAddress) -> bool:
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_multicast
        or ip.is_unspecified
    )


def validate_target_url(url: str) -> None:
    """
    Validate target API URL to prevent SSRF attacks.
    Blocks private IP ranges and localhost unless explicitly allowed in settings.

    The previous version raised its "private IP" error inside a ``try/except ValueError``
    block, so the error was swallowed and private IPs (e.g. 10.0.0.5, 169.254.169.254)
    were never blocked. Hostnames are now resolved too, so ``internal.example`` pointing
    at 10.x is caught as well.
    """
    parsed = urlparse(url)
    if not parsed.scheme or parsed.scheme not in ("http", "https"):
        raise ValueError(f"Invalid URL scheme '{parsed.scheme}'. Only HTTP and HTTPS are permitted.")

    hostname = parsed.hostname
    if not hostname:
        raise ValueError("Invalid target URL: missing hostname.")

    if settings.ALLOW_LOCAL_TARGETS:
        return

    if hostname.lower() in ("localhost", "localhost.localdomain") or hostname.lower().endswith(".localhost"):
        raise ValueError("Requests to local/loopback endpoints are prohibited.")

    try:
        literal = ipaddress.ip_address(hostname)
    except ValueError:
        literal = None

    if literal is not None:
        if _is_blocked_ip(literal):
            raise ValueError(f"Requests to private IP space ({hostname}) are prohibited.")
        return

    # Resolve the hostname and reject it if any address is internal.
    try:
        infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except (socket.gaierror, UnicodeError):
        return  # Unresolvable: the request itself will fail with a clear connection error.
    for info in infos:
        try:
            resolved = ipaddress.ip_address(info[4][0].split("%")[0])
        except ValueError:
            continue
        if _is_blocked_ip(resolved):
            raise ValueError(f"Host '{hostname}' resolves to a private address ({resolved}); request blocked.")


def sanitize_log_data(data: dict) -> dict:
    """Scrub sensitive keys like tokens or passwords from dictionary logs."""
    sanitized = {}
    for key, value in data.items():
        if any(sens in key.lower() for sens in SENSITIVE_KEYS):
            sanitized[key] = "[REDACTED]"
        elif isinstance(value, dict):
            sanitized[key] = sanitize_log_data(value)
        else:
            sanitized[key] = value
    return sanitized
