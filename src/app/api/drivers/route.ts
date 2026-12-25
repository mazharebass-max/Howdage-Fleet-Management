import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const driverSchema = z.object({
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  licenseNo: z.string().trim().max(80).optional().or(z.literal(""))
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    const parsed = driverSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid driver name, phone number and licence number." }, { status: 400 });
    const data = parsed.data;
    const driver = await prisma.$transaction(async tx => {
      const created = await tx.driver.create({ data: {
        name: data.name, phone: data.phone || null, licenseNo: data.licenseNo || null
      }});
      await tx.auditLog.create({ data: { userId: session.id, action: "CREATE", entity: "Driver", entityId: created.id, details: { name: created.name } } });
      return created;
    });
    return NextResponse.json({ ok: true, driver: { id: driver.id, name: driver.name } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "This licence number is already registered." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to save this driver. Please try again." }, { status: 500 });
  }
}