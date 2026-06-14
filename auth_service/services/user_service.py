"""User get-or-create + public projection."""
import uuid
from datetime import datetime, timezone

from .. import db

DEFAULT_NAME = "Client 1"
DEFAULT_LOCATION = {
    "area": "Koramangala",
    "city": "Bengaluru",
    "lat": 12.9352,
    "lng": 77.6245,
}


def _public(doc: dict) -> dict:
    """Project a stored user doc to the public shape the API returns."""
    return {
        "user_id": doc["_id"],
        "phone": doc["phone"],
        "name": doc.get("name", DEFAULT_NAME),
        "location": doc.get("location", dict(DEFAULT_LOCATION)),
    }


def get_or_create_user(phone: str):
    """Return (public_user, is_new). is_new=True only when we just created the record,
    so the frontend can prompt a first-time user for their name."""
    existing = db.find_user_by_phone(phone)
    if existing:
        return _public(existing), False

    user = {
        "_id": "user_" + uuid.uuid4().hex[:8],
        "phone": phone,
        "name": DEFAULT_NAME,
        "location": dict(DEFAULT_LOCATION),
        "created_at": datetime.now(timezone.utc),
    }
    db.insert_user(user)
    return _public(user), True


def update_name(user_id: str, name: str):
    """Set the user's display name; return the updated public user (or None)."""
    db.update_user(user_id, {"name": name})
    doc = db.find_user_by_id(user_id)
    return _public(doc) if doc else None


def get_user(user_id: str):
    """Public user by id, or None."""
    doc = db.find_user_by_id(user_id)
    return _public(doc) if doc else None
