import React from "react";

/**
 * Minimalist hand-drawn amber dropper bottle inspired by Ekora's Scent Quest
 * apothecary line-art system. Zero generic stock photos.
 */
export function SampleBottleArt({
  tint = "#6E3B18",
  label = "EKORA",
  dimmed = false,
  className = "w-20 h-28",
}: {
  tint?: string;
  label?: string;
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 88 124"
      className={`${className} transition-opacity duration-200 ${dimmed ? "opacity-45" : "opacity-100"}`}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="44" cy="112" rx="22" ry="4" fill="#181715" opacity="0.07" />
      {/* Cap */}
      <rect x="33" y="14" width="22" height="17" rx="3" fill="#2A211C" />
      <line x1="37" y1="16" x2="37" y2="29" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.4" />
      <line x1="41" y1="16" x2="41" y2="29" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1" />
      {/* Neck */}
      <rect x="36" y="31" width="16" height="8" rx="1.5" fill={tint} opacity="0.92" />
      {/* Shoulder */}
      <path
        d="M36 39 C36 45, 22 47, 22 57 L22 103 C22 108, 26 111, 31 111 L57 111 C62 111, 66 108, 66 103 L66 57 C66 47, 52 45, 52 39 Z"
        fill={tint}
      />
      {/* Left glass specular highlight */}
      <path
        d="M27 56 C27 50, 34 48, 36 45"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.34"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line x1="27" y1="62" x2="27" y2="100" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2.2" strokeLinecap="round" />
      {/* Right subtle rim */}
      <line x1="61" y1="60" x2="61" y2="100" stroke="#181715" strokeOpacity="0.22" strokeWidth="2" strokeLinecap="round" />
      {/* Paper apothecary label */}
      <rect x="24" y="64" width="40" height="32" rx="2.5" fill="#EFE7DA" stroke="#D5C8B5" strokeWidth="0.9" />
      <line x1="28" y1="69" x2="60" y2="69" stroke="#B7A38A" strokeWidth="0.6" />
      <text
        x="44"
        y="83"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="700"
        fontFamily="Georgia, serif"
        letterSpacing="1.2"
        fill="#2B211B"
      >
        {label.slice(0, 6)}
      </text>
      <line x1="33" y1="88" x2="55" y2="88" stroke="#A3521D" strokeWidth="0.7" opacity="0.65" />
    </svg>
  );
}

/**
 * Custom human line-art crests for each Ekora Masterclass & Supply Kit tier.
 */
export function ClassLineArt({
  kind,
  className = "w-14 h-14",
}: {
  kind: "foundations" | "bakery" | "drinks" | "festives";
  className?: string;
}) {
  if (kind === "foundations") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M32 10 C35 15, 36 19, 32 23 C28 19, 29 15, 32 10 Z" fill="#F0B36B" stroke="#181715" strokeWidth="1.4" />
        <line x1="32" y1="23" x2="32" y2="28" stroke="#181715" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="19" y="28" width="26" height="26" rx="4" fill="#FAF4E8" stroke="#181715" strokeWidth="1.6" />
        <ellipse cx="32" cy="29" rx="13" ry="3.2" fill="#F4ECDC" stroke="#181715" strokeWidth="1.4" />
        <rect x="24" y="38" width="16" height="9" rx="1.5" stroke="#A8520F" strokeWidth="1" strokeDasharray="2 1.5" />
        <path d="M13 56 H51" stroke="#181715" strokeWidth="1.4" strokeLinecap="round" opacity="0.4" />
      </svg>
    );
  }
  if (kind === "bakery") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 38 C14 26, 22 18, 32 18 C42 18, 50 26, 50 38 Z"
          fill="#F9ECD9"
          stroke="#181715"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M22 25 C25 22, 29 22, 32 26" stroke="#A8520F" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M35 21 C38 24, 41 28, 42 35" stroke="#A8520F" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M12 38 H52 L48 48 C47.5 49.5, 46 50, 44 50 H20 C18 50, 16.5 49.5, 16 48 Z" fill="#EFE4D2" stroke="#181715" strokeWidth="1.6" />
        <circle cx="32" cy="14" r="3.2" fill="#D97455" stroke="#181715" strokeWidth="1.3" />
        <path d="M13 54 H51" stroke="#181715" strokeWidth="1.4" strokeLinecap="round" opacity="0.4" />
      </svg>
    );
  }
  if (kind === "drinks") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M38 11 L43 22" stroke="#A8520F" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M21 20 H43 L40 50 C39.7 52, 38 53, 36 53 H28 C26 53, 24.3 52, 24 50 Z"
          fill="#FAF4E8"
          stroke="#181715"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M23 34 C28 31, 36 37, 41 34 L40 50 C39.7 51.5, 38 52.2, 36 52.2 H28 C26 52.2, 24.3 51.5, 24 50 Z" fill="#E8C9A4" opacity="0.85" />
        <rect x="26" y="25" width="6" height="6" rx="1" stroke="#181715" strokeWidth="1.2" opacity="0.7" />
        <rect x="33" y="28" width="5" height="5" rx="1" stroke="#181715" strokeWidth="1.2" opacity="0.7" />
        <path d="M15 56 H49" stroke="#181715" strokeWidth="1.4" strokeLinecap="round" opacity="0.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path d="M32 13 C35.5 19, 36.5 23, 32 28 C27.5 23, 28.5 19, 32 13 Z" fill="#F0B36B" stroke="#181715" strokeWidth="1.4" />
      <path d="M14 34 C14 45, 22 50, 32 50 C42 50, 50 45, 50 34 C44 37, 38 38, 32 38 C26 38, 20 37, 14 34 Z" fill="#F5E6CE" stroke="#181715" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M18 34 C22 29, 27 29, 32 32 C37 29, 42 29, 46 34" stroke="#A8520F" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="22" cy="43" r="1.4" fill="#A8520F" />
      <circle cx="32" cy="45" r="1.4" fill="#A8520F" />
      <circle cx="42" cy="43" r="1.4" fill="#A8520F" />
      <path d="M13 55 H51" stroke="#181715" strokeWidth="1.4" strokeLinecap="round" opacity="0.4" />
    </svg>
  );
}
