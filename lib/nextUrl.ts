export function safeNext(
  raw: string | null | undefined,
  fallback = "/account"
): string {
  if (!raw) return fallback;
  if (raw.length > 200) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (raw.includes("\\") || /[\r\n]/.test(raw)) return fallback;
  if (raw.startsWith("/api")) return fallback;
  return raw;
}