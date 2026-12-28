import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const lineSchema = z.object({
  accountId: z.string().min(1),
  debit: z.coerce.number().min(0).max(999999999999),
  credit: z.coerce.number().min(0).max(999999999999),
  description: z.string().max(160).optional()
});
const schema = z.object({
  entryDate: z.string().datetime(),
  description: z.string().trim().min(3).max(240),
  lines: z.array(lineSchema).min(2).max(30)
});
const canPost = (role: string) => ["SUPER_ADMIN","ADMIN","FINANCE"].includes(role);

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const [accounts, entries] = await Promise.all([
    prisma.account.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    prisma.journalEntry.findMany({ take: 30, orderBy: { entryDate: "desc" }, include: { lines: { include: { account: true } } } })
  ]);
  return NextResponse.json({ accounts, entries });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!canPost(session.role)) return NextResponse.json({ error: "Your role cannot post accounting journals." }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid date, description and at least two journal lines." }, { status: 400 });
  const data = parsed.data;
  const lines = data.lines.filter(line => line.debit > 0 || line.credit > 0);
  if (lines.length < 2) return NextResponse.json({ error: "A journal needs at least two non-zero lines." }, { status: 400 });
  if (lines.some(line => line.debit > 0 && line.credit > 0)) return NextResponse.json({ error: "Each journal line must contain either a debit or a credit, not both." }, { status: 400 });
  const debit = lines.reduce((sum,line)=>sum+Math.round(line.debit*100),0);
  const credit = lines.reduce((sum,line)=>sum+Math.round(line.credit*100),0);
  if (debit !== credit || debit === 0) return NextResponse.json({ error: "Journal is not balanced. Total debits must equal total credits." }, { status: 400 });
  const accountIds = [...new Set(lines.map(line=>line.accountId))];
  const accounts = await prisma.account.findMany({ where: { id: { in: accountIds }, active: true } });
  if (accounts.length !== accountIds.length) return NextResponse.json({ error: "One or more selected accounts are inactive or unavailable." }, { status: 400 });
  const date = new Date(data.entryDate);
  const ref = "JE-" + date.toISOString().slice(0,10).replaceAll("-","") + "-" + crypto.randomUUID().slice(0,6).toUpperCase();
  try {
    const entry = await prisma.$transaction(async tx => {
      const created = await tx.journalEntry.create({ data: {
        reference: ref, entryDate: date, description: data.description, status: "POSTED",
        totalDebit: new Prisma.Decimal(debit).div(100), totalCredit: new Prisma.Decimal(credit).div(100),
        createdById: session.id, postedById: session.id, postedAt: new Date(),
        lines: { create: lines.map(line => ({
          accountId: line.accountId,
          debit: new Prisma.Decimal(Math.round(line.debit*100)).div(100),
          credit: new Prisma.Decimal(Math.round(line.credit*100)).div(100),
          description: line.description || null
        })) }
      }});
      await tx.auditLog.create({ data: { userId: session.id, action: "POST", entity: "JournalEntry", entityId: created.id, details: { reference: ref, total: debit/100, lines: lines.length } } });
      return created;
    });
    return NextResponse.json({ ok: true, reference: entry.reference }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to post journal. Please try again." }, { status: 500 });
  }
}
