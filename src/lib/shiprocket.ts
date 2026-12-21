/**
 * Shiprocket API Integration Helper for Ekora Bazaar
 * Supports rates calculation, EDD (Estimated Date of Delivery), tracking, and order dispatch.
 */

const SHIPROCKET_API_BASE = 'https://apiv2.shiprocket.in/v1/external';
const SHIPROCKET_TIMEOUT_MS = 15_000;
const FALLBACK_SUPPORT_EMAIL = 'orders@ekorabazaar.in';
const MAX_SINGLE_AXIS_STACK_CM = 60;

let cachedToken: string | null = null;
let tokenExpiryTime = 0;

export class ShiprocketApiError extends Error {
  readonly statusCode?: number;
  /** True when the remote call timed out, failed over the network, or returned 5xx so order creation may have succeeded remotely. */
  readonly ambiguous: boolean;

  constructor(message: string, options?: { statusCode?: number; ambiguous?: boolean }) {
    super(message);
    this.name = 'ShiprocketApiError';
    this.statusCode = options?.statusCode;
    this.ambiguous = options?.ambiguous ?? false;
  }
}

export function clearShiprocketTokenCache() {
  cachedToken = null;
  tokenExpiryTime = 0;
}

/**
 * Computes realistic Shiprocket parcel dimensions from item footprints & total volume.
 * Prevents tall-tube volumetric penalties when large quantities of small items are ordered.
 */
export function computeShiprocketParcelDimensions(params: {
  maxLength: number;
  maxBreadth: number;
  maxHeight: number;
  totalVolumeCm3: number;
  packingFactor?: number;
}): { length: number; breadth: number; height: number } {
  const safeMaxL = Math.max(0.5, Number.isFinite(params.maxLength) ? params.maxLength : 15);
  const safeMaxB = Math.max(0.5, Number.isFinite(params.maxBreadth) ? params.maxBreadth : 10);
  const safeMaxH = Math.max(0.5, Number.isFinite(params.maxHeight) ? params.maxHeight : 5);
  const rawVol = Number.isFinite(params.totalVolumeCm3) && params.totalVolumeCm3 > 0
    ? params.totalVolumeCm3
    : safeMaxL * safeMaxB * safeMaxH;
  const packingFactor = params.packingFactor && params.packingFactor >= 1 ? params.packingFactor : 1.1;
  const packedVol = rawVol * packingFactor;

  const footprint = Math.max(1, safeMaxL * safeMaxB);
  const stackedHeight = Math.max(safeMaxH, Math.ceil(rawVol / footprint));

  // If stacking vertically produces an unrealistic tube (>60cm or >3x base footprint),
  // rebalance into a compact cube-like master carton preserving packed volume.
  const baseMaxAxis = Math.max(safeMaxL, safeMaxB);
  if (stackedHeight > MAX_SINGLE_AXIS_STACK_CM || stackedHeight > baseMaxAxis * 3) {
    const cubeSide = Math.ceil(Math.cbrt(packedVol));
    const length = Math.max(safeMaxL, cubeSide);
    const breadth = Math.max(safeMaxB, cubeSide);
    const height = Math.max(safeMaxH, Math.ceil(packedVol / (length * breadth)));
    return {
      length: parseFloat(length.toFixed(2)),
      breadth: parseFloat(breadth.toFixed(2)),
      height: parseFloat(height.toFixed(2)),
    };
  }

  return {
    length: parseFloat(safeMaxL.toFixed(2)),
    breadth: parseFloat(safeMaxB.toFixed(2)),
    height: parseFloat(stackedHeight.toFixed(2)),
  };
}

/**
 * Resolves a deliverable billing email for Shiprocket, never emitting synthetic *.local guest addresses.
 */
export function resolveShiprocketBillingEmail(
  snapshotEmail?: string | null,
  accountEmail?: string | null,
  fallbackEmail?: string | null
): string {
  const isDeliverable = (val?: string | null): val is string => {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    if (!trimmed.includes('@')) return false;
    return !trimmed.toLowerCase().endsWith('.local');
  };

  if (isDeliverable(snapshotEmail)) return snapshotEmail.trim();
  if (isDeliverable(accountEmail)) return accountEmail.trim();
  if (isDeliverable(fallbackEmail)) return fallbackEmail.trim();

  const envSupport = process.env.ORDERS_SUPPORT_EMAIL;
  if (isDeliverable(envSupport)) return envSupport.trim();
  return FALLBACK_SUPPORT_EMAIL;
}

function createTimeoutSignal(timeoutMs = SHIPROCKET_TIMEOUT_MS): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(timeoutMs)
    : undefined;
}

