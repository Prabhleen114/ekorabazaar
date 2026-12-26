"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  clearPendingGAEvents,
  flushPendingGAEvents,
  getClientDeviceClass,
} from "@/lib/tracking";

function sendConsentTelemetry(outcome: "banner_shown" | "accepted" | "essential_only") {
  try {
    const payload = JSON.stringify({
      outcome,
      deviceClass: getClientDeviceClass(),
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/telemetry/consent",
        new Blob([payload], { type: "application/json" })
      );
    } else {
      fetch("/api/telemetry/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Non-blocking aggregate telemetry
  }
}

export default function CookieConsent() {
  const [showConsent, setShowConsent] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("cookieConsent");
    if (!consent) {
      // eslint-disable-next-line
      setShowConsent(true);
      try {
        if (!sessionStorage.getItem("ekora_consent_banner_shown")) {
          sessionStorage.setItem("ekora_consent_banner_shown", "1");
          sendConsentTelemetry("banner_shown");
        }
      } catch {
        sendConsentTelemetry("banner_shown");
      }
    }
    const handleOpen = () => setShowConsent(true);
    window.addEventListener("ekora:open-consent", handleOpen);
    return () => window.removeEventListener("ekora:open-consent", handleOpen);
  }, []);

  const acceptConsent = () => {
    localStorage.setItem("cookieConsent", "true");
    sendConsentTelemetry("accepted");
    window.dispatchEvent(new CustomEvent("ekora:consent-updated", { detail: { consent: "true" } }));
    flushPendingGAEvents();
    setShowConsent(false);
  };

  const dismissConsent = () => {
    localStorage.setItem("cookieConsent", "essential");
    sendConsentTelemetry("essential_only");
    clearPendingGAEvents();
    window.dispatchEvent(new CustomEvent("ekora:consent-updated", { detail: { consent: "essential" } }));
    setShowConsent(false);
  };

  if (!showConsent) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 right-4 md:right-auto md:max-w-lg z-50 rounded-2xl bg-brand-charcoal text-white p-4 md:p-5 shadow-2xl flex flex-col gap-3 border border-white/10"
    >
      <div className="text-xs sm:text-sm text-brand-linen/85 leading-relaxed">
        <p>
          We use cookies for essential cart session state and analytics. Manage your preference or review our{" "}
          <Link href="/privacy" className="underline hover:text-white">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={dismissConsent}
          className="border border-white/25 hover:bg-white/10 text-white/90 font-medium py-2 px-4 rounded-xl text-xs sm:text-sm transition-colors"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={acceptConsent}
          className="bg-brand-orange hover:bg-brand-orange/90 text-white font-semibold py-2 px-4 rounded-xl text-xs sm:text-sm transition-colors"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
