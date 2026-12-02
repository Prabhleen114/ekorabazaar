"use client";

import Image from "next/image";
import { useState, useEffect } from "react";

export interface ProductImageClientProps {
  src?: string | null;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  quality?: number;
  fallbackSrc?: string;
  unoptimized?: boolean;
  ambientFrame?: boolean;
}

export default function ProductImageClient({
  src,
  alt,
  className = "object-contain p-2 md:p-4",
  sizes = "(max-width: 768px) 100vw, 50vw",
  priority = false,
  quality = 85,
  fallbackSrc = "/og-image.jpg",
  unoptimized,
  ambientFrame = false,
}: ProductImageClientProps) {
  const defaultFallback = fallbackSrc || "/og-image.jpg";
  const initialSrc = src || defaultFallback;
  const [imgSrc, setImgSrc] = useState(initialSrc);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const nextSrc = src || defaultFallback;
    setImgSrc(nextSrc);
    setIsLoaded(false);
  }, [src, defaultFallback]);

  const isExternal = Boolean(imgSrc && (imgSrc.startsWith("http://") || imgSrc.startsWith("https://")));
  const shouldBeUnoptimized = typeof unoptimized === "boolean" ? unoptimized : isExternal;

  return (
    <>
      {ambientFrame && (
        <>
          {/* Soft blurred ambient bleed fills vertical/horizontal aspect gaps naturally without cropping the product */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgSrc}
            alt=""
            aria-hidden="true"
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className={`pointer-events-none select-none absolute inset-0 h-full w-full object-cover scale-125 blur-2xl saturate-110 transition-opacity duration-500 ease-out motion-reduce:transition-none ${
              isLoaded ? "opacity-55" : "opacity-0"
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#FAF8F5]/25"
          />
        </>
      )}
      <Image
        ref={(node) => {
          if (node && node.complete && node.naturalWidth > 0 && !isLoaded) {
            setIsLoaded(true);
          }
        }}
        src={imgSrc}
        alt={alt}
        fill
        unoptimized={shouldBeUnoptimized}
        priority={priority}
        quality={quality}
        sizes={sizes}
        className={`z-[1] transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${
          priority || isLoaded ? "opacity-100" : "opacity-0"
        } ${
          ambientFrame
            ? "object-contain p-1.5 sm:p-2 drop-shadow-[0_4px_14px_rgba(24,23,21,0.06)] group-hover:scale-[1.03]"
            : ""
        } ${className}`}
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          if (imgSrc !== defaultFallback) {
            setImgSrc(defaultFallback);
          }
          setIsLoaded(true);
        }}
      />
    </>
  );
}
