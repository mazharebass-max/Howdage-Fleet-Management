import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function TrackingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const now = new Date();
  const vehicles = await prisma.vehicle.findMany({
    where: { active: true },
    orderBy: { registration: "asc" },
    include: { bookings: { where: { status: { in: ["CONFIRMED", "DISPATCHED"] } }, orderBy: { pickupAt: "asc" }, include: { driver: true, customer: true } } }
  });
  const rows = vehicles.map(vehicle => {
    const current = vehicle.bookings.find(b => b.status === "DISPATCHED" && (!b.returnAt || b.returnAt > now));
    const overdue = vehicle.bookings.find(b => b.status === "CONFIRMED" && b.pickupAt < now && (!b.returnAt || b.returnAt > now));
    const next = vehicle.bookings.find(b => b.status === "CONFIRMED" && b.pickupAt >= now);
    const booking = current || overdue || next;
    return { ...vehicle, booking, state: current ? "On trip" : overdue ? "Dispatch overdue" : next ? "Reserved" : "Available" };
  });
  const onTrip = rows.filter(v => v.state === "On trip").length;
  const available = rows.filter(v => v.state === "Available").length;
  const reserved = rows.filter(v => v.state === "Reserved").length;

  return <div className="appShell">
    <aside className="sidebar">
      <Link className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider" />
      <div className="navGroup"><div className="navTitle">WORKSPACE<Link className="navItem" href="/reports">▥　Reports</Link></div><Link className="navItem" href="/">▦　Dashboard</Link><Link className="navItem" href="/bookings">▤　Bookings</Link><Link className="navItem" href="/dispatch">⇄　Dispatch</Link><Link className="navItem active" href="/tracking">⌖　Vehicle tracking</Link><Link className="navItem" href="/accounts">▧　Accounts</Link></div>
      <div className="navGroup"><div className="navTitle">MASTER DATA</div><Link className="navItem" href="/customers">♙　Customers</Link><Link className="navItem" href="/vehicles">▣　Vehicles</Link><Link className="navItem" href="/drivers">♧　Drivers</Link></div>
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Vehicle tracking</b></div><div className="topRight"><span className="liveDot" /> Fleet status <span className="topDivider" /> {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(now)}</div></header>
      <div className="dashboardContent trackingContent">
        <div className="welcomeRow"><div><div className="eyebrow">FLEET CONTROL CENTRE</div><h1>Vehicle tracking</h1><p>Monitor fleet assignments, trip status, mileage and fuel performance.</p></div><Link href="/vehicles" className="primaryBtn">Manage vehicles</Link></div>
        <section className="trackingStats">
          <article><span className="trackingStatIcon">▣</span><div><small>Active vehicles</small><b>{vehicles.length}</b><em>Registered fleet</em></div></article>
          <article><span className="trackingStatIcon green">↗</span><div><small>On trip</small><b>{onTrip}</b><em>Dispatched bookings</em></div></article>
          <article><span className="trackingStatIcon amber">◷</span><div><small>Reserved</small><b>{reserved}</b><em>Upcoming assignments</em></div></article>
          <article><span className="trackingStatIcon">✓</span><div><small>Available</small><b>{available}</b><em>Ready for assignment</em></div></article>
        </section>
        <section className="trackingGrid">
          <article className="panel trackingMapPanel">
            <div className="panelHead"><div><h2>Fleet map</h2><p>Map view for Jeddah and the western region</p></div><span className="connectionBadge"><i/> GPS not connected</span></div>
            <div className="mapFrame">
              <iframe title="Howdage fleet area map" src="https://www.openstreetmap.org/export/embed.html?bbox=38.85%2C21.25%2C40.05%2C22.15&layer=mapnik" loading="lazy" />
              <div className="mapOverlay"><span className="mapPin">⌖</span><b>Vehicle locations will appear here</b><small>Connect a GPS tracking provider to display live vehicle positions.</small></div>
            </div>
            <div className="mapLegend"><span><i className="legendGreen"/> Available</span><span><i className="legendBlue"/> On trip</span><span><i className="legendAmber"/> Reserved</span></div>
          </article>
          <article className="panel telematicsPanel">
            <div className="panelHead"><div><h2>Mileage & fuel</h2><p>Vehicle performance measurements</p></div></div>
            <div className="telematicsEmpty"><span>↗</span><b>Vehicle data not connected</b><p>Odometer, distance, fuel level and consumption will be displayed after GPS/telematics or fuel-system integration.</p></div>
            <div className="telematicsMetrics"><div><small>Distance today</small><b>— km</b></div><div><small>Fuel used</small><b>— L</b></div><div><small>Average efficiency</small><b>— km/L</b></div><div><small>Fuel cost</small><b>SAR —</b></div></div>
          </article>
        </section>
        <section className="panel trackingFleetPanel">
          <div className="panelHead"><div><h2>Vehicle monitoring list</h2><p>Current operational assignment status from Howdage bookings</p></div><Link href="/vehicles" className="textLink">Vehicle register →</Link></div>
          {rows.length ? <div className="tableWrap"><table><thead><tr><th>VEHICLE</th><th>STATUS</th><th>CURRENT / NEXT TRIP</th><th>DRIVER</th><th>ROUTE</th><th>ODOMETER</th><th>FUEL</th></tr></thead><tbody>{rows.map(v=><tr key={v.id}><td><b className="refCell">{v.registration}</b><small className="fleetSub">{v.type} · {v.capacity} seats</small></td><td><span className={`statusPill ${v.state==="On trip"?"dispatched":v.state==="Available"?"confirmed":v.state==="Reserved"?"draft":"cancelled"}`}>{v.state}</span></td><td>{v.booking ? <><b>{v.booking.reference}</b><small className="fleetSub">{v.booking.customer.name}</small></> : "—"}</td><td>{v.booking?.driver?.name || "Not assigned"}</td><td>{v.booking ? `${v.booking.origin} → ${v.booking.destination}` : "—"}</td><td>Not recorded</td><td>Not recorded</td></tr>)}</tbody></table></div> : <div className="emptyState"><b>No active vehicles registered</b><p>Add vehicles to start monitoring your fleet.</p><Link href="/vehicles" className="textLink">Add a vehicle →</Link></div>}
          <div className="snapshotNote">Trip status is derived from booking and dispatch records. GPS location, odometer and fuel figures are intentionally left blank until a real data source is connected.</div>
        </section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> FLEET TRACKING</footer>
      </div>
    </main>
  </div>;
}
