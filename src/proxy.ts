import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { decrypt } from '@/lib/session'
import { sanitizeRedirectPath, getPublicOrigin } from '@/lib/redirect'

// Protect these UI routes (guest checkout is intentionally allowed on /checkout)
const protectedRoutes = ['/admin', '/seller/dashboard', '/account']

// Onboarding fee payment endpoints must accept authenticated CUSTOMER applicants
// before their seller role is promoted by admin approval.
const sellerApplicantPaymentRoutes = [
  '/api/seller/payment/create-order',
  '/api/seller/payment/confirm-payment',
]

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const forwardedHost = request.headers.get('x-forwarded-host')
  const host = (forwardedHost ? forwardedHost.split(',')[0] : request.headers.get('host') || '')
    .trim()
    .toLowerCase()

  // 0. Subdomain rewrite: quest.ekorabazaar.in -> /scent-quest
  if (host.startsWith('quest.') && pathname === '/') {
    return NextResponse.rewrite(new URL('/scent-quest', request.url))
  }

  // 1. Protect sensitive API routes at the network boundary
  if (pathname.startsWith('/api/admin') || pathname.startsWith('/api/seller')) {
    const sessionCookie = request.cookies.get('session')?.value
    if (!sessionCookie) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const session = await decrypt(sessionCookie)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (pathname.startsWith('/api/admin') && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 })
    }
    const isSellerOnboardingPaymentRoute = sellerApplicantPaymentRoutes.some((route) =>
      pathname.startsWith(route)
    )
    if (
      pathname.startsWith('/api/seller') &&
      !isSellerOnboardingPaymentRoute &&
      session.role !== 'SELLER' &&
      session.role !== 'ADMIN'
    ) {
      return NextResponse.json({ error: 'Forbidden: Seller access required' }, { status: 403 })
    }
    return NextResponse.next()
  }

  // 2. Protect UI routes with clean redirects to login
  const isProtected = protectedRoutes.some((route) => pathname.startsWith(route))

  if (isProtected) {
    const origin = getPublicOrigin(request)
    const safeReturnPath = sanitizeRedirectPath(pathname, '/')
    const sessionCookie = request.cookies.get('session')?.value

    if (!sessionCookie) {
      const loginUrl = new URL('/login', origin)
      loginUrl.searchParams.set('redirect', safeReturnPath)
      return NextResponse.redirect(loginUrl)
    }

    const session = await decrypt(sessionCookie)
    if (!session) {
      const loginUrl = new URL('/login', origin)
      loginUrl.searchParams.set('redirect', safeReturnPath)
      return NextResponse.redirect(loginUrl)
    }

    // Role-based route protection
    if (pathname.startsWith('/admin') && session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', origin))
    }

    if (pathname.startsWith('/seller') && session.role !== 'SELLER' && session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', origin))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/',
    '/admin/:path*',
    '/seller/dashboard/:path*',
    '/api/admin/:path*',
    '/api/seller/:path*',
    '/account/:path*',
  ],
}
