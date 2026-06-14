"""Canned data used whenever Gemini is disabled or fails.

Keeping these here means the whole service runs end-to-end with NO Gemini key.
"""

MOCK_RECEIPT = {
    "name": "Nike Running Shoes",
    "category": "shoes",
    "brand": "Nike",
    "model": "Revolution 6",
    "original_price": 3499,
    "size": "UK 8",
    "order_date": "2023-11-02",
    "receipt_verified": True,
}

MOCK_VERIFY_PASS = {
    "pass": True,
    "reason": "Correct view and the image is clear.",
    "retry_instruction": "",
}

# Returned for the special step_id "__force_fail__" so the frontend can demo the
# retake flow without a real bad photo.
MOCK_VERIFY_FAIL = {
    "pass": False,
    "reason": "This looks like a side view, not soles. Please retake.",
    "retry_instruction": "Flip both shoes over and photograph the soles flat, filling the frame.",
}

MOCK_ANALYSIS = {
    "quality_score": 76,
    "condition": "Usable",
    "sole_wear": "Medium",
    "damage": "Minor stains",
    "usable": True,
    "repairable": True,
    "buyer_summary": "Verified through ReLife LiveProof. Medium sole wear, minor stains, no visible tears.",
    "step_summaries": {
        "front_top_view": "Both shoes visible from front/top.",
        "back_heel_view": "Heel side of both shoes visible.",
        "outer_side_view": "Outer side view clear.",
        "inner_side_view": "Inner side view clear.",
        "sole_view": "Both soles visible. Medium wear.",
        "size_label": "Size label visible: UK 8.",
        "damage_closeup": "Minor stains. No major tear.",
    },
}
