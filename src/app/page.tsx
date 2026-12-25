import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const navGroups = [
  { title: "WORKSPACE", items: [{ label: "Dashboard", href: "/", icon: "▦", active: true }, { label: "Bookings", href: "/bookings", icon: "▤" }, { label: "Dispatch", href: "/dispatch", icon: "⇄" }] },
  { title: "MASTER DATA", items: [{ label: "Customers", href: "/customers", icon: "♙" }, { label: "Vehicles", href: "/vehicles", icon: "▣" }, { label: "Drivers", href: "/drivers", icon: "♧" }] },
  { title: "INSIGHTS", items: [{ label: "Reports", href: "/reports", icon: "▥" }] },
];

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [bookings, customers, vehicles, drivers, activeVehicles, upcoming, recent] = await Promise.all([
    prisma.booking.count(),
    prisma.customer.count({ where: { active: true } }),
    prisma.vehicle.count(),
    prisma.driver.count({ where: { active: true } }),
    prisma.vehicle.count({ where: { active: true } }),
    prisma.booking.count({ where: { pickupAt: { gte: new Date() }, status: { in: ["CONFIRMED", "DISPATCHED"] } } }),
    prisma.booking.findMany({ take: 6, orderBy: { createdAt: "desc" }, include: { customer: true, vehicle: true, driver: true } }),
  ]);

  const cards = [
    { label: "Total bookings", value: bookings, hint: "All recorded trips", icon: "▤" },
    { label: "Active customers", value: customers, hint: "Customer accounts", icon: "♙" },
    { label: "Available fleet", value: activeVehicles, hint: "Active vehicles", icon: "▣" },
    { label: "Active drivers", value: drivers, hint: "Driver records", icon: "♧" },
  ];
  const money = (value: unknown) => value == null ? "—" : `SAR ${Number(value).toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return <div className="appShell">
    <aside className="sidebar">
      <Link className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider" />
      {navGroups.map(group => <div className="navGroup" key={group.title}><div className="navTitle">{group.title}</div>{group.items.map(item => <Link key={item.label} href={item.href} className={item.active ? "navItem active" : "navItem"}><span className="navIcon">{item.icon}</span>{item.label}</Link>)}</div>)}
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_", " ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out" title="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><span className="crumb">Workspace</span><span className="crumbSep">/</span><b>Dashboard</b></div><div className="topRight"><span className="liveDot"/> System online <span className="topDivider"/> <span className="dateLabel">{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date())}</span></div></header>
      <div className="dashboardContent">
        <div className="welcomeRow"><div><div className="eyebrow">OPERATIONS OVERVIEW</div><h1>Good to have you back</h1><p>Here is the current position of your fleet and transport operations.</p></div><Link href="/bookings" className="primaryBtn">＋ New booking</Link></div>
        <section className="statGrid">{cards.map(card => <article className="statCard" key={card.label}><div className="statTop"><span>{card.label}</span><span className="statIcon">{card.icon}</span></div><strong>{card.value}</strong><small>{card.hint}</small></article>)}</section>
        <section className="lowerGrid">
          <article className="panel recentPanel"><div className="panelHead"><div><h2>Recent bookings</h2><p>Latest activity across your operations</p></div><Link href="/bookings" className="textLink">View all →</Link></div>
            {recent.length ? <div className="tableWrap"><table><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>ROUTE</th><th>PICKUP</th><th>STATUS</th></tr></thead><tbody>{recent.map(b => <tr key={b.id}><td className="refCell">{b.reference}</td><td>{b.customer.name}</td><td>{b.origin} → {b.destination}</td><td>{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(b.pickupAt)}</td><td><span className={`statusPill ${b.status.toLowerCase()}`}>{b.status}</span></td></tr>)}</tbody></table></div> : <div className="emptyState"><span className="emptyIcon">▤</span><b>No bookings yet</b><p>Create your first booking to start tracking trips and dispatch activity.</p><Link href="/bookings" className="textLink">Create a booking →</Link></div>}
          </article>
          <article className="panel snapshotPanel"><div className="panelHead"><div><h2>Operations snapshot</h2><p>Upcoming activity</p></div></div><div className="snapshotMetric"><span className="snapshotIcon blue">◷</span><div><b>{upcoming}</b><small>Upcoming confirmed trips</small></div></div><div className="snapshotMetric"><span className="snapshotIcon green">▣</span><div><b>{vehicles}</b><small>Total vehicles registered</small></div></div><div className="snapshotMetric"><span className="snapshotIcon amber">♧</span><div><b>{drivers}</b><small>Active drivers</small></div></div><div className="snapshotNote">Figures update automatically from your Howdage database.</div></article>
        </section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> PHASE 1</footer>
      </div>
    </main>
  </div>;
}
