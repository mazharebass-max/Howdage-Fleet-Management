import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const customerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  taxNumber: z.string().trim().max(80).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal(""))
});
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const parsed = customerSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid customer name and email address." }, { status: 400 });
  try {
    const d = parsed.data;
    const customer = await prisma.$transaction(async tx => {
      const created = await tx.customer.create({ data: {
        name: d.name, phone: d.phone || null, email: d.email || null,
        taxNumber: d.taxNumber || null, address: d.address || null
      }});
      await tx.auditLog.create({ data: { userId: session.id, action: "CREATE", entity: "Customer", entityId: created.id, details: { name: created.name } } });
      return created;
    });
    return NextResponse.json({ ok: true, customer: { id: customer.id, name: customer.name } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to save this customer. Please check whether the customer already exists and try again." }, { status: 500 });
  }
}
