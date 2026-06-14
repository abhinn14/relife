"""Gemini Vision client with a hard mock fallback.

Gemini image + text payload structure (the codelab pattern)
-----------------------------------------------------------
`generate_content()` takes an ORDERED list of "parts". A part is either:
  - a str  -> treated as a text instruction, or
  - a dict {"mime_type": "image/jpeg", "data": <raw bytes>} -> an INLINE image.
We mix the two freely in one request: a text prompt + one or more image parts. For
multi-image analysis we also put a short text label *immediately before* each image
part so the model knows what each photo represents (see `_build_analyze_parts`).

The frontend sends base64; we decode it to raw bytes here and pass those bytes inline
(not the base64 string) — that is what the SDK expects for inline image data.

Rules:
- If USE_GEMINI is false, the library is missing, or there's no API key -> mock.
- Any exception during a Gemini call -> mock. We NEVER raise to the caller (no 500s).
- We ask for `response_mime_type=application/json` AND still parse defensively
  (strip ```json fences, extract the JSON object), then fall back to mock on failure.
"""
import base64
import json
import logging

from ..config import settings
from ..prompts.prompts import (
    ANALYZE_PRODUCT_PROMPT,
    GENERATE_CHECKLIST_PROMPT,
    RECEIPT_PROMPT,
    VERIFY_STEP_PROMPT,
)
from . import checklist_service, mock_data

logger = logging.getLogger("inspection.gemini")

# Guard the import so the service still boots in mock mode without the library.
try:
    import google.generativeai as genai

    _GENAI_AVAILABLE = True
except Exception:  # pragma: no cover - only hit when lib absent
    genai = None
    _GENAI_AVAILABLE = False

_configured = False

# Force the model to emit raw JSON (supported by gemini-1.5/2.x). Combined with the
# "JSON only" prompt wording this makes parsing far more reliable; we still parse
# defensively in case a response slips through with fences or extra prose.
_JSON_CONFIG = {"response_mime_type": "application/json"}


def _ready() -> bool:
    """True only when we can really talk to Gemini; configures the SDK once."""
    global _configured
    if not settings.USE_GEMINI or not _GENAI_AVAILABLE or not settings.GEMINI_API_KEY:
        return False
    if not _configured:
        try:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            _configured = True
        except Exception as exc:
            logger.warning("Gemini configure failed: %s", exc)
            return False
    return True


def _strip_data_url(b64: str) -> str:
    s = b64.strip()
    if s.startswith("data:") and "," in s:
        return s.split(",", 1)[1]
    return s


def _detect_mime(image_base64: str) -> str:
    """Use the mime type from a data URL if present, else default to JPEG."""
    s = image_base64.strip()
    if s.startswith("data:") and ";" in s and "," in s:
        header = s[5 : s.index(",")]  # e.g. "image/png;base64"
        mime = header.split(";", 1)[0]
        if mime:
            return mime
    return "image/jpeg"


def _image_part(image_base64):
    """Build an INLINE image part {mime_type, data:<raw bytes>}, or None if no usable bytes.

    This is the inline-image structure Gemini expects: decoded bytes, not the base64
    string. Returns None (-> caller falls back to mock) on empty/garbage input.
    """
    if not image_base64:
        return None
    try:
        raw = base64.b64decode(_strip_data_url(image_base64), validate=False)
        if not raw:
            return None
        return {"mime_type": _detect_mime(image_base64), "data": raw}
    except Exception:
        return None


def _parse_json(text: str) -> dict:
    """Pull a JSON object out of a model response, tolerating fences/prose."""
    if not text:
        return {}
    t = text.strip()
    if t.startswith("```"):
        t = t.strip("`")
        if t.lower().startswith("json"):
            t = t[4:]
    try:
        start = t.index("{")
        end = t.rindex("}")
        t = t[start : end + 1]
    except ValueError:
        return {}
    try:
        return json.loads(t)
    except Exception:
        return {}


def _model():
    return genai.GenerativeModel(settings.GEMINI_MODEL)


# ---- Public API ----------------------------------------------------------
def analyze_receipt(image_base64) -> dict:
    """Extract product fields from a receipt photo. Falls back to mock."""
    if not _ready():
        return dict(mock_data.MOCK_RECEIPT)
    part = _image_part(image_base64)
    if part is None:
        return dict(mock_data.MOCK_RECEIPT)
    try:
        # Payload = [text prompt, inline image]. Forced JSON output.
        resp = _model().generate_content([RECEIPT_PROMPT, part], generation_config=_JSON_CONFIG)
        data = _parse_json(getattr(resp, "text", ""))
        if data.get("name"):
            merged = dict(mock_data.MOCK_RECEIPT)
            merged.update(data)
            return merged
    except Exception as exc:
        logger.warning("analyze_receipt failed, using mock: %s", exc)
    return dict(mock_data.MOCK_RECEIPT)


