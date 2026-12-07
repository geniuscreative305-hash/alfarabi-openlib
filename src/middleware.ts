import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "af_session";

function getSecretBytes(): Uint8Array {
  const secret = (process.env.AUTH_SECRET ?? process.env.SESSION_SECRET ?? "").trim();
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET atau SESSION_SECRET belum dikonfigurasi.");
    }
    return new TextEncoder().encode("dev-only-alfarabi-open-library-secret-key-min-32-chars");
  }
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtectedDashboard = pathname.startsWith("/dashboard");
  const isProtectedAdmin = pathname.startsWith("/admin");

  if (!isProtectedDashboard && !isProtectedAdmin) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL("/", request.url);
    loginUrl.searchParams.set("auth", "login");
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const { payload } = await jwtVerify(token, getSecretBytes(), {
      algorithms: ["HS256"],
    });
    const role = typeof payload.role === "string" ? payload.role : "";

    if (isProtectedAdmin && role !== "ADMIN" && role !== "STAFF") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  } catch {
    const loginUrl = new URL("/", request.url);
    loginUrl.searchParams.set("auth", "login");
    loginUrl.searchParams.set("next", pathname);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};

