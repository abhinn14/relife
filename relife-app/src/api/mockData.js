// ============================================================================
// mockData.js — canned responses matching the EXACT contract shapes of all three
// services, so the whole app runs end-to-end with USE_MOCKS = true and no backend.
// Shapes mirror Person 1 (auth), Person 2 (inspection), Person 3 (marketplace).
// ============================================================================

export const DEFAULT_LOCATION = {
  area: 'Koramangala',
  city: 'Bengaluru',
  lat: 12.9352,
  lng: 77.6245,
};

export const MOCK_USER = {
  user_id: 'user_001',
  phone: '+919876543210',
  name: 'Client 1',
  location: DEFAULT_LOCATION,
};

// ---- AUTH ------------------------------------------------------------------
export const MOCK_SEND_OTP = {
  success: true,
  message: 'OTP sent',
  dev_otp: '123456',
};

export const MOCK_VERIFY_OTP = {
  success: true,
  token: 'mock.jwt.token',
  user: MOCK_USER,
};

// ---- INSPECTION: checklist (7 shoe steps — hard contract) ------------------
export const MOCK_CHECKLIST = {
  category: 'shoes',
  steps: [
    {
      step_id: 'front_top_view',
      title: 'Front/top view of both shoes',
      instruction: 'Place both shoes side by side and photograph them from the front/top.',
      hint: 'Keep both shoes fully in frame, toes pointing toward you.',
    },
    {
      step_id: 'back_heel_view',
      title: 'Back/heel view',
      instruction: 'Turn both shoes around and photograph the back/heel.',
      hint: 'Show both heels clearly so wear is visible.',
    },
    {
      step_id: 'outer_side_view',
      title: 'Outer side view',
      instruction: 'Photograph the outer side of the shoes.',
      hint: 'Capture the full outer profile of both shoes.',
    },
    {
      step_id: 'inner_side_view',
      title: 'Inner side view',
      instruction: 'Photograph the inner side of the shoes.',
      hint: 'Capture the inner profile and any logos or scuffs.',
    },
    {
      step_id: 'sole_view',
      title: 'Both sole view',
      instruction: 'Flip both shoes over and photograph the soles.',
      hint: 'Both soles flat and fully visible so tread wear is clear.',
    },
    {
      step_id: 'size_label',
      title: 'Size label',
      instruction: 'Take a close-up of the size label inside the shoe.',
      hint: 'Make sure the size text is sharp and readable.',
    },
    {
      step_id: 'damage_closeup',
      title: 'Damage/stain close-up',
      instruction: 'Take a close-up of any damage, stains, or heavy wear.',
      hint: 'Get close so details are sharp; if no damage, show the most worn area.',
    },
  ],
};

// ---- INSPECTION: receipt analyze ------------------------------------------
export const MOCK_RECEIPT = {
  name: 'Nike Running Shoes',
  category: 'shoes',
  original_price: 3499,
  size: 'UK 8',
  order_date: '2023-11-02',
  receipt_verified: true,
};

// ---- INSPECTION: verify-step ----------------------------------------------
export const MOCK_VERIFY_PASS = {
  pass: true,
  reason: 'Correct view and the image is clear.',
  retry_instruction: '',
};

export const MOCK_VERIFY_FAIL = {
  pass: false,
  reason: 'This looks like a side view, not soles. Please retake.',
  retry_instruction: 'Flip both shoes over and photograph the soles flat, filling the frame.',
};

// ---- Shared building blocks ------------------------------------------------
const STEP_SUMMARIES = {
  front_top_view: 'Both shoes visible from front/top.',
  back_heel_view: 'Heel side of both shoes visible.',
  outer_side_view: 'Outer side view clear.',
  inner_side_view: 'Inner side view clear.',
  sole_view: 'Both soles visible. Medium wear.',
  size_label: 'Size label visible: UK 8.',
  damage_closeup: 'Minor stains. No major tear.',
};

// Build the 7 proof_assets for a listing. image_url uses the mock:// scheme so the
// UI renders a bundled placeholder (see ProofImage). Real mode returns http URLs.
export function buildProofAssets(listingId) {
  return MOCK_CHECKLIST.steps.map((s) => ({
    step_id: s.step_id,
    title: s.title,
    image_url: `mock://proofs/${listingId}/${s.step_id}.jpg`,
    verified: true,
    verification_summary: STEP_SUMMARIES[s.step_id] || 'Verified.',
  }));
}

