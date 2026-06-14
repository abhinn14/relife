from fastapi import APIRouter

from ..schemas.inspection import ChecklistGenerateRequest
from ..services import checklist_service

router = APIRouter(tags=["checklist"])


@router.get("/checklist/{category}")
def get_checklist(category: str):
    """Legacy/simple mode. Returns the GENERIC fallback checklist (no per-category rules).

    Kept for backward compatibility; new clients should use POST /checklist/generate.
    """
    return checklist_service.get_checklist(category)


@router.post("/checklist/generate")
def generate_checklist(req: ChecklistGenerateRequest):
    """LLM-first checklist generation — the main endpoint the frontend should use.

    Gemini generates a product-specific, image-verifiable checklist from the receipt/
    product context; the backend validates + normalizes it. Returns source="gemini" or,
    when Gemini is off/fails, the generic fallback with source="mock_fallback".
    """
    return checklist_service.generate_checklist(req.category, req.receipt_data)
