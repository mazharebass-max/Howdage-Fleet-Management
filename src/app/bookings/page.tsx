import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import BookingForm from "./booking-form";

export const dynamic = "force-dynamic";
const dateFormat = (date: Date) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
const money = (value: unknown) => value == null ? "—" : `SAR ${Number(value).toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function BookingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const [customers, vehicles, drivers, bookings] = await Promise.all([
    prisma.customer.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.vehicle.findMany({ where: { active: true }, orderBy: { registration: "asc" }, select: { id: true, registration: true, type: true, capacity: true } }),
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.booking.findMany({ take: 100, orderBy: { createdAt: "desc" }, include: { customer: true, vehicle: true, driver: true } })
  ]);
  return <div className="appShell"><aside className="sidebar"><Link target="_blank" rel="noopener noreferrer" className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link><div className="sideDivider"/><div className="navGroup"><div className="navTitle">WORKSPACE</div><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/">▦　Dashboard</Link><Link target="_blank" rel="noopener noreferrer" className="navItem active" href="/bookings">▤　Bookings</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/dispatch">⇄　Dispatch</Link></div><div className="navGroup"><div className="navTitle">MASTER DATA</div><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/customers">♙　Customers</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/vehicles">▣　Vehicles</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/drivers">♧　Drivers</Link></div><div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div></aside>
    <main className="mainArea"><header className="topbar"><div><Link target="_blank" rel="noopener noreferrer" href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Bookings</b></div><div className="topRight"><span className="liveDot"/> System online</div></header>
      <div className="dashboardContent"><div className="welcomeRow"><div><div className="eyebrow">TRIP MANAGEMENT</div><h1>Bookings</h1><p>Create and manage customer transport bookings, assignments and charges.</p></div><a href="#new-booking" className="primaryBtn">＋ New booking</a></div>
        <section className="bookingStats"><div><small>Total bookings</small><b>{bookings.length}</b></div><div><small>Confirmed</small><b>{bookings.filter(b=>b.status==="CONFIRMED").length}</b></div><div><small>Dispatched</small><b>{bookings.filter(b=>b.status==="DISPATCHED").length}</b></div><div><small>Completed</small><b>{bookings.filter(b=>b.status==="COMPLETED").length}</b></div></section>
        <section className="panel bookingListPanel"><div className="panelHead"><div><h2>All bookings</h2><p>Most recent bookings first · showing up to 100 records</p></div></div>{bookings.length ? <div className="tableWrap"><table><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>ROUTE</th><th>PICKUP</th><th>VEHICLE / DRIVER</th><th>CHARGE</th><th>STATUS</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td className="refCell">{b.reference}</td><td>{b.customer.name}</td><td>{b.origin} → {b.destination}<div className="mutedCell">{b.passengers} passenger(s)</div></td><td>{dateFormat(b.pickupAt)}</td><td>{b.vehicle?.registration || "Unassigned"}<div className="mutedCell">{b.driver?.name || "No driver"}</div></td><td>{money(b.revenue)}</td><td><span className={`statusPill ${b.status.toLowerCase()}`}>{b.status}</span></td></tr>)}</tbody></table></div> : <div className="emptyState"><span className="emptyIcon">▤</span><b>No bookings recorded</b><p>Create your first booking using the form below.</p></div>}</section>
        <section id="new-booking" className="panel newBookingPanel"><div className="panelHead"><div><h2>Create a new booking</h2><p>Enter trip information and assign resources when available.</p></div></div>{customers.length ? <BookingForm customers={customers} vehicles={vehicles} drivers={drivers}/> : <div className="formAlert errorAlert">There are no active customers yet. Add a customer before creating a booking.</div>}</section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> PHASE 1</footer>
      </div></main></div>;
}
