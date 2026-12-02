import type { Metadata } from "next";
import { Fraunces } from "next/font/google";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-quest-serif",
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Scent Quest Studio — Custom Craft Kit Builder",
  description:
    "Build your custom candle, soap, or perfume kit on Ekora Bazaar with calibrated bases, skin-safe fragrances, pigments, and batch math.",
  alternates: {
    canonical: "https://ekorabazaar.in/scent-quest",
  },
  openGraph: {
    title: "Scent Quest Studio — Custom Craft Kit Builder",
    description:
      "Build your custom candle, soap, or perfume kit on Ekora Bazaar with calibrated bases, fragrances, pigments, and instant batch math.",
    url: "https://ekorabazaar.in/scent-quest",
    type: "website",
    images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: "Ekora Bazaar Scent Quest Studio" }],
  },
};

export default function ScentQuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={fraunces.variable}>{children}</div>;
}
