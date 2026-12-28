import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {prisma} from "@/lib/prisma";
import {getSession} from "@/lib/session";
import AppSidebar from "../../../app-sidebar";
import PrintInvoiceButton from "./print-invoice-button";
export const dynamic="force-dynamic";
const money=(n:unknown)=>"SAR "+Number(n||0).toLocaleString("en-SA",{minimumFractionDigits:2,maximumFractionDigits:2});
export default async function SalesInvoiceDetailPage({params}:{params:Promise<{id:string}>}){
 const session=await getSession();if(!session)redirect("/login");const {id}=await params;
 const invoice=await prisma.salesInvoice.findUnique({where:{id},include:{customer:true,booking:true}});
 if(!invoice)notFound();
 return <div className="appShell"><AppSidebar active="sales-invoices" email={session.email} role={session.role}/><main className="mainArea"><header className="topbar noPrint"><div><Link href="/accounts" className="crumb">Accounts</Link><span className="crumbSep">/</span><Link href="/accounts/sales-invoices" className="crumb">Sales Invoices</Link><span className="crumbSep">/</span><b>{invoice.invoiceNumber}</b></div><div className="topRight">Invoice details</div></header><div className="dashboardContent">
 <div className="welcomeRow noPrint"><div><div className="eyebrow">SALES DOCUMENT</div><h1>{invoice.invoiceNumber}</h1><p>Issued from completed booking {invoice.booking.reference}.</p></div><PrintInvoiceButton/></div>
 <section className="panel printInvoice"><div className="printInvoiceHeader"><div><div className="eyebrow">HOWDAGE</div><h1>Sales Tax Invoice</h1><p>Transport and fleet services</p></div><div className="invoiceMeta"><b>{invoice.invoiceNumber}</b><span>Invoice date: {new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(invoice.invoiceDate)}</span><span>Sale type: {invoice.saleType==="CASH"?"Cash Sale":"Credit Sale"}</span><span>Status: {invoice.status.replaceAll("_"," ")}</span></div></div>
 <div className="invoicePartyGrid"><div><small>Bill to</small><b>{invoice.customer.name}</b><span>{invoice.customer.address||"Address not recorded"}</span><span>{invoice.customer.taxNumber?"VAT / Tax No.: "+invoice.customer.taxNumber:"Customer VAT number not recorded"}</span><span>{invoice.customer.email||""}</span></div><div><small>Booking reference</small><b>{invoice.booking.reference}</b><span>{invoice.booking.origin} → {invoice.booking.destination}</span><span>Service date: {new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(invoice.booking.pickupAt)}</span></div></div>
 <div className="tableWrap invoiceLineTable"><table><thead><tr><th>DESCRIPTION</th><th>QTY</th><th>UNIT PRICE</th><th>VAT TREATMENT</th><th>VAT RATE</th><th>VAT AMOUNT</th><th>LINE TOTAL</th></tr></thead><tbody><tr><td>{invoice.description}</td><td>1</td><td>{money(invoice.subtotal)}</td><td>{invoice.vatTreatment.replaceAll("_"," ")}</td><td>{Number(invoice.vatRate).toFixed(2)}%</td><td>{money(invoice.vatAmount)}</td><td><b>{money(invoice.total)}</b></td></tr></tbody></table></div>
 <div className="invoiceTotals"><div><span>Subtotal</span><b>{money(invoice.subtotal)}</b></div><div><span>VAT ({Number(invoice.vatRate).toFixed(2)}%)</span><b>{money(invoice.vatAmount)}</b></div><div className="grandTotal"><span>Total payable</span><b>{money(invoice.total)}</b></div><div><span>Amount paid</span><b>{money(invoice.paidAmount)}</b></div><div className="balanceDue"><span>Balance due</span><b>{money(Number(invoice.total)-Number(invoice.paidAmount))}</b></div></div>
 <div className="invoiceFootnote">VAT treatment is recorded as <b>{invoice.vatTreatment.replaceAll("_"," ")}</b>. Confirm seller legal name, VAT registration number and registered address in company settings before using this as a statutory tax invoice. This document is not a ZATCA e-invoice or clearance integration.</div></section>
 <footer className="footerNote noPrint">HOWDAGE FLEET MANAGEMENT <span>•</span> SALES INVOICE</footer></div></main></div>;
}
