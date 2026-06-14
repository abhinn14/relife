"""LLM-first inspection checklist.

ReLife does NOT hardcode a checklist per product category (shoes/electronics/books/...).
Building rule-based checklists for every category does not scale. Instead Gemini generates
a product-specific, image-verifiable checklist from the receipt/product context, and the
backend only VALIDATES and NORMALIZES that output:

- 2..6 steps
- every step has step_id / title / instruction / expected_visual_evidence
- step_id is safe snake_case
- duplicate step_ids removed
- vague / non-image-verifiable steps removed (no smell/touch/weight/sound/internal tests)
- more than 6 valid steps -> keep the best first 6

A single GENERIC (not category-specific) fallback is used only so the app still runs in
demo/dev mode without a Gemini key, or when Gemini returns too few valid steps / invalid JSON.
"""
import re

MIN_STEPS = 2
MAX_STEPS = 6

REQUIRED_KEYS = ("step_id", "title", "instruction", "expected_visual_evidence")

# Generic, category-AGNOSTIC fallback. This is intentionally not a shoe/electronics/etc.
# rule set — it is the same three universally-useful visual checks for any product.
GENERIC_FALLBACK_STEPS = [
    {
        "step_id": "full_product_view",
        "title": "Full product view",
        "instruction": "Capture the full product clearly in one image.",
        "expected_visual_evidence": "The complete product is visible with its overall condition.",
    },
    {
        "step_id": "label_or_identity_view",
        "title": "Label or identity view",
        "instruction": "Capture the brand label, model label, size tag, receipt-matching mark, or any identifying detail.",
        "expected_visual_evidence": "A visible label, tag, model number, size marking, or brand/product identity detail.",
    },
    {
        "step_id": "damage_closeup",
        "title": "Damage close-up",
        "instruction": "Capture a close-up of any visible damage, stains, scratches, cracks, wear, or missing parts. If there is no damage, capture the most wear-prone area.",
        "expected_visual_evidence": "A clear close-up of damage or the area most likely to show wear.",
    },
]

# Substrings that mark a step as NON-image-verifiable (a single photo can't prove it).
# These cover smell / touch / weight / sound / internal / functionality / power tests.
_NON_VISUAL_PATTERNS = (
    "smell", "odour", "odor", "scent", "sniff",
    "touch", "feel ", "by hand",
    "weigh", "weight", "heft",
    "sound", "listen", "hear ", "noise", "audio",
    "charge", "charging", "power on", "power-on", "turn on", "turn it on", "boot ",
    "functional", "functionality", "test the", "plug in", "plug it",
    "internal", "open up", "open the device", "disassemble", "take apart",
    "battery health", "run the", "play the", "switch on",
)


def _safe_snake_case(value: str) -> str:
    """Lowercase, collapse any run of non-alphanumerics to a single underscore, trim."""
    s = re.sub(r"[^a-z0-9]+", "_", str(value).strip().lower())
    s = re.sub(r"_+", "_", s).strip("_")
    return s


def _humanize(step_id: str) -> str:
    cleaned = _safe_snake_case(step_id).replace("_", " ").strip()
    return cleaned[:1].upper() + cleaned[1:] if cleaned else "Inspection step"


def _is_visual(step: dict) -> bool:
    """False if the step asks for something a single image cannot verify."""
    blob = " ".join(str(step.get(k, "")) for k in ("title", "instruction", "expected_visual_evidence")).lower()
    return not any(p in blob for p in _NON_VISUAL_PATTERNS)


def normalize_steps(raw_steps) -> list:
    """Validate + normalize raw (Gemini) steps into a clean checklist.

    Drops steps missing any required field, non-image-verifiable steps, and duplicate
    step_ids; caps at MAX_STEPS (keeps the first/best ones). Returns [] when fewer than
    MIN_STEPS survive so the caller can apply the generic fallback.
    """
    if not isinstance(raw_steps, list):
        return []
    clean = []
    seen = set()
    for raw in raw_steps:
        if not isinstance(raw, dict):
            continue
        step_id = _safe_snake_case(raw.get("step_id", ""))
        title = str(raw.get("title", "")).strip()
        instruction = str(raw.get("instruction", "")).strip()
        evidence = str(raw.get("expected_visual_evidence", "")).strip()
        if not (step_id and title and instruction and evidence):
            continue  # missing required field
        if step_id in seen:
            continue  # duplicate id
        step = {
            "step_id": step_id,
            "title": title,
            "instruction": instruction,
            "expected_visual_evidence": evidence,
        }
        if not _is_visual(step):
            continue  # vague / non-image-verifiable
        seen.add(step_id)
        clean.append(step)
        if len(clean) >= MAX_STEPS:
            break  # keep the best first 6
    if len(clean) < MIN_STEPS:
        return []
    return clean


def generic_fallback_steps() -> list:
    """A fresh copy of the generic fallback steps."""
    return [dict(s) for s in GENERIC_FALLBACK_STEPS]


def generate_checklist(category: str, receipt_data: dict | None) -> dict:
    """LLM-first checklist generation. Returns {"category", "source", "steps"}.

    `source` is "gemini" when Gemini produced a valid checklist, otherwise "mock_fallback".
    """
    from . import gemini_client  # local import avoids a circular import at module load

    raw = gemini_client.generate_checklist(category, receipt_data or {})
    raw_steps = raw.get("steps") if isinstance(raw, dict) else raw
    steps = normalize_steps(raw_steps)
    if steps:
        return {"category": category, "source": "gemini", "steps": steps}
    return {"category": category, "source": "mock_fallback", "steps": generic_fallback_steps()}


def get_checklist(category: str) -> dict:
    """Legacy/simple-mode endpoint. No per-category rules — returns the generic fallback.

    Kept for backward compatibility with the old GET /checklist/{category} contract.
    """
    return {"category": category, "source": "generic_fallback", "steps": generic_fallback_steps()}


# ---- Dynamic step metadata helpers --------------------------------------
# Used by verify-step / analyze when a generated `step` object is available; otherwise
# we derive readable text from the step_id. No backend predefined checklist lookup.
def step_title(step_id: str, step: dict | None = None) -> str:
    if step and str(step.get("title", "")).strip():
        return str(step["title"]).strip()
    return _humanize(step_id)


def step_instruction(step_id: str, step: dict | None = None) -> str:
    if step and str(step.get("instruction", "")).strip():
        return str(step["instruction"]).strip()
    return f"Capture a clear image for: {_humanize(step_id)}."


def step_evidence(step_id: str, step: dict | None = None) -> str:
    if step and str(step.get("expected_visual_evidence", "")).strip():
        return str(step["expected_visual_evidence"]).strip()
    return "A clear, in-focus image showing the requested view."
