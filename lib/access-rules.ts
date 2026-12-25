// Who may open what without logging in. No imports on purpose: proxy.ts, pages and API routes all read these rules.

/** The one set per section that guests may take without logging in ("free preview"). Change the number to switch sets. */
export const FREE_PREVIEW = { pyq: 1, gk: 1 } as const;
export type PreviewSection = keyof typeof FREE_PREVIEW;

export const isFreePreview = (section: PreviewSection, setId: number) => FREE_PREVIEW[section] === setId;

/** Set list pages guests may browse (they see the sets, but only the free preview set can be started). */
export const BROWSE_PAGES = ["/practice", "/pyq", "/full-length", "/tre4", "/gk", "/daily"] as const;

/**
 * Pages anyone may open. Everything else needs a session (default deny), so a new page is private unless it is added here.
 * Pages and API routes check access again themselves; this list only decides where the proxy sends logged-out visitors.
 */
export function isPublicPage(pathname: string) {
  if (pathname === "/login") return true;
  if ((BROWSE_PAGES as readonly string[]).includes(pathname)) return true;
  return Object.entries(FREE_PREVIEW).some(([section, id]) => pathname === `/${section}/${id}` || pathname === `/${section}/${id}/result`);
}

/**
 * A same-site path to go to after login, or null. Rejects absolute URLs, protocol-relative "//host",
 * backslash tricks ("/\host" is "//host" to browsers), control characters and the login page itself.
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(raw)) return null;
  try {
    const base = "http://same-site.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base || url.pathname === "/login") return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

/** The login page, asking to come back to `path` afterwards. */
export const loginHref = (path: string) => {
  const next = safeNextPath(path);
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
};
