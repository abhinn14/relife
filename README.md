# ReLife — Second Life Commerce

An event-driven marketplace for verified second-hand goods. A seller proves an item's
condition with a guided **LiveProof** photo inspection (powered by **Gemini**); the system
generates a **Health Card**, publishes a `HEALTH_CARD_CREATED` event to **RabbitMQ/CloudAMQP**,
and the **Route/Marketplace Service** consumes it, computes the best resale/donate/warehouse
route, and persists a listing to **MongoDB Atlas**. Buyers shop verified items nearby.

## End-to-end flow (real, integrated)

```
Client 1 uploads receipt
  → Gemini extracts product info (name, category, brand, model, price, size, receipt_verified)
  → Gemini generates a dynamic, product-specific inspection checklist (2–6 steps)
  → Client 1 captures one proof image per step
  → Gemini verifies each image against its step (retake on reject)
  → Gemini builds the Health Card from all images
  → Inspection Service publishes HEALTH_CARD_CREATED → RabbitMQ/CloudAMQP
  → Route/Marketplace Service consumes the event → creates listing in MongoDB
  → Client 2 sees the new listing at the TOP of the Buy page
```

The seller's "create listing" is **asynchronous**: `finalize` returns immediately with the
Health Card; the app then **polls** the marketplace for the routed listing.

## Services

| Folder | What | Port |
|---|---|---|
| [auth_service/](auth_service/) | FastAPI phone + OTP → JWT (Twilio optional), MongoDB `users` / `otp_sessions` | :8000 |
| [inspection_service/](inspection_service/) | FastAPI LiveProof: receipt extract, dynamic checklist, step verify, Health Card, publishes events | :8001 |
| [route_marketplace_service/](route_marketplace_service/) | Consumes `HEALTH_CARD_CREATED`, routes/prices, MongoDB `listings` / `orders`, marketplace + buy APIs | :8002 |
| [relife-app/](relife-app/) | Expo React Native app (login + Sell/Buy) | Expo |

All three backend services share ONE MongoDB Atlas db (`relife`) with their own collections,
and ONE RabbitMQ/CloudAMQP broker (exchange `relife.events`, routing key `health_card.created`).

---

## Which env vars must be REAL for the demo

Everything below is already filled in the committed `.env` files. Real mode is controlled by:

| Service | Var | Demo value | Effect |
|---|---|---|---|
| auth | `USE_TWILIO` | `true` | Real SMS OTP. **No mock fallback** — a failure returns a clear 502 and logs the exact Twilio error. |
| auth | `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | (set) | Twilio creds. `TWILIO_PHONE_NUMBER` is the **sender**, not the login number. |
| auth + marketplace | `MONGODB_URI` | (set) | Real Atlas persistence. Empty/unreachable → in-memory fallback (not persisted). |
| inspection | `USE_GEMINI` | `true` | Real Gemini Vision. Any Gemini error falls back to mock per-call (never crashes). |
| inspection | `GEMINI_API_KEY` | (set) | Gemini key. If invalid, calls fall back to mock automatically. |
| inspection | `RABBITMQ_URL` (or `CLOUDAMQP_URL`) | CloudAMQP amqps:// | Publishes events here. |
| marketplace | `CLOUDAMQP_URL` (or `RABBITMQ_URL`) | **same** CloudAMQP | Consumes events from the **same** broker. |
| app | `USE_MOCKS` in [relife-app/src/config.js](relife-app/src/config.js) | `false` | App hits the live services. `true` = offline mock fallback. |

> ⚠️ **Twilio trial accounts can only send to numbers verified in the Twilio console.**
> Verify each demo phone there first, or set `USE_TWILIO=false` (uses mock OTP `123456`).

---

## Run it — exact order

Use **one** Python virtualenv at the repo root for all three services. Start them in this
order so the marketplace queue exists and is bound before any event is published.

```bash
# 0) one-time setup (from the repo root, the folder containing auth_service/)
python -m venv .venv
.venv\Scripts\Activate.ps1            # Windows · source .venv/bin/activate on mac/linux
pip install -r auth_service/requirements.txt
pip install -r inspection_service/requirements.txt
pip install -r route_marketplace_service/requirements.txt

# 1) Auth        :8000
uvicorn auth_service.main:app --reload --port 8000

# 2) Inspection  :8001   (new terminal, venv activated)
uvicorn inspection_service.main:app --reload --port 8001

# 3) Marketplace :8002   (new terminal, venv activated) — starts the RabbitMQ consumer + seeds
uvicorn route_marketplace_service.main:app --reload --port 8002
```

Health checks: `GET http://localhost:8000/health`, `:8001/health`, `:8002/` (shows
`store: atlas` when MongoDB connected, else `memory`).

### Start the app

```bash
cd relife-app
npm install
npx expo start            # press a (Android), i (iOS), or w (web)
```

`USE_MOCKS = false` is already set. **Physical phone:** `localhost` points at the phone, not
your laptop — edit the three URLs in [relife-app/src/config.js](relife-app/src/config.js) to your
laptop's LAN IP (e.g. `http://192.168.1.42:8000/:8001/:8002`), same Wi-Fi, firewall open on
8000/8001/8002. These map to the spec's `AUTH_API_URL` / `INSPECTION_API_URL` / `MARKETPLACE_API_URL`.

