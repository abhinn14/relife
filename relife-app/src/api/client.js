// ============================================================================
// client.js — the ONLY place that talks HTTP. Every function has two paths:
//   USE_MOCKS = true  -> return bundled mockData after a short delay (no backend)
//   USE_MOCKS = false -> fetch the real service URLs from config.js
//
// A Bearer token (from AuthContext) is attached to all inspection/marketplace
// calls and to /auth/me. Every real-API integration point is marked with TODO.
// ============================================================================
import {
  USE_MOCKS,
  AUTH_API_URL,
  INSPECTION_API_URL,
  MARKETPLACE_API_URL,
} from '../config';
import * as mock from './mockData';

// ---- auth token plumbing ---------------------------------------------------
// AuthContext sets this whenever the token changes (login / bootstrap / logout),
// so client functions stay decoupled from React.
let _authToken = null;
export function setAuthToken(token) {
  _authToken = token || null;
}
export function getAuthToken() {
  return _authToken;
}

function authHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (_authToken) h.Authorization = `Bearer ${_authToken}`;
  return h;
}

// ---- low-level helpers -----------------------------------------------------
const MOCK_DELAY_MS = 600;
const REQUEST_TIMEOUT_MS = 15000;

function delay(ms = MOCK_DELAY_MS) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mockResolve(value, ms) {
  await delay(ms);
  // Return a deep-ish copy so screens can't mutate shared mock objects.
  return JSON.parse(JSON.stringify(typeof value === 'function' ? value() : value));
}

