import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import type { Role } from '@prisma/client'

function getSecretKey(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET
  if (!secret) {
    throw new Error(
      'CRITICAL SECURITY ERROR: JWT_SECRET / SESSION_SECRET environment variable is not set. ' +
      'Please add a strong random secret to your environment variables. ' +
      'Generate one with: openssl rand -hex 64'
    )
  }
  return new TextEncoder().encode(secret)
}

export interface SessionPayload {
  userId: string
  role: Role
  sellerId: string | null
  // Do NOT include passwords or payment secrets here.
}

export async function encrypt(payload: SessionPayload) {
  const key = getSecretKey()
  return await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h') // 24 hour expiration
    .sign(key)
}

export async function decrypt(input: string): Promise<SessionPayload | null> {
  try {
    const key = getSecretKey()
    const { payload } = await jwtVerify(input, key, {
      algorithms: ['HS256'],
    })
    return payload as unknown as SessionPayload
  } catch {
    return null
  }
}

export async function createSession(payload: SessionPayload) {
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const session = await encrypt(payload)

  try {
    const cookieStore = await cookies()
    cookieStore.set('session', session, {
      expires,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    })
  } catch (err: unknown) {
    // In contexts where cookies() is read-only (such as GET Route Handlers returning NextResponse),
    // cookieStore.set will throw ReadonlyRequestCookiesError.
    // Callers in route handlers must set cookies on NextResponse directly.
    console.warn('[Session] Note: cookieStore.set cannot be called in current phase:', err instanceof Error ? err.message : err)
  }
}

export async function clearSession() {
  try {
    const cookieStore = await cookies()
    const isProd = process.env.NODE_ENV === 'production'
    cookieStore.set('session', '', {
      expires: new Date(0),
      maxAge: 0,
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
    })
    if (isProd) {
      try {
        cookieStore.set('session', '', {
          domain: '.ekorabazaar.in',
          expires: new Date(0),
          maxAge: 0,
          httpOnly: true,
          secure: isProd,
          sameSite: 'lax',
          path: '/',
        })
      } catch {
        // Ignore domain deletion failure on localhost/non-matching hosts
      }
    }
  } catch (err: unknown) {
    console.warn('[Session] Note: cookieStore.set cannot be called in current phase:', err instanceof Error ? err.message : err)
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const session = cookieStore.get('session')?.value
  if (!session) return null
  return await decrypt(session)
}

export async function signOrderAccessToken(orderId: string): Promise<string> {
  return new SignJWT({ purpose: 'order_summary', orderId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey())
}

export async function verifyOrderAccessToken(token: string, expectedOrderId?: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ['HS256'] })
    if (payload.purpose !== 'order_summary' || typeof payload.orderId !== 'string') {
      return null
    }
    if (expectedOrderId && payload.orderId !== expectedOrderId) {
      return null
    }
    return payload.orderId
  } catch {
    return null
  }
}

export async function signPasswordResetToken(userId: string, pwFingerprint: string): Promise<string> {
  return new SignJWT({ purpose: 'password_reset', userId, pwFp: pwFingerprint })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(getSecretKey())
}

export async function verifyPasswordResetToken(token: string): Promise<{ userId: string; pwFp: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ['HS256'] })
    if (
      payload.purpose !== 'password_reset' ||
      typeof payload.userId !== 'string' ||
      typeof payload.pwFp !== 'string'
    ) {
      return null
    }
    return { userId: payload.userId, pwFp: payload.pwFp }
  } catch {
    return null
  }
}
