# ReLife — Auth Service

Phone + OTP sign-in for ReLife. FastAPI on **:8000**. Issues a JWT the Expo app and the
other services use to identify the seller/buyer.

> **Works with zero setup.** With `USE_TWILIO=false` (default) the OTP is the fixed mock
> `123456`, and if MongoDB Atlas is unreachable the service falls back to an in-memory
> store. So the demo runs even with no Twilio account and a flaky network.

> **Folder note:** the spec called this `auth-service`, but Python module paths can't
> contain a hyphen, so the package is `auth_service` (underscore) — exactly like the
> sibling `inspection_service`. Run it the same way, from the `ReLife/` parent folder.

---

## What this service owns

- `POST /auth/send-otp` — generate + (optionally) send an OTP for a phone
- `POST /auth/verify-otp` — verify the OTP, create/return the user, mint a JWT
- `GET  /auth/me` — decode the Bearer JWT and return the current user
- MongoDB Atlas collections `users` and `otp_sessions` (same `relife` db as Person 3)

## What it does NOT do (by design — don't overengineer auth)

No passwords, no refresh tokens, no roles/KYC, no payment. Twilio is optional. The other
services trust the frontend's user payload for the MVP (no JWT enforcement inside them).

---

## Layout

```
ReLife/                         <-- run uvicorn from HERE (the parent folder)
└── auth_service/
    ├── README.md               <-- you are here
    ├── requirements.txt
    ├── .env.example            (copy to .env)
    ├── main.py                 FastAPI app (:8000), CORS, startup Atlas ping + indexes
    ├── config.py               env vars (loads auth_service/.env)
    ├── db.py                   pymongo client + in-memory fallback (same signatures)
    ├── schemas/auth.py         Pydantic v2 request models
    ├── routers/auth.py         send-otp / verify-otp / me
    └── services/
        ├── otp_service.py      generate / send / verify OTP (Twilio optional)
        ├── jwt_service.py      create_token / decode_token (PyJWT HS256)
        └── user_service.py     get_or_create_user
```

---

## How to run

From the **`ReLife/`** folder (the one that *contains* `auth_service/`):

```powershell
# 1. (optional) virtualenv
python -m venv .venv
.venv\Scripts\Activate.ps1          # Windows PowerShell
# source .venv/bin/activate         # macOS / Linux

# 2. install deps
pip install -r auth_service/requirements.txt

# 3. create the .env (defaults already give mock-OTP mode)
copy auth_service\.env.example auth_service\.env     # Windows
# cp auth_service/.env.example auth_service/.env     # macOS / Linux

# 4. run (note: package path auth_service.main:app)
uvicorn auth_service.main:app --reload --port 8000
```

Interactive docs: <http://localhost:8000/docs>. Health check: <http://localhost:8000/health>
(shows `mongo_connected` true/false and `use_twilio`).

### .env

```
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGO_DB=relife
JWT_SECRET=relife_dev_secret
JWT_EXPIRES_MINUTES=10080
USE_TWILIO=false
MOCK_OTP=123456
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
```

### MongoDB Atlas setup

1. Create a free cluster at <https://cloud.mongodb.com>. Use the **same cluster/db (`relife`)
   as Person 3** — this service just adds its own `users` and `otp_sessions` collections.
2. **Database Access** → add a user/password. **Network Access** → allow your IP (or
   `0.0.0.0/0` for the hackathon).
3. **Connect → Drivers** → copy the SRV string into `MONGODB_URI`. Leave the `/?...` query
   as-is.
4. Start the service and watch the log line:
   - `✅ Connected to MongoDB Atlas (db=relife).` → persisting to Atlas.
   - `⚠️ MongoDB Atlas unreachable ... Falling back to IN-MEMORY store.` → demo still works,
     but verify in the Atlas **Collections** UI requires a real connection.

After a successful `verify-otp`, open the Atlas **Collections** UI and you'll see the new
docs in `relife.users` and `relife.otp_sessions`.

### (Optional) Enable Twilio

Set `USE_TWILIO=true` and fill all three `TWILIO_*` vars. Real SMS is sent; the response
**omits** `dev_otp`. If the Twilio call fails for any reason, the service silently falls back
to the mock OTP so the demo never breaks.

---

## API & curl examples (mock mode)

### 1. Send OTP

```bash
curl -X POST http://localhost:8000/auth/send-otp \
  -H "Content-Type: application/json" \
  -d "{\"phone\":\"+919876543210\"}"
# -> {"success":true,"message":"OTP sent","dev_otp":"123456"}
```

`dev_otp` is present only when `USE_TWILIO=false` (so the demo can show the code). It is
omitted in real Twilio mode.

### 2. Verify OTP

```bash
curl -X POST http://localhost:8000/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d "{\"phone\":\"+919876543210\",\"otp\":\"123456\"}"
```

```json
{
  "success": true,
  "token": "<jwt>",
  "user": {
    "user_id": "user_ab12cd34",
    "phone": "+919876543210",
    "name": "Client 1",
    "location": {"area":"Koramangala","city":"Bengaluru","lat":12.9352,"lng":77.6245}
  }
}
```

Wrong/expired code → HTTP **400** `{"success":false,"message":"Invalid or expired OTP"}`.

### 3. Me

```bash
curl http://localhost:8000/auth/me -H "Authorization: Bearer <jwt>"
# -> {"user_id":"...","phone":"...","name":"...","location":{...}}
```

Missing/invalid/expired token → HTTP **401**.

---

## Data model

```
users        -> { _id: "user_<short uuid>", phone, name, location{area,city,lat,lng}, created_at }
otp_sessions -> { _id: "otp_<short uuid>", phone, otp, created_at, expires_at(now+5m), verified:false }
```

OTP is stored as a plain string with a 5-minute expiry. **Production note:** hash the OTP.

---

## Production note

In the prototype, OTP auth runs in mock mode for a stable demo, and Twilio can be enabled via
env vars. In production, OTP would use Twilio / Amazon SNS, the JWT would be verified through
an API Gateway / Auth Service, and all services would validate user identity before accepting
seller/buyer actions.
