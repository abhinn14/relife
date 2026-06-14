# ReLife — Inspection Service

The Inspection Service powers ReLife's **LiveProof** flow for second-hand goods. It is
**LLM-first**: instead of hardcoding a checklist per product category, **Gemini generates a
product-specific, image-verifiable checklist** from the receipt/product context. The seller
captures one photo per generated step, Gemini verifies each photo against its step, analyzes
overall condition, generates a **Health Card**, stores the proof images, and **publishes a
`HEALTH_CARD_CREATED` event** to RabbitMQ.

> **LLM-first checklists.** ReLife does not require manually coded inspection rules for every
> product category. Gemini generates a product-specific visual checklist from receipt/product
> context. The backend only validates schema, step count, duplicate IDs, and
> image-verifiability. There are **no** predefined shoe/electronics/book/clothing checklists.

Route / pricing / credits are **not** computed here — Person 3 computes those by
**consuming** the event. This service only *produces* it.

### Flow

```text
Receipt upload / product info
↓ Gemini extracts product details
↓ Gemini generates 2–6 image-verifiable inspection steps
↓ Backend validates and normalizes the Gemini checklist
↓ User captures one image per generated step
↓ Gemini verifies each image against that generated step
↓ Final all-images Gemini analysis creates the Health Card
↓ RabbitMQ event / fallback file
```

> **Works with zero setup.** With `USE_GEMINI=false` and **no RabbitMQ running**, the whole
> service runs in MOCK MODE: Gemini calls return canned data, and events that can't be
> published are dumped to `inspection_service/events_fallback/`.

---

## What this service owns

- `POST /checklist/generate` — **main endpoint.** Gemini generates a product-specific,
  image-verifiable checklist from receipt/product context; backend validates + normalizes it
- `GET /checklist/{category}` — **legacy/simple mode.** Returns the generic fallback checklist
  (no per-category rules)
- `POST /receipt/analyze` — extract product fields from a receipt photo
- `POST /inspection/verify-step` — verify a single proof photo against its (dynamic) step
- `POST /inspection/finalize` — store images → analyze → build Health Card → publish event
- Static hosting of proof images at `/static/proofs/...`
- Producing `HEALTH_CARD_CREATED` to RabbitMQ (with file fallback)

### Checklist validation rules

Gemini output is **validated and normalized** (the backend never invents category rules):

- 2–6 steps (more than 6 valid steps → keep the best first 6)
- every step has `step_id`, `title`, `instruction`, `expected_visual_evidence`
- `step_id` is forced to safe `snake_case`; duplicate ids removed
- vague / non-image-verifiable steps removed (no smell / touch / weight / sound / internal /
  charging / functionality tests — visual checks only)
- fewer than 2 valid steps or invalid JSON → **generic** (not category-specific) fallback

## What it does NOT do

No route/pricing/credits/marketplace logic, no event consumer, no database, no auth, no S3,
no Docker for this service. (Only RabbitMQ is dockerized.) **No base64 ever goes into events.**

---

## Layout

```
ReLife/                         <-- run uvicorn from HERE (the parent folder)
└── inspection_service/
    ├── README.md               <-- you are here
    ├── requirements.txt
    ├── .env.example            (copy to .env)
    ├── main.py                 FastAPI app (:8001), CORS, StaticFiles, routers
    ├── config.py               env vars (loads inspection_service/.env)
    ├── schemas/inspection.py   Pydantic v2 request models
    ├── routers/                checklist.py, receipt.py, inspection.py
    ├── services/
    │   ├── gemini_client.py     generate_checklist + verify_step + analyze_product + analyze_receipt (mock fallback)
    │   ├── checklist_service.py LLM-first checklist: validate/normalize + generic fallback
    │   ├── healthcard_service.py grade / trust / health card builder
    │   ├── image_store.py       base64 -> static file -> URL
    │   ├── event_publisher.py   pika producer + /events_fallback fallback
    │   └── mock_data.py         canned receipt / verify / analysis
    ├── prompts/prompts.py       Gemini prompts (strict "JSON only")
    ├── static/proofs/           saved proof images, served at /static/proofs/...
    └── events_fallback/         event JSON dumped here when RabbitMQ is unreachable
```

> **Important:** even though the files live inside `inspection_service/`, you launch the
> server from the **parent** folder (`ReLife/`) so the package imports resolve.

---

## How to run

From the **`ReLife/`** folder (the one that *contains* `inspection_service/`):

```bash
# 1. (optional) virtualenv
python -m venv .venv
.venv\Scripts\Activate.ps1          # Windows PowerShell
# source .venv/bin/activate         # macOS / Linux

# 2. install deps
pip install -r inspection_service/requirements.txt

# 3. create the .env (defaults already give mock mode)
copy inspection_service\.env.example inspection_service\.env     # Windows
# cp inspection_service/.env.example inspection_service/.env     # macOS / Linux

# 4. run (note: package path inspection_service.main:app)
uvicorn inspection_service.main:app --reload --port 8001
```

