import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/login", "/auth/", "/api/cron/", "/api/tiktok/callback", "/api/integrations/tiktok/callback"];

/** Until Google sign-in is turned on (AUTH_MODE=google), the site is open, or behind one shared password. */
function basicAuth(request: NextRequest): NextResponse {
  const pass = process.env.BASIC_AUTH_PASSWORD;
  const path = request.nextUrl.pathname;
  if (!pass || ["/api/cron/", "/api/tiktok/callback", "/api/integrations/tiktok/callback"].some((p) => path.startsWith(p))) {
    return NextResponse.next();
  }
  const header = request.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const [, given] = atob(encoded).split(":");
    if (given === pass) return NextResponse.next();
  }
  return new NextResponse("Cần mật khẩu", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="KOC Live Tracker"' } });
}

export async function proxy(request: NextRequest) {
  if (process.env.AUTH_MODE !== "google" && process.env.AUTH_MODE !== "password") return basicAuth(request);
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  // Verifies the session token locally (ES256 keys) and refreshes it when it is about to expire.
  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  if (!data?.claims?.sub && !PUBLIC.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = path === "/" || path.startsWith("/api/") ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
