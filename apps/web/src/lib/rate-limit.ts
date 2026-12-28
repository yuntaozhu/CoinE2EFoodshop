const WINDOW_STORE = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests = 20, windowMs = 60_000): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const timestamps = (WINDOW_STORE.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    WINDOW_STORE.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }
  timestamps.push(now);
  WINDOW_STORE.set(key, timestamps);
  return { allowed: true, remaining: maxRequests - timestamps.length };
}
