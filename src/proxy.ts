import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

// Next 16 "proxy" (formerly middleware). Convenience only: send logged-out visitors
// to /login before rendering. It is NOT the security check — requireRole() is.
export async function proxy(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (token) return NextResponse.next();

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname); // come back here after login
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/host/:path*", "/agent/:path*", "/admin/:path*", "/account/:path*"],
};
