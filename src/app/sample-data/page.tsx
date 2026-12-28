import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import AppSidebar from "../app-sidebar";
import SampleDataLoader from "./sample-data-loader";

export const dynamic = "force-dynamic";
export default async function SampleDataPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN" && session.role !== "ADMIN") redirect("/");
  return <div className="appShell"><AppSidebar active="vehicles" email={session.email} role={session.role}/><main className="mainArea">
    <header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><Link href="/vehicles" className="crumb">Vehicles</Link><span className="crumbSep">/</span><b>Sample data</b></div><div className="topRight"><span className="liveDot"/> System online</div></header>
    <div className="dashboardContent"><div className="welcomeRow"><div><div className="eyebrow">DEMO ENVIRONMENT</div><h1>Load sample fleet & trips</h1><p>Create a realistic Howdage dataset for testing fleet planning and reports.</p></div><Link href="/vehicles" className="secondaryBtn">Back to vehicles</Link></div>
      <section className="bookingStats"><div><small>Sample vehicles</small><b>20</b></div><div><small>Sample trips</small><b>30</b></div><div><small>Demo drivers</small><b>20</b></div><div><small>Demo customers</small><b>8</b></div></section>
      <section className="panel newBookingPanel"><div className="panelHead"><div><h2>Dataset contents</h2><p>Vehicles cover sedan, SUV, van and coaster categories. Trips cover Jeddah Airport, Makkah and Madinah.</p></div></div>
        <ul style={{lineHeight:2,color:"#475569"}}><li>30 confirmed bookings spread across today and tomorrow.</li><li>Vehicle and driver assignments included for dispatch and utilisation reports.</li><li>Route-based driver commissions are generated where applicable.</li><li>Sample customers, drivers and vehicles use clearly marked demo names and registration numbers.</li><li>Trip revenue and estimated operating cost are included for reporting.</li></ul>
        <SampleDataLoader/>
      </section>
      <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> SAMPLE DATA UTILITY</footer>
    </div></main></div>;
}
