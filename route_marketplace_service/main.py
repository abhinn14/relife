"""FastAPI app (port 8002).

On startup: connect to Atlas (fall back to in-memory if unreachable), ensure
indexes, seed the marketplace if empty, and start the RabbitMQ consumer in a
background thread so the HTTP API stays responsive.
"""
import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import db
from .consumer import rabbit_consumer
from .data import seed
from .routers import buy, debug, marketplace
from .services import listing_store

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger("relife.main")


def _ensure_seeds():
    """Ensure the four demo sample listings always exist on the Buy page.

    Inserts any sample that is missing (idempotent — stable _ids, so no duplicates and
    no overwrite of one that was bought/sold during the demo). This GUARANTEES Client 2
    sees the samples alongside Client 1's live listing, even on a DB that already holds
    other listings. The real Client 1 listing arrives via RabbitMQ and sorts above these
    as the newest.
    """
    inserted = 0
    for doc in seed.build_seed_listings():
        try:
            if listing_store.get_listing(doc["_id"]) is None:
                listing_store.create_listing(doc)
                inserted += 1
        except Exception as exc:  # noqa: BLE001
            log.error("seed failed for %s: %s", doc.get("_id"), exc)
    if inserted:
        log.info("Seeded %d missing demo sample listing(s).", inserted)
    else:
        log.info("All demo sample listings already present; nothing to seed.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1) Connect to Atlas (or fall back to in-memory).
    handle = db.connect()
    if handle is not None:
        listing_store.use_mongo(handle)
    else:
        listing_store.use_memory()

    # 2) Ensure the demo sample listings are present (so the Buy page is never bare).
    _ensure_seeds()

    # 3) Start the RabbitMQ consumer in a daemon thread.
    threading.Thread(
        target=rabbit_consumer.start_consumer,
        name="rabbit-consumer",
        daemon=True,
    ).start()

    yield
    log.info("Shutting down.")


app = FastAPI(
    title="ReLife Route/Marketplace Service",
    version="1.0.0",
    description="Consumes HEALTH_CARD_CREATED events, routes them deterministically, "
                "and serves the marketplace + buy APIs.",
    lifespan=lifespan,
)

# CORS open (hackathon demo).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)

app.include_router(marketplace.router)
app.include_router(buy.router)
app.include_router(debug.router)


@app.get("/", tags=["meta"])
def root():
    return {
        "service": "route_marketplace_service",
        "status": "ok",
        "store": "memory" if listing_store.USE_MEMORY_FALLBACK else "atlas",
    }


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
