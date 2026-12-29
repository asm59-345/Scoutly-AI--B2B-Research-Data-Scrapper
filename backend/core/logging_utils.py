"""
Structured redacted JSON logger for Scoutly AI.
Automatically masks secrets, API keys, proxy credentials, and bearer tokens.
"""

import json
import logging
import re
import datetime
from typing import Any, Dict

_SECRET_PATTERNS = [
    re.compile(r"(?i)(bearer\s+)[A-Za-z0-9\-._~+/]+=*"),
    re.compile(r"(?i)(api[_-]?key|token|secret|password|authorization)([=:\s]+)([^\s,;\"']+)"),
    re.compile(r"(https?://)([^:@/\s]+):([^@/\s]+)@"),
]


def redact_secrets(text: str) -> str:
    if not text:
        return ""
    out = _SECRET_PATTERNS[0].sub(r"\1[REDACTED]", str(text))
    out = _SECRET_PATTERNS[1].sub(r"\1\2[REDACTED]", out)
    out = _SECRET_PATTERNS[2].sub(r"\1[REDACTED]:[REDACTED]@", out)
    return out


class RedactedJsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: Dict[str, Any] = {
            "ts": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "msg": redact_secrets(record.getMessage()),
        }
        if hasattr(record, "correlation_id"):
            payload["correlation_id"] = record.correlation_id
        if record.exc_info:
            payload["exc"] = redact_secrets(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False)


def get_json_logger(name: str) -> logging.Logger:
    logger = logging.getLogger(name)
    if not getattr(logger, "_scoutly_json_configured", False):
        handler = logging.StreamHandler()
        handler.setFormatter(RedactedJsonFormatter())
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        logger.propagate = False
        logger._scoutly_json_configured = True  # type: ignore[attr-defined]
    return logger
