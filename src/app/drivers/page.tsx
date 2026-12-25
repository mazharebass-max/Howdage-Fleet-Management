import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import DriverForm from "./driver-form";

export const dynamic = "force-dynamic";

export default async function DriversPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const drivers = await prisma.driver.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { bookings: true } } }
  });

  return <div className="appShell">
    <aside className="sidebar">
      <Link target="_blank" rel="noopener noreferrer" className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider"/>
      <div className="navGroup"><div className="navTitle">WORKSPACE</div><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/">▦　Dashboard</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/bookings">▤　Bookings</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/dispatch">⇄　Dispatch</Link></div>
      <div className="navGroup"><div className="navTitle">MASTER DATA</div><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/customers">♙　Customers</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/vehicles">▣　Vehicles</Link><Link target="_blank" rel="noopener noreferrer" className="navItem active" href="/drivers">♧　Drivers</Link></div>
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><Link target="_blank" rel="noopener noreferrer" href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Drivers</b></div><div className="topRight"><span className="liveDot"/> System online</div></header>
      <div className="dashboardContent">
        <div className="welcomeRow"><div><div className="eyebrow">MASTER DATA</div><h1>Drivers</h1><p>Register drivers and maintain their contact and licence details.</p></div><a href="#add-driver" className="primaryBtn">＋ Add driver</a></div>
        <section className="bookingStats"><div><small>Total drivers</small><b>{drivers.length}</b></div><div><small>Active drivers</small><b>{drivers.filter(d=>d.active).length}</b></div><div><small>Inactive drivers</small><b>{drivers.filter(d=>!d.active).length}</b></div><div><small>Bookings linked</small><b>{drivers.reduce((n,d)=>n+d._count.bookings,0)}</b></div></section>
        <section className="panel bookingListPanel"><div className="panelHead"><div><h2>Driver directory</h2><p>Drivers registered for transport operations.</p></div></div>
          {drivers.length ? <div className="tableWrap"><table><thead><tr><th>DRIVER NAME</th><th>PHONE</th><th>LICENCE NUMBER</th><th>BOOKINGS</th><th>STATUS</th></tr></thead><tbody>{drivers.map(d=><tr key={d.id}><td className="refCell">{d.name}</td><td>{d.phone||"—"}</td><td>{d.licenseNo||"—"}</td><td>{d._count.bookings}</td><td><span className={`statusPill ${d.active?"confirmed":"cancelled"}`}>{d.active?"ACTIVE":"INACTIVE"}</span></td></tr>)}</tbody></table></div> : <div className="emptyState"><span className="emptyIcon">♧</span><b>No drivers registered yet</b><p>Add your first driver below. The driver will then appear in booking assignment options.</p></div>}
        </section>
        <section id="add-driver" className="panel newBookingPanel"><div className="panelHead"><div><h2>Add a driver</h2><p>Enter the driver's basic details to create an active driver record.</p></div></div><DriverForm/></section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> PHASE 1</footer>
      </div>
    </main>
  </div>;
}