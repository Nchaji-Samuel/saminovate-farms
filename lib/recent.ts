const KEY = "sf_recently_viewed";

export function getRecentIds(): number[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is number => Number.isInteger(n))
      .slice(0, 12);
  } catch {
    return [];
  }
}

export function addRecentlyViewed(id: number) {
  try {
    const ids = [id, ...getRecentIds().filter((i) => i !== id)].slice(0, 12);
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable: ignore
  }
}