"""JWT create/decode using PyJWT (HS256)."""
import logging
import warnings
from datetime import datetime, timedelta, timezone

import jwt

from ..config import settings

logger = logging.getLogger("auth.jwt")

# The dev JWT_SECRET is short on purpose (spec default). PyJWT warns on every
# encode/decode that the HMAC key is < 32 bytes; that's expected here, so quiet
# it to keep the demo console readable. Use a long random JWT_SECRET in prod.
warnings.filterwarnings("ignore", message="The HMAC key is", module="jwt")


def create_token(user_id: str) -> str:
    """Create a signed HS256 token with sub=user_id and exp from JWT_EXPIRES_MINUTES."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": now,
        "exp": now + timedelta(minutes=settings.JWT_EXPIRES_MINUTES),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")


def decode_token(token: str):
    """Return the decoded payload dict, or None if invalid/expired."""
    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
    except Exception as exc:
        logger.debug("JWT decode failed: %s", exc)
        return None