Open interactive docs at <http://localhost:8001/docs>.

### .env

```
GEMINI_API_KEY=
USE_GEMINI=false

# Option A: CloudAMQP / hosted RabbitMQ (takes priority if set)
RABBITMQ_URL=

# Option B: local Docker RabbitMQ (used when RABBITMQ_URL is empty)
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=relife
RABBITMQ_PASS=relife123

RABBITMQ_EXCHANGE=relife.events
RABBITMQ_ROUTING_KEY=health_card.created
PUBLIC_BASE_URL=http://localhost:8001
```

- **Mock mode (default):** leave `USE_GEMINI=false`. No key needed, RabbitMQ optional.
- **Real Gemini:** set `GEMINI_API_KEY=...` and `USE_GEMINI=true`. Any Gemini error still
  falls back to mock — the service never 500s on a model error.

### (Optional) RabbitMQ via Docker

```bash
docker run -d --name relife-rabbit \
  -p 5672:5672 -p 15672:15672 \
  -e RABBITMQ_DEFAULT_USER=relife \
  -e RABBITMQ_DEFAULT_PASS=relife123 \
  rabbitmq:3-management
```

Management UI: <http://localhost:15672> (login `relife` / `relife123`).

### CloudAMQP (shared broker for the whole team)

For CloudAMQP Little Lemur, paste the AMQP URL into `RABBITMQ_URL`.
Example:

```
RABBITMQ_URL=amqps://username:password@host/vhost
```

- If `RABBITMQ_URL` is set, the service uses it (via `pika.URLParameters`). CloudAMQP uses
  `amqps://` (TLS) — that's handled automatically; don't change it to `amqp://`.
- If `RABBITMQ_URL` is empty, the service uses the local `RABBITMQ_HOST/PORT/USER/PASS`.
- Either way the exchange (`relife.events`, topic, durable), routing key
  (`health_card.created`), and persistent delivery are identical — so Person 3's consumer
  works the same against local or CloudAMQP.
- If the broker is unreachable, the event still falls back to
  `inspection_service/events_fallback/{event_id}.json` and the request returns 200.

---

## API & curl examples

### 1. Checklist (LLM-first)

**Main endpoint** — Gemini generates the checklist from product/receipt context:

```bash
curl -X POST http://localhost:8001/checklist/generate \
  -H "Content-Type: application/json" \
  -d "{\"category\":\"shoes\",\"receipt_data\":{\"name\":\"Nike Running Shoes\",\"brand\":\"Nike\",\"original_price\":3499,\"size\":\"UK 8\",\"receipt_verified\":true}}"
```

```json
{
  "category": "shoes",
  "source": "gemini",
  "steps": [
    {"step_id":"sole_wear_view","title":"Sole wear view",
     "instruction":"Capture the soles of both shoes clearly.",
     "expected_visual_evidence":"Both soles are visible with tread wear and damage visible."}
  ]
}
```

With `USE_GEMINI=false` (or any Gemini failure / invalid JSON / <2 valid steps), the response
is the **generic** fallback with `"source": "mock_fallback"` (steps `full_product_view`,
`label_or_identity_view`, `damage_closeup`). The fallback is the same for any category — it is
**not** rule-based per product type.

**Legacy/simple mode** — returns the generic fallback (`"source":"generic_fallback"`), kept
for backward compatibility:

```bash
curl http://localhost:8001/checklist/shoes
```

### 2. Analyze receipt

```bash
curl -X POST http://localhost:8001/receipt/analyze \
  -H "Content-Type: application/json" \
  -d "{\"image_base64\": null}"
```

```json
{"name":"Nike Running Shoes","category":"shoes","original_price":3499,
 "size":"UK 8","order_date":"2023-11-02","receipt_verified":true}
```

### 3. Verify a step

Pass the **generated step object** so verification judges against the dynamic step (no backend
predefined checklist lookup). `step` is optional — if omitted, readable text is derived from
`step_id`.

```bash
curl -X POST http://localhost:8001/inspection/verify-step \
  -H "Content-Type: application/json" \
  -d "{\"step_id\":\"sole_wear_view\",\"step\":{\"step_id\":\"sole_wear_view\",\"title\":\"Sole wear view\",\"instruction\":\"Capture the soles of both shoes clearly.\",\"expected_visual_evidence\":\"Both soles are visible with tread wear and damage visible.\"},\"image_base64\":null}"
# -> {"pass": true, "reason": "Correct view and the image is clear.", "retry_instruction": ""}
```

Force the **retake** flow for a frontend demo with the special step id:

