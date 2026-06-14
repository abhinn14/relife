# Sample `HEALTH_CARD_CREATED` events (for Person 3 — Route/Marketplace Service)

These are the **exact event payloads** the Inspection Service publishes to RabbitMQ
(exchange `relife.events`, routing key `health_card.created`). Use them to build/test the
consumer **without running RabbitMQ or the Inspection Service**.

| File | Scenario | Key fields for routing |
|------|----------|------------------------|
| `health_card_created.sample.json` | Good item, receipt verified | `grade:"B"`, `usable:true`, `repairable:true`, `resale_readiness:"medium"`, `trust_score:82` |
| `health_card_created.grade_d.sample.json` | Worn item, no receipt | `grade:"D"`, `usable:false`, `repairable:true`, `resale_readiness:"low"`, `trust_score:28` |

## Contract notes

- `event_type` is always `"HEALTH_CARD_CREATED"`.
- `product.listing_id` is the join key for everything downstream.
- `health_card.usable` / `health_card.repairable` are booleans meant to drive your routing
  (e.g. resale vs. repair-then-resale vs. recycle).
- `proof_assets[].image_url` are plain URLs. **There is never base64 in the event** — images
  are served separately at `/static/proofs/...` by the Inspection Service.
- `created_at` is ISO-8601 UTC (`...Z`).

## Quick load examples

**Python**
```python
import json
event = json.load(open("samples/health_card_created.sample.json", encoding="utf-8"))
listing_id = event["product"]["listing_id"]
hc = event["health_card"]
# route on hc["usable"], hc["repairable"], hc["grade"], hc["resale_readiness"] ...
```

**Simulate a RabbitMQ delivery** (so your consumer callback can be tested as-is):
```python
import json
body = open("samples/health_card_created.sample.json", "rb").read()  # this is exactly the message body
your_consumer_callback(channel=None, method=None, properties=None, body=body)
```

When you're ready for the real broker, the live message body is byte-for-byte identical to
these files (`json.dumps(event)`), published with `delivery_mode=2` (persistent).
