"""Environment configuration for the Inspection Service.

Reads from a .env file (see .env.example). Everything has a safe default so the
service boots and runs in pure MOCK MODE even with no .env at all.
"""
import os

from dotenv import load_dotenv

# Load the .env that lives next to this file (inspection_service/.env), so the
# service picks it up no matter which directory uvicorn is launched from.
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


def _as_bool(value: str) -> bool:
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    # Gemini
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    USE_GEMINI: bool = _as_bool(os.getenv("USE_GEMINI", "false"))
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

    # RabbitMQ
    # Option A (preferred when set): a full AMQP(S) URL, e.g. from CloudAMQP Little Lemur:
    #   amqps://user:pass@host/vhost  -> used via pika.URLParameters
    RABBITMQ_URL: str = os.getenv("RABBITMQ_URL", "").strip()
    # Option B (fallback when RABBITMQ_URL is empty): discrete host/port/user/pass.
    RABBITMQ_HOST: str = os.getenv("RABBITMQ_HOST", "localhost")
    RABBITMQ_PORT: int = int(os.getenv("RABBITMQ_PORT", "5672"))
    RABBITMQ_USER: str = os.getenv("RABBITMQ_USER", "relife")
    RABBITMQ_PASS: str = os.getenv("RABBITMQ_PASS", "relife123")
    RABBITMQ_EXCHANGE: str = os.getenv("RABBITMQ_EXCHANGE", "relife.events")
    RABBITMQ_ROUTING_KEY: str = os.getenv("RABBITMQ_ROUTING_KEY", "health_card.created")

    # Public URL used to build served image links
    PUBLIC_BASE_URL: str = os.getenv("PUBLIC_BASE_URL", "http://localhost:8001").rstrip("/")


settings = Settings()