// Real fetch with timeout + JSON parsing. Throws Error{status, body} on non-2xx.
async function request(url, { method = 'GET', body, auth = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      headers: auth ? authHeaders() : { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      const message =
        data?.message || data?.detail || `Request failed (${res.status})`;
      const err = new Error(typeof message === 'string' ? message : 'Request failed');
      err.status = res.status;
      err.body = data;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// ===========================================================================
// AUTH  (Person 1 — http://localhost:8000)
// ===========================================================================
export async function sendOtp(phone) {
  if (USE_MOCKS) return mockResolve(mock.MOCK_SEND_OTP);
  // TODO(real): POST {AUTH}/auth/send-otp  {phone}
  return request(`${AUTH_API_URL}/auth/send-otp`, { method: 'POST', body: { phone } });
}

export async function verifyOtp(phone, otp) {
  if (USE_MOCKS) {
    // Mock honours the demo OTP so the wrong-OTP error state is reachable too.
    if (String(otp) !== '123456') {
      const err = new Error('Invalid or expired OTP');
      err.status = 400;
      throw err;
    }
    return mockResolve(mock.MOCK_VERIFY_OTP);
  }
  // TODO(real): POST {AUTH}/auth/verify-otp  {phone, otp} -> {token, user}
  return request(`${AUTH_API_URL}/auth/verify-otp`, {
    method: 'POST',
    body: { phone, otp },
  });
}

export async function getMe() {
  if (USE_MOCKS) return mockResolve(mock.MOCK_USER);
  // TODO(real): GET {AUTH}/auth/me  (Authorization: Bearer <token>)
  return request(`${AUTH_API_URL}/auth/me`, { auth: true });
}

// Set the display name for a first-time user (after OTP, before Home).
export async function updateProfile(name) {
  if (USE_MOCKS) return mockResolve({ ...mock.MOCK_USER, name });
  return request(`${AUTH_API_URL}/auth/profile`, {
    method: 'PUT',
    body: { name },
    auth: true,
  });
}

// ===========================================================================
// INSPECTION  (Person 2 — http://localhost:8001)
// ===========================================================================
export async function getChecklist(category = 'shoes') {
  if (USE_MOCKS) return mockResolve(mock.MOCK_CHECKLIST);
  // Legacy generic fallback endpoint. New code uses generateChecklist() below.
  return request(`${INSPECTION_API_URL}/checklist/${category}`, { auth: true });
}

// LLM-first dynamic checklist: Gemini builds a product-specific, image-verifiable
// checklist from the receipt/product context; the backend validates + normalizes it.
export async function generateChecklist(category = 'general', receipt_data = {}) {
  if (USE_MOCKS) return mockResolve(mock.MOCK_CHECKLIST);
  return request(`${INSPECTION_API_URL}/checklist/generate`, {
    method: 'POST',
    body: { category, receipt_data },
    auth: true,
  });
}

export async function analyzeReceipt(body = {}) {
  if (USE_MOCKS) return mockResolve(mock.MOCK_RECEIPT);
  // TODO(real): POST {INSPECTION}/receipt/analyze  {image_base64}
  return request(`${INSPECTION_API_URL}/receipt/analyze`, {
    method: 'POST',
    body,
    auth: true,
  });
}

export async function verifyStep({ step_id, image_base64, step }) {
  if (USE_MOCKS) {
    // The inspection service uses step_id "__force_fail__" to demo the retake flow.
    if (step_id === '__force_fail__') return mockResolve(mock.MOCK_VERIFY_FAIL);
    return mockResolve(mock.MOCK_VERIFY_PASS);
  }
  // Send the prompt context (the dynamic step object) WITH the image so Gemini judges
  // this photo against the actual generated step. -> {pass, reason, retry_instruction}
  return request(`${INSPECTION_API_URL}/inspection/verify-step`, {
    method: 'POST',
    body: { step_id, image_base64, step: step || undefined },
    auth: true,
  });
}

export async function finalizeInspection({ product, seller, images, checklist_steps }) {
  if (USE_MOCKS) {
    _resetStatusPoll(mock.buildFinalize(product).listing_id);
    return mockResolve(() => mock.buildFinalize(product));
  }
  // POST {INSPECTION}/inspection/finalize
  //   { product:{name,category,brand,model,original_price,size,receipt_verified},
  //     seller:{seller_id,name,phone,location}, images:[{step_id,image_base64}],
  //     checklist_steps:[{step_id,title,instruction,expected_visual_evidence}] }
  //   -> {listing_id, health_card, proof_assets, event_published}
  return request(`${INSPECTION_API_URL}/inspection/finalize`, {
    method: 'POST',
    body: { product, seller, images, checklist_steps: checklist_steps || [] },
    auth: true,
  });
}

// ===========================================================================
// MARKETPLACE  (Person 3 — http://localhost:8002)
// ===========================================================================

// Mock async-route simulation: a listing returns "processing" for the first couple
// of polls, then "listed". Counts reset when a new listing is finalized.
const _statusPollCounts = {};
function _resetStatusPoll(listingId) {
  _statusPollCounts[listingId] = 0;
}

export async function getListingStatus(listingId) {
  if (USE_MOCKS) {
    const n = (_statusPollCounts[listingId] || 0) + 1;
    _statusPollCounts[listingId] = n;
    if (n < 3) {
      return mockResolve({ listing_id: listingId, status: 'processing' }, 500);
    }
    _statusPollCounts[listingId] = 0; // reset so a repeat demo re-processes
    return mockResolve(
      () => ({ listing_id: listingId, status: 'listed', listing: mock.getMockListing(listingId) }),
      500
    );
  }

  // TODO(real): GET {MARKETPLACE}/listing/status/{listing_id}
  // POLL CONTRACT: a not-yet-ready listing returns HTTP 200 {"status":"processing"},
  // NOT a 404. Treat only network / 5xx as real errors; 200+processing => keep polling.
  const url = `${MARKETPLACE_API_URL}/listing/status/${listingId}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: authHeaders() });
    if (res.status >= 500) {
      const err = new Error(`Marketplace ${res.status}`);
      err.status = res.status;
      throw err;
    }
    // Be lenient: if the service 404s before the listing exists, treat as processing.
    if (res.status === 404) return { listing_id: listingId, status: 'processing' };
    return await res.json(); // {status:'processing'} | {status:'listed', listing:{...}}
  } finally {
    clearTimeout(timer);
  }
}

export async function getMarketplace(lat, lng) {
  if (USE_MOCKS) return mockResolve(() => mock.buildMarketplace());
  // TODO(real): GET {MARKETPLACE}/marketplace?lat=&lng=
  return request(`${MARKETPLACE_API_URL}/marketplace?lat=${lat}&lng=${lng}`, {
    auth: true,
  });
}

export async function getListing(listingId) {
  if (USE_MOCKS) return mockResolve(() => mock.getMockListing(listingId));
  // TODO(real): GET {MARKETPLACE}/listing/{listing_id}
  return request(`${MARKETPLACE_API_URL}/listing/${listingId}`, { auth: true });
}

export async function buyListing({ listing_id, buyer_id }) {
  if (USE_MOCKS) return mockResolve(() => mock.buildBuy(listing_id, buyer_id));
  // TODO(real): POST {MARKETPLACE}/buy  {listing_id, buyer_id}
  return request(`${MARKETPLACE_API_URL}/buy`, {
    method: 'POST',
    body: { listing_id, buyer_id },
    auth: true,
  });
}
