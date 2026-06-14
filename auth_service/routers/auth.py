"""Auth routes: send-otp, verify-otp, me."""
import logging

from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import JSONResponse

from ..schemas.auth import SendOtpRequest, UpdateProfileRequest, VerifyOtpRequest
from ..services import jwt_service, otp_service, user_service

logger = logging.getLogger("auth.api")

router = APIRouter(prefix="/auth", tags=["auth"])


def _extract_bearer(authorization: str):
    """Pull the token out of an 'Authorization: Bearer <token>' header (lenient)."""
    if not authorization:
        return None
    parts = authorization.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1]
    if len(parts) == 1:  # tolerate a bare token
        return parts[0]
    return None


@router.post("/send-otp")
def send_otp(req: SendOtpRequest):
    """Generate/send an OTP for a phone. dev_otp is included only in mock mode.

    In Twilio mode a send failure returns a clear 502 with the reason (never a silent
    mock fallback, never a 500).
    """
    try:
        return otp_service.send_otp(req.phone)
    except otp_service.TwilioOtpError as exc:
        logger.error("send-otp failed for %s: %s", req.phone, exc)
        return JSONResponse(
            status_code=502,
            content={"success": False, "message": str(exc)},
        )


@router.post("/verify-otp")
def verify_otp(req: VerifyOtpRequest):
    """Verify the OTP, get-or-create the user, and return a JWT + user."""
    if not otp_service.verify_otp(req.phone, req.otp):
        # Exact body the frontend expects, with a 400 status.
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "Invalid or expired OTP"},
        )

    user, is_new = user_service.get_or_create_user(req.phone)
    token = jwt_service.create_token(user["user_id"])
    # is_new_user lets the app prompt a first-time user for their name.
    return {"success": True, "token": token, "user": user, "is_new_user": is_new}


@router.put("/profile")
def update_profile(req: UpdateProfileRequest, authorization: str = Header(default="")):
    """Set the logged-in user's display name (used during first-time registration)."""
    token = _extract_bearer(authorization)
    payload = jwt_service.decode_token(token) if token else None
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    name = (req.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")

    user = user_service.update_name(payload["sub"], name)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/me")
def me(authorization: str = Header(default="")):
    """Decode the Bearer JWT and return the user. 401 on missing/invalid/expired."""
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Missing Authorization token")

    payload = jwt_service.decode_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user = user_service.get_user(payload["sub"])
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user
