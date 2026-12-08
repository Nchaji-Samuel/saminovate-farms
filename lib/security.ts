
import { isIP } from "node:net";
import type { NextRequest } from "next/server";

export function clientIp(req: NextRequest): string {
  // Trusted Netlify client-IP header.
  const netlifyIp = req.headers
    .get("x-nf-client-connection-ip")
    ?.trim();

  if (netlifyIp && isIP(netlifyIp)) {
    return netlifyIp;
  }

  // Development fallback.
  if (process.env.NODE_ENV !== "production") {
    const localIp = req.headers.get("x-real-ip")?.trim();

    if (localIp && isIP(localIp)) {
      return localIp;
    }
  }

  // Never trust arbitrary forwarded IP headers.
  return "unknown";
}

export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");

  if (!origin) {
    return false;
  }

  try {
    const parsedOrigin = new URL(origin);
    const requestOrigin = new URL(req.url);

    if (
      parsedOrigin.username ||
      parsedOrigin.password ||
      !["http:", "https:"].includes(parsedOrigin.protocol)
    ) {
      return false;
    }

    return parsedOrigin.origin === requestOrigin.origin;
  } catch {
    return false;
  }
}
