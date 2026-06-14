# ReLife — Expo App

The ReLife mobile client (Expo / React Native). Phone+OTP login → **Sell** (LiveProof
inspection → Health Card → async route polling) and **Buy** (verified marketplace →
product detail with proof gallery → purchase confirmation).

> **Runs with ZERO backend.** With `USE_MOCKS = true` (default in
> [src/config.js](src/config.js)) the entire app — including auth — runs on bundled mock
> data that matches every service contract. Flip one flag to hit the real services.

---

## Run it

```bash
cd relife-app
npm install
npx expo start -c        # -c clears Metro cache (use it after any SDK/dep change)
```

> **Expo SDK 54** (React Native 0.81, React 19) — matches the current Expo Go. SDK 54
> recommends **Node ≥ 20.19.4** (20.14 will bundle but warns; install Node 20 LTS or 22 LTS
> to be safe).

Then:
- **Phone (recommended):** install **Expo Go**, scan the QR. ⚠️ See *Physical phone* below —
  you must switch the base URLs off `localhost`.
- **Android emulator / iOS simulator:** press `a` / `i` in the Expo CLI.

Demo login: any phone with country code (prefilled `+919876543210`), OTP **123456**
(auto-filled in mock mode).

---

## The one switch: mock vs real

Everything is driven by [src/config.js](src/config.js):

```js
export const USE_MOCKS = true;            // <-- flip to false for real APIs
export const AUTH_API_URL        = 'http://localhost:8000';
export const INSPECTION_API_URL  = 'http://localhost:8001';
export const MARKETPLACE_API_URL = 'http://localhost:8002';
```

- `USE_MOCKS = true` → every API call returns bundled data from
  [src/api/mockData.js](src/api/mockData.js) after a short delay. No backend needed.
- `USE_MOCKS = false` → real `fetch` to the three services. The Bearer token from
  `AuthContext` is attached to all inspection/marketplace calls and to `/auth/me`.

Every real-API call site is marked with a `TODO(real):` comment in
[src/api/client.js](src/api/client.js) so the integration points are easy to find.

### Physical phone (LAN IP)

`localhost` on a real phone means the *phone*, not your laptop. Edit
[src/config.js](src/config.js) and replace all three URLs with your laptop's LAN IP:

```js
export const AUTH_API_URL        = 'http://192.168.1.42:8000';
export const INSPECTION_API_URL  = 'http://192.168.1.42:8001';
export const MARKETPLACE_API_URL = 'http://192.168.1.42:8002';
```

Find the IP: Windows `ipconfig` (IPv4 Address) · macOS `ipconfig getifaddr en0`. The phone
must be on the **same Wi-Fi**, and the laptop firewall must allow inbound on 8000/8001/8002.

---

## Structure

```
relife-app/
├── App.js                       AuthProvider + AppNavigator
├── index.js                     registerRootComponent
├── app.json / babel.config.js   Expo config
└── src/
    ├── config.js                USE_MOCKS + base URLs (single source of truth)
    ├── api/
    │   ├── client.js            all HTTP; USE_MOCKS branch; Bearer; poll contract
    │   └── mockData.js          canned data matching every contract shape
    ├── context/AuthContext.js   token+user, AsyncStorage, login/logout
    ├── navigation/AppNavigator.js  Splash | Auth stack | App stack (by token)
    ├── components/              PrimaryButton, OtpInput, HealthCardView, ProofGallery,
    │                            PriceBreakdownView, Trust/MatchWindow/GreenCredits badges,
    │                            LoadingOverlay, ErrorBanner, SimulatedDataTag, …
    ├── screens/                 Splash, PhoneLogin, Otp, Home, Sell* + Buy* flows
    ├── utils/media.js           expo-image-picker capture / pick helpers
    └── theme/                   colors.js, spacing.js
```

## Flows

```
Splash ─(token?)─► Home ─┬─ Sell ► SellCategory ► ReceiptUpload ► LiveProof ► HealthCard
        │                │                                          ► FindingRoute ► RouteResult
        └─► PhoneLogin ► Otp ► Home
                         └─ Buy ► BuyMarketplace ► ProductDetail ► PurchaseConfirm
```

### Async route polling (Person 3's contract)

From the Health Card, **Find my best route** opens `FindingRoute`, which polls
`GET /listing/status/{id}` every 1s for up to 10s:

- `{ "status": "processing" }` (**HTTP 200**) → keep polling.
- `{ "status": "listed", "listing": {…} }` → go to `RouteResult`.
- A not-ready listing returns **200 + processing, not 404** — only network/5xx are treated
  as errors. The animation stays up ≥2s even if the result is instant (demo polish).

---

## Demo states to show

- **Login:** invalid-OTP error banner (type anything but `123456` in real/mock).
- **LiveProof:** step-by-step capture, *Use sample photo (demo)* to blitz through, and
  *Simulate bad photo* to trigger the **retake** flow (`{pass:false}` → reason + retake).
- **FindingRoute:** the processing animation, then the route result.
- **Buy:** loading, the proof gallery (tap any tile for its verification summary), and the
  `+credits 🌱` pop-in on purchase.
- A small **Simulated data** tag shows in the corner whenever `USE_MOCKS` is true.

## Notes / what's intentionally simple

- Camera + gallery use `expo-image-picker` (works in Expo Go; `base64` sent to inspection).
- `image_url` values may be `mock://…` (mock mode) → rendered as a styled placeholder; real
  `http(s)://…` URLs render as images. See [src/components/ProofImage.js](src/components/ProofImage.js).
- No Redux (Context only), no maps SDK (a distance number + placeholders), shoes only.
