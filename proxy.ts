import { NextResponse, type NextRequest } from "next/server";
import { getIronSession } from "iron-session";
import { sessionOptions, type SessionData } from "@/lib/session";
import { isPublicPage, loginHref, safeNextPath } from "@/lib/access-rules";

// Default deny: every page needs a session except the few in isPublicPage (login, the set lists and each section's
// free preview set). This is only the first gate: pages and API routes check access again themselves, so a proxy
// bypass alone never exposes a test. API routes are not matched here; they answer 401 on their own.
export async function proxy(req: NextRequest) {
  const res = NextResponse.next();
  const session = await getIronSession<SessionData>(req, res, sessionOptions());
  const loggedIn = !!session.userId;
  const { pathname, search } = req.nextUrl;

  if (pathname === "/login") {
    if (!loggedIn) return res;
    return NextResponse.redirect(new URL(safeNextPath(req.nextUrl.searchParams.get("next")) ?? "/dashboard", req.url));
  }
  if (loggedIn || isPublicPage(pathname)) return res;
  return NextResponse.redirect(new URL(pathname === "/" ? "/login" : loginHref(pathname + search), req.url));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)"],
};
