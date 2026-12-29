import Link from "next/link";
import AppSidebar from "../app-sidebar";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import BookingForm from "./booking-form";
import ConvertToInvoiceButton from "./convert-to-invoice-button";
import TripWorkflow from "./trip-workflow";

export const dynamic = "force-dynamic";
const dateFormat = (date: Date) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
const money = (value: unknown) => value == null ? "—" : `SAR ${Number(value).toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function BookingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  await Promise.all([["1000","Cash on hand","ASSET"],["1010","Bank accounts","ASSET"],["1100","Accounts receivable","ASSET"],["2100","VAT payable","LIABILITY"],["4000","Transport service revenue","REVENUE"]].map(([code,name,type])=>prisma.account.upsert({where:{code},update:{},create:{code,name,type:type as "ASSET"|"LIABILITY"|"REVENUE",system:true}})));
  const canIssueInvoice=["SUPER_ADMIN","ADMIN","FINANCE"].includes(session.role);
  const [customers, vehicles, drivers, bookings, accounts] = await Promise.all([
    prisma.customer.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.vehicle.findMany({ where: { active: true }, orderBy: { registration: "asc" }, select: { id: true, registration: true, type: true, capacity: true } }),
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.booking.findMany({ take: 100, orderBy: { createdAt: "desc" }, include: { customer: true, vehicle: true, driver: true, invoice: true } }),
    prisma.account.findMany({where:{active:true,code:{in:["1000","1010"]}},orderBy:{code:"asc"},select:{id:true,code:true,name:true}})
  ]);
  return <div className="appShell"><AppSidebar active="bookings" email={session.email} role={session.role}/>
    <main className="mainArea"><header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Bookings</b></div><div className="topRight"><span className="liveDot"/> System online</div></header>
      <div className="dashboardContent"><div className="welcomeRow"><div><div className="eyebrow">TRIP MANAGEMENT</div><h1>Bookings</h1><p>Create and manage customer transport bookings, assignments and charges.</p></div><a href="#new-booking" className="primaryBtn">＋ New booking</a></div>
        <section className="bookingStats"><div><small>Total bookings</small><b>{bookings.length}</b></div><div><small>Confirmed</small><b>{bookings.filter(b=>b.status==="CONFIRMED").length}</b></div><div><small>Dispatched</small><b>{bookings.filter(b=>b.status==="DISPATCHED").length}</b></div><div><small>Completed</small><b>{bookings.filter(b=>b.status==="COMPLETED").length}</b></div></section>
        <section className="panel bookingListPanel"><div className="panelHead"><div><h2>All bookings</h2><p>Most recent bookings first · showing up to 100 records</p></div></div>{bookings.length ? <div className="tableWrap"><table><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>ROUTE</th><th>PICKUP</th><th>VEHICLE / DRIVER</th><th>CHARGE</th><th>STATUS</th><th>OPERATIONAL WORKFLOW</th><th>SALES INVOICE</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td className="refCell">{b.reference}</td><td>{b.customer.name}</td><td>{b.origin} → {b.destination}<div className="mutedCell">{b.passengers} passenger(s)</div></td><td>{dateFormat(b.pickupAt)}</td><td>{b.vehicle?.registration || "Unassigned"}<div className="mutedCell">{b.driver?.name || "No driver"}</div></td><td>{money(b.revenue)}</td><td><span className={`statusPill ${b.status.toLowerCase()}`}>{b.status}</span></td><td><TripWorkflow bookingId={b.id} workflowStage={b.workflowStage} status={b.status}/></td><td>{b.invoice ? <span className="statusPill confirmed">{b.invoice.invoiceNumber}</span> : b.status==="COMPLETED" ? canIssueInvoice?<ConvertToInvoiceButton bookingId={b.id} accounts={accounts} customers={customers} bookingCustomerId={b.customerId}/>:<span className="mutedCell">Finance access required</span> : <span className="mutedCell">Invoice available after station return</span>}</td></tr>)}</tbody></table></div> : <div className="emptyState"><span className="emptyIcon">▤</span><b>No bookings recorded</b><p>Create your first booking using the form below.</p></div>}</section>
        <section id="new-booking" className="panel newBookingPanel"><div className="panelHead"><div><h2>Create a new booking</h2><p>Enter trip information and assign resources when available.</p></div></div>{customers.length ? <BookingForm customers={customers} vehicles={vehicles} drivers={drivers}/> : <div className="formAlert errorAlert">There are no active customers yet. Add a customer before creating a booking.</div>}</section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> PHASE 1</footer>
      </div></main></div>;
}
