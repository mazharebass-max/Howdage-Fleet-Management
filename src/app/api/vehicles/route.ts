import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const vehicleSchema = z.object({
  registration: z.string().trim().min(2).max(40),
  type: z.string().trim().min(2).max(100),
  capacity: z.coerce.number().int().min(1).max(200)
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const vehicles = await prisma.vehicle.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ vehicles });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    const parsed = vehicleSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid registration number, vehicle type and passenger capacity." }, { status: 400 });
    const data = parsed.data;
    const existing = await prisma.vehicle.findUnique({ where: { registration: data.registration } });
    if (existing) return NextResponse.json({ error: "A vehicle with this registration number already exists." }, { status: 409 });
    const vehicle = await prisma.$transaction(async tx => {
      const created = await tx.vehicle.create({ data: {
        registration: data.registration,
        type: data.type,
        capacity: data.capacity
      }});
      await tx.auditLog.create({ data: {
        userId: session.id, action: "CREATE", entity: "Vehicle", entityId: created.id,
        details: { registration: created.registration, type: created.type, capacity: created.capacity }
      }});
      return created;
    });
    return NextResponse.json({ ok: true, vehicle: { id: vehicle.id, registration: vehicle.registration } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to save this vehicle. Please try again." }, { status: 500 });
  }
}
