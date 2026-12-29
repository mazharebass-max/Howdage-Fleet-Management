import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function calculateDriverCommission(origin: string, destination: string): number {
  const normalize = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const classify = (value: string) => {
    const place = normalize(value);
    if (/\b(makkah|mecca|mka)\b/.test(place)) return "makkah";
    if (/\b(jeddah|jed|kaia)\b/.test(place) || place.includes("jeddah airport") || place.includes("king abdulaziz international airport")) return "jeddah";
    if (/\b(madinah|madina|medina)\b/.test(place)) return "madinah";
    return "";
  };
  const from = classify(origin), to = classify(destination);
  if (!from || !to || from === to) return 0;
  if ((from === "makkah" && to === "jeddah") || (from === "jeddah" && to === "makkah")) return 30;
  if ((from === "madinah" && (to === "makkah" || to === "jeddah")) || (to === "madinah" && (from === "makkah" || from === "jeddah"))) return 70;
  return 0;
}
const schema = z.object({
  customerId: z.string().min(1),
  origin: z.string().trim().min(2).max(160),
  destination: z.string().trim().min(2).max(160),
  pickupAt: z.string().datetime(),
  returnAt: z.string().datetime().optional().or(z.literal("")),
  passengers: z.coerce.number().int().min(1).max(200),
  vehicleId: z.string().optional().or(z.literal("")),
  driverId: z.string().optional().or(z.literal("")),
  revenue: z.string().optional().or(z.literal("")),
  estimatedCost: z.string().optional().or(z.literal("")),
  driverCommissionAmount: z.string().optional().or(z.literal("")),
  mapTotalDistanceKm: z.string().optional().or(z.literal("")),
  mapTotalDurationMinutes: z.string().optional().or(z.literal("")),
  mapRouteJson: z.string().optional().or(z.literal("")),
  notes: z.string().max(2000).optional(),
  status: z.enum(["DRAFT", "CONFIRMED"]).default("DRAFT")
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please complete the required booking details correctly." }, { status: 400 });
    const data = parsed.data;
    const pickupAt = new Date(data.pickupAt);
    const returnAt = data.returnAt ? new Date(data.returnAt) : null;
    if (returnAt && returnAt <= pickupAt) return NextResponse.json({ error: "Return time must be after pickup time." }, { status: 400 });
    const customer = await prisma.customer.findFirst({ where: { id: data.customerId, active: true } });
    if (!customer) return NextResponse.json({ error: "Select an active customer." }, { status: 400 });
    if (data.vehicleId) {
      const vehicle = await prisma.vehicle.findFirst({ where: { id: data.vehicleId, active: true } });
      if (!vehicle) return NextResponse.json({ error: "The selected vehicle is not active." }, { status: 400 });
      if (data.passengers > vehicle.capacity) return NextResponse.json({ error: `Passenger count exceeds vehicle capacity (${vehicle.capacity}).` }, { status: 400 });
    }
    const calculatedCommission = calculateDriverCommission(data.origin, data.destination);
    const mapDistance = data.mapTotalDistanceKm ? Number(data.mapTotalDistanceKm) : null;
    const mapDuration = data.mapTotalDurationMinutes ? Number(data.mapTotalDurationMinutes) : null;
    if ((mapDistance !== null && (!Number.isFinite(mapDistance) || mapDistance <= 0)) || (mapDuration !== null && (!Number.isFinite(mapDuration) || mapDuration <= 0))) return NextResponse.json({ error: "Invalid Google Maps route estimate." }, { status: 400 });
    let mapRoute: Prisma.InputJsonValue | undefined;
    if (data.mapRouteJson) { try { mapRoute = JSON.parse(data.mapRouteJson) as Prisma.InputJsonValue; } catch { return NextResponse.json({ error: "Invalid route details. Recalculate the map route." }, { status: 400 }); } }
    if (data.driverId) {
      const driver = await prisma.driver.findFirst({ where: { id: data.driverId, active: true } });
      if (!driver) return NextResponse.json({ error: "The selected driver is not active." }, { status: 400 });
    }
    const end = returnAt || new Date(pickupAt.getTime() + 60 * 60 * 1000);
    const overlap = { lt: end };
    const startsBeforeEnd = { gt: pickupAt };
    const conflictWhere: Prisma.BookingWhereInput = { status: { in: ["CONFIRMED", "DISPATCHED"] }, pickupAt: overlap, OR: [{ returnAt: startsBeforeEnd }, { returnAt: null }] };
    if (data.vehicleId) {
      const conflict = await prisma.booking.findFirst({ where: { ...conflictWhere, vehicleId: data.vehicleId } });
      if (conflict) return NextResponse.json({ error: "The selected vehicle already has a booking during this period." }, { status: 409 });
    }
    if (data.driverId) {
      const conflict = await prisma.booking.findFirst({ where: { ...conflictWhere, driverId: data.driverId } });
      if (conflict) return NextResponse.json({ error: "The selected driver already has a booking during this period." }, { status: 409 });
    }
    const datePart = new Date().toISOString().slice(0,10).replaceAll("-","");
    const reference = `HDG-${datePart}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    const booking = await prisma.$transaction(async tx => {
      const created = await tx.booking.create({ data: {
        reference, customerId: data.customerId, origin: data.origin, destination: data.destination,
        pickupAt, returnAt, passengers: data.passengers, vehicleId: data.vehicleId || null,
        driverId: data.driverId || null, revenue: data.revenue ? data.revenue : null,
        estimatedCost: data.estimatedCost ? data.estimatedCost : null, mapTotalDistanceKm: mapDistance, mapTotalDurationMinutes: mapDuration, ...(mapRoute ? { mapRouteJson: mapRoute } : {}), notes: data.notes || null, status: data.status
      }, include: { customer: true, vehicle: true, driver: true } });
      if (calculatedCommission > 0 && created.driverId) {
        const commissionReference = "DC-" + new Date().toISOString().slice(0,10).replaceAll("-", "") + "-" + crypto.randomUUID().slice(0,6).toUpperCase();
        await tx.driverCommission.create({ data: { reference: commissionReference, bookingId: created.id, driverId: created.driverId, amount: new Prisma.Decimal(calculatedCommission.toFixed(2)), createdById: session.id } });
      }
      await tx.auditLog.create({ data: { userId: session.id, action: "CREATE", entity: "Booking", entityId: created.id, details: { reference: created.reference, status: created.status, driverCommissionAmount: calculatedCommission || null } } });
      return created;
    });
    return NextResponse.json({ ok: true, booking: { id: booking.id, reference: booking.reference } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to save the booking. Please try again." }, { status: 500 });
  }
}
