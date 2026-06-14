"""ReLife Inspection Service — FastAPI app on :8001.

Owns: checklist, receipt analysis, Gemini step verification, final product analysis,
Health Card generation, image storage, and publishing HEALTH_CARD_CREATED to RabbitMQ.

Runs fully in MOCK MODE with no Gemini key and with RabbitMQ down.
"""
import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import settings
from .routers import checklist, inspection, receipt

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
# pika logs full multi-line tracebacks when the broker is down. That's an EXPECTED
# state here (we fall back to a file), so quiet it to keep the demo console readable.
logging.getLogger("pika").setLevel(logging.CRITICAL)

# Ensure runtime dirs exist before mounting StaticFiles (it errors on a missing dir).
_BASE = os.path.dirname(__file__)
_STATIC_ROOT = os.path.join(_BASE, "static")
os.makedirs(os.path.join(_STATIC_ROOT, "proofs"), exist_ok=True)
os.makedirs(os.path.join(_BASE, "events_fallback"), exist_ok=True)

app = FastAPI(title="ReLife Inspection Service", version="1.0.0")

# CORS wide open for the hackathon (Expo client).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve stored proof images at /static/proofs/...
app.mount("/static", StaticFiles(directory=_STATIC_ROOT), name="static")

app.include_router(checklist.router)
app.include_router(receipt.router)
app.include_router(inspection.router)


@app.get("/", tags=["health"])
def root():
    return {
        "service": "ReLife Inspection Service",
        "status": "ok",
        "use_gemini": settings.USE_GEMINI,
        "docs": "/docs",
    }


@app.get("/health", tags=["health"])
def health():
    return {
        "status": "ok",
        "use_gemini": settings.USE_GEMINI,
        "gemini_model": settings.GEMINI_MODEL,
        "rabbitmq": f"{settings.RABBITMQ_HOST}:{settings.RABBITMQ_PORT}",
        "exchange": settings.RABBITMQ_EXCHANGE,
        "routing_key": settings.RABBITMQ_ROUTING_KEY,
    }
