import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const optionalNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    const body = await request.json();
    const bookingId = String(body.bookingId || "");
    if (!bookingId) return NextResponse.json({ error: "Select a booking." }, { status: 400 });
    const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { id: true, reference: true } });
    if (!booking) return NextResponse.json({ error: "The selected booking was not found." }, { status: 404 });

    const existing = await prisma.tripFuelRecord.findUnique({ where: { bookingId } });
    const estimatedDistanceKm = optionalNumber(body.estimatedDistanceKm) ?? existing?.estimatedDistanceKm ?? null;
    const fuelEfficiencyKmPerLitre = optionalNumber(body.fuelEfficiencyKmPerLitre) ?? existing?.fuelEfficiencyKmPerLitre ?? null;
    const fuelPricePerLitre = optionalNumber(body.fuelPricePerLitre) ?? (existing?.fuelPricePerLitre === null || existing?.fuelPricePerLitre === undefined ? null : Number(existing.fuelPricePerLitre));
    const actualDistanceKm = optionalNumber(body.actualDistanceKm) ?? existing?.actualDistanceKm ?? null;
    const actualLitres = optionalNumber(body.actualLitres) ?? existing?.actualLitres ?? null;
    const suppliedActualCost = optionalNumber(body.actualCost) ?? (existing?.actualCost === null || existing?.actualCost === undefined ? null : Number(existing.actualCost));
    if (estimatedDistanceKm !== null && estimatedDistanceKm <= 0) return NextResponse.json({ error: "Estimated distance must be greater than zero." }, { status: 400 });
    if (fuelEfficiencyKmPerLitre !== null && fuelEfficiencyKmPerLitre <= 0) return NextResponse.json({ error: "Fuel efficiency must be greater than zero." }, { status: 400 });
    if (fuelPricePerLitre !== null && fuelPricePerLitre <= 0) return NextResponse.json({ error: "Fuel price must be greater than zero." }, { status: 400 });
    if (actualLitres !== null && actualLitres <= 0) return NextResponse.json({ error: "Actual fuel litres must be greater than zero." }, { status: 400 });
    const estimatedLitres = estimatedDistanceKm !== null && fuelEfficiencyKmPerLitre !== null ? estimatedDistanceKm / fuelEfficiencyKmPerLitre : null;
    const estimatedCost = estimatedLitres !== null && fuelPricePerLitre !== null ? estimatedLitres * fuelPricePerLitre : null;
    const actualCost = suppliedActualCost ?? (actualLitres !== null && fuelPricePerLitre !== null ? actualLitres * fuelPricePerLitre : null);
    const notes = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 1000) : existing?.notes ?? null;

    const record = await prisma.tripFuelRecord.upsert({
      where: { bookingId },
      create: {
        bookingId, estimatedDistanceKm, fuelEfficiencyKmPerLitre,
        fuelPricePerLitre: fuelPricePerLitre === null ? null : new Prisma.Decimal(fuelPricePerLitre.toFixed(3)),
        estimatedLitres, estimatedCost: estimatedCost === null ? null : new Prisma.Decimal(estimatedCost.toFixed(2)),
        actualDistanceKm, actualLitres,
        actualCost: actualCost === null ? null : new Prisma.Decimal(actualCost.toFixed(2)),
        notes, source: "MANUAL"
      },
      update: {
        estimatedDistanceKm, fuelEfficiencyKmPerLitre,
        fuelPricePerLitre: fuelPricePerLitre === null ? null : new Prisma.Decimal(fuelPricePerLitre.toFixed(3)),
        estimatedLitres, estimatedCost: estimatedCost === null ? null : new Prisma.Decimal(estimatedCost.toFixed(2)),
        actualDistanceKm, actualLitres,
        actualCost: actualCost === null ? null : new Prisma.Decimal(actualCost.toFixed(2)),
        notes, source: "MANUAL"
      }
    });
    await prisma.auditLog.create({
      data: { userId: session.id, action: "UPSERT", entity: "TripFuelRecord", entityId: record.id, details: { bookingReference: booking.reference, source: "MANUAL" } }
    });
    return NextResponse.json({ ok: true, bookingReference: booking.reference, estimatedLitres, estimatedCost, actualCost });
  } catch {
    return NextResponse.json({ error: "Unable to save the trip fuel record." }, { status: 500 });
  }
}
