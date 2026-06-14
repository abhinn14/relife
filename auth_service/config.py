"""Environment configuration for the Auth Service.

Reads from a .env file (see .env.example). Everything has a safe default so the
service boots and runs in pure MOCK-OTP MODE even with no .env at all and with
MongoDB Atlas unreachable.
"""
import os

from dotenv import load_dotenv

# Load the .env that lives next to this file (auth_service/.env), so the service
# picks it up no matter which directory uvicorn is launched from.
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


def _as_bool(value: str) -> bool:
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    # ---- MongoDB Atlas (SAME cluster/db as Person 3, OWN collections) ----
    MONGODB_URI: str = os.getenv("MONGODB_URI", "").strip()
    MONGO_DB: str = os.getenv("MONGO_DB", "relife")

    # ---- JWT (HS256) ----
    JWT_SECRET: str = os.getenv("JWT_SECRET", "relife_dev_secret")
    JWT_EXPIRES_MINUTES: int = int(os.getenv("JWT_EXPIRES_MINUTES", "10080"))

    # ---- OTP / Twilio (Twilio is OPTIONAL and OFF by default) ----
    USE_TWILIO: bool = _as_bool(os.getenv("USE_TWILIO", "false"))
    MOCK_OTP: str = os.getenv("MOCK_OTP", "123456")
    TWILIO_ACCOUNT_SID: str = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    TWILIO_AUTH_TOKEN: str = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    TWILIO_PHONE_NUMBER: str = os.getenv("TWILIO_PHONE_NUMBER", "").strip()


settings = Settings()
