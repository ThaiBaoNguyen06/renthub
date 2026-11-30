import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

const SEARCH_PATH = "/thue-nha-quan-7";

// Next 16 "proxy" (formerly middleware). Runs before rendering, so it can answer with a real redirect.
export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith(SEARCH_PATH)) return cleanSearchUrl(req);

  // Dashboards: convenience only, send logged-out visitors to /login before rendering.
  // It is NOT the security check — requireRole() is.
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (token) return NextResponse.next();

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname); // come back here after login
  return NextResponse.redirect(loginUrl);
}

/**
 * The search form submits /thue-nha-quan-7?phuong=tan-hung&loai=&gia=.
 * Redirect (308) to the clean URL /thue-nha-quan-7/tan-hung, dropping empty fields,
 * so every search has exactly one address.
 */
function cleanSearchUrl(req: NextRequest) {
  const url = req.nextUrl.clone();
  let changed = false;

  for (const [key, value] of [...url.searchParams]) {
    if (value === "") {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  const ward = url.searchParams.get("phuong");
  if (url.pathname === SEARCH_PATH && ward && /^[a-z0-9-]{1,80}$/.test(ward)) {
    url.pathname = `${SEARCH_PATH}/${ward}`;
    url.searchParams.delete("phuong");
    changed = true;
  }
  return changed ? NextResponse.redirect(url, 308) : NextResponse.next();
}

export const config = {
  matcher: ["/host/:path*", "/agent/:path*", "/admin/:path*", "/account/:path*", "/thue-nha-quan-7/:path*"],
};
