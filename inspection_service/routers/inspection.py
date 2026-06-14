import logging
from uuid import uuid4

from fastapi import APIRouter

from ..schemas.inspection import FinalizeRequest, VerifyStepRequest
from ..services import (
    checklist_service,
    event_publisher,
    gemini_client,
    healthcard_service,
    image_store,
)

logger = logging.getLogger("inspection.api")

router = APIRouter(tags=["inspection"])


@router.post("/inspection/verify-step")
def verify_step(req: VerifyStepRequest):
    """Verify a single proof photo against its (dynamic) step.

    Returns {"pass": bool, "reason": str, "retry_instruction": str}. If `step` is
    provided, its title/instruction/expected evidence drive the Gemini prompt; otherwise
    generic fallback text is derived from `step_id` (no backend predefined checklist).
    """
    step = req.step.model_dump() if req.step else None
    return gemini_client.verify_step(req.step_id, req.image_base64, step=step)


@router.post("/inspection/finalize")
def finalize(req: FinalizeRequest):
    """Run the full pipeline: store images -> analyze -> health card -> publish event.

    Returns immediately with listing_id, health_card and proof_assets. Route/pricing/
    credits are NOT here — Person 3 computes those by consuming HEALTH_CARD_CREATED.
    """
    # a) listing id (category-agnostic)
    listing_id = "rl_" + uuid4().hex[:8]

    # Map step_id -> dynamic step metadata from the generated checklist (if provided).
    steps_by_id = {s.step_id: s.model_dump() for s in req.checklist_steps}

    # b) persist each proof image -> served URL (or mock:// in pure-mock)
    saved_urls = {}
    for img in req.images:
        saved_urls[img.step_id] = image_store.save(listing_id, img.step_id, img.image_base64)

    # c) overall condition analysis (Gemini or mock) — pass dynamic titles so the model
    #    can attribute each photo to the correct generated step.
    analysis = gemini_client.analyze_product(
        [
            {
                "step_id": img.step_id,
                "image_base64": img.image_base64,
                "title": checklist_service.step_title(img.step_id, steps_by_id.get(img.step_id)),
            }
            for img in req.images
        ]
    )

    # d) health card
    health_card = healthcard_service.build_health_card(
        req.product, analysis, verified_count=len(req.images), total_steps=len(req.images)
    )

    # e) proof assets — one per submitted step, preserving the dynamic step_id + title
    step_summaries = analysis.get("step_summaries", {})
    proof_assets = []
    for img in req.images:
        sid = img.step_id
        proof_assets.append(
            {
                "step_id": sid,
                "title": checklist_service.step_title(sid, steps_by_id.get(sid)),
                "image_url": saved_urls[sid],
                "verified": True,
                "verification_summary": step_summaries.get(sid, "Verified."),
            }
        )

    # f) build + publish event (no base64 in the event — only image_url strings)
    product_for_event = {
        "listing_id": listing_id,
        "name": req.product.name,
        "category": req.product.category,
        "brand": req.product.brand,
        "model": req.product.model,
        "original_price": req.product.original_price,
        "size": req.product.size,
        "receipt_verified": req.product.receipt_verified,
    }
    event = event_publisher.build_health_card_event(
        seller=req.seller.model_dump(),
        product=product_for_event,
        health_card=health_card,
        proof_assets=proof_assets,
    )
    publish_result = event_publisher.publish_health_card_created(event)

    # g) return to frontend immediately
    return {
        "listing_id": listing_id,
        "health_card": health_card,
        "proof_assets": proof_assets,
        "event_published": publish_result,
    }
