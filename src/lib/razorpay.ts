import Razorpay from 'razorpay'
import crypto from 'crypto'

const RAZORPAY_KEY_ID_RE = /^rzp_(test|live)_[A-Za-z0-9]+$/

export type RazorpayMode = 'test' | 'live' | 'unconfigured' | 'invalid'

export interface RazorpayErrorInfo {
  statusCode: number | null
  code: string | null
  description: string | null
  reason: string | null
  step: string | null
  field: string | null
}

let cachedClient: Razorpay | null = null
let cachedFingerprint: string | null = null

export function getRazorpayKeyId(): string | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim()
  return keyId ? keyId : null
}

export function getRazorpayKeySecret(): string | null {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim()
  return keySecret ? keySecret : null
}

export function getRazorpayMode(): RazorpayMode {
  const keyId = getRazorpayKeyId()
  const keySecret = getRazorpayKeySecret()
  if (!keyId || !keySecret) return 'unconfigured'
  if (keyId.startsWith('rzp_test_') && RAZORPAY_KEY_ID_RE.test(keyId)) return 'test'
  if (keyId.startsWith('rzp_live_') && RAZORPAY_KEY_ID_RE.test(keyId)) return 'live'
  return 'invalid'
}

export function getRazorpayClient(): Razorpay | null {
  const keyId = getRazorpayKeyId()
  const keySecret = getRazorpayKeySecret()
  if (!keyId || !keySecret || !RAZORPAY_KEY_ID_RE.test(keyId)) {
    return null
  }
  const fingerprint = crypto
    .createHash('sha256')
    .update(`${keyId}:${keySecret}`)
    .digest('hex')
  if (!cachedClient || cachedFingerprint !== fingerprint) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    })
    cachedFingerprint = fingerprint
  }
  return cachedClient
}

/**
 * Extracts only non-sensitive diagnostic fields from a Razorpay SDK or HTTP error.
 * Never returns API keys, Authorization headers, secrets, or customer PII.
 */
export function extractRazorpayErrorInfo(err: unknown): RazorpayErrorInfo {
  const obj = (err && typeof err === 'object' ? err : {}) as {
    statusCode?: unknown
    status?: unknown
    code?: unknown
    error?: {
      code?: unknown
      description?: unknown
      reason?: unknown
      step?: unknown
      field?: unknown
    }
  }
  const nested = obj.error && typeof obj.error === 'object' ? obj.error : undefined
  const rawStatus = obj.statusCode ?? obj.status
  const statusCode =
    typeof rawStatus === 'number' && Number.isFinite(rawStatus) ? rawStatus : null
  return {
    statusCode,
    code: typeof nested?.code === 'string' ? nested.code : typeof obj.code === 'string' ? obj.code : null,
    description: typeof nested?.description === 'string' ? nested.description : null,
    reason: typeof nested?.reason === 'string' ? nested.reason : null,
    step: typeof nested?.step === 'string' ? nested.step : null,
    field: typeof nested?.field === 'string' ? nested.field : null,
  }
}

// Backward-compatible export for callers/tests importing `razorpay` directly.
export const razorpay = getRazorpayClient()

function safeCompareHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  try {
    const bufA = Buffer.from(a, 'hex')
    const bufB = Buffer.from(b, 'hex')
    if (bufA.length !== bufB.length) return false
    return crypto.timingSafeEqual(bufA, bufB)
  } catch {
    return false
  }
}

/**
 * Verifies a Razorpay signature using the server-side secret with timing-safe comparison.
 */
export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret = getRazorpayKeySecret()
  if (!secret) {
    throw new Error('Razorpay configuration is missing on the server.')
  }

  const payload = `${orderId}|${paymentId}`
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex')

  return safeCompareHex(expectedSignature, signature)
}

/**
 * Verifies a Razorpay webhook signature with timing-safe comparison.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
  if (!webhookSecret) {
    throw new Error('Razorpay Webhook Secret is not configured.')
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex')

  return safeCompareHex(expectedSignature, signature)
}
