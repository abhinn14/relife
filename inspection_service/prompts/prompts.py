"""Gemini prompts.

Every prompt explicitly demands raw JSON. The client still parses defensively
(strips ```json fences) and falls back to mock data on any failure.

The checklist is LLM-FIRST: GENERATE_CHECKLIST_PROMPT asks Gemini to build a
product-specific, image-verifiable checklist from receipt/product context. There are
NO hardcoded per-category (shoes/electronics/books/clothing) checklists in the backend.
"""

RECEIPT_PROMPT = """You are analyzing a photo of a retail receipt or order confirmation.

Extract these fields:
- name: product name (string)
- category: a short product category (e.g. "shoes", "electronics", "books", "clothing")
- brand: the brand if visible (e.g. "Nike"), else empty string
- model: the model/variant if visible, else empty string
- original_price: the price paid, as an integer with no currency symbol
- size: size if applicable, e.g. "UK 8" (empty string if not applicable)
- order_date: purchase date as "YYYY-MM-DD"
- receipt_verified: true if this looks like a genuine receipt, otherwise false

Respond with ONLY valid JSON, no markdown, no backticks.
Example:
{"name":"Nike Running Shoes","category":"shoes","brand":"Nike","model":"Revolution 6","original_price":3499,"size":"UK 8","order_date":"2023-11-02","receipt_verified":true}
"""


# LLM-first checklist generation. {product_context} is JSON (receipt/product data).
GENERATE_CHECKLIST_PROMPT = """You are generating a resale inspection checklist for ReLife.

The user will capture exactly one image for each checklist step.
Generate 2 to 6 visual inspection steps for the specific product below.

Product context:
{product_context}

Rules:
- Return ONLY valid JSON.
- Do not include markdown.
- Do not include explanation outside JSON.
- Steps must be image-verifiable.
- Steps must help determine resale/refurbish/recycle/donate suitability.
- Do not include smell, sound, weight, touch, internal electronics tests, charging tests, functionality tests, or anything that cannot be verified from a single image.
- Avoid duplicate views.
- Use clear human instructions.
- Use stable snake_case step_id values.
- Prefer product-specific checks based on the receipt/product context.
- Return 2 to 6 steps.

JSON format:
{{
  "steps": [
    {{
      "step_id": "safe_snake_case_id",
      "title": "Short title",
      "instruction": "Clear instruction for the seller",
      "expected_visual_evidence": "What should be visible in the image"
    }}
  ]
}}
"""


VERIFY_STEP_PROMPT = """You are a STRICT quality checker. A seller captured ONE photo for a guided resale inspection.
You receive that single photo together with this instruction. This is a verification task, NOT image captioning.

This photo must satisfy this checklist step:
- step: "{title}"
- required shot: "{instruction}"
- expected visual evidence: "{evidence}"

Decide two things:
1. Does the photo actually show the required view above (a good photo of the WRONG view must FAIL)?
2. Is it clear enough to judge condition (in focus, well lit, the subject fills the frame)?

Rules:
- Judge ONLY against THIS step.
- If you are unsure, or the image is ambiguous/blurry/empty, set pass=false.

Respond with ONLY a JSON object, no markdown, no backticks, with EXACTLY these keys:
{{"pass": <true|false>, "reason": "<one short sentence describing what you actually see>", "retry_instruction": "<if pass is false, a short instruction telling the seller how to retake this shot; if pass is true, an empty string>"}}
"""


ANALYZE_PRODUCT_PROMPT = """You are an expert second-hand product inspector assessing ONE product for resale.
You are given several proof photos. EACH photo is preceded by a text label naming its step
(e.g. "Photo for step 'sole_wear_view' (Sole wear view):"). Use those labels to attribute every
observation to the correct view.

Assess the overall condition and respond with ONLY valid JSON, no markdown, no backticks, using EXACTLY these fields:
{
  "quality_score": <integer 0-100>,
  "condition": "<New | Like New | Usable | Worn>",
  "sole_wear": "<None | Low | Medium | High>",
  "damage": "<short description, e.g. 'Minor stains' or 'No visible damage'>",
  "usable": <true | false>,
  "repairable": <true | false>,
  "buyer_summary": "<one buyer-facing sentence summarizing condition>",
  "step_summaries": { "<step_id from the labels>": "<short note about that photo>" }
}

Notes:
- "sole_wear" is a general WEAR LEVEL for the product (use None/Low/Medium/High even if the
  product is not footwear).
- "step_summaries" MUST be keyed by the exact step_id values shown in the photo labels.
"""
