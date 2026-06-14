"""Publishes HEALTH_CARD_CREATED to RabbitMQ (topic exchange).

If the broker is unreachable we DO NOT fail the request: the event JSON is dumped
to /events_fallback/{event_id}.json and a warning is logged. This is the contract
boundary with Person 3 (who consumes the event for route/pricing/credits).

NEVER put base64 in an event — only image_url strings.
"""
import json
import logging
import os
from datetime import datetime, timezone
from uuid import uuid4

from ..config import settings

logger = logging.getLogger("inspection.events")

# Guard import so the service runs even if pika isn't installed.
try:
    import pika

    _PIKA_AVAILABLE = True
except Exception:  # pragma: no cover
    pika = None
    _PIKA_AVAILABLE = False

# .../inspection_service/events_fallback
_FALLBACK_DIR = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "events_fallback"
)


def _now_iso_z() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _connection_params():
    """Build pika connection parameters.

    Two modes:
      A) CloudAMQP / hosted: if RABBITMQ_URL is set, parse it with pika.URLParameters.
         The URL carries scheme (amqps:// for CloudAMQP), host, port, credentials and
         vhost, so we do NOT override host/port/user/pass here.
      B) Local: fall back to discrete host/port/user/pass.

    A short socket timeout keeps the demo snappy when the broker is unreachable
    (we fall back to a file instead of hanging).
    """
    if settings.RABBITMQ_URL:
        params = pika.URLParameters(settings.RABBITMQ_URL)
        # URLParameters doesn't set these short timeouts; apply them so a dead broker
        # fails fast into the file fallback rather than blocking the request.
        params.socket_timeout = 5
        params.blocked_connection_timeout = 5
        params.connection_attempts = 1
        return params

    credentials = pika.PlainCredentials(settings.RABBITMQ_USER, settings.RABBITMQ_PASS)
    return pika.ConnectionParameters(
        host=settings.RABBITMQ_HOST,
        port=settings.RABBITMQ_PORT,
        credentials=credentials,
        connection_attempts=1,
        socket_timeout=3,
        blocked_connection_timeout=3,
        retry_delay=0,
    )


def build_health_card_event(seller: dict, product: dict, health_card: dict, proof_assets: list) -> dict:
    """Assemble the exact HEALTH_CARD_CREATED contract object."""
    return {
        "event_type": "HEALTH_CARD_CREATED",
        "event_id": f"evt_{uuid4().hex[:12]}",
        "created_at": _now_iso_z(),
        "seller": seller,
        "product": product,
        "health_card": health_card,
        "proof_assets": proof_assets,
    }


def _write_fallback(event: dict) -> str:
    os.makedirs(_FALLBACK_DIR, exist_ok=True)
    path = os.path.join(_FALLBACK_DIR, f"{event['event_id']}.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(event, fh, indent=2)
    return path


def publish_health_card_created(event: dict) -> dict:
    """Publish to RabbitMQ; on ANY failure, dump to the fallback dir.

    Returns a small status dict so the API can surface what happened.
    """
    body = json.dumps(event)

    if not _PIKA_AVAILABLE:
        path = _write_fallback(event)
        logger.warning("pika not installed; event written to fallback: %s", path)
        return {"published": False, "transport": "fallback_file", "path": path, "reason": "pika_unavailable"}

    try:
        # CloudAMQP URL mode if RABBITMQ_URL is set, else local host/port mode.
        connection = pika.BlockingConnection(_connection_params())
        try:
            channel = connection.channel()
            channel.exchange_declare(
                exchange=settings.RABBITMQ_EXCHANGE,
                exchange_type="topic",
                durable=True,
            )
            channel.basic_publish(
                exchange=settings.RABBITMQ_EXCHANGE,
                routing_key=settings.RABBITMQ_ROUTING_KEY,
                body=body,
                properties=pika.BasicProperties(
                    delivery_mode=2,  # persistent
                    content_type="application/json",
                ),
            )
        finally:
            connection.close()

        logger.info(
            "Published %s to %s/%s",
            event["event_id"],
            settings.RABBITMQ_EXCHANGE,
            settings.RABBITMQ_ROUTING_KEY,
        )
        return {"published": True, "transport": "rabbitmq", "event_id": event["event_id"]}

    except Exception as exc:
        path = _write_fallback(event)
        logger.warning("RabbitMQ publish failed (%s); event written to fallback: %s", exc, path)
        return {"published": False, "transport": "fallback_file", "path": path, "reason": str(exc)}
