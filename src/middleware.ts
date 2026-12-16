import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/session-edge";

const ROLE_HOME: Record<string, string> = {
  patient: "/dashboard/patient",
  operator: "/dashboard/operator",
  admin: "/dashboard/admin",
};

/**
 * Role-based route protection (Challenge 3 companion):
 * - /dashboard/* and /profile require a valid JWT; dashboard segments are role-scoped.
 * - /login and /register redirect authenticated users to their dashboard.
 * - /payment/checkout/* requires authentication.
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isPrivate =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/payment/checkout");

  if (isAuthPage && session) {
    return NextResponse.redirect(new URL(ROLE_HOME[session.role] || "/", req.url));
  }

  if (isPrivate && !session) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  if (pathname.startsWith("/dashboard") && session) {
    const segment = pathname.split("/")[2];
    if (segment && ROLE_HOME[segment] && segment !== session.role) {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role] || "/", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/profile/:path*", "/payment/checkout/:path*", "/login", "/register"],
};
