"""Tests for the LLM-first checklist flow and dynamic proof_assets.

Runs in pure MOCK MODE (USE_GEMINI=false) with NO Gemini key and NO RabbitMQ. The
router functions are called directly so no HTTP server / httpx dependency is needed.

    python inspection_service/tests/test_checklist.py     # plain runner
    pytest inspection_service/tests/test_checklist.py     # if pytest installed
"""
import base64
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from inspection_service.routers import checklist as checklist_router  # noqa: E402
from inspection_service.routers import inspection as inspection_router  # noqa: E402
from inspection_service.services import checklist_service  # noqa: E402
from inspection_service.schemas.inspection import (  # noqa: E402
    ChecklistGenerateRequest,
    ChecklistStep,
    FinalizeProduct,
    FinalizeRequest,
    ImageItem,
    Location,
    Seller,
    VerifyStepRequest,
)

REQUIRED_KEYS = {"step_id", "title", "instruction", "expected_visual_evidence"}

# A tiny valid JPEG (header + EOI), base64-encoded — stands in for a real photo.
JPEG_B64 = base64.b64encode(
    bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffd9")
).decode()


def _assert_valid_checklist(steps):
    assert isinstance(steps, list)
    assert 2 <= len(steps) <= 6, f"expected 2..6 steps, got {len(steps)}"
    for s in steps:
        assert REQUIRED_KEYS.issubset(s.keys()), s
        for k in REQUIRED_KEYS:
            assert str(s[k]).strip(), f"empty {k} in {s}"


# 1 + 2 + 3 + 4 -----------------------------------------------------------
def test_generate_endpoint_returns_generic_fallback_in_mock_mode():
    req = ChecklistGenerateRequest(
        category="shoes",
        receipt_data={"name": "Nike Running Shoes", "brand": "Nike", "original_price": 3499},
    )
    out = checklist_router.generate_checklist(req)
    assert out["category"] == "shoes"
    assert out["source"] == "mock_fallback"  # Gemini off -> generic fallback
    _assert_valid_checklist(out["steps"])  # 2..6 steps, all required keys
    ids = [s["step_id"] for s in out["steps"]]
    assert ids == ["full_product_view", "label_or_identity_view", "damage_closeup"]
    print("OK  /checklist/generate returns valid generic fallback in mock mode")


# 5 ----------------------------------------------------------------------
def test_no_product_category_predefined_checklist():
    # No per-category checklist constants survive on the service.
    for attr in ("SHOES_CHECKLIST", "ELECTRONICS_CHECKLIST", "BOOK_CHECKLIST",
                 "CLOTHING_CHECKLIST", "STEP_TITLES"):
        assert not hasattr(checklist_service, attr), f"unexpected predefined list: {attr}"

    # Two very different categories produce the SAME generic steps -> not rule-based.
    shoes = checklist_router.generate_checklist(
        ChecklistGenerateRequest(category="shoes", receipt_data={})
    )
    books = checklist_router.generate_checklist(
        ChecklistGenerateRequest(category="books", receipt_data={})
    )
    assert [s["step_id"] for s in shoes["steps"]] == [s["step_id"] for s in books["steps"]]
    print("OK  no product-category predefined checklist is used")


def test_normalize_rules():
    raw = [
        {"step_id": "Sole Wear View!", "title": "Sole wear", "instruction": "Photograph soles",
         "expected_visual_evidence": "Soles visible"},                       # -> snake_case
        {"step_id": "sole_wear_view", "title": "dup", "instruction": "dup",
         "expected_visual_evidence": "dup"},                                  # duplicate id (after norm)
        {"step_id": "smell_check", "title": "Smell", "instruction": "Smell the shoe",
         "expected_visual_evidence": "n/a"},                                  # non-visual -> dropped
        {"step_id": "missing_fields", "title": "", "instruction": "x",
         "expected_visual_evidence": "y"},                                    # missing title -> dropped
        {"step_id": "upper_view", "title": "Upper", "instruction": "Photograph the upper",
         "expected_visual_evidence": "Upper visible"},
    ]
    steps = checklist_service.normalize_steps(raw)
    ids = [s["step_id"] for s in steps]
    assert ids == ["sole_wear_view", "upper_view"], ids  # normalized, deduped, filtered
    # too few valid -> empty so caller uses fallback
    assert checklist_service.normalize_steps([{"step_id": "a"}]) == []
    # more than 6 valid -> capped at first 6
    many = [
        {"step_id": f"view_{i}", "title": f"t{i}", "instruction": f"i{i}",
         "expected_visual_evidence": f"e{i}"}
        for i in range(10)
    ]
    assert len(checklist_service.normalize_steps(many)) == 6
    print("OK  normalize_steps: snake_case, dedupe, non-visual filter, 2..6 cap")


