import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/login") || pathname.startsWith("/setup") || pathname.startsWith("/api/auth") || pathname.startsWith("/api/setup") || pathname.startsWith("/_next") || pathname === "/favicon.ico") return NextResponse.next();
  const token = request.cookies.get("howdage_session")?.value;
  if (!token) return NextResponse.redirect(new URL("/login", request.url));
  try {
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 32) throw new Error("AUTH_SECRET missing");
    await jwtVerify(token, new TextEncoder().encode(secret));
    return NextResponse.next();
  } catch { return NextResponse.redirect(new URL("/login", request.url)); }
}
export const config = { matcher: ["/((?!.*\\.).*)"] };