---

## Demo recording steps

### Client 1 — Seller
1. Open the app → **phone number** → **Send OTP** (real SMS if `USE_TWILIO=true`).
2. Enter OTP → user auto-created if new → **Home**.
3. **Sell** → pick a category → **Upload receipt** (camera/gallery image, or *Use sample receipt*).
   - PDF upload is **not** supported in the app — use a receipt **image** (documented limitation).
4. Gemini extracts product info (name, category, **brand**, original price, size, receipt_verified) — editable.
5. **Continue** → Gemini generates a **dynamic checklist** → steps shown **one at a time**.
6. Capture/upload one image per step → Gemini verifies each. *Simulate bad photo* shows the **retake** flow.
7. After the last step the app calls `/inspection/finalize` → Gemini builds the **Health Card** →
   the event is published. Watch the loading states, then the **Health Card** screen.
8. **Find my best route** → async polling animation → **RouteResult** (route, match window, pricing, Green Credits).

### Client 2 — Buyer
1. Open the app (log in as a different phone) → **Buy**.
2. The marketplace shows the **4 seeded listings** (never empty), with **Client 1's new listing at the top**.
3. Card shows product name, first proof image (or placeholder), grade, price, ReLife Verified trust badge.
4. Tap a listing → detail page: main image + proof gallery + Health Card + seller area + distance +
   price breakdown (base, delivery, platform fee, buyer total) + Green Credits + route + match window.
5. **Buy now** → order confirmed: Amazon-managed pickup from Client 1, delivery to Client 2,
   seller payout, buyer total, Green Credits.

---

## Seed listings

- On marketplace startup, if the `listings` collection is **empty**, four demo listings are seeded
  (Nike Running Shoes, Adidas Sneakers, Study Table Lamp, Backpack) — see
  [route_marketplace_service/data/seed.py](route_marketplace_service/data/seed.py).
- They are full listing documents (health card, proof assets, route, pricing, green credits, seller
  location, distance, status `listed`) so the buyer grid **and** detail page work before any real listing.
- **No duplicates on restart:** each has a stable `_id`, and seeding only runs when the collection is empty.
- The real Client 1 listing is still created via the RabbitMQ event and sorts **above** the seeds (newest first).

**Reset the seeds** (to re-seed fresh): drop the listings, e.g. in `mongosh`:
```js
use relife
db.listings.deleteMany({})      // or: db.listings.deleteMany({ _id: /^seed_/ })
db.orders.deleteMany({})
```
Then restart the marketplace service. (In in-memory mode, just restart the service.)

---

## Verify the RabbitMQ event created a real listing

After Client 1 finishes the seller flow:

1. **Marketplace logs** show: `listing rl_xxxx -> Value ReLife Resale (status=listed, …)`.
2. **Poll the status API** — returns `processing` then `listed`:
   ```bash
   curl http://localhost:8002/listing/status/rl_xxxxxxxx
   ```
3. **Fetch the full listing** (note `product.name`/`brand` came from Gemini, not hardcoded):
   ```bash
   curl http://localhost:8002/listing/rl_xxxxxxxx
   ```
4. **Confirm it's on the marketplace, newest first:**
   ```bash
   curl "http://localhost:8002/marketplace?lat=12.9352&lng=77.6245"
   ```
5. If RabbitMQ was unreachable, the Inspection Service logs a clear warning and writes the event to
   `inspection_service/events_fallback/<event_id>.json` (so you can see it did NOT publish). You can
   replay any event without a broker via `POST http://localhost:8002/debug/ingest` with the event JSON.

---

## Fallback behavior (safety — never used when real services are configured)

- **Auth:** `USE_TWILIO=false` → mock OTP `123456`. MongoDB unreachable → in-memory users/otp.
- **Inspection:** `USE_GEMINI=false` or any Gemini error → deterministic mock per call. RabbitMQ down → event written to `events_fallback/`.
- **Marketplace:** MongoDB unreachable → in-memory store. Broker down → consumer retries then disables; HTTP API + seeds still serve.
- **App:** `USE_MOCKS=true` → entire app runs on bundled mock data with no backend.

These keep the demo from crashing, but with the committed `.env` values the demo runs on the **real** services.

---

## Contracts

- **Auth** `POST /auth/send-otp` → `{success, message, channel, dev_otp?}` (dev_otp only in mock mode;
  502 with reason if Twilio fails); `POST /auth/verify-otp` → `{success, token, user}`; `GET /auth/me`.
- **Inspection** `POST /receipt/analyze`, `POST /checklist/generate` (dynamic, LLM-first),
  `POST /inspection/verify-step` → `{pass, reason, retry_instruction}`,
  `POST /inspection/finalize` → `{listing_id, health_card, proof_assets, event_published}`.
- **Marketplace** `GET /listing/status/{id}` → 200 `{status:"processing"}` | `{status:"listed", listing}`;
  `GET /marketplace?lat=&lng=` (newest-first); `GET /listing/{id}`; `POST /buy`.

`HEALTH_CARD_CREATED` event shape: `{event_type, event_id, created_at, seller, product, health_card, proof_assets}`
— proof_assets carry `image_url` only (never base64).
