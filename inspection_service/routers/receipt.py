from fastapi import APIRouter

from ..schemas.inspection import ReceiptRequest
from ..services import gemini_client

router = APIRouter(tags=["receipt"])


@router.post("/receipt/analyze")
def analyze_receipt(req: ReceiptRequest):
    """Extract product fields from a receipt photo (Gemini) or return mock data."""
    return gemini_client.analyze_receipt(req.image_base64)
