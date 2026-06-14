"""Demo seed listings for the Buy page.

These exist ONLY so the marketplace is never empty before a real Client 1 listing
arrives. They are built as COMPLETE listing documents (same shape as
consumer.event_handler.build_listing_doc) so the buyer grid AND the product detail
page have everything they need.

Pricing, green credits and the match window are computed by the SAME engines used
for live events, so the numbers stay internally consistent; route/grade/quality/
trust are set explicitly to match the demo spec.

Seeded only when the `listings` collection is empty (see main._seed_if_empty), and
each has a stable `_id`, so a restart upserts in place rather than duplicating.
"""
from datetime import datetime, timezone

from ..services import credits_engine, listing_store, match_window, pricing_engine

# Buyer anchor used to precompute a fallback distance (the API recomputes per buyer).
from .dummy import DEMO_BUYER_LOCATION

# Bengaluru area coordinates for the demo sellers.
_AREAS = {
    "Koramangala": {"lat": 12.9352, "lng": 77.6245},
    "Indiranagar": {"lat": 12.9719, "lng": 77.6412},
    "Whitefield": {"lat": 12.9698, "lng": 77.7500},
    "HSR Layout": {"lat": 12.9116, "lng": 77.6389},
}

_RESALE_READINESS = {"A": "high", "B": "medium", "C": "low", "D": "low"}

# Real product photos (Unsplash CDN) so the buyer sees an actual picture, not a
# placeholder. The app falls back to a themed icon if a URL can't load (e.g. offline).
_HERO = {
    "nike": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=70",
    "adidas": "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=600&q=70",
    "lamp": "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&q=70",
    "backpack": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&q=70",
}


def _proof_assets(slug: str, name: str, steps: list, hero: str) -> list:
    """A small proof gallery. `hero` is a real product photo URL so the buyer sees an
    actual picture on the card + gallery; the app falls back to a themed icon if the
    URL can't load."""
    return [
        {
            "step_id": step_id,
            "title": title,
            "image_url": hero or f"mock://relife/proofs/{slug}/{step_id}.jpg",
            "verified": True,
            "verification_summary": summary,
        }
        for step_id, title, summary in steps
    ]


def _build(
    *,
    listing_id,
    name,
    category,
    brand,
    original_price,
    size,
    seller_name,
    area,
    route_type,
    grade,
    quality_score,
    trust_score,
    resale_value,
    condition,
    wear,
    damage,
    steps,
    seller_id,
    hero,
):
    loc = dict(_AREAS[area])
    loc.update({"area": area, "city": "Bengaluru"})

    distance_km = round(
        listing_store.haversine(
            loc["lat"], loc["lng"], DEMO_BUYER_LOCATION["lat"], DEMO_BUYER_LOCATION["lng"]
        ),
        2,
    )

    pricing = pricing_engine.quote(resale_value, distance_km)
    credits = credits_engine.calc(route_type, distance_km)
    window = match_window.assign(route_type)
    proof_assets = _proof_assets(listing_id, name, steps, hero)

    health_card = {
        "quality_score": quality_score,
        "grade": grade,
        "condition": condition,
        "sole_wear": wear,
        "damage": damage,
        "trust_score": trust_score,
        "inspection_proof": f"{len(proof_assets)}/{len(proof_assets)} verified",
        "resale_readiness": _RESALE_READINESS.get(grade, "medium"),
        "usable": True,
        "repairable": True,
        "buyer_summary": (
            f"Verified through ReLife LiveProof. {wear} wear, "
            f"{damage.lower()}, size {size or 'standard'}."
        ),
    }

    return {
        "_id": listing_id,
        "seller": {"id": seller_id, "name": seller_name, "location": loc},
        "product": {
            "listing_id": listing_id,
            "name": name,
            "category": category,
            "brand": brand,
            "original_price": original_price,
            "size": size,
            "receipt_verified": True,
        },
        "health_card": health_card,
        "proof_assets": proof_assets,
        "route": {
            "type": route_type,
            "resale_value": resale_value,
            "donate_available": True,
            "why": f"Usable, grade {grade}, quality {quality_score} -> {route_type}.",
        },
        "pricing": pricing,
        "green_credits": credits,
        "distance_km": distance_km,
        "status": "listed",
        "match_deadline": window["deadline"],
        "match_window": window,
        "created_at": datetime.now(timezone.utc),
    }


_SHOE_STEPS = [
    ("full_product_view", "Full product view", "Both shoes visible, good overall condition."),
    ("sole_view", "Sole wear view", "Soles visible, even tread wear."),
    ("label_view", "Brand & size label", "Brand and size label readable."),
    ("damage_closeup", "Damage close-up", "Minor cosmetic marks only."),
]

_GENERIC_STEPS = [
    ("full_product_view", "Full product view", "Full item visible, good overall condition."),
    ("label_view", "Identity / label view", "Brand or identifying detail visible."),
    ("wear_closeup", "Wear close-up", "Most wear-prone area shown; minor wear."),
]


def build_seed_listings() -> list:
    """Return the four demo listing documents (full docs, ready to persist)."""
    return [
        _build(
            listing_id="seed_shoe_nike_001",
            name="Nike Running Shoes",
            category="shoes",
            brand="Nike",
            original_price=3499,
            size="UK 8",
            seller_name="Rohan",
            seller_id="seed_seller_1",
            area="Koramangala",
            route_type="Value ReLife Resale",
            grade="B",
            quality_score=76,
            trust_score=82,
            resale_value=1049,
            condition="Usable",
            wear="Medium",
            damage="Minor stains",
            steps=_SHOE_STEPS,
            hero=_HERO["nike"],
        ),
        _build(
            listing_id="seed_shoe_adidas_001",
            name="Adidas Sneakers",
            category="shoes",
            brand="Adidas",
            original_price=5999,
            size="UK 9",
            seller_name="Priya",
            seller_id="seed_seller_2",
            area="Indiranagar",
            route_type="Premium ReLife Resale",
            grade="A",
            quality_score=91,
            trust_score=94,
            resale_value=1799,
            condition="Like New",
            wear="Low",
            damage="No visible damage",
            steps=_SHOE_STEPS,
            hero=_HERO["adidas"],
        ),
        _build(
            listing_id="seed_lamp_001",
            name="Study Table Lamp",
            category="home",
            brand="Philips",
            original_price=1499,
            size="",
            seller_name="Karthik",
            seller_id="seed_seller_3",
            area="Whitefield",
            route_type="Value ReLife Resale",
            grade="B",
            quality_score=72,
            trust_score=80,
            resale_value=499,
            condition="Usable",
            wear="Low",
            damage="Light scuffs on base",
            steps=_GENERIC_STEPS,
            hero=_HERO["lamp"],
        ),
        _build(
            listing_id="seed_backpack_001",
            name="Backpack",
            category="bags",
            brand="Wildcraft",
            original_price=2499,
            size="30L",
            seller_name="Ananya",
            seller_id="seed_seller_4",
            area="HSR Layout",
            route_type="Value ReLife Resale",
            grade="B",
            quality_score=81,
            trust_score=86,
            resale_value=799,
            condition="Usable",
            wear="Low",
            damage="Minor fabric wear",
            steps=_GENERIC_STEPS,
            hero=_HERO["backpack"],
        ),
    ]
