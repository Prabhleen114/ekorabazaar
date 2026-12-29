import { Role } from '@prisma/client'
import { getSession, SessionPayload } from './session'

/**
 * Ensures the user is authenticated and returns the session.
 */
export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession()
  if (!session || !session.userId) {
    throw new Error("UNAUTHORIZED")
  }
  return session
}

const ALLOWED_SHOPPER_ROLES = new Set<Role>([Role.CUSTOMER, Role.SELLER, Role.ADMIN])

/**
 * Ensures the user is authenticated with a valid storefront account
 * (CUSTOMER, SELLER, or ADMIN) acting on their own cart, addresses, or orders.
 * Strict role isolation for admin/seller management routes is enforced by
 * requireAdmin(), requireSeller(), requireSellerOwnership(), and src/proxy.ts.
 */
export async function requireCustomer(): Promise<SessionPayload> {
  const session = await requireAuth()
  if (!ALLOWED_SHOPPER_ROLES.has(session.role)) {
    throw new Error("FORBIDDEN: Valid account access required.")
  }
  return session
}

/**
 * Ensures the user is an ADMIN.
 */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await requireAuth()
  if (session.role !== Role.ADMIN) {
    throw new Error("FORBIDDEN: Admin access required.")
  }
  return session
}

/**
 * Ensures the user is a SELLER.
 */
export async function requireSeller(): Promise<SessionPayload> {
  const session = await requireAuth()
  if (session.role !== Role.SELLER) {
    throw new Error("FORBIDDEN: Seller access required.")
  }
  return session
}

/**
 * Ensures the seller is acting on their own resources.
 */
export async function requireSellerOwnership(targetSellerId: string): Promise<SessionPayload> {
  const session = await requireSeller()
  if (session.sellerId !== targetSellerId) {
    throw new Error("FORBIDDEN: You do not own this resource.")
  }
  return session
}
