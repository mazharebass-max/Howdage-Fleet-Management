import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const canManage = (role: string) => ["SUPER_ADMIN", "ADMIN", "FINANCE"].includes(role);
const commissionSchema = z.object({
  bookingId: z.string().min(1),
  amount: z.coerce.number().positive().max(99999999.99),
  notes: z.string().max(500).optional()
});
const paymentSchema = z.object({
  commissionId: z.string().min(1),
  amount: z.coerce.number().positive().max(99999999.99),
  paidAt: z.string().optional().or(z.literal("")),
  method: z.string().max(60).optional(),
  notes: z.string().max(500).optional()
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const [commissions, drivers, completedBookings] = await Promise.all([
    prisma.driverCommission.findMany({
      orderBy: { createdAt: "desc" },
      include: { driver: true, booking: { include: { customer: true, vehicle: true } }, payments: { orderBy: { paidAt: "desc" } } }
    }),
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.booking.findMany({
      where: { status: "COMPLETED", driverId: { not: null }, commission: null },
      orderBy: { pickupAt: "desc" }, take: 200,
      include: { driver: true, customer: true, vehicle: true }
    })
  ]);
  return NextResponse.json({ commissions, drivers, completedBookings });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!canManage(session.role)) return NextResponse.json({ error: "Only Finance or an administrator can manage driver commissions." }, { status: 403 });
  const parsed = commissionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Select a completed trip and enter a valid commission amount." }, { status: 400 });
  const booking = await prisma.booking.findUnique({ where: { id: parsed.data.bookingId }, include: { driver: true } });
  if (!booking || booking.status !== "COMPLETED" || !booking.driverId || !booking.driver) {
    return NextResponse.json({ error: "Commission can only be recorded for a completed trip with an assigned driver." }, { status: 400 });
  }
  const reference = "DC-" + new Date().toISOString().slice(0,10).replaceAll("-", "") + "-" + crypto.randomUUID().slice(0,6).toUpperCase();
  try {
    const commission = await prisma.$transaction(async tx => {
      const created = await tx.driverCommission.create({ data: {
        reference, bookingId: booking.id, driverId: booking.driverId!, amount: new Prisma.Decimal(parsed.data.amount.toFixed(2)),
        notes: parsed.data.notes || null, createdById: session.id
      }});
      await tx.auditLog.create({ data: { userId: session.id, action: "CREATE", entity: "DriverCommission", entityId: created.id, details: { reference, booking: booking.reference, amount: parsed.data.amount } } });
      return created;
    });
    return NextResponse.json({ ok: true, commission: { id: commission.id, reference: commission.reference } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "A commission may already exist for this trip, or the record could not be saved." }, { status: 409 });
  }
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!canManage(session.role)) return NextResponse.json({ error: "Only Finance or an administrator can record commission payments." }, { status: 403 });
  const parsed = paymentSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid payment amount." }, { status: 400 });
  const data = parsed.data;
  try {
    const result = await prisma.$transaction(async tx => {
      const commission = await tx.driverCommission.findUnique({ where: { id: data.commissionId }, include: { payments: true } });
      if (!commission) throw new Error("Commission record not found.");
      const alreadyPaid = commission.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      const remaining = Math.round((Number(commission.amount) - alreadyPaid) * 100) / 100;
      const amount = Math.round(data.amount * 100) / 100;
      if (amount <= 0 || amount > remaining + 0.001) throw new Error("Payment exceeds the outstanding commission balance.");
      const reference = "DCP-" + new Date().toISOString().slice(0,10).replaceAll("-", "") + "-" + crypto.randomUUID().slice(0,6).toUpperCase();
      const payment = await tx.driverCommissionPayment.create({ data: {
        reference, commissionId: commission.id, driverId: commission.driverId,
        amount: new Prisma.Decimal(amount.toFixed(2)), paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
        method: data.method || null, notes: data.notes || null, recordedById: session.id
      }});
      const newPaid = Math.round((alreadyPaid + amount) * 100) / 100;
      const status = newPaid >= Number(commission.amount) - 0.001 ? "PAID" : "PARTIALLY_PAID";
      await tx.driverCommission.update({ where: { id: commission.id }, data: { status } });
      await tx.auditLog.create({ data: { userId: session.id, action: "PAYMENT", entity: "DriverCommission", entityId: commission.id, details: { reference: payment.reference, amount, status } } });
      return { reference: payment.reference, status };
    });
    return NextResponse.json({ ok: true, payment: result }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to record payment." }, { status: 400 });
  }
}
