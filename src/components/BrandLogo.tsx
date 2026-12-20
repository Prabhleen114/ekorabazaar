interface BrandLogoProps {
  /** Visual scale preset tailored to navbar, compact mobile bar, cart/checkout, or footer */
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<BrandLogoProps["size"]>,
  { text: string; ring: string; gap: string }
> = {
  sm: {
    text: "text-[14px] min-[360px]:text-[16px] sm:text-[20px]",
    ring: "w-[22px] h-[22px] min-[360px]:w-[25px] min-[360px]:h-[25px] sm:w-[30px] sm:h-[30px]",
    gap: "gap-1.5 sm:gap-2.5",
  },
  md: {
    text: "text-[16px] min-[360px]:text-[18px] sm:text-[22px] md:text-[25px]",
    ring: "w-[24px] h-[24px] min-[360px]:w-[27px] min-[360px]:h-[27px] sm:w-[33px] sm:h-[33px] md:w-[36px] md:h-[36px]",
    gap: "gap-1.5 min-[360px]:gap-2 sm:gap-2.5 md:gap-3",
  },
  lg: {
    text: "text-[24px] sm:text-[28px]",
    ring: "w-[36px] h-[36px] sm:w-[40px] sm:h-[40px]",
    gap: "gap-2.5 sm:gap-3",
  },
};

export default function BrandLogo({ size = "md", className = "" }: BrandLogoProps) {
  const styles = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap font-serif font-normal uppercase leading-none tracking-[0.06em] text-[#1A1613] select-none ${styles.gap} ${className}`}
      style={{
        fontFamily: 'var(--font-playfair), "Playfair Display", "Playfair Display Fallback", Georgia, serif',
      }}
    >
      <span className={styles.text}>Ekora</span>
      <svg
        viewBox="0 0 40 40"
        aria-hidden="true"
        className={`shrink-0 ${styles.ring}`}
        fill="none"
      >
        <circle cx="20" cy="20" r="18.25" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="20" cy="20" r="14.5" stroke="currentColor" strokeWidth="1.25" />
        <text
          x="20"
          y="20.75"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          fontSize="19"
          fontWeight="400"
          style={{
            fontFamily: 'var(--font-playfair), "Playfair Display", "Playfair Display Fallback", Georgia, serif',
          }}
        >
          B
        </text>
      </svg>
      <span className={styles.text}>Bazaar</span>
    </span>
  );
}
