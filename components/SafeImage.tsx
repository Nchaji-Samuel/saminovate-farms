
"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

type Props = {
  src: string;
  alt: string;
  sizes: string;
  fallback: ReactNode;
  priority?: boolean;
  className?: string;
  fit?: "cover" | "contain";
};

export default function SafeImage({
  src,
  alt,
  sizes,
  fallback,
  priority = false,
  className = "",
  fit = "cover",
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return <>{fallback}</>;
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? "eager" : "lazy"}
      onError={() => setFailedSrc(src)}
      className={`object-${fit} ${className}`}
    />
  );
}
