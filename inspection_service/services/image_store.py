"""Save base64 proof images to local static files and return a served URL.

Local static is the prototype stand-in for S3/object storage. If no real image
bytes are supplied (pure-mock demo), we return a `mock://` URL instead of writing.
"""
import base64
import logging
import os

from ..config import settings

logger = logging.getLogger("inspection.image_store")

# .../inspection_service/static/proofs
_STATIC_PROOFS_DIR = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "static", "proofs"
)


def _strip_data_url(b64: str) -> str:
    """Expo sometimes sends `data:image/jpeg;base64,XXXX` — keep only XXXX."""
    s = b64.strip()
    if s.startswith("data:") and "," in s:
        return s.split(",", 1)[1]
    return s


def save(listing_id: str, step_id: str, image_base64) -> str:
    """Write {listing_id}/{step_id}.jpg under static/proofs and return its URL.

    Returns a `mock://` URL when there are no real bytes to store or decoding fails,
    so the demo never breaks on a missing/garbage image.
    """
    if not image_base64:
        return f"mock://{listing_id}/{step_id}.jpg"

    try:
        raw = base64.b64decode(_strip_data_url(image_base64), validate=False)
        if not raw:
            return f"mock://{listing_id}/{step_id}.jpg"

        folder = os.path.join(_STATIC_PROOFS_DIR, listing_id)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, f"{step_id}.jpg")
        with open(path, "wb") as fh:
            fh.write(raw)

        return f"{settings.PUBLIC_BASE_URL}/static/proofs/{listing_id}/{step_id}.jpg"
    except Exception as exc:  # never blow up the request over an image
        logger.warning("image_store.save failed for %s/%s: %s", listing_id, step_id, exc)
        return f"mock://{listing_id}/{step_id}.jpg"