export async function getShiprocketToken(forceRefresh = false): Promise<string | null> {
  const email = process.env.SHIPROCKET_EMAIL;
  const password = process.env.SHIPROCKET_PASSWORD;

  if (!email || !password) {
    return null;
  }

  // Reuse token if still valid (valid for 10 days, refresh after 8)
  const now = Date.now();
  if (!forceRefresh && cachedToken && now < tokenExpiryTime) {
    return cachedToken;
  }

  try {
    const res = await fetch(`${SHIPROCKET_API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: createTimeoutSignal(),
    });

    if (!res.ok) {
      console.error('Failed to authenticate with Shiprocket:', await res.text());
      clearShiprocketTokenCache();
      return null;
    }

    const data = await res.json();
    if (!data?.token || typeof data.token !== 'string') {
      console.error('Shiprocket auth response missing token');
      clearShiprocketTokenCache();
      return null;
    }
    cachedToken = data.token;
    tokenExpiryTime = now + 8 * 24 * 60 * 60 * 1000; // 8 days
    return cachedToken;
  } catch (error) {
    console.error('Error fetching Shiprocket token:', error);
    return null;
  }
}

async function shiprocketFetch(
  url: string,
  init: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> },
  timeoutMs = SHIPROCKET_TIMEOUT_MS
): Promise<Response> {
  let token = await getShiprocketToken(false);
  if (!token) {
    throw new ShiprocketApiError('Shiprocket authentication failed', {
      statusCode: 401,
      ambiguous: false,
    });
  }

  const exec = (bearer: string) =>
    fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
      signal: createTimeoutSignal(timeoutMs),
    });

  let res: Response;
  try {
    res = await exec(token);
  } catch (err: any) {
    throw new ShiprocketApiError(
      `Shiprocket request failed: ${err?.message || 'network or timeout error'}`,
      { ambiguous: true }
    );
  }

  // Token may have been revoked early; refresh once and retry safely (401 rejects before execution)
  if (res.status === 401) {
    clearShiprocketTokenCache();
    token = await getShiprocketToken(true);
    if (!token) {
      throw new ShiprocketApiError('Shiprocket re-authentication failed', {
        statusCode: 401,
        ambiguous: false,
      });
    }
    try {
      res = await exec(token);
    } catch (err: any) {
      throw new ShiprocketApiError(
        `Shiprocket retry request failed: ${err?.message || 'network or timeout error'}`,
        { ambiguous: true }
      );
    }
  }

  return res;
}

/**
 * Get serviceable couriers and rates between pickup and delivery postcodes.
 */
export async function calculateShippingRate(params: {
  pickupPincode: string;
  deliveryPincode: string;
  weightKg: number;
  cod?: boolean;
}) {
  try {
    const url = new URL(`${SHIPROCKET_API_BASE}/courier/serviceability/`);
    url.searchParams.set('pickup_postcode', params.pickupPincode);
    url.searchParams.set('delivery_postcode', params.deliveryPincode);
    url.searchParams.set('weight', String(params.weightKg || 0.5));
    url.searchParams.set('cod', params.cod ? '1' : '0');

    const res = await shiprocketFetch(url.toString(), { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('Shiprocket rate check failed:', err);
    return null;
  }
}

/**
 * Track an order via AWB or Shiprocket Order ID.
 */
export async function trackShipment(awbOrOrderId: string) {
  const safeId = String(awbOrOrderId || '').trim();
  if (!safeId) return null;

  try {
    const res = await shiprocketFetch(
      `${SHIPROCKET_API_BASE}/courier/track/awb/${encodeURIComponent(safeId)}`,
      { method: 'GET' }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('Shiprocket track error:', err);
    return null;
  }
}

/**
 * Create a new custom order in Shiprocket
 */
export async function createShiprocketOrder(payload: any) {
  const res = await shiprocketFetch(`${SHIPROCKET_API_BASE}/orders/create/adhoc`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error('Shiprocket order create error:', errorText);
    const ambiguous = res.status >= 500 || res.status === 408;
    throw new ShiprocketApiError(
      `Failed to create Shiprocket order (${res.status}): ${errorText}`,
      { statusCode: res.status, ambiguous }
    );
  }
  return await res.json();
}

/**
 * Generate AWB for a shipment
 */
export async function generateAWB(shipmentId: string) {
  const res = await shiprocketFetch(`${SHIPROCKET_API_BASE}/courier/assign/awb`, {
    method: 'POST',
    body: JSON.stringify({ shipment_id: shipmentId }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new ShiprocketApiError(`AWB Assignment failed (${res.status}): ${errorText}`, {
      statusCode: res.status,
      ambiguous: res.status >= 500 || res.status === 408,
    });
  }
  return await res.json();
}

/**
 * Request pickup for a shipment
 */
export async function requestPickup(shipmentId: string) {
  const res = await shiprocketFetch(`${SHIPROCKET_API_BASE}/courier/generate/pickup`, {
    method: 'POST',
    body: JSON.stringify({ shipment_id: [shipmentId] }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new ShiprocketApiError(`Pickup request failed (${res.status}): ${errorText}`, {
      statusCode: res.status,
      ambiguous: res.status >= 500 || res.status === 408,
    });
  }
  return await res.json();
}

/**
 * Generate shipping label
 */
export async function generateLabel(shipmentId: string) {
  const res = await shiprocketFetch(`${SHIPROCKET_API_BASE}/courier/generate/label`, {
    method: 'POST',
    body: JSON.stringify({ shipment_id: [shipmentId] }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new ShiprocketApiError(`Label generation failed (${res.status}): ${errorText}`, {
      statusCode: res.status,
      ambiguous: res.status >= 500 || res.status === 408,
    });
  }
  return await res.json();
}