```bash
curl -X POST http://localhost:8001/inspection/verify-step \
  -H "Content-Type: application/json" \
  -d "{\"step_id\":\"__force_fail__\"}"
# -> {"pass": false, "reason": "This looks like a side view, not soles. Please retake."}
```

### 4. Finalize

`image_base64` may be `null` for a pure-mock demo — image URLs come back as `mock://...`.
With real base64, files are written under `static/proofs/{listing_id}/` and served URLs are
returned. Pass `checklist_steps` (the dynamic checklist that was used) so the response's
`proof_assets` preserve each step's dynamic `step_id` + `title`. If omitted, generic step
metadata is derived per `step_id`.

```bash
curl -X POST http://localhost:8001/inspection/finalize \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"name\":\"Nike Running Shoes\",\"original_price\":3499,\"size\":\"UK 8\",\"receipt_verified\":true,\"category\":\"shoes\"},\"seller\":{\"seller_id\":\"client_1\",\"name\":\"Client 1\",\"location\":{\"area\":\"Koramangala\",\"city\":\"Bengaluru\",\"lat\":12.9352,\"lng\":77.6245}},\"checklist_steps\":[{\"step_id\":\"sole_wear_view\",\"title\":\"Sole wear view\",\"instruction\":\"Capture the soles of both shoes clearly.\",\"expected_visual_evidence\":\"Both soles are visible with tread wear and damage visible.\"}],\"images\":[{\"step_id\":\"sole_wear_view\",\"image_base64\":null}]}"
```

Response (route/pricing/credits intentionally absent — Person 3 adds those later):

```json
{
  "listing_id": "rl_ab12cd34",
  "health_card": {
    "quality_score": 76, "grade": "B", "condition": "Usable", "sole_wear": "Medium",
    "damage": "Minor stains", "trust_score": 82, "inspection_proof": "1/1 verified",
    "resale_readiness": "medium", "usable": true, "repairable": true,
    "buyer_summary": "Verified through ReLife LiveProof. Medium wear, minor stains, size UK 8."
  },
  "proof_assets": [ { "step_id": "front_top_view", "title": "...", "image_url": "...", "verified": true, "verification_summary": "..." }, ... ],
  "event_published": { "published": true, "transport": "rabbitmq", "event_id": "evt_..." }
}
```

---

## The event contract (`HEALTH_CARD_CREATED`)

Published to exchange **`relife.events`** (topic, durable) with routing key
**`health_card.created`**, persistent delivery. This is the exact contract Person 3 consumes:

```json
{
  "event_type": "HEALTH_CARD_CREATED",
  "event_id": "evt_<uuid>",
  "created_at": "<iso8601 Z>",
  "seller": { "seller_id": "client_1", "name": "Client 1",
              "location": {"area":"Koramangala","city":"Bengaluru","lat":12.9352,"lng":77.6245} },
  "product": { "listing_id":"rl_ab12cd34","name":"Nike Running Shoes","category":"shoes",
               "original_price":3499,"size":"UK 8","receipt_verified":true },
  "health_card": { "quality_score":76,"grade":"B","condition":"Usable","sole_wear":"Medium",
    "damage":"Minor stains","trust_score":82,"inspection_proof":"1/1 verified",
    "resale_readiness":"medium","usable":true,"repairable":true,"buyer_summary":"..." },
  "proof_assets": [ { "step_id":"sole_wear_view","title":"Sole wear view","image_url":"...","verified":true,"verification_summary":"..." } ]
}
```

**Image URLs only — never base64 — appear in the event.**

### Verifying a published event in the RabbitMQ Management UI

1. Start RabbitMQ (see Docker command above) and open <http://localhost:15672>
   (`relife` / `relife123`).
2. Call `POST /inspection/finalize` once. The first call auto-declares the `relife.events`
   exchange.
3. In the UI go to **Exchanges → relife.events**. To actually *see* a message body, bind a
   queue first:
   - **Queues → Add a new queue** → name `relife.health_cards` → *Add queue*.
   - Open the queue → **Bindings** → *From exchange* `relife.events`, *Routing key*
     `health_card.created` → *Bind*.
4. Call `POST /inspection/finalize` again. On the queue page use **Get messages** to read
   the published `HEALTH_CARD_CREATED` JSON. (Messages published *before* the binding existed
   aren't routed to the queue — bind first, then finalize.)

### When RabbitMQ is down

The request still succeeds and returns the Health Card. The event JSON is written to
`inspection_service/events_fallback/{event_id}.json` and a warning is logged. The demo never
fails because the broker is down.

---

## Production note

In the prototype, RabbitMQ runs locally through Docker. In production, this maps naturally to
Amazon SQS/SNS/EventBridge for scalable async routing. Proof images, stored locally here,
would become S3 / object-storage URLs.
