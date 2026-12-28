import { redirect } from "next/navigation";
import AppSidebar from "./app-sidebar";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import DashboardAutoRefresh from "./dashboard-auto-refresh";
import BookingModal from "./booking-modal";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");
  const now = new Date();
  const dayStart = new Date(now); dayStart.setHours(0,0,0,0);
  const dayEnd = new Date(now); dayEnd.setHours(23,59,59,999);
  const [bookingCount, customers, vehiclesCount, drivers, upcoming, todayBookings, recent, fleet, customerOptions, vehicleOptions, driverOptions] = await Promise.all([
    prisma.booking.count(),
    prisma.customer.count({ where: { active: true } }),
    prisma.vehicle.count({ where: { active: true } }),
    prisma.driver.count({ where: { active: true } }),
    prisma.booking.count({ where: { pickupAt: { gte: now }, status: { in: ["CONFIRMED", "DISPATCHED"] } } }),
    prisma.booking.findMany({ where: { pickupAt: { gte: dayStart, lte: dayEnd }, status: { in: ["CONFIRMED", "DISPATCHED"] } }, take: 8, orderBy: { pickupAt: "asc" }, include: { customer: true, vehicle: true, driver: true } }),
    prisma.booking.findMany({ take: 5, orderBy: { createdAt: "desc" }, include: { customer: true, vehicle: true, driver: true } }),
    prisma.vehicle.findMany({ where: { active: true }, orderBy: { registration: "asc" }, include: { bookings: { where: { status: { in: ["CONFIRMED", "DISPATCHED"] } }, orderBy: { pickupAt: "asc" }, include: { customer: true, driver: true } } } }),
    prisma.customer.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.vehicle.findMany({ where: { active: true }, orderBy: { registration: "asc" }, select: { id: true, registration: true, type: true, capacity: true } }),
    prisma.driver.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } })
  ]);
  const fleetRows = fleet.map(vehicle => {
    const current = vehicle.bookings.find(b => b.status === "DISPATCHED" && (!b.returnAt || b.returnAt > now));
    const overdue = vehicle.bookings.find(b => b.status === "CONFIRMED" && b.pickupAt < now && (!b.returnAt || b.returnAt > now));
    const next = vehicle.bookings.find(b => b.status === "CONFIRMED" && b.pickupAt >= now);
    const booking = current || overdue || next;
    const status = current ? "On trip" : overdue ? "Dispatch overdue" : next ? "Reserved" : "Available";
    return { ...vehicle, booking, status };
  });
  const available = fleetRows.filter(v => v.status === "Available").length;
  const onTrip = fleetRows.filter(v => v.status === "On trip").length;
  const reserved = fleetRows.filter(v => v.status === "Reserved").length;
  const attention = fleetRows.filter(v => v.status === "Dispatch overdue").length;
  const date = new Intl.DateTimeFormat("en-GB", { weekday:"long", day:"2-digit", month:"long", year:"numeric" }).format(now);
  const time = (value:Date) => new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit"}).format(value);
  const shortDate = (value:Date) => new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short"}).format(value);
  const statusClass = (value:string) => value==="On trip"?"dispatched":value==="Available"?"confirmed":value==="Reserved"?"draft":"cancelled";
  return <div className="appShell">
    <AppSidebar active="dashboard" email={session.email} role={session.role}/>
    <main className="mainArea">
      <header className="topbar fresaTopbar"><div className="fresaCompany"><span className="fresaCompanyMark">H</span><div><b>HOWDAGE FLEET MANAGEMENT</b><small>FLEET & TRANSPORT OPERATIONS</small></div></div><div className="topRight"><span className="liveDot"/><span>System status</span><span className="topDivider"/><DashboardAutoRefresh/><span className="topDivider"/><span className="dateLabel">{date}</span><span className="topDivider"/><span className="topUser">{session.email}</span></div></header>
      <div className="dashboardContent erpDashboard">
        <div className="dashboardHeading"><div><div className="eyebrow">OPERATIONS OVERVIEW</div><h1>Good {now.getHours()<12?"morning":now.getHours()<18?"afternoon":"evening"}</h1><p>Here is your fleet and transport activity for today.</p></div><div className="dashboardActions"><span className="dashboardDate">{date}</span><BookingModal customers={customerOptions} vehicles={vehicleOptions} drivers={driverOptions}/></div></div>
        <section className="erpKpiGrid">
          <article className="erpKpi"><div className="erpKpiLabel"><span className="kpiIcon">▣</span><span>Active fleet</span></div><strong>{vehiclesCount}</strong><small>Registered vehicles</small></article>
          <article className="erpKpi"><div className="erpKpiLabel"><span className="kpiIcon green">✓</span><span>Available</span></div><strong>{available}</strong><small>Ready for assignment</small></article>
          <article className="erpKpi"><div className="erpKpiLabel"><span className="kpiIcon blue">↗</span><span>On trip</span></div><strong>{onTrip}</strong><small>Currently dispatched</small></article>
          <article className="erpKpi"><div className="erpKpiLabel"><span className="kpiIcon amber">◷</span><span>Upcoming bookings</span></div><strong>{upcoming}</strong><small>Confirmed future trips</small></article>
        </section>
        <section className="erpOverviewGrid">
          <article className="panel erpPanel">
            <div className="erpPanelHead"><div><h2>Fleet availability</h2><p>Current assignment status based on bookings</p></div><Link href="/tracking" className="textLink">Open fleet control →</Link></div>
            <div className="fleetSummary">
              <div className="fleetSummaryTotal"><strong>{fleetRows.length}</strong><span>Active vehicles</span></div>
              <div className="fleetBar" aria-label="Fleet status distribution"><i className="fleetBarAvailable" style={{width:`${fleetRows.length?available/fleetRows.length*100:0}%`}}/><i className="fleetBarTrip" style={{width:`${fleetRows.length?onTrip/fleetRows.length*100:0}%`}}/><i className="fleetBarReserved" style={{width:`${fleetRows.length?reserved/fleetRows.length*100:0}%`}}/><i className="fleetBarAttention" style={{width:`${fleetRows.length?attention/fleetRows.length*100:0}%`}}/></div>
              <div className="fleetLegend"><span><i className="legendAvailable"/>Available <b>{available}</b></span><span><i className="legendTrip"/>On trip <b>{onTrip}</b></span><span><i className="legendReserved"/>Reserved <b>{reserved}</b></span><span><i className="legendAttention"/>Attention <b>{attention}</b></span></div>
            </div>
            <div className="erpTableWrap"><table><thead><tr><th>VEHICLE</th><th>STATUS</th><th>NEXT / CURRENT BOOKING</th><th>DRIVER</th></tr></thead><tbody>{fleetRows.slice(0,7).map(v=><tr key={v.id}><td><b className="refCell">{v.registration}</b><small className="fleetSub">{v.type} · {v.capacity} seats</small></td><td><span className={`statusPill ${statusClass(v.status)}`}>{v.status}</span></td><td>{v.booking?<><b>{v.booking.reference}</b><small className="fleetSub">{v.booking.customer.name}</small></>:"—"}</td><td>{v.booking?.driver?.name||"Not assigned"}</td></tr>)}</tbody></table>{!fleetRows.length&&<div className="erpEmpty">No active vehicles registered. <Link href="/vehicles">Add vehicles</Link></div>}</div>
            <div className="erpFootnote">Vehicle status is calculated from booking and dispatch records. GPS positions are not shown until a tracking provider is connected.</div>
          </article>
          <article className="panel erpPanel todayPanel">
            <div className="erpPanelHead"><div><h2>Today’s operations</h2><p>{todayBookings.length} confirmed or dispatched pickups today</p></div><Link href="/bookings" className="textLink">All bookings →</Link></div>
            {todayBookings.length? <div className="todayList">{todayBookings.map(b=><div className="todayItem" key={b.id}><div className="todayTime">{time(b.pickupAt)}</div><div className="todayRail"><i/></div><div className="todayDetails"><b>{b.origin} <span>→</span> {b.destination}</b><small>{b.customer.name} · {b.reference}</small><div className="todayMeta"><span>{b.vehicle?.registration||"Vehicle pending"}</span><span>{b.driver?.name||"Driver pending"}</span></div></div><span className={`statusPill ${b.status.toLowerCase()}`}>{b.status}</span></div>)}</div>:<div className="erpEmpty todayEmpty"><b>No scheduled pickups today</b><span>New bookings will appear here when scheduled for today.</span></div>}
            <div className="todayFooter"><span>{customers} active customers</span><span>{drivers} active drivers</span><span>{bookingCount} total bookings</span></div>
          </article>
        </section>
        <section className="panel erpPanel recentBookingsPanel">
          <div className="erpPanelHead"><div><h2>Recent bookings</h2><p>Latest bookings entered into Howdage</p></div><Link href="/bookings" className="textLink">View booking register →</Link></div>
          {recent.length?<div className="erpTableWrap"><table><thead><tr><th>BOOKING REF.</th><th>CUSTOMER</th><th>ROUTE</th><th>PICKUP DATE</th><th>VEHICLE</th><th>STATUS</th></tr></thead><tbody>{recent.map(b=><tr key={b.id}><td className="refCell">{b.reference}</td><td>{b.customer.name}</td><td>{b.origin} → {b.destination}</td><td>{shortDate(b.pickupAt)}</td><td>{b.vehicle?.registration||"Unassigned"}</td><td><span className={`statusPill ${b.status.toLowerCase()}`}>{b.status}</span></td></tr>)}</tbody></table></div>:<div className="erpEmpty">No bookings have been recorded yet. <Link href="/bookings">Create your first booking</Link>.</div>}
        </section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> OPERATIONS WORKSPACE</footer>
      </div>
    </main>
  </div>;
}
