"use client";

export interface ClientAuthUser {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  businessName: string | null;
  role: string;
  displayName: string;
  createdAt?: string;
  seller?: {
    id: string;
    brandName: string | null;
    accountStatus: string;
  } | null;
}

const AUTH_CACHE_TTL_MS = 30_000;

let cachedUser: ClientAuthUser | null | undefined = undefined;
let cachedAt = 0;
let inFlightPromise: Promise<ClientAuthUser | null> | null = null;

export function getCachedClientAuthUser(): ClientAuthUser | null | undefined {
  if (typeof window === "undefined") return undefined;
  if (cachedUser !== undefined && Date.now() - cachedAt < AUTH_CACHE_TTL_MS) {
    return cachedUser;
  }
  return undefined;
}

export function setCachedClientAuthUser(user: ClientAuthUser | null): void {
  cachedUser = user;
  cachedAt = Date.now();
}

/**
 * Deduplicate `/api/auth/me` requests across Navbar, CartIcon, and MiniCartDrawer
 * mounted simultaneously on every page.
 */
export async function getClientAuthUser(
  forceRefresh = false,
  endpoint = "/api/auth/me"
): Promise<ClientAuthUser | null> {
  if (typeof window === "undefined") return null;

  const now = Date.now();
  if (!forceRefresh && cachedUser !== undefined && now - cachedAt < AUTH_CACHE_TTL_MS) {
    return cachedUser;
  }

  if (inFlightPromise && !forceRefresh) {
    return inFlightPromise;
  }

  inFlightPromise = fetch(endpoint, { credentials: "same-origin" })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return (data?.user as ClientAuthUser | null) ?? null;
    })
    .catch(() => null)
    .then((user) => {
      cachedUser = user;
      cachedAt = Date.now();
      return user;
    })
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
}

export function clearClientAuthCache(): void {
  cachedUser = undefined;
  cachedAt = 0;
  inFlightPromise = null;
}
