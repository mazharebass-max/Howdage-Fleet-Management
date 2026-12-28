import Link from "next/link";
import {redirect} from "next/navigation";
import {prisma} from "@/lib/prisma";
import {getSession} from "@/lib/session";
import AppSidebar from "../../app-sidebar";
export const dynamic="force-dynamic";
const money=(n:unknown)=>"SAR "+Number(n||0).toLocaleString("en-SA",{minimumFractionDigits:2,maximumFractionDigits:2});
export default async function SalesInvoicesPage(){
 const session=await getSession();if(!session)redirect("/login");
 const invoices=await prisma.salesInvoice.findMany({take:250,orderBy:{invoiceDate:"desc"},include:{customer:true,booking:true}});
 return <div className="appShell"><AppSidebar active="sales-invoices" email={session.email} role={session.role}/><main className="mainArea"><header className="topbar"><div><Link href="/accounts" className="crumb">Accounts</Link><span className="crumbSep">/</span><b>Sales Invoices</b></div><div className="topRight"><span className="liveDot"/> Sales register</div></header><div className="dashboardContent">
 <div className="welcomeRow"><div><div className="eyebrow">REVENUE & RECEIVABLES</div><h1>Sales Invoices</h1><p>Invoices generated from completed bookings, with VAT and collection status.</p></div><span className="statusPill confirmed">{invoices.length} INVOICES</span></div>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Invoice register</h2><p>Most recent 250 invoices · totals in SAR.</p></div></div>{invoices.length?<div className="tableWrap"><table><thead><tr><th>INVOICE NO.</th><th>DATE</th><th>CUSTOMER</th><th>BOOKING</th><th>SALE TYPE</th><th>SUBTOTAL</th><th>VAT</th><th>TOTAL</th><th>PAID</th><th>OUTSTANDING</th><th>STATUS</th></tr></thead><tbody>{invoices.map(i=><tr key={i.id}><td className="refCell"><Link href={"/accounts/sales-invoices/"+i.id}>{i.invoiceNumber}</Link></td><td>{new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(i.invoiceDate)}</td><td>{i.customer.name}</td><td>{i.booking.reference}</td><td>{i.saleType}</td><td>{money(i.subtotal)}</td><td>{money(i.vatAmount)}<div className="mutedCell">{i.vatTreatment.replaceAll("_"," ")} · {Number(i.vatRate)}%</div></td><td><b>{money(i.total)}</b></td><td>{money(i.paidAmount)}</td><td>{money(Number(i.total)-Number(i.paidAmount))}</td><td><span className={"statusPill "+(i.status==="PAID"?"confirmed":i.status==="PARTIALLY_PAID"?"dispatched":"pending")}>{i.status.replaceAll("_"," ")}</span></td></tr>)}</tbody></table></div>:<div className="emptyState"><b>No sales invoices yet</b><p>Complete a booking, then choose Convert to Sale Invoice in the booking register.</p><Link href="/bookings" className="primaryBtn">Open bookings</Link></div>}</section>
 <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> SALES INVOICES</footer></div></main></div>;
}
