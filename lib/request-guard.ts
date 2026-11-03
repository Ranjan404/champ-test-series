// Small request checks shared by API routes.

/**
 * Blocks cross-site form/fetch posts (CSRF): a browser request whose Origin is another site is refused.
 * Requests without an Origin header (non-browser clients, old browsers) pass; the session cookie is SameSite=Lax as well.
 */
export function isSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host") || new URL(req.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The client's IP as reported by the hosting proxy, for rate limits. */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";

const hits = new Map<string, { count: number; resetAt: number }>();

/**
 * Fixed-window rate limit kept in memory: true while `key` has made at most `limit` calls in the current window.
 * Per server instance only, so it slows down abuse rather than giving an exact global count.
 */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const cur = hits.get(key);
  if (!cur || cur.resetAt <= now) {
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  cur.count++;
  return cur.count <= limit;
}
