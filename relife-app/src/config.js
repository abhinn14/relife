// ============================================================================
// ReLife app config — SINGLE SOURCE OF TRUTH for API mode + base URLs.
// ============================================================================

// REAL MODE for the integrated demo: the app hits the live backend services below.
// Flip to true ONLY as an emergency offline fallback — it runs the entire app
// (auth, inspection, routing, marketplace) on bundled mock data with NO backend.
export const USE_MOCKS = false;

// ---- Backend base URLs ----
// Laptop LAN/tethering IP so the phone (Expo Go) can reach the services.
// If this IP changes (reconnect tethering), re-run `ipconfig`, find the IPv4 whose
// Default Gateway is your phone, and update all three here.
export const AUTH_API_URL = 'http://10.34.177.197:8000'; // Auth Service
export const INSPECTION_API_URL = 'http://10.34.177.197:8001'; // Inspection
export const MARKETPLACE_API_URL = 'http://10.34.177.197:8002'; // Marketplace

// ----------------------------------------------------------------------------
// PHYSICAL PHONE NOTE:
//   "localhost" points at the PHONE, not your laptop. To run on a real device
//   (Expo Go), replace all three URLs above with your laptop's LAN IP, e.g.:
//       export const AUTH_API_URL        = 'http://192.168.1.42:8000';
//       export const INSPECTION_API_URL  = 'http://192.168.1.42:8001';
//       export const MARKETPLACE_API_URL = 'http://192.168.1.42:8002';
//   Find your IP: Windows `ipconfig` (IPv4 Address) / macOS `ipconfig getifaddr en0`.
//   Make sure the laptop firewall allows inbound on 8000/8001/8002 and the phone
//   is on the SAME Wi-Fi. Keep all three switchable right here.
// ----------------------------------------------------------------------------