# Legacy endpoint still works (backward compatibility) --------------------
def test_legacy_get_checklist_is_generic():
    out = checklist_router.get_checklist("anything")
    assert out["source"] == "generic_fallback"
    _assert_valid_checklist(out["steps"])
    print("OK  GET /checklist/{category} returns generic fallback (legacy mode)")


# 6 ----------------------------------------------------------------------
def test_verify_step_with_dynamic_step():
    step = ChecklistStep(
        step_id="sole_wear_view",
        title="Sole wear view",
        instruction="Capture the soles of both shoes clearly.",
        expected_visual_evidence="Both soles are visible with tread wear and damage visible.",
    )
    out = inspection_router.verify_step(
        VerifyStepRequest(step_id="sole_wear_view", image_base64=None, step=step)
    )
    assert set(out) == {"pass", "reason", "retry_instruction"}
    assert out["pass"] is True  # mock pass in mock mode
    # also works with no step object at all (id-only)
    out2 = inspection_router.verify_step(
        VerifyStepRequest(step_id="any_dynamic_step", image_base64=None)
    )
    assert out2["pass"] is True
    print("OK  verify-step works with dynamic step object (and id-only)")


# 7 + 8 ------------------------------------------------------------------
def test_finalize_preserves_dynamic_proof_assets_and_no_base64(monkeypatch=None):
    captured = {}

    real_publish = inspection_router.event_publisher.publish_health_card_created
    real_save = inspection_router.image_store.save

    def _capture(event):
        captured["event"] = event
        return {"published": False, "transport": "captured_in_test"}

    # Avoid touching RabbitMQ and the filesystem during the test.
    inspection_router.event_publisher.publish_health_card_created = _capture
    inspection_router.image_store.save = lambda listing_id, step_id, b64: f"mock://{listing_id}/{step_id}.jpg"
    try:
        steps = [
            ChecklistStep(step_id="sole_wear_view", title="Sole wear view",
                          instruction="Capture the soles.", expected_visual_evidence="Soles visible."),
            ChecklistStep(step_id="upper_condition", title="Upper condition",
                          instruction="Capture the upper.", expected_visual_evidence="Upper visible."),
        ]
        req = FinalizeRequest(
            product=FinalizeProduct(name="Nike Running Shoes", original_price=3499,
                                    size="UK 8", receipt_verified=True, category="shoes"),
            seller=Seller(seller_id="client_1", name="Client 1",
                          location=Location(area="Koramangala", city="Bengaluru", lat=12.9, lng=77.6)),
            images=[
                ImageItem(step_id="sole_wear_view", image_base64=JPEG_B64),
                ImageItem(step_id="upper_condition", image_base64=JPEG_B64),
            ],
            checklist_steps=steps,
        )
        out = inspection_router.finalize(req)
    finally:
        inspection_router.event_publisher.publish_health_card_created = real_publish
        inspection_router.image_store.save = real_save

    # proof_assets preserve the DYNAMIC step_id + title (not a hardcoded shoe checklist)
    assets = out["proof_assets"]
    by_id = {a["step_id"]: a for a in assets}
    assert set(by_id) == {"sole_wear_view", "upper_condition"}
    assert by_id["sole_wear_view"]["title"] == "Sole wear view"
    assert by_id["upper_condition"]["title"] == "Upper condition"
    assert all("verification_summary" in a for a in assets)
    # dynamic step count reflected in the health card
    assert out["health_card"]["inspection_proof"] == "2/2 verified"

    # 8) NO base64 anywhere in the published event (urls only)
    event = captured["event"]
    blob = json.dumps(event)
    assert JPEG_B64 not in blob
    assert "image_base64" not in blob
    for a in event["proof_assets"]:
        assert "image_base64" not in a
        assert a["image_url"]  # url/mock-url present
    print("OK  finalize preserves dynamic proof_assets; no base64 in event")


if __name__ == "__main__":
    test_generate_endpoint_returns_generic_fallback_in_mock_mode()
    test_no_product_category_predefined_checklist()
    test_normalize_rules()
    test_legacy_get_checklist_is_generic()
    test_verify_step_with_dynamic_step()
    test_finalize_preserves_dynamic_proof_assets_and_no_base64()
    print("\nALL CHECKLIST TESTS PASSED")
