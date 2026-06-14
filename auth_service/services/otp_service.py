"""OTP generate / send / verify.

Twilio is OPTIONAL and behind a flag.

  - USE_TWILIO=false -> MOCK OTP (config.MOCK_OTP, "123456"). dev_otp is returned so the
    demo can show it on screen.
  - USE_TWILIO=true  -> a REAL SMS is sent via Twilio. There is NO silent mock fallback:
    if Twilio is misconfigured or the send fails, we log the EXACT error and raise
    TwilioOtpError so the API surfaces a clear, user-friendly message (no 500, no hidden
    mock). This is deliberate for the live demo — a failure must be visible, not masked.

OTP is stored as a plain string with a 5-minute expiry (production note: hash it).
"""
import logging
import random
import uuid
from datetime import datetime, timedelta, timezone

from .. import db
from ..config import settings

logger = logging.getLogger("auth.otp")

OTP_TTL_MINUTES = 5


class TwilioOtpError(Exception):
    """Raised when USE_TWILIO=true but the real SMS could not be sent.

    The router turns this into a clear 502 with a user-friendly message. We do NOT
    fall back to a mock OTP in Twilio mode — a live-demo failure must be visible.
    """


def _missing_twilio_creds() -> list:
    """Names of the Twilio settings that are required but currently empty."""
    required = {
        "TWILIO_ACCOUNT_SID": settings.TWILIO_ACCOUNT_SID,
        "TWILIO_AUTH_TOKEN": settings.TWILIO_AUTH_TOKEN,
        "TWILIO_PHONE_NUMBER": settings.TWILIO_PHONE_NUMBER,
    }
    return [name for name, value in required.items() if not value]


def _send_via_twilio(phone: str, otp: str) -> None:
    """Send the OTP SMS via Twilio. Raises TwilioOtpError (with the exact reason) on failure.

    TWILIO_PHONE_NUMBER is the Twilio *sender* number; `phone` is the user's number
    entered in the app.
    """
    try:
        from twilio.rest import Client
    except Exception as exc:  # library not installed
        logger.error("Twilio library import failed: %s", exc)
        raise TwilioOtpError("Twilio library is not installed on the server.") from exc

    try:
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        message = client.messages.create(
            body=f"Your ReLife verification code is {otp}",
            from_=settings.TWILIO_PHONE_NUMBER,
            to=phone,
        )
        logger.info("OTP sent via Twilio to %s (sid=%s)", phone, getattr(message, "sid", "?"))
    except Exception as exc:
        # Log the EXACT error so the demo operator can see what Twilio rejected
        # (bad credentials, unverified number, geo-permissions, etc.).
        logger.error("Twilio send to %s FAILED: %s", phone, exc)
        raise TwilioOtpError(f"Could not send OTP via Twilio: {exc}") from exc


def _store_session(phone: str, otp: str) -> None:
    now = datetime.now(timezone.utc)
    db.insert_otp_session({
        "_id": "otp_" + uuid.uuid4().hex[:12],
        "phone": phone,
        "otp": otp,
        "created_at": now,
        "expires_at": now + timedelta(minutes=OTP_TTL_MINUTES),
        "verified": False,
    })


def send_otp(phone: str) -> dict:
    """Generate + send an OTP, persist the session, return the API response.

    USE_TWILIO=true  -> real SMS, no dev_otp, raises TwilioOtpError on any failure.
    USE_TWILIO=false -> mock OTP (config.MOCK_OTP), dev_otp returned for the demo.
    """
    if settings.USE_TWILIO:
        missing = _missing_twilio_creds()
        if missing:
            # Misconfiguration: surface it loudly rather than silently mocking.
            logger.error(
                "USE_TWILIO=true but missing credentials: %s. Refusing to fall back to mock OTP.",
                ", ".join(missing),
            )
            raise TwilioOtpError(
                "Twilio is enabled but not configured (missing: " + ", ".join(missing) + ")."
            )
        otp = f"{random.randint(0, 999999):06d}"
        _send_via_twilio(phone, otp)        # raises TwilioOtpError on failure
        _store_session(phone, otp)
        return {"success": True, "message": "OTP sent via SMS", "channel": "sms"}

    # Mock mode (USE_TWILIO=false): never sends a real SMS.
    otp = settings.MOCK_OTP
    _store_session(phone, otp)
    return {"success": True, "message": "OTP sent (mock mode)", "channel": "mock", "dev_otp": otp}


def verify_otp(phone: str, otp: str) -> bool:
    """True if the latest unverified, unexpired session for phone matches otp."""
    now = datetime.now(timezone.utc)
    session = db.find_latest_valid_otp(phone, now)
    if not session or str(session.get("otp")) != str(otp):
        return False
    db.mark_otp_verified(session["_id"])
    return True
