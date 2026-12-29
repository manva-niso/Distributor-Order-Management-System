import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";

const PUBLIC_API_PATHS = new Set([
  "/api/auth/send-otp",
  "/api/auth/verify-otp",
  "/api/auth/register",
  "/api/auth/lookup-phone",
  "/api/auth/logout",
  "/api/auth/me",
]);

function isDeskOnlyApi(pathname: string): boolean {
  return (
    pathname.startsWith("/api/desk") ||
    pathname.startsWith("/api/setup") ||
    pathname.startsWith("/api/tally") ||
    pathname === "/api/auth/force-logout"
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  // Validate session if token present
  const session = token ? await verifySessionToken(token) : null;

  // 0. DENY-BY-DEFAULT ON /api/*
  if (pathname.startsWith("/api/")) {
    if (PUBLIC_API_PATHS.has(pathname)) {
      return NextResponse.next();
    }
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }
    if (isDeskOnlyApi(pathname) && session.role !== "desk") {
      return NextResponse.json(
        { success: false, error: "Forbidden: desk role required" },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  const isAuthRoute = pathname.startsWith("/login");
  const isDeskRoute = pathname.startsWith("/desk");
  const isSetupRoute = pathname.startsWith("/setup");
  const isPortalRoute =
    pathname.startsWith("/catalogue") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/quick-order") ||
    pathname.startsWith("/capture");

  // 1. Authenticated user visiting /login -> redirect to their designated seat
  if (isAuthRoute && session) {
    const dest = session.role === "desk" ? "/desk" : "/catalogue";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // 2. Unauthenticated user visiting protected routes -> redirect to /login
  if ((isPortalRoute || isDeskRoute || isSetupRoute) && !session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 3. STRICT SEAT ISOLATION ("Whatever seat you are in, you must remain in that seat"):
  // Seat A: Desk Operator (role === 'desk')
  // - Authorized seats: /desk, /setup, and /catalogue (for viewing, filling & managing wholesale catalog)
  // - If desk clerk attempts to enter customer buyer checkout routes (/quick-order, /cart, /orders),
  //   keep them strictly in their Order Desk workstation seat.
  const isCustomerBuyerRoute =
    pathname.startsWith("/cart") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/quick-order") ||
    pathname.startsWith("/capture");

  if (isCustomerBuyerRoute && session?.role === "desk") {
    return NextResponse.redirect(new URL("/desk", request.url));
  }

  // Seat B & C: Kirana Retailer (role === 'retailer') & Salesman Beat (role === 'salesman')
  // - Authorized seat: Kirana Portal (/catalogue, /quick-order, /cart, /orders)
  // - If a retailer or salesman attempts to enter /desk or /setup,
  //   keep them strictly in their Kirana buyer seat.
  if ((isDeskRoute || isSetupRoute) && session && session.role !== "desk") {
    return NextResponse.redirect(new URL("/catalogue", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    "/login",
    "/desk/:path*",
    "/setup/:path*",
    "/catalogue/:path*",
    "/cart/:path*",
    "/orders/:path*",
    "/quick-order/:path*",
    "/capture/:path*",
  ],
};
