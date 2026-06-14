"""Builds the Health Card from product info + Gemini/mock condition analysis."""


def _grade(score: int) -> str:
    if score >= 85:
        return "A"
    if score >= 65:
        return "B"
    if score >= 45:
        return "C"
    return "D"


def _resale_readiness(score: int) -> str:
    if score >= 80:
        return "high"
    if score >= 60:
        return "medium"
    return "low"


def _trust_score(quality_score: int, receipt_verified: bool) -> int:
    """Blend quality with receipt trust: a verified receipt nudges trust up,
    an unverified one pulls it down. Clamped to 0-100."""
    if receipt_verified:
        return min(100, quality_score + 6)
    return max(0, quality_score - 10)


def build_health_card(product, analysis: dict, verified_count: int = 0, total_steps: int = None) -> dict:
    """Return the health_card dict (same shape used in the API response AND event).

    `product` is a FinalizeProduct; `analysis` is the gemini/mock condition dict.
    `total_steps` is the number of steps in the (dynamic) checklist; defaults to the
    verified count so `inspection_proof` reads "N/N verified" for any product type.
    """
    score = int(analysis.get("quality_score", 70))
    receipt_verified = bool(getattr(product, "receipt_verified", False))

    sole_wear = analysis.get("sole_wear", "Medium")
    damage = analysis.get("damage", "Minor wear")

    total = total_steps if total_steps is not None else verified_count

    buyer_summary = (
        f"Verified through ReLife LiveProof. {sole_wear} wear, "
        f"{str(damage).lower()}, size {product.size or 'unknown'}."
    )

    return {
        "quality_score": score,
        "grade": _grade(score),
        "condition": analysis.get("condition", "Usable"),
        "sole_wear": sole_wear,
        "damage": damage,
        "trust_score": _trust_score(score, receipt_verified),
        "inspection_proof": f"{verified_count}/{total} verified",
        "resale_readiness": _resale_readiness(score),
        "usable": bool(analysis.get("usable", True)),
        "repairable": bool(analysis.get("repairable", True)),
        "buyer_summary": buyer_summary,
    }
