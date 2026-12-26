"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getClientDeviceClass } from "@/lib/tracking";

function classifyPathGroup(pathname: string): string {
  if (!pathname || pathname === "/") return "home";
  if (pathname.startsWith("/products/")) return "pdp";
  if (pathname.startsWith("/wholesale/")) return "wholesale";
  if (pathname.startsWith("/shop")) return "shop";
  if (pathname.startsWith("/cart")) return "cart";
  if (pathname.startsWith("/checkout")) return "checkout";
  return "other";
}

function readConsentState(): "accepted" | "essential" | "unanswered" {
  try {
    const val = window.localStorage.getItem("cookieConsent");
    if (val === "true") return "accepted";
    if (val === "essential") return "essential";
    return "unanswered";
  } catch {
    return "unanswered";
  }
}

/**
 * Cookie-free, PII-free aggregate page view & consent-state telemetry counter.
 * Reconciles total traffic against third-party GA4 traffic regardless of banner choice.
 */
export default function SiteTelemetryBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;

    try {
      const payload = JSON.stringify({
        pathGroup: classifyPathGroup(pathname || "/"),
        consentState: readConsentState(),
        deviceClass: getClientDeviceClass(),
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/telemetry/visit",
          new Blob([payload], { type: "application/json" })
        );
      } else {
        fetch("/api/telemetry/visit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Non-blocking
    }
  }, [pathname]);

  return null;
}
