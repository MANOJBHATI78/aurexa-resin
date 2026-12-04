import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "aurexa_admin_session";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Pass the concrete page path down to server components (used by PageSchemas)
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);

  // Content negotiation: serve the Markdown site summary (/llms.txt) to AI
  // agents that explicitly ask for text/markdown instead of HTML
  const accept = req.headers.get("accept") || "";
  const isAssetOrSpecial =
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/feeds") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/llms.txt" ||
    pathname === "/favicon.ico" ||
    /\.(xml|txt|json|ico|jpe?g|png|webp|svg|gif|mp4|webm)$/i.test(pathname);
  if (req.method === "GET" && accept.includes("text/markdown") && !isAssetOrSpecial) {
    const mdUrl = req.nextUrl.clone();
    mdUrl.pathname = "/llms.txt";
    mdUrl.search = "";
    return NextResponse.rewrite(mdUrl);
  }

  // Protect /admin routes (full token verification happens server-side in layout/API)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (!token) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }

  // Security headers
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-XSS-Protection", "1; mode=block");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads).*)"],
};
