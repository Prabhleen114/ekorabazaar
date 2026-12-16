"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { normalizeImageSrc, shouldBypassImageOptimizer } from "@/lib/image-optimization";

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
  const defaultFallback = normalizeImageSrc(fallbackSrc || "/og-image.jpg");
  const initialSrc = normalizeImageSrc(src, defaultFallback);
  const [imgSrc, setImgSrc] = useState(initialSrc);
  const [isLoaded, setIsLoaded] = useState(false);
  const prevSrcRef = useRef(initialSrc);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const nextSrc = normalizeImageSrc(src, defaultFallback);
    if (nextSrc !== prevSrcRef.current) {
      prevSrcRef.current = nextSrc;
      setImgSrc(nextSrc);
      setIsLoaded(false);
    }
  }, [src, defaultFallback]);

  useEffect(() => {
    const node = imgRef.current;
    if (node && node.complete && node.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [imgSrc]);

  const shouldBeUnoptimized =
    typeof unoptimized === "boolean" ? unoptimized : shouldBypassImageOptimizer(imgSrc);

  return (
    <>
      {ambientFrame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#FAF8F5]/65"
        />
      )}
      <Image
        ref={(node) => {
          imgRef.current = node;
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
