"""Pydantic v2 request models.

Responses are returned as plain dicts so the JSON keys exactly match the contract
(notably the `pass` key in verify-step, which is a Python keyword).
"""
from typing import List, Optional

from pydantic import BaseModel, Field


# ---- Receipt -------------------------------------------------------------
class ReceiptRequest(BaseModel):
    image_base64: Optional[str] = None


# ---- A single generated checklist step ----------------------------------
class ChecklistStep(BaseModel):
    """A Gemini-generated (or fallback) inspection step. Only step_id is required so
    partial step objects from the frontend still validate."""
    step_id: str
    title: str = ""
    instruction: str = ""
    expected_visual_evidence: str = ""


# ---- Generate a dynamic checklist ---------------------------------------
class ChecklistGenerateRequest(BaseModel):
    category: str = "general"
    receipt_data: dict = Field(default_factory=dict)


# ---- Verify a single inspection step ------------------------------------
class VerifyStepRequest(BaseModel):
    step_id: str
    image_base64: Optional[str] = None
    # Optional generated step object; when present it drives the Gemini prompt.
    step: Optional[ChecklistStep] = None


# ---- Finalize ------------------------------------------------------------
class Location(BaseModel):
    area: str
    city: str
    lat: float
    lng: float


class Seller(BaseModel):
    seller_id: str
    name: str
    phone: Optional[str] = None
    location: Location


class FinalizeProduct(BaseModel):
    name: str
    category: str = "shoes"
    brand: str = ""
    model: str = ""
    original_price: int = 0
    size: str = ""
    receipt_verified: bool = False


class ImageItem(BaseModel):
    step_id: str
    image_base64: Optional[str] = None


class FinalizeRequest(BaseModel):
    product: FinalizeProduct
    seller: Seller
    images: List[ImageItem] = Field(default_factory=list)
    # The dynamic checklist that was generated/used. Preserved into proof_assets so
    # step titles/ids survive. If empty, generic fallback metadata is derived per step.
    checklist_steps: List[ChecklistStep] = Field(default_factory=list)
