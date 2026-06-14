"""ReLife Auth Service — FastAPI app on :8000.

Phone + OTP sign-in. Twilio is OPTIONAL and OFF by default (mock OTP "123456").
Uses the SAME MongoDB Atlas cluster/db ("relife") as Person 3, but its OWN
collections (users, otp_sessions). Falls back to an in-memory store if Atlas is
unreachable, so the demo always works.

Run from the ReLife/ parent folder:
    uvicorn auth_service.main:app --reload --port 8000
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import db
from .config import settings
from .routers import auth

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("auth.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: connect to Atlas (ping + indexes) or fall back to in-memory.
    db.connect()
    mode = "TWILIO" if settings.USE_TWILIO else f"MOCK OTP ({settings.MOCK_OTP})"
    logger.info("ReLife Auth Service starting — OTP mode: %s", mode)
    yield
    # Shutdown: nothing to clean up.


app = FastAPI(title="ReLife Auth Service", version="1.0.0", lifespan=lifespan)

# CORS wide open for the hackathon (Expo client).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)


@app.get("/", tags=["health"])
def root():
    return {
        "service": "ReLife Auth Service",
        "status": "ok",
        "mongo_connected": db.USE_MONGO,
        "use_twilio": settings.USE_TWILIO,
        "docs": "/docs",
    }


@app.get("/health", tags=["health"])
def health():
    return {
        "status": "ok",
        "mongo_connected": db.USE_MONGO,
        "use_twilio": settings.USE_TWILIO,
        "db": settings.MONGO_DB,
    }
