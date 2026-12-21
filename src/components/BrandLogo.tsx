import Image from "next/image";

interface BrandLogoProps {
  /** Visual scale preset tailored to navbar, compact mobile bar, cart/checkout, or footer */
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<BrandLogoProps["size"]>,
  { text: string; ring: string; gap: string; px: number }
> = {
  sm: {
    text: "text-[14px] min-[360px]:text-[16px] sm:text-[20px]",
    ring: "w-[26px] h-[26px] min-[360px]:w-[28px] min-[360px]:h-[28px] sm:w-[34px] sm:h-[34px]",
    gap: "gap-1.5 sm:gap-2",
    px: 34,
  },
  md: {
    text: "text-[13px] min-[375px]:text-[15px] sm:text-[22px] md:text-[25px]",
    ring: "w-[22px] h-[22px] min-[375px]:w-[26px] min-[375px]:h-[26px] sm:w-[38px] sm:h-[38px] md:w-[42px] md:h-[42px]",
    gap: "gap-1 min-[375px]:gap-1.5 sm:gap-2.5",
    px: 42,
  },
  lg: {
    text: "text-[24px] sm:text-[28px]",
    ring: "w-[42px] h-[42px] sm:w-[46px] sm:h-[46px]",
    gap: "gap-2.5 sm:gap-3",
    px: 46,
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
      <Image
        src="/android-chrome-192x192.png"
        alt=""
        aria-hidden="true"
        width={styles.px}
        height={styles.px}
        priority
        className={`shrink-0 object-contain rounded-full ${styles.ring}`}
      />
      <span className={styles.text}>Bazaar</span>
    </span>
  );
}
