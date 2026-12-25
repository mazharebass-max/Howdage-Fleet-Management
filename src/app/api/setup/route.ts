import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, sessionCookieName } from "@/lib/session";

const schema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().email(), password: z.string().min(12).max(128), setupToken: z.string().min(1) });
function safeEqual(a: string, b: string) {
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid name, email and password (at least 12 characters)." }, { status: 400 });
    const expected = process.env.BOOTSTRAP_SECRET;
    const adminEmail = (process.env.ADMIN_EMAIL || "Mazhar.ebass@gmail.com").trim().toLowerCase();
    if (!expected || !safeEqual(parsed.data.setupToken, expected)) return NextResponse.json({ error: "Setup token is invalid." }, { status: 403 });
    if (parsed.data.email.trim().toLowerCase() !== adminEmail) return NextResponse.json({ error: "Use the configured administrator email." }, { status: 403 });
    const count = await prisma.user.count();
    if (count > 0) return NextResponse.json({ error: "Initial setup is already complete. Please sign in." }, { status: 409 });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({ data: { name: parsed.data.name, email: adminEmail, passwordHash, role: "SUPER_ADMIN", active: true } });
    const token = await createSession(user);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(sessionCookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
    return response;
  } catch {
    return NextResponse.json({ error: "Initial setup could not be completed. Check database configuration." }, { status: 500 });
  }
}