function healthCard({ trust = 82, quality = 76 } = {}) {
  return {
    quality_score: quality,
    grade: 'B',
    condition: 'Usable',
    sole_wear: 'Medium',
    damage: 'Minor stains',
    trust_score: trust,
    inspection_proof: '7/7 verified',
    resale_readiness: 'medium',
    usable: true,
    repairable: true,
    buyer_summary:
      'Verified through ReLife LiveProof. Medium sole wear, minor stains, size UK 8.',
  };
}

// ---- INSPECTION: finalize --------------------------------------------------
export function buildFinalize(product) {
  const listingId = 'rl_shoe_001';
  return {
    listing_id: listingId,
    health_card: healthCard(),
    proof_assets: buildProofAssets(listingId),
    event_published: { published: true, transport: 'mock', event_id: 'evt_mock_001' },
  };
}

// ---- MARKETPLACE: full listings (used by status/listing/marketplace) -------
function makeListing({
  listing_id,
  name,
  original_price,
  base_price,
  delivery_fee,
  amazon_fee,
  seller_payout,
  buyer_total,
  distance_km,
  seller_name,
  trust,
  routeType,
}) {
  return {
    listing_id,
    product: {
      name,
      original_price,
      size: 'UK 8',
      receipt_verified: true,
      category: 'shoes',
    },
    health_card: healthCard({ trust }),
    proof_assets: buildProofAssets(listing_id),
    route: {
      type: routeType,
      match_window_hours: 48,
      fallback: 'Amazon warehouse pickup if no buyer found within 48h',
      donate_available: true,
      why:
        'High trust score and resale-ready condition near a dense demand zone make a ' +
        'direct local resale the highest-value, lowest-carbon route.',
    },
    pricing: {
      base_price,
      delivery_fee,
      amazon_fee,
      seller_payout,
      buyer_total,
    },
    green_credits: { seller: 60, buyer: 40 },
    distance_km,
    seller: { name: seller_name, location: DEFAULT_LOCATION },
  };
}

// Listing the seller just created (matches buildFinalize listing_id).
export const MOCK_LISTING_001 = makeListing({
  listing_id: 'rl_shoe_001',
  name: 'Nike Running Shoes',
  original_price: 3499,
  base_price: 799,
  delivery_fee: 42,
  amazon_fee: 59,
  seller_payout: 740,
  buyer_total: 841,
  distance_km: 1.2,
  seller_name: 'Client 1',
  trust: 82,
  routeType: 'Value ReLife Resale',
});

export const MOCK_LISTING_002 = makeListing({
  listing_id: 'rl_shoe_002',
  name: 'Adidas Ultraboost',
  original_price: 5999,
  base_price: 1299,
  delivery_fee: 49,
  amazon_fee: 89,
  seller_payout: 1180,
  buyer_total: 1348,
  distance_km: 2.8,
  seller_name: 'Aarav S.',
  trust: 88,
  routeType: 'Premium ReLife Resale',
});

export const MOCK_LISTING_003 = makeListing({
  listing_id: 'rl_shoe_003',
  name: 'Puma Street Sneakers',
  original_price: 2499,
  base_price: 549,
  delivery_fee: 39,
  amazon_fee: 45,
  seller_payout: 505,
  buyer_total: 588,
  distance_km: 4.5,
  seller_name: 'Meera K.',
  trust: 74,
  routeType: 'Value ReLife Resale',
});

export const MOCK_LISTINGS = [MOCK_LISTING_001, MOCK_LISTING_002, MOCK_LISTING_003];

export function getMockListing(listingId) {
  return MOCK_LISTINGS.find((l) => l.listing_id === listingId) || MOCK_LISTING_001;
}

// Marketplace card projection (nearest first).
export function buildMarketplace() {
  return {
    listings: [...MOCK_LISTINGS]
      .sort((a, b) => a.distance_km - b.distance_km)
      .map((l) => ({
        listing_id: l.listing_id,
        product: l.product,
        health_card: l.health_card,
        thumbnail_url: l.proof_assets[0].image_url,
        pricing: l.pricing,
        green_credits: l.green_credits,
        distance_km: l.distance_km,
        route_type: l.route.type,
      })),
  };
}

// ---- MARKETPLACE: buy ------------------------------------------------------
export function buildBuy(listingId, buyerId) {
  const listing = getMockListing(listingId);
  return {
    order_id: 'ord_001',
    status: 'confirmed',
    pickup: { from: `Seller (${listing.seller?.name || 'Client 1'})`, eta: 'Today, 2 hrs' },
    delivery: { to: 'You', eta: 'Tomorrow' },
    seller_payout: listing.pricing.seller_payout,
    buyer_credits: listing.green_credits.buyer,
  };
}
