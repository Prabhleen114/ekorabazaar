"use client";

import { useEffect, useState } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import Script from "next/script";
import GA4Tracker from "@/components/GA4Tracker";
import { clearPendingGAEvents, flushPendingGAEvents } from "@/lib/tracking";

const PRODUCTION_HOSTS = new Set(["ekorabazaar.in", "www.ekorabazaar.in"]);

/**
 * Loads third-party telemetry (GA4 & Microsoft Clarity) strictly on live production hostnames
 * AND only after explicit user opt-in ("Accept All" -> cookieConsent === "true").
 */
export default function ProductionAnalytics() {
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isLive = PRODUCTION_HOSTS.has(window.location.hostname);
    if (!isLive) return;

    const evaluate = () => {
      try {
        const accepted = localStorage.getItem("cookieConsent") === "true";
        setShouldLoad(accepted);
        if (accepted) {
          flushPendingGAEvents();
        } else {
          clearPendingGAEvents();
        }
      } catch {
        setShouldLoad(false);
        clearPendingGAEvents();
      }
    };

    evaluate();
    window.addEventListener("ekora:consent-updated", evaluate);
    window.addEventListener("storage", evaluate);
    return () => {
      window.removeEventListener("ekora:consent-updated", evaluate);
      window.removeEventListener("storage", evaluate);
    };
  }, []);

  if (!shouldLoad) return null;

  return (
    <>
      <GoogleAnalytics gaId="G-YTRDDR6JBB" />
      <GA4Tracker />
      <Script id="microsoft-clarity" strategy="lazyOnload">
        {`
          (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "xl8241neb6");
        `}
      </Script>
    </>
  );
}
