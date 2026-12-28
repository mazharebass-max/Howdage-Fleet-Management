import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import ReportCenter from "./report-center";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const bookings = await prisma.booking.findMany({
    orderBy: { pickupAt: "desc" },
    include: { vehicle: true, driver: true, customer: true }
  });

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
    <aside className="sidebar">
      <Link className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider"/>
      <div className="navGroup"><div className="navTitle">WORKSPACE</div><Link className="navItem" href="/">▦　Dashboard</Link><Link className="navItem" href="/bookings">▤　Bookings</Link><Link className="navItem" href="/dispatch">⇄　Dispatch</Link><Link className="navItem" href="/tracking">⌖　Vehicle tracking</Link><Link className="navItem" href="/accounts">▧　Accounts</Link><details className="reportsNavDropdown" open><summary className="navItem active">▥　Reports <span className="reportsNavChevron">⌄</span></summary><div className="reportSidebarSubnav" aria-label="Reports submenu"><Link href="/reports?view=overview">Management overview</Link><Link href="/reports?view=vehicle">Vehicle profitability</Link><Link href="/reports?view=driver">Driver performance</Link><Link href="/reports?view=customer">Customer revenue</Link><Link href="/reports?view=trips">Trip register</Link></div></details></div>
      <div className="navGroup"><div className="navTitle">MASTER DATA</div><Link className="navItem" href="/customers">♙　Customers</Link><Link className="navItem" href="/vehicles">▣　Vehicles</Link><Link className="navItem" href="/drivers">♧　Drivers</Link></div>
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Reports & Analytics</b></div><div className="topRight"><span className="liveDot"/> Management intelligence</div></header>
      <ReportCenter rows={rows} generatedAt={new Date().toISOString()} />
    </main>
  </div>;
}