def generate_checklist(category: str, receipt_data) -> dict:
    """Ask Gemini for a product-specific, image-verifiable checklist (text-only call).

    Returns the raw parsed dict (expected shape {"steps": [...]}); returns {} on
    disabled/failed Gemini or invalid JSON so the caller applies the generic fallback.
    Never raises. The backend (checklist_service) does all validation/normalization.
    """
    if not _ready():
        return {}
    try:
        context = json.dumps(receipt_data or {"category": category}, ensure_ascii=False)
        prompt = GENERATE_CHECKLIST_PROMPT.format(product_context=context)
        # Text-only payload — no image needed to generate the checklist.
        resp = _model().generate_content([prompt], generation_config=_JSON_CONFIG)
        data = _parse_json(getattr(resp, "text", ""))
        if isinstance(data, dict) and isinstance(data.get("steps"), list):
            return data
    except Exception as exc:
        logger.warning("generate_checklist failed, using fallback: %s", exc)
    return {}


def verify_step(step_id: str, image_base64, step=None) -> dict:
    """Verify ONE checklist photo. Returns {"pass", "reason", "retry_instruction"}.

    This is a real verification task: the prompt names the expected step and asks
    whether THIS image satisfies it (a good photo of the wrong view fails). When a
    generated `step` object is supplied its title/instruction/expected evidence drive
    the prompt; otherwise readable text is derived from `step_id` (no backend predefined
    checklist lookup). Always falls back to a mock pass on disabled/failed Gemini.
    """
    # Frontend demo hook: always fail this synthetic step so the retake flow shows.
    if step_id == "__force_fail__":
        return dict(mock_data.MOCK_VERIFY_FAIL)

    if not _ready():
        return dict(mock_data.MOCK_VERIFY_PASS)

    part = _image_part(image_base64)
    if part is None:
        return dict(mock_data.MOCK_VERIFY_PASS)

    try:
        # Payload = [verification prompt naming the step, the one inline image].
        prompt = VERIFY_STEP_PROMPT.format(
            title=checklist_service.step_title(step_id, step),
            instruction=checklist_service.step_instruction(step_id, step),
            evidence=checklist_service.step_evidence(step_id, step),
        )
        resp = _model().generate_content([prompt, part], generation_config=_JSON_CONFIG)
        data = _parse_json(getattr(resp, "text", ""))
        if "pass" in data:
            passed = bool(data["pass"])
            return {
                "pass": passed,
                "reason": str(data.get("reason", "")) or ("Verified." if passed else "Could not verify this view."),
                "retry_instruction": str(data.get("retry_instruction", "")),
            }
    except Exception as exc:
        logger.warning("verify_step failed, passing by default: %s", exc)
    return dict(mock_data.MOCK_VERIFY_PASS)


def _build_analyze_parts(images) -> list:
    """Interleave a text LABEL before each image so Gemini can attribute observations.

    Returns [prompt, "label1:", <img1>, "label2:", <img2>, ...]. Skips images with no
    usable bytes. The labels carry the step_id + human title for each view, which is
    the whole point — otherwise the model gets a bag of anonymous photos.
    """
    parts = [ANALYZE_PRODUCT_PROMPT]
    for img in images:
        part = _image_part(img.get("image_base64"))
        if part is None:
            continue
        step_id = img.get("step_id", "unknown")
        # Prefer a dynamic title carried on the image; else derive it from the step_id.
        title = img.get("title") or checklist_service.step_title(step_id)
        parts.append(f"Photo for step '{step_id}' ({title}):")
        parts.append(part)
    return parts


def analyze_product(images) -> dict:
    """Assess overall condition from all proof photos. Falls back to mock.

    `images` is a list of {"step_id": str, "image_base64": str|None, "title"?: str}.
    Each image is sent WITH a text label identifying its step (see `_build_analyze_parts`).
    """
    if not _ready():
        return dict(mock_data.MOCK_ANALYSIS)

    parts = _build_analyze_parts(images)
    image_count = sum(1 for p in parts if isinstance(p, dict))
    if image_count == 0:  # no real bytes to look at
        return dict(mock_data.MOCK_ANALYSIS)

    try:
        resp = _model().generate_content(parts, generation_config=_JSON_CONFIG)
        data = _parse_json(getattr(resp, "text", ""))
        if "quality_score" in data:
            merged = dict(mock_data.MOCK_ANALYSIS)
            merged.update(data)
            return merged
    except Exception as exc:
        logger.warning("analyze_product failed, using mock: %s", exc)
    return dict(mock_data.MOCK_ANALYSIS)
