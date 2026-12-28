import { redirect } from "next/navigation";
import Link from "next/link";
import AppSidebar from "../app-sidebar";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import DriverCommissionActions from "./commission-actions";

export const dynamic = "force-dynamic";
const money=(n:number)=>"SAR "+n.toLocaleString("en-SA",{minimumFractionDigits:2,maximumFractionDigits:2});
const date=(d:Date)=>new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(d);

export default async function DriverCommissionsPage(){
 const session=await getSession();if(!session)redirect("/login");
 const [records,eligibleBookings]=await Promise.all([
  prisma.driverCommission.findMany({orderBy:{createdAt:"desc"},include:{driver:true,booking:{include:{customer:true,vehicle:true}},payments:{orderBy:{paidAt:"desc"}}}}),
  prisma.booking.findMany({where:{status:"COMPLETED",driverId:{not:null},commission:null},orderBy:{pickupAt:"desc"},take:200,include:{driver:true,customer:true,vehicle:true}})
 ]);
 const commissions=records.map(c=>{const paid=c.payments.reduce((n,p)=>n+Number(p.amount),0);const amount=Number(c.amount);return {...c,paid,outstanding:Math.max(0,amount-paid)};});
 const totalEarned=commissions.reduce((n,c)=>n+Number(c.amount),0);
 const totalPaid=commissions.reduce((n,c)=>n+c.paid,0);
 const totalOutstanding=Math.max(0,totalEarned-totalPaid);
 const driverTotals=new Map<string,{name:string;earned:number;paid:number;outstanding:number;trips:number}>();
 for(const c of commissions){const x=driverTotals.get(c.driverId)||{name:c.driver.name,earned:0,paid:0,outstanding:0,trips:0};x.earned+=Number(c.amount);x.paid+=c.paid;x.outstanding+=c.outstanding;x.trips++;driverTotals.set(c.driverId,x);}
 const canManage=["SUPER_ADMIN","ADMIN","FINANCE"].includes(session.role);
 return <div className="appShell">
  <AppSidebar active="commission" email={session.email} role={session.role}/>
  <main className="mainArea">
   <header className="topbar"><div><Link href="/" className="crumb">Workspace</Link><span className="crumbSep">/</span><b>Driver commission</b></div><div className="topRight"><span className="liveDot"/> Finance & driver settlements</div></header>
   <div className="dashboardContent">
    <div className="welcomeRow"><div><div className="eyebrow">FINANCE & DRIVER SETTLEMENTS</div><h1>Driver commission</h1><p>Trip-based commission register, driver balances and payment history.</p></div><span className="statusPill confirmed">SAR REPORTING</span></div>
    <section className="bookingStats commissionStats">
     <div><small>Total commission earned</small><b>{money(totalEarned)}</b></div>
     <div><small>Paid to drivers</small><b>{money(totalPaid)}</b></div>
     <div><small>Outstanding balance</small><b>{money(totalOutstanding)}</b></div>
     <div><small>Commissioned trips</small><b>{commissions.length}</b></div>
    </section>
    <section className="panel commissionPanel"><div className="panelHead"><div><h2>Commission processing</h2><p>Record an approved commission for each completed trip, then record full or partial payments.</p></div></div>
     <DriverCommissionActions bookings={eligibleBookings.map(b=>({id:b.id,reference:b.reference,origin:b.origin,destination:b.destination,pickupAt:b.pickupAt.toISOString(),driver:b.driver?{name:b.driver.name}:null,customer:{name:b.customer.name},vehicle:b.vehicle?{registration:b.vehicle.registration}:null}))} commissions={commissions.map(c=>({id:c.id,reference:c.reference,amount:Number(c.amount),status:c.status,paid:c.paid,outstanding:c.outstanding,driver:{name:c.driver.name},booking:{reference:c.booking.reference}}))} canManage={canManage}/>
     {!eligibleBookings.length&&<div className="commissionHint">No eligible completed trips are waiting for commission entry. Complete a booking with an assigned driver first.</div>}
    </section>
    <section className="panel commissionPanel"><div className="panelHead"><div><h2>Driver commission balances</h2><p>Earned, paid and outstanding totals by driver.</p></div></div>
     {driverTotals.size?<div className="tableWrap"><table><thead><tr><th>DRIVER</th><th>COMPLETED TRIPS</th><th>COMMISSION EARNED</th><th>PAID</th><th>OUTSTANDING</th></tr></thead><tbody>{[...driverTotals.values()].sort((a,b)=>b.outstanding-a.outstanding).map((d,i)=><tr key={i}><td className="refCell">{d.name}</td><td>{d.trips}</td><td>{money(d.earned)}</td><td>{money(d.paid)}</td><td><b>{money(d.outstanding)}</b></td></tr>)}</tbody></table></div>:<div className="emptyState"><b>No commission balances yet</b><p>Commission totals will appear after approved trip commissions are recorded.</p></div>}
    </section>
    <section className="panel commissionPanel"><div className="panelHead"><div><h2>Commission register</h2><p>One commission record per completed booking. Duplicate entries are prevented.</p></div></div>
     {commissions.length?<div className="tableWrap"><table><thead><tr><th>REFERENCE</th><th>TRIP / BOOKING</th><th>DRIVER</th><th>TRIP DATE</th><th>EARNED</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead><tbody>{commissions.map(c=><tr key={c.id}><td className="refCell">{c.reference}</td><td><b>{c.booking.reference}</b><small className="commissionSub">{c.booking.origin} → {c.booking.destination}</small></td><td>{c.driver.name}</td><td>{date(c.booking.pickupAt)}</td><td>{money(Number(c.amount))}</td><td>{money(c.paid)}</td><td><b>{money(c.outstanding)}</b></td><td><span className={`statusPill ${c.status==="PAID"?"completed":c.status==="PARTIALLY_PAID"?"draft":"confirmed"}`}>{c.status.replace("_"," ")}</span></td></tr>)}</tbody></table></div>:<div className="emptyState"><b>No commission records</b><p>Commission records will appear here once Finance records approved amounts for completed trips.</p></div>}
    </section>
    <section className="panel commissionPanel"><div className="panelHead"><div><h2>Recent commission payments</h2><p>Payment history with reference and method.</p></div></div>
     {commissions.some(c=>c.payments.length)?<div className="tableWrap"><table><thead><tr><th>PAYMENT REF.</th><th>DATE</th><th>DRIVER</th><th>COMMISSION REF.</th><th>METHOD</th><th>AMOUNT</th></tr></thead><tbody>{commissions.flatMap(c=>c.payments.map(p=>({p,c}))).sort((a,b)=>b.p.paidAt.getTime()-a.p.paidAt.getTime()).slice(0,50).map(({p,c})=><tr key={p.id}><td className="refCell">{p.reference}</td><td>{date(p.paidAt)}</td><td>{c.driver.name}</td><td>{c.reference}</td><td>{p.method||"—"}</td><td>{money(Number(p.amount))}</td></tr>)}</tbody></table></div>:<div className="emptyState"><b>No payments recorded</b><p>Driver payments will be listed here, including partial settlements.</p></div>}
    </section>
    <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> DRIVER COMMISSION REGISTER</footer>
   </div>
  </main>
 </div>;
}
