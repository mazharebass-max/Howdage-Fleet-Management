import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import DashboardAutoRefresh from "./dashboard-auto-refresh";
import BookingModal from "./booking-modal";

export const dynamic = "force-dynamic";

const navGroups = [
  { title: "WORKSPACE", items: [{ label: "Dashboard", href: "/", icon: "▦", active: true }, { label: "Bookings", href: "/bookings", icon: "▤" }, { label: "Dispatch", href: "/dispatch", icon: "⇄" }, { label: "Vehicle tracking", href: "/tracking", icon: "⌖" }, { label: "Accounts", href: "/accounts", icon: "▧" }] },
  { title: "MASTER DATA", items: [{ label: "Customers", href: "/customers", icon: "♙" }, { label: "Vehicles", href: "/vehicles", icon: "▣" }, { label: "Drivers", href: "/drivers", icon: "♧" }] },
  { title: "INSIGHTS", items: [{ label: "Reports", href: "/reports", icon: "▥" }] },
];

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");

  const now = new Date();
  const [bookings, customers, vehicles, drivers, upcoming, recent, fleet, customerOptions, vehicleOptions, driverOptions] = await Promise.all([
    prisma.booking.count(),
    prisma.customer.count({ where: { active: true } }),
    prisma.vehicle.count(),
    prisma.driver.count({ where: { active: true } }),
    prisma.booking.count({ where: { pickupAt: { gte: now }, status: { in: ["CONFIRMED", "DISPATCHED"] } } }),
    prisma.booking.findMany({ take: 6, orderBy: { createdAt: "desc" }, include: { customer: true, vehicle: true, driver: true } }),
    prisma.vehicle.findMany({
      orderBy: { registration: "asc" },
      include: { bookings: { where: { status: { in: ["CONFIRMED", "DISPATCHED"] } }, orderBy: { pickupAt: "asc" }, include: { customer: true, driver: true } } }
    }),
    prisma.customer.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.vehicle.findMany({ where: { active: true }, orderBy: { registration: "asc" }, select: { id: true, registration: true, type: true, capacity: true } }),
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const fleetRows = fleet.map(vehicle => {
    const dispatched = vehicle.bookings.find(b => b.status === "DISPATCHED" && (!b.returnAt || b.returnAt > now));
    const overdue = vehicle.bookings.find(b => b.status === "CONFIRMED" && b.pickupAt < now && (!b.returnAt || b.returnAt > now));
    const next = vehicle.bookings.find(b => b.status === "CONFIRMED" && b.pickupAt >= now);
    const booking = dispatched || overdue || next;
    const state = !vehicle.active ? "INACTIVE" : dispatched ? "ON TRIP" : overdue ? "DISPATCH OVERDUE" : next ? "RESERVED" : "AVAILABLE";
    return { ...vehicle, booking, state };
  });
  const fleetCounts = {
    available: fleetRows.filter(v => v.state === "AVAILABLE").length,
    onTrip: fleetRows.filter(v => v.state === "ON TRIP").length,
    reserved: fleetRows.filter(v => v.state === "RESERVED").length,
    attention: fleetRows.filter(v => v.state === "DISPATCH OVERDUE" || v.state === "INACTIVE").length,
  };

  const cards = [
    { label: "Total bookings", value: bookings, hint: "All recorded trips", icon: "▤" },
    { label: "Available vehicles", value: fleetCounts.available, hint: "Ready for assignment", icon: "▣" },
    { label: "Vehicles on trip", value: fleetCounts.onTrip, hint: "Currently dispatched", icon: "⇢" },
    { label: "Reserved vehicles", value: fleetCounts.reserved, hint: "Upcoming confirmed trips", icon: "◷" },
  ];
  const money = (value: unknown) => value == null ? "—" : `SAR ${Number(value).toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return <div className="appShell">
    <aside className="sidebar">
      <Link target="_blank" rel="noopener noreferrer" className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider" />
      {navGroups.map(group => <div className="navGroup" key={group.title}><div className="navTitle">{group.title}</div>{group.items.map(item => <Link target="_blank" rel="noopener noreferrer" key={item.label} href={item.href} className={item.active ? "navItem active" : "navItem"}><span className="navIcon">{item.icon}</span>{item.label}</Link>)}</div>)}
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_", " ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out" title="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><span className="crumb">Workspace</span><span className="crumbSep">/</span><b>Dashboard</b></div><div className="topRight"><span className="liveDot"/> Live fleet <span className="topDivider"/> <DashboardAutoRefresh /> <span className="topDivider"/> <span className="dateLabel">{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date())}</span></div></header>
      <div className="dashboardContent">
        <div className="welcomeRow"><div><div className="eyebrow">OPERATIONS OVERVIEW</div><h1>Good to have you back</h1><p>Here is the current position of your fleet and transport operations.</p></div><BookingModal customers={customerOptions} vehicles={vehicleOptions} drivers={driverOptions}/></div>
        <section className="statGrid">{cards.map(card => <article className="statCard" key={card.label}><div className="statTop"><span>{card.label}</span><span className="statIcon">{card.icon}</span></div><strong>{card.value}</strong><small>{card.hint}</small></article>)}</section>
        <section className="panel recentPanel fleetLivePanel">
          <div className="panelHead"><div><h2>Live vehicle status</h2><p>Operational status from current and upcoming bookings</p></div><Link target="_blank" rel="noopener noreferrer" href="/vehicles" className="textLink">Manage fleet →</Link></div>
          <div className="fleetStatusStrip">
            <span><i className="stateDot availableDot" /> Available <b>{fleetCounts.available}</b></span>
            <span><i className="stateDot tripDot" /> On trip <b>{fleetCounts.onTrip}</b></span>
            <span><i className="stateDot reservedDot" /> Reserved <b>{fleetCounts.reserved}</b></span>
            <span><i className="stateDot attentionDot" /> Attention <b>{fleetCounts.attention}</b></span>
          </div>
          {fleetRows.length ? <div className="tableWrap"><table><thead><tr><th>VEHICLE</th><th>STATUS</th><th>BOOKING / CUSTOMER</th><th>ROUTE</th><th>DRIVER</th><th>PICKUP</th></tr></thead><tbody>
            {fleetRows.map(v => <tr key={v.id}>
              <td><b className="refCell">{v.registration}</b><small className="fleetSub">{v.type} · {v.capacity} seats</small></td>
              <td><span className={`statusPill ${v.state === "AVAILABLE" ? "confirmed" : v.state === "ON TRIP" ? "dispatched" : v.state === "RESERVED" ? "draft" : "cancelled"}`}>{v.state}</span></td>
              <td>{v.booking ? <><b>{v.booking.reference}</b><small className="fleetSub">{v.booking.customer.name}</small></> : "—"}</td>
              <td>{v.booking ? `${v.booking.origin} → ${v.booking.destination}` : "—"}</td>
              <td>{v.booking?.driver?.name || "Not assigned"}</td>
              <td>{v.booking ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(v.booking.pickupAt) : "—"}</td>
            </tr>)}
          </tbody></table></div> : <div className="emptyState"><b>No vehicles registered</b><p>Register vehicles to see their live operational status here.</p><Link target="_blank" rel="noopener noreferrer" href="/vehicles" className="textLink">Add a vehicle →</Link></div>}
          <div className="snapshotNote">Status is calculated from booking and dispatch records. This is not GPS location tracking; GPS integration can be added separately.</div>
        </section>
        <section className="lowerGrid">
          <article className="panel recentPanel"><div className="panelHead"><div><h2>Recent bookings</h2><p>Latest activity across your operations</p></div><Link target="_blank" rel="noopener noreferrer" href="/bookings" className="textLink">View all →</Link></div>
            {recent.length ? <div className="tableWrap"><table><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>ROUTE</th><th>PICKUP</th><th>STATUS</th></tr></thead><tbody>{recent.map(b => <tr key={b.id}><td className="refCell">{b.reference}</td><td>{b.customer.name}</td><td>{b.origin} → {b.destination}</td><td>{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(b.pickupAt)}</td><td><span className={`statusPill ${b.status.toLowerCase()}`}>{b.status}</span></td></tr>)}</tbody></table></div> : <div className="emptyState"><span className="emptyIcon">▤</span><b>No bookings yet</b><p>Create your first booking to start tracking trips and dispatch activity.</p><Link target="_blank" rel="noopener noreferrer" href="/bookings" className="textLink">Create a booking →</Link></div>}
          </article>
          <article className="panel snapshotPanel"><div className="panelHead"><div><h2>Operations snapshot</h2><p>Upcoming activity</p></div></div><div className="snapshotMetric"><span className="snapshotIcon blue">◷</span><div><b>{upcoming}</b><small>Upcoming confirmed trips</small></div></div><div className="snapshotMetric"><span className="snapshotIcon green">▣</span><div><b>{vehicles}</b><small>Total vehicles registered</small></div></div><div className="snapshotMetric"><span className="snapshotIcon amber">♧</span><div><b>{drivers}</b><small>Active drivers</small></div></div><div className="snapshotNote">Figures update automatically from your Howdage database.</div></article>
        </section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> PHASE 1</footer>
      </div>
    </main>
  </div>;
}
