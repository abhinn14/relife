"""Data access for the Auth Service.

Connects to MongoDB Atlas (db "relife", collections `users` + `otp_sessions`). On
startup we run an admin "ping" and log the result clearly. If Atlas is unreachable
(or pymongo isn't installed) we DO NOT crash — we fall back to an in-memory dict
store exposing the SAME function signatures, so the demo survives a flaky network.

The service code only ever calls the helper functions below; it never touches a
collection directly. That keeps the Atlas / in-memory branching in one place.
"""
import logging

from .config import settings

logger = logging.getLogger("auth.db")

# Real Mongo handles (set in connect() when Atlas is reachable).
_client = None
_db = None

# Flipped True only after a successful ping. Imported elsewhere for /health.
USE_MONGO = False

# In-memory fallback stores (used when USE_MONGO is False).
_mem_users: list = []
_mem_otp: list = []


def connect() -> None:
    """Connect to Atlas, ping, and create indexes. Falls back to in-memory on any error."""
    global _client, _db, USE_MONGO

    if not settings.MONGODB_URI:
        logger.warning(
            "⚠️  No MONGODB_URI set -> using IN-MEMORY store (demo mode). "
            "Data will NOT persist. Set MONGODB_URI in auth_service/.env to use Atlas."
        )
        USE_MONGO = False
        return

    try:
        import certifi
        from pymongo import MongoClient

        _client = MongoClient(
            settings.MONGODB_URI,
            tlsCAFile=certifi.where(),
            serverSelectionTimeoutMS=8000,
        )
        # Force a real round-trip so we know the cluster is actually reachable.
        _client.admin.command("ping")
        _db = _client[settings.MONGO_DB]

        # Indexes: users.phone unique, otp_sessions.phone (non-unique).
        _db.users.create_index("phone", unique=True)
        _db.otp_sessions.create_index("phone")

        USE_MONGO = True
        logger.info("✅ Connected to MongoDB Atlas (db=%s).", settings.MONGO_DB)
    except Exception as exc:  # network down, bad URI, pymongo missing, etc.
        USE_MONGO = False
        logger.error(
            "⚠️  MongoDB Atlas unreachable (%s). Falling back to IN-MEMORY store. "
            "The demo still works but data is NOT persisted.",
            exc,
        )


# ---- users ----------------------------------------------------------------
def insert_user(doc: dict) -> dict:
    if USE_MONGO:
        _db.users.insert_one(doc)
    else:
        _mem_users.append(doc)
    return doc


def find_user_by_phone(phone: str):
    if USE_MONGO:
        return _db.users.find_one({"phone": phone})
    return next((u for u in _mem_users if u["phone"] == phone), None)


def find_user_by_id(user_id: str):
    if USE_MONGO:
        return _db.users.find_one({"_id": user_id})
    return next((u for u in _mem_users if u["_id"] == user_id), None)


def update_user(user_id: str, fields: dict) -> None:
    if USE_MONGO:
        _db.users.update_one({"_id": user_id}, {"$set": fields})
    else:
        for u in _mem_users:
            if u["_id"] == user_id:
                u.update(fields)
                break


# ---- otp_sessions ----------------------------------------------------------
def insert_otp_session(doc: dict) -> dict:
    if USE_MONGO:
        _db.otp_sessions.insert_one(doc)
    else:
        _mem_otp.append(doc)
    return doc


def find_latest_valid_otp(phone: str, now):
    """Latest unverified, unexpired OTP session for a phone (or None)."""
    if USE_MONGO:
        return _db.otp_sessions.find_one(
            {"phone": phone, "verified": False, "expires_at": {"$gt": now}},
            sort=[("created_at", -1)],
        )
    candidates = [
        s
        for s in _mem_otp
        if s["phone"] == phone and not s["verified"] and s["expires_at"] > now
    ]
    candidates.sort(key=lambda s: s["created_at"], reverse=True)
    return candidates[0] if candidates else None


def mark_otp_verified(session_id: str) -> None:
    if USE_MONGO:
        _db.otp_sessions.update_one({"_id": session_id}, {"$set": {"verified": True}})
    else:
        for s in _mem_otp:
            if s["_id"] == session_id:
                s["verified"] = True
                break
