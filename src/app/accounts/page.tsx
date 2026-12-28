import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import JournalForm from "./journal-form";
import PaymentVoucherForm from "./payment-voucher-form";
import ReceiptVoucherForm from "./receipt-voucher-form";
import AppSidebar from "../app-sidebar";

export const dynamic = "force-dynamic";
const chart = [
  ["1000","Cash on hand","ASSET"],["1010","Bank accounts","ASSET"],["1100","Accounts receivable","ASSET"],["1200","Prepaid expenses","ASSET"],["1500","Vehicles and equipment","ASSET"],
  ["2000","Accounts payable","LIABILITY"],["2100","VAT payable","LIABILITY"],["2200","Accrued expenses","LIABILITY"],["2300","Customer advances","LIABILITY"],
  ["3000","Owner capital","EQUITY"],["3100","Retained earnings","EQUITY"],
  ["4000","Transport service revenue","REVENUE"],["4100","Other operating revenue","REVENUE"],
  ["5000","Driver and trip costs","EXPENSE"],["5100","Fuel expense","EXPENSE"],["5200","Vehicle maintenance","EXPENSE"],["5300","Hired transport expense","EXPENSE"],["5400","Accommodation and trip expenses","EXPENSE"],["6000","Salaries and wages","EXPENSE"],["6100","Rent expense","EXPENSE"],["6200","Office and administrative expenses","EXPENSE"],["6300","Depreciation expense","EXPENSE"],["6400","Bank charges","EXPENSE"]
] as const;
const money=(n:number)=>"SAR "+n.toLocaleString("en-SA",{minimumFractionDigits:2,maximumFractionDigits:2});
const NavIcon=({kind}:{kind:string})=><svg className="navIconSvg" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind==="dashboard"?<><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>:kind==="bookings"?<><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></>:kind==="dispatch"?<><path d="M4 7h13M13 3l4 4-4 4M20 17H7M11 13l-4 4 4 4"/></>:kind==="accounts"?<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h4M7 16h10M15 11l2 2 3-4"/></>:kind==="customers"?<><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.2 2.5-5 6-5s6 1.8 6 5M16 5.5a3 3 0 0 1 0 5.8M18 15c2 .7 3 2.2 3 5"/></>:kind==="vehicles"?<><path d="M3 14l2-6h14l2 6v5h-3v-2H6v2H3z"/><path d="M5 14h14M7 8l1-3h8l1 3"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/></>:<><circle cx="9" cy="7" r="3"/><path d="M3 20c0-4 2-6 6-6s6 2 6 6M17 9l2 2 3-4"/></>}</svg>;
export default async function AccountsPage(){
 const session=await getSession(); if(!session) redirect("/login");
 await Promise.all(chart.map(([code,name,type])=>prisma.account.upsert({where:{code},update:{},create:{code,name,type:type as "ASSET"|"LIABILITY"|"EQUITY"|"REVENUE"|"EXPENSE",system:true}})));
 const [accounts,entries,lines]=await Promise.all([
  prisma.account.findMany({where:{active:true},orderBy:{code:"asc"}}),
  prisma.journalEntry.findMany({take:30,where:{status:"POSTED"},orderBy:{entryDate:"desc"},include:{lines:{include:{account:true}}}}),
  prisma.journalLine.findMany({where:{journalEntry:{status:"POSTED"}},include:{account:true,journalEntry:true}})
 ]);
 const totals=new Map<string,{debit:number;credit:number}>();
 for(const l of lines){const v=totals.get(l.accountId)||{debit:0,credit:0};v.debit+=Number(l.debit);v.credit+=Number(l.credit);totals.set(l.accountId,v);}
 const rows=accounts.map(a=>{const t=totals.get(a.id)||{debit:0,credit:0};const normalDebit=a.type==="ASSET"||a.type==="EXPENSE";const balance=normalDebit?t.debit-t.credit:t.credit-t.debit;const debitBalance=normalDebit?Math.max(balance,0):Math.max(-balance,0);const creditBalance=normalDebit?Math.max(-balance,0):Math.max(balance,0);return {...a,...t,balance,debitBalance,creditBalance};});
 const sum=(type:string)=>rows.filter(a=>a.type===type).reduce((n,a)=>n+a.balance,0);
 const revenue=sum("REVENUE"),expenses=sum("EXPENSE"),profit=revenue-expenses;
 const assets=rows.filter(a=>a.type==="ASSET").reduce((n,a)=>n+a.balance,0);
 const liabilities=rows.filter(a=>a.type==="LIABILITY").reduce((n,a)=>n+a.balance,0);
 const equity=rows.filter(a=>a.type==="EQUITY").reduce((n,a)=>n+a.balance,0)+profit;
 const debitTotal=rows.reduce((n,a)=>n+a.debit,0),creditTotal=rows.reduce((n,a)=>n+a.credit,0);
 const canPost=["SUPER_ADMIN","ADMIN","FINANCE"].includes(session.role);
 return <div className="appShell"><AppSidebar active="accounts" email={session.email} role={session.role}/><main className="mainArea"><header className="topbar"><div><span className="crumb">Workspace</span><span className="crumbSep">/</span><b>Accounts</b></div><div className="topRight"><span className="liveDot"/> Accounting</div></header><div className="dashboardContent">
 <div className="welcomeRow"><div><div className="eyebrow">FINANCE & ACCOUNTING</div><h1>Accounts</h1><p>Double-entry general ledger, journals and financial statements.</p></div><span className="statusPill confirmed">CORE LEDGER ACTIVE</span></div>
 <section className="statGrid accountingStats"><article className="statCard"><div className="statTop">Total revenue</div><strong>{money(revenue)}</strong><small>Posted ledger entries</small></article><article className="statCard"><div className="statTop">Total expenses</div><strong>{money(expenses)}</strong><small>Posted ledger entries</small></article><article className="statCard"><div className="statTop">Net profit / (loss)</div><strong>{money(profit)}</strong><small>Revenue less expenses</small></article><article className="statCard"><div className="statTop">Journal balance</div><strong>{money(debitTotal)}</strong><small>Debits {money(debitTotal)} · Credits {money(creditTotal)}</small></article></section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Financial position</h2><p>Based on all posted journals. Current period profit is included in equity.</p></div></div><div className="financePosition"><div><small>Total assets</small><b>{money(assets)}</b></div><div><small>Total liabilities</small><b>{money(liabilities)}</b></div><div><small>Total equity incl. current profit</small><b>{money(equity)}</b></div><div><small>Liabilities + equity</small><b>{money(liabilities+equity)}</b></div></div></section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Post a journal entry</h2><p>Enter balanced debit and credit lines. Posted journals update the general ledger and statements.</p></div></div><JournalForm accounts={accounts} canPost={canPost}/></section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Cash / Bank Payment Voucher</h2><p>Record payments against expenses or supplier / driver payables. Each voucher posts a balanced ledger entry and updates the Cash Book.</p></div><span className="statusPill confirmed">PV · POSTED</span></div><PaymentVoucherForm accounts={accounts} canPost={canPost}/></section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Cash / Bank Receipt Voucher</h2><p>Record customer collections, advance receipts and other money received. Each voucher posts to the selected cash or bank ledger.</p></div><span className="statusPill confirmed">RV · POSTED</span></div><ReceiptVoucherForm accounts={accounts} canPost={canPost}/></section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Trial balance</h2><p>Account balances from posted entries only.</p></div></div><div className="tableWrap"><table><thead><tr><th>CODE</th><th>ACCOUNT</th><th>TYPE</th><th>DEBIT BALANCE</th><th>CREDIT BALANCE</th></tr></thead><tbody>{rows.map(a=><tr key={a.id}><td className="refCell">{a.code}</td><td>{a.name}</td><td>{a.type}</td><td>{a.debitBalance>0?money(a.debitBalance):"—"}</td><td>{a.creditBalance>0?money(a.creditBalance):"—"}</td></tr>)}</tbody><tfoot><tr><th colSpan={3}>TOTAL</th><th>{money(rows.reduce((n,a)=>n+a.debitBalance,0))}</th><th>{money(rows.reduce((n,a)=>n+a.creditBalance,0))}</th></tr></tfoot></table></div></section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Recent journal entries</h2><p>Latest posted transactions.</p></div></div>{entries.length?<div className="tableWrap"><table><thead><tr><th>REFERENCE</th><th>DATE</th><th>NARRATION</th><th>LINES</th><th>DEBIT / CREDIT</th><th>STATUS</th></tr></thead><tbody>{entries.map(e=><tr key={e.id}><td className="refCell">{e.reference}</td><td>{new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(e.entryDate)}</td><td>{e.description}</td><td>{e.lines.length}</td><td>{money(Number(e.totalDebit))}</td><td><span className="statusPill confirmed">POSTED</span></td></tr>)}</tbody></table></div>:<div className="emptyState"><b>No journal entries yet</b><p>Post your first balanced journal to begin the general ledger.</p></div>}</section>
 <section className="panel accountingPanel"><div className="panelHead"><div><h2>Chart of accounts</h2><p>Default Howdage transport business account structure. SAR reporting currency.</p></div></div><div className="tableWrap"><table><thead><tr><th>CODE</th><th>ACCOUNT NAME</th><th>CLASSIFICATION</th><th>STATUS</th></tr></thead><tbody>{accounts.map(a=><tr key={a.id}><td className="refCell">{a.code}</td><td>{a.name}</td><td>{a.type}</td><td><span className="statusPill confirmed">ACTIVE</span></td></tr>)}</tbody></table></div></section>
 <footer className="footerNote">HOWDAGE FLEET MANAGEMENT <span>•</span> ACCOUNTS MODULE · PHASE 1</footer>
 </div></main></div>;
}
