"use client";

import { useEffect, useState } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import Script from "next/script";

const PRODUCTION_HOSTS = new Set(["ekorabazaar.in", "www.ekorabazaar.in"]);

/**
 * Loads third-party telemetry (GA4 & Microsoft Clarity) strictly on live production hostnames
 * so staging/preview deployments do not pollute production conversion or traffic reports.
 */
export default function ProductionAnalytics() {
  const [isLiveHost, setIsLiveHost] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && PRODUCTION_HOSTS.has(window.location.hostname)) {
      setIsLiveHost(true);
    }
  }, []);

  if (!isLiveHost) return null;

  return (
    <>
      <GoogleAnalytics gaId="G-YTRDDR6JBB" />
      <Script id="microsoft-clarity" strategy="afterInteractive">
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
