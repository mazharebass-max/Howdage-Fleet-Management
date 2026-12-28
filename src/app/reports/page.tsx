import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const money = (value: number) => "SAR " + value.toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateLabel = (value: Date) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(value);

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const bookings = await prisma.booking.findMany({
    where: { status: "COMPLETED" },
    orderBy: { pickupAt: "desc" },
    include: { vehicle: true, driver: true, customer: true }
  });

  type Aggregate = { trips: number; income: number; actualExpense: number; estimatedExpense: number; actualExpenseTrips: number; estimatedExpenseTrips: number };
  const empty = (): Aggregate => ({ trips: 0, income: 0, actualExpense: 0, estimatedExpense: 0, actualExpenseTrips: 0, estimatedExpenseTrips: 0 });
  const vehicleMap = new Map<string, Aggregate & { label: string; type: string }>();
  const driverMap = new Map<string, Aggregate & { label: string }>();
  const add = (target: Aggregate, booking: typeof bookings[number]) => {
    target.trips += 1;
    target.income += Number(booking.revenue || 0);
    if (booking.actualCost !== null) { target.actualExpense += Number(booking.actualCost); target.actualExpenseTrips += 1; }
    if (booking.estimatedCost !== null) { target.estimatedExpense += Number(booking.estimatedCost); target.estimatedExpenseTrips += 1; }
  };

  for (const booking of bookings) {
    const vehicleKey = booking.vehicleId || "unassigned";
    if (!vehicleMap.has(vehicleKey)) vehicleMap.set(vehicleKey, { ...empty(), label: booking.vehicle?.registration || "Vehicle not assigned", type: booking.vehicle?.type || "Unassigned" });
    add(vehicleMap.get(vehicleKey)!, booking);
    const driverKey = booking.driverId || "unassigned";
    if (!driverMap.has(driverKey)) driverMap.set(driverKey, { ...empty(), label: booking.driver?.name || "Driver not assigned" });
    add(driverMap.get(driverKey)!, booking);
  }

  const vehicles = [...vehicleMap.values()].sort((a,b) => b.income - a.income);
  const drivers = [...driverMap.values()].sort((a,b) => b.income - a.income);
  const totalIncome = bookings.reduce((n,b) => n + Number(b.revenue || 0), 0);
  const totalActual = bookings.reduce((n,b) => n + (b.actualCost === null ? 0 : Number(b.actualCost)), 0);
  const totalEstimated = bookings.reduce((n,b) => n + (b.estimatedCost === null ? 0 : Number(b.estimatedCost)), 0);
  const actualCount = bookings.filter(b => b.actualCost !== null).length;
  const fmtCount = (n: number) => n.toLocaleString("en-SA");

  return <div className="appShell">
    <aside className="sidebar">
      <Link className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider"/>
      <div className="navGroup"><div className="navTitle">WORKSPACE</div><Link className="navItem" href="/">▦　Dashboard</Link><Link className="navItem" href="/bookings">▤　Bookings</Link><Link className="navItem" href="/dispatch">⇄　Dispatch</Link><Link className="navItem" href="/tracking">⌖　Vehicle tracking</Link><Link className="navItem" href="/accounts">▧　Accounts</Link><Link className="navItem active" href="/reports">▥　Reports</Link></div>
      <div className="navGroup"><div className="navTitle">MASTER DATA</div><Link className="navItem" href="/customers">♙　Customers</Link><Link className="navItem" href="/vehicles">▣　Vehicles</Link><Link className="navItem" href="/drivers">♧　Drivers</Link></div>
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Reports</b></div><div className="topRight"><span className="liveDot"/> Management reports</div></header>
      <div className="dashboardContent reportsContent">
        <div className="welcomeRow"><div><div className="eyebrow">MANAGEMENT INFORMATION</div><h1>Reports</h1><p>Vehicle profitability and driver performance from completed bookings.</p></div><span className="statusPill confirmed">SAR REPORTING</span></div>
        <section className="panel reportCatalogue">
          <div className="panelHead"><div><h2>Report catalogue</h2><p>Select a report to open it within this Reports workspace.</p></div></div>
          <div className="reportCatalogueGrid">
            <a className="reportCatalogueItem" href="#vehicle-income-expense"><span className="reportCatalogueIcon">▣</span><span><b>Vehicle-wise income & expense</b><small>Revenue, actual and estimated expenses, vehicle net result</small></span><span className="reportArrow">→</span></a>
            <a className="reportCatalogueItem" href="#driver-performance"><span className="reportCatalogueIcon">♙</span><span><b>Driver-wise performance & earnings</b><small>Trips, revenue and trip cost by driver</small></span><span className="reportArrow">→</span></a>
            <a className="reportCatalogueItem" href="#report-definitions"><span className="reportCatalogueIcon">ⓘ</span><span><b>Report definitions & coverage</b><small>Understand the figures and current data coverage</small></span><span className="reportArrow">→</span></a>
          </div>
        </section>
        <section className="statGrid accountingStats">
          <article className="statCard"><div className="statTop">Completed trips</div><strong>{fmtCount(bookings.length)}</strong><small>Included in these reports</small></article>
          <article className="statCard"><div className="statTop">Recorded income</div><strong>{money(totalIncome)}</strong><small>Booking revenue</small></article>
          <article className="statCard"><div className="statTop">Actual trip expenses</div><strong>{money(totalActual)}</strong><small>{actualCount} trips with actual cost recorded</small></article>
          <article className="statCard"><div className="statTop">Estimated trip expenses</div><strong>{money(totalEstimated)}</strong><small>Budget / estimated costs, shown separately</small></article>
        </section>
        <section className="panel accountingPanel">
          <div className="panelHead"><div><h2>Vehicle-wise income & expense</h2><p>Completed bookings grouped by assigned vehicle. Actual and estimated costs are kept separate.</p></div></div>
          {vehicles.length ? <div className="tableWrap"><table><thead><tr><th>VEHICLE</th><th>TYPE</th><th>TRIPS</th><th>INCOME</th><th>ACTUAL EXPENSE</th><th>ESTIMATED EXPENSE</th><th>ACTUAL NET</th></tr></thead><tbody>{vehicles.map((v,i)=><tr key={i}><td className="refCell">{v.label}</td><td>{v.type}</td><td>{v.trips}</td><td>{money(v.income)}</td><td>{money(v.actualExpense)}</td><td>{money(v.estimatedExpense)}</td><td><b>{v.actualExpenseTrips === v.trips ? money(v.income-v.actualExpense) : "Incomplete cost data"}</b></td></tr>)}</tbody><tfoot><tr><th colSpan={3}>TOTAL</th><th>{money(vehicles.reduce((n,v)=>n+v.income,0))}</th><th>{money(vehicles.reduce((n,v)=>n+v.actualExpense,0))}</th><th>{money(vehicles.reduce((n,v)=>n+v.estimatedExpense,0))}</th><th>{actualCount === bookings.length && bookings.length ? money(totalIncome-totalActual) : "Incomplete cost data"}</th></tr></tfoot></table></div> : <div className="emptyState"><b>No completed trips yet</b><p>Complete bookings with vehicle, revenue and expense details to populate this report.</p></div>}
          <div className="snapshotNote">Actual net is only an indicative booking-level result. It is shown as unavailable for a vehicle if no completed trip has an actual cost recorded. Unallocated overheads and depreciation are not included.</div>
        </section>
        <section className="panel accountingPanel">
          <div className="panelHead"><div><h2>Driver-wise performance & earnings</h2><p>Trips and booking financials grouped by assigned driver.</p></div></div>
          {drivers.length ? <div className="tableWrap"><table><thead><tr><th>DRIVER</th><th>COMPLETED TRIPS</th><th>REVENUE GENERATED</th><th>ACTUAL TRIP COST</th><th>ESTIMATED COST</th><th>ACTUAL CONTRIBUTION</th></tr></thead><tbody>{drivers.map((d,i)=><tr key={i}><td className="refCell">{d.label}</td><td>{d.trips}</td><td>{money(d.income)}</td><td>{money(d.actualExpense)}</td><td>{money(d.estimatedExpense)}</td><td><b>{d.actualExpenseTrips === d.trips ? money(d.income-d.actualExpense) : "Incomplete cost data"}</b></td></tr>)}</tbody><tfoot><tr><th>TOTAL</th><th>{fmtCount(drivers.reduce((n,d)=>n+d.trips,0))}</th><th>{money(drivers.reduce((n,d)=>n+d.income,0))}</th><th>{money(drivers.reduce((n,d)=>n+d.actualExpense,0))}</th><th>{money(drivers.reduce((n,d)=>n+d.estimatedExpense,0))}</th><th>—</th></tr></tfoot></table></div> : <div className="emptyState"><b>No driver trips recorded</b><p>Assign drivers to completed bookings to see performance here.</p></div>}
          <div className="snapshotNote">Driver commission is not yet configured in the current database, so commission earned, paid and outstanding are not invented or shown as zero. A commission rule and payment ledger are needed to report those balances.</div>
        </section>
        <section id="report-definitions" className="panel accountingPanel reportSection"><div className="panelHead"><div><h2>Report definitions</h2><p>Read this before using the figures for management decisions.</p></div></div><div className="reportDefinitions"><p><b>Income:</b> revenue recorded on completed bookings.</p><p><b>Actual expense:</b> actualCost entered on the booking.</p><p><b>Estimated expense:</b> estimatedCost entered on the booking; not included in actual net.</p><p><b>Scope:</b> completed bookings only. Journal expenses, fuel transactions, maintenance invoices, driver commission and general overhead allocations are not yet linked to individual vehicles or drivers.</p><p><b>Currency:</b> SAR. Report refreshes from the current database whenever the page is opened.</p></div></section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> MANAGEMENT REPORTS</footer>
      </div>
    </main>
  </div>;
}
