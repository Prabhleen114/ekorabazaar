import type { Metadata } from "next";
import { Fraunces } from "next/font/google";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-quest-serif",
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Scent Quest Studio — Custom Candle, Soap & Perfume Kit Builder",
  description:
    "Build your custom candle, artisan soap, or perfume kit on Ekora Bazaar. Equip a calibrated base, cosmetic-safe fragrance oil, shade pigment, and vessel with instant batch math.",
  alternates: {
    canonical: "https://ekorabazaar.in/scent-quest",
  },
};

export default function ScentQuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={fraunces.variable}>{children}</div>;
}
