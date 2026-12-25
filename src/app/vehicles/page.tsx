import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import VehicleForm from "./vehicle-form";

export const dynamic = "force-dynamic";

export default async function VehiclesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const vehicles = await prisma.vehicle.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { bookings: true } } }
  });
  const active = vehicles.filter(vehicle => vehicle.active).length;
  const inactive = vehicles.length - active;
  const linkedBookings = vehicles.reduce((total, vehicle) => total + vehicle._count.bookings, 0);

  return <div className="appShell">
    <aside className="sidebar">
      <Link target="_blank" rel="noopener noreferrer" className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
      <div className="sideDivider" />
      <div className="navGroup"><div className="navTitle">WORKSPACE</div><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/">▦　Dashboard</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/bookings">▤　Bookings</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/dispatch">⇄　Dispatch</Link></div>
      <div className="navGroup"><div className="navTitle">MASTER DATA</div><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/customers">♙　Customers</Link><Link target="_blank" rel="noopener noreferrer" className="navItem active" href="/vehicles">▣　Vehicles</Link><Link target="_blank" rel="noopener noreferrer" className="navItem" href="/drivers">♧　Drivers</Link></div>
      <div className="sideBottom"><div className="userAvatar">{session.email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{session.email}</b><small>{session.role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
    </aside>
    <main className="mainArea">
      <header className="topbar"><div><Link target="_blank" rel="noopener noreferrer" href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Vehicles</b></div><div className="topRight"><span className="liveDot" /> System online</div></header>
      <div className="dashboardContent">
        <div className="welcomeRow"><div><div className="eyebrow">MASTER DATA</div><h1>Vehicles</h1><p>Register and maintain vehicles available for transport bookings.</p></div><a href="#add-vehicle" className="primaryBtn">＋ Add vehicle</a></div>
        <section className="bookingStats"><div><small>Total vehicles</small><b>{vehicles.length}</b></div><div><small>Active vehicles</small><b>{active}</b></div><div><small>Inactive vehicles</small><b>{inactive}</b></div><div><small>Bookings linked</small><b>{linkedBookings}</b></div></section>
        <section className="panel bookingListPanel"><div className="panelHead"><div><h2>Vehicle register</h2><p>Vehicles registered in your Howdage fleet.</p></div></div>
          {vehicles.length ? <div className="tableWrap"><table><thead><tr><th>REGISTRATION</th><th>VEHICLE TYPE</th><th>CAPACITY</th><th>BOOKINGS</th><th>STATUS</th></tr></thead><tbody>{vehicles.map(vehicle=><tr key={vehicle.id}><td className="refCell">{vehicle.registration}</td><td>{vehicle.type}</td><td>{vehicle.capacity} passengers</td><td>{vehicle._count.bookings}</td><td><span className={`statusPill ${vehicle.active ? "confirmed" : "cancelled"}`}>{vehicle.active ? "ACTIVE" : "INACTIVE"}</span></td></tr>)}</tbody></table></div> : <div className="emptyState"><span className="emptyIcon">▣</span><b>No vehicles registered yet</b><p>Add your first vehicle below. It will then be available for booking assignments.</p></div>}
        </section>
        <section id="add-vehicle" className="panel newBookingPanel"><div className="panelHead"><div><h2>Register a vehicle</h2><p>Enter the registration number, vehicle type and passenger capacity.</p></div></div><VehicleForm /></section>
        <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> PHASE 1</footer>
      </div>
    </main>
  </div>;
}
