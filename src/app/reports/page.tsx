import Link from "next/link";
import AppSidebar from "../app-sidebar";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import ReportCenter from "./report-center";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [bookings, fleetVehicles, fuelRecordsRaw] = await Promise.all([prisma.booking.findMany({
    orderBy: { pickupAt: "desc" },
    include: { vehicle: true, driver: true, customer: true }
  }), prisma.vehicle.findMany({ where: { active: true }, orderBy: { registration: "asc" }, select: { id: true, registration: true, type: true, capacity: true } }), prisma.tripFuelRecord.findMany({ orderBy: { createdAt: "desc" }, include: { booking: { include: { customer: true, vehicle: true, driver: true } } } })]);

  const cashLines = await prisma.journalLine.findMany({where:{journalEntry:{status:"POSTED"},account:{code:{in:["1000","1010"]}}},include:{account:true,journalEntry:{include:{lines:{include:{account:true}}}}},orderBy:{journalEntry:{entryDate:"asc"}}});
  const ledgerLinesRaw = await prisma.journalLine.findMany({where:{journalEntry:{status:"POSTED"}},include:{account:true,journalEntry:true},orderBy:[{journalEntry:{entryDate:"asc"}},{id:"asc"}]});
  const ledgerRows = ledgerLinesRaw.map(line=>({id:line.id,date:line.journalEntry.entryDate.toISOString(),reference:line.journalEntry.reference,description:line.journalEntry.description,lineDescription:line.description||"",accountId:line.accountId,accountCode:line.account.code,accountName:line.account.name,accountType:line.account.type,debit:Number(line.debit),credit:Number(line.credit)}));
  const customerNames = await prisma.customer.findMany({where:{active:true},orderBy:{name:"asc"},select:{name:true}});
  const cashBookRows = cashLines.map(line=>({id:line.id,date:line.journalEntry.entryDate.toISOString(),reference:line.journalEntry.reference,description:line.journalEntry.description,cashAccountCode:line.account.code,cashAccountName:line.account.name,debit:Number(line.debit),credit:Number(line.credit),counterAccounts:line.journalEntry.lines.filter(other=>other.id!==line.id).map(other=>other.account.code+" · "+other.account.name).join(", ")}));
  const commissionRecords = await prisma.driverCommission.findMany({ orderBy: { createdAt: "desc" }, include: { driver: true, booking: { include: { customer: true } }, payments: { orderBy: { paidAt: "desc" } } } });
  const commissionRows = commissionRecords.map(c => ({ id:c.id, reference:c.reference, bookingReference:c.booking.reference, customer:c.booking.customer?.name || "Unknown customer", driver:c.driver.name, tripDate:c.booking.pickupAt.toISOString(), amount:Number(c.amount), paid:c.payments.reduce((sum,p)=>sum+Number(p.amount),0), status:c.status }));

  const fuelRows = fuelRecordsRaw.map(f => ({ id:f.id, bookingId:f.bookingId, bookingReference:f.booking.reference, customer:f.booking.customer?.name || "Unknown customer", vehicle:f.booking.vehicle?.registration || "Not assigned", driver:f.booking.driver?.name || "Not assigned", tripDate:f.booking.pickupAt.toISOString(), origin:f.booking.origin, destination:f.booking.destination, estimatedDistanceKm:f.estimatedDistanceKm, fuelEfficiencyKmPerLitre:f.fuelEfficiencyKmPerLitre, fuelPricePerLitre:f.fuelPricePerLitre===null?null:Number(f.fuelPricePerLitre), estimatedLitres:f.estimatedLitres, estimatedCost:f.estimatedCost===null?null:Number(f.estimatedCost), actualDistanceKm:f.actualDistanceKm, actualLitres:f.actualLitres, actualCost:f.actualCost===null?null:Number(f.actualCost), source:f.source }));
  const fuelBookings = bookings.map(b=>({ id:b.id, reference:b.reference, vehicle:b.vehicle?.registration||"Not assigned", driver:b.driver?.name||"Not assigned", pickupAt:b.pickupAt.toISOString(), status:b.status, mapTotalDistanceKm:b.mapTotalDistanceKm }));

  const rows = bookings.map((b) => ({
    id: b.id,
    reference: b.reference,
    customer: b.customer?.name || "Unknown customer",
    vehicle: b.vehicle?.registration || "Not assigned",
    vehicleType: b.vehicle?.type || "Unassigned",
    driver: b.driver?.name || "Not assigned",
    origin: b.origin,
    destination: b.destination,
    pickupAt: b.pickupAt.toISOString(),
    returnAt: b.returnAt?.toISOString() || null,
    status: b.status,
    passengers: b.passengers,
    revenue: Number(b.revenue || 0),
    actualCost: b.actualCost === null ? null : Number(b.actualCost),
    estimatedCost: b.estimatedCost === null ? null : Number(b.estimatedCost),
  }));

  return <div className="appShell">
    <AppSidebar active="reports" email={session.email} role={session.role}/>
    <main className="mainArea">
      <header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Reports & Analytics</b></div><div className="topRight"><span className="liveDot"/> Management intelligence</div></header>
      <ReportCenter rows={rows} commissionRows={commissionRows} fleetVehicles={fleetVehicles} cashBookRows={cashBookRows} ledgerRows={ledgerRows} customerNames={customerNames.map(c=>c.name)} fuelRows={fuelRows} fuelBookings={fuelBookings} generatedAt={new Date().toISOString()} />
    </main>
  </div>;
}
