"use client";

import { useEffect, useMemo, useState } from "react";
import FuelManagementReport from "./fuel-management";

type BookingRow = {
  id: string; reference: string; customer: string; vehicle: string; vehicleType: string;
  driver: string; origin: string; destination: string; pickupAt: string; returnAt: string | null;
  status: string; passengers: number; revenue: number; actualCost: number | null; estimatedCost: number | null;
};
type CommissionRow = { id:string; reference:string; bookingReference:string; customer:string; driver:string; tripDate:string; amount:number; paid:number; status:string };
type FleetVehicle = { id:string; registration:string; type:string; capacity:number };
type CashBookRow={id:string;date:string;reference:string;description:string;cashAccountCode:string;cashAccountName:string;debit:number;credit:number;counterAccounts:string};
type LedgerRow={id:string;date:string;reference:string;description:string;lineDescription:string;accountId:string;accountCode:string;accountName:string;accountType:string;debit:number;credit:number};
type FuelRow={id:string;bookingId:string;bookingReference:string;customer:string;vehicle:string;driver:string;tripDate:string;origin:string;destination:string;estimatedDistanceKm:number|null;fuelEfficiencyKmPerLitre:number|null;fuelPricePerLitre:number|null;estimatedLitres:number|null;estimatedCost:number|null;actualDistanceKm:number|null;actualLitres:number|null;actualCost:number|null;source:string};
type FuelBooking={id:string;reference:string;vehicle:string;driver:string;pickupAt:string;status:string;mapTotalDistanceKm:number|null};
type Props = { rows: BookingRow[]; commissionRows: CommissionRow[]; fleetVehicles: FleetVehicle[]; cashBookRows:CashBookRow[]; ledgerRows:LedgerRow[]; customerNames:string[]; fuelRows:FuelRow[]; fuelBookings:FuelBooking[]; generatedAt: string };
type ReportKey = "overview" | "vehicle" | "driver" | "customer" | "trips" | "commissions" | "dayplan" | "cashbook" | "ledger" | "fuel";
const fmt = (n: number) => "SAR " + n.toLocaleString("en-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortMoney = (n: number) => n >= 1000000 ? "SAR " + (n/1000000).toFixed(1) + "m" : n >= 1000 ? "SAR " + (n/1000).toFixed(1) + "k" : fmt(n);
const dateText = (s: string) => new Intl.DateTimeFormat("en-GB", {day:"2-digit",month:"short",year:"numeric"}).format(new Date(s));
const csvCell = (v: unknown) => '"' + String(v ?? "").replace(/"/g,'""') + '"';

export default function ReportCenter({ rows, commissionRows, fleetVehicles, cashBookRows, ledgerRows, customerNames, fuelRows, fuelBookings, generatedAt }: Props) {
  const [report, setReport] = useState<ReportKey>("overview");
  useEffect(() => { const value = new URLSearchParams(window.location.search).get("view"); if (value && ["overview","vehicle","driver","customer","trips","commissions","dayplan","cashbook","ledger","fuel"].includes(value)) setReport(value as ReportKey); }, []);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [vehicle, setVehicle] = useState("all");
  const [driver, setDriver] = useState("all");
  const [status, setStatus] = useState("COMPLETED");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const vehicles = useMemo(() => [...new Set(rows.map(r=>r.vehicle).filter(v=>v && v!=="Not assigned"))].sort(),[rows]);
  const drivers = useMemo(() => [...new Set(rows.map(r=>r.driver).filter(v=>v && v!=="Not assigned"))].sort(),[rows]);
  const filtered = useMemo(() => rows.filter(r => {
    const d = new Date(r.pickupAt);
    if (from && d < new Date(from+"T00:00:00")) return false;
    if (to && d > new Date(to+"T23:59:59")) return false;
    if (vehicle!=="all" && r.vehicle!==vehicle) return false;
    if (driver!=="all" && r.driver!==driver) return false;
    if (status!=="ALL" && r.status!==status) return false;
    const q=search.trim().toLowerCase();
    if(q && ![r.reference,r.customer,r.vehicle,r.driver,r.origin,r.destination].join(" ").toLowerCase().includes(q)) return false;
    return true;
  }),[rows,from,to,vehicle,driver,status,search]);

  const completed = filtered.filter(r=>r.status==="COMPLETED");
  const income = completed.reduce((s,r)=>s+r.revenue,0);
  const actual = completed.reduce((s,r)=>s+(r.actualCost??0),0);
  const estimated = completed.reduce((s,r)=>s+(r.estimatedCost??0),0);
  const actualCoverage = completed.filter(r=>r.actualCost!==null).length;
  const netKnown = completed.length>0 && actualCoverage===completed.length;
  const net = income-actual;
  const margin = income>0 ? (net/income)*100 : 0;

  const aggregate = (key:"vehicle"|"driver"|"customer") => {
    const map = new Map<string,{name:string;trips:number;income:number;actual:number;estimated:number;actualCount:number}>();
    completed.forEach(r=>{
      const name=r[key] || "Not assigned";
      const x=map.get(name)||{name,trips:0,income:0,actual:0,estimated:0,actualCount:0};
      x.trips++;x.income+=r.revenue;x.estimated+=r.estimatedCost??0;
      if(r.actualCost!==null){x.actual+=r.actualCost;x.actualCount++;}
      map.set(name,x);
    });
    return [...map.values()].sort((a,b)=>b.income-a.income);
  };
  const vehicleRows=aggregate("vehicle"), driverRows=aggregate("driver"), customerRows=aggregate("customer");
  const monthRows = (() => {
    const map=new Map<string,{month:string;income:number;expense:number;trips:number}>();
    completed.forEach(r=>{const d=new Date(r.pickupAt);const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");const x=map.get(key)||{month:d.toLocaleDateString("en-GB",{month:"short",year:"2-digit"}),income:0,expense:0,trips:0};x.income+=r.revenue;x.expense+=r.actualCost??0;x.trips++;map.set(key,x);});
    return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-8).map(x=>x[1]);
  })();
  const maxMonth=Math.max(1,...monthRows.map(x=>x.income));
  const maxVehicle=Math.max(1,...vehicleRows.slice(0,6).map(x=>x.income));

  const exportRows = () => {
    let header:string[]=[];let data:string[][]=[];
    if(report==="vehicle"||report==="driver"||report==="customer"){
      const arr=report==="vehicle"?vehicleRows:report==="driver"?driverRows:customerRows;
      header=[report.toUpperCase(),"TRIPS","REVENUE","ACTUAL EXPENSE","ESTIMATED EXPENSE","ACTUAL NET"];
      data=arr.map(x=>[x.name,String(x.trips),x.income.toFixed(2),x.actual.toFixed(2),x.estimated.toFixed(2),x.actualCount===x.trips?(x.income-x.actual).toFixed(2):"Incomplete cost data"]);
    } else {
      if(report==="cashbook"){header=["DATE","VOUCHER","CASH/BANK ACCOUNT","COUNTER ACCOUNT","DESCRIPTION","RECEIPTS","PAYMENTS"];data=cashBookRows.map(r=>[dateText(r.date),r.reference,r.cashAccountName,r.counterAccounts,r.description,r.debit.toFixed(2),r.credit.toFixed(2)]);}
      else if(report==="commissions"){header=["COMMISSION REF","BOOKING","CUSTOMER","DRIVER","TRIP DATE","COMMISSION","PAID","OUTSTANDING","STATUS"];data=commissionRows.map(c=>[c.reference,c.bookingReference,c.customer,c.driver,dateText(c.tripDate),c.amount.toFixed(2),c.paid.toFixed(2),Math.max(0,c.amount-c.paid).toFixed(2),c.status]);}
      else {header=["REFERENCE","CUSTOMER","VEHICLE","DRIVER","ORIGIN","DESTINATION","PICKUP DATE","STATUS","PASSENGERS","REVENUE","ACTUAL COST","ESTIMATED COST"];
      data=filtered.map(r=>[r.reference,r.customer,r.vehicle,r.driver,r.origin,r.destination,dateText(r.pickupAt),r.status,String(r.passengers),r.revenue.toFixed(2),r.actualCost?.toFixed(2)??"",r.estimatedCost?.toFixed(2)??""]);}
    }
    const csv=[header,...data].map(row=>row.map(csvCell).join(",")).join("\r\n");
    const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="howdage-"+report+"-report.csv";a.click();URL.revokeObjectURL(url);
  };
  const nav: {key:ReportKey;label:string;group:string;icon:string}[]=[
    {key:"overview",label:"Management overview",group:"DASHBOARDS",icon:"▦"},
    {key:"dayplan",label:"Fleet day plan",group:"DASHBOARDS",icon:"▣"},
    {key:"vehicle",label:"Vehicle profitability",group:"FLEET REPORTS",icon:"▣"},
    {key:"driver",label:"Driver performance",group:"FLEET REPORTS",icon:"♙"},
    {key:"customer",label:"Customer revenue",group:"COMMERCIAL",icon:"♧"},
    {key:"trips",label:"Trip register",group:"OPERATIONS",icon:"▤"},
    {key:"commissions",label:"Driver commission",group:"FINANCE",icon:"SAR"},
    {key:"cashbook",label:"Cash Book",group:"FINANCE",icon:"▤"},
    {key:"ledger",label:"Ledger Report",group:"FINANCE",icon:"▤"},
    {key:"fuel",label:"Fuel Management",group:"FLEET REPORTS",icon:"⛽"},
  ];
  const activeLabel=nav.find(n=>n.key===report)?.label||"Reports";
  const setRange=(days:number)=>{const end=new Date();const start=new Date();start.setDate(end.getDate()-days);setFrom(start.toISOString().slice(0,10));setTo(end.toISOString().slice(0,10));};

  return <div className="reportCenter">
    <div className="reportTopHeading">
      <div><div className="reportEyebrow">HOWDAGE BUSINESS INTELLIGENCE</div><h1>Reports & Analytics</h1><p>Operational and financial performance across your transport business.</p></div>
      <div className="reportActions"><span className="reportRefresh">● Live database data</span><button className="reportActionBtn secondary" onClick={()=>window.print()}>⇩　Print</button>{report!=="fuel"&&<button className="reportActionBtn" onClick={exportRows}>↓　Export CSV</button>}</div>
    </div>
    <div className="reportWorkspace">
      <nav aria-label="Report navigation" style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:18,padding:12,background:"#f3f6f2",border:"1px solid #dce5dc",borderRadius:12}}>
        {nav.map(item=><button key={item.key} type="button" onClick={()=>setReport(item.key)} aria-current={report===item.key?"page":undefined} style={{padding:"9px 13px",borderRadius:8,border:report===item.key?"1px solid #78947d":"1px solid #d8e1d8",background:report===item.key?"#dfe9df":"#ffffff",color:"#294b36",fontWeight:600,cursor:"pointer"}}>{item.label}</button>)}
      </nav>
      <section className="reportMain">
        <div className="reportViewHead"><div><div className="reportBreadcrumb">Reports <span>/</span> {activeLabel}</div><h2>{activeLabel}</h2><p>{report==="overview"?"A consolidated view of completed trip performance.":report==="vehicle"?"Compare revenue and trip costs by assigned vehicle.":report==="driver"?"Review driver activity and booking-level contribution.":report==="customer"?"Understand revenue concentration across customers.":report==="commissions"?"Review driver commission earned, paid and outstanding by booking.":report==="dayplan"?"Plan vehicle deployment, identify unassigned trips and reduce idle fleet time.":report==="cashbook"?"Trace posted cash and bank receipts, payments and running balances.":report==="ledger"?"Generate customer, vendor and expense account statements from posted accounting entries.":report==="fuel"?"Compare trip fuel estimates with actual litres, cost, vehicle efficiency and driver consumption.":"Search and review individual booking records."}</p></div><span className="reportPeriodTag">SAR · {filtered.length} records in scope</span></div>
        {report!=="cashbook"&&report!=="ledger"&&report!=="fuel"&&<>
        <div className="reportFilterBar">
          <label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
          <label>Vehicle<select value={vehicle} onChange={e=>setVehicle(e.target.value)}><option value="all">All vehicles</option>{vehicles.map(v=><option key={v}>{v}</option>)}</select></label>
          <label>Driver<select value={driver} onChange={e=>setDriver(e.target.value)}><option value="all">All drivers</option>{drivers.map(v=><option key={v}>{v}</option>)}</select></label>
          <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="COMPLETED">Completed</option><option value="ALL">All statuses</option><option value="CONFIRMED">Confirmed</option><option value="DISPATCHED">Dispatched</option><option value="DRAFT">Draft</option><option value="CANCELLED">Cancelled</option></select></label>
          <button className="reportReset" onClick={()=>{setFrom("");setTo("");setVehicle("all");setDriver("all");setStatus("COMPLETED");setSearch("");}}>Reset</button>
        </div>
        <div className="reportQuickRanges"><span>Quick range</span><button onClick={()=>setRange(7)}>Last 7 days</button><button onClick={()=>setRange(30)}>Last 30 days</button><button onClick={()=>setRange(90)}>Last 90 days</button><button onClick={()=>{setFrom("");setTo("");}}>All time</button></div>
        <div className="reportKpis">
          <article><span className="reportKpiIcon blue">▤</span><div><small>Completed trips</small><strong>{completed.length.toLocaleString("en-SA")}</strong><em>In selected period</em></div></article>
          <article><span className="reportKpiIcon green">↗</span><div><small>Trip revenue</small><strong>{shortMoney(income)}</strong><em>Completed bookings</em></div></article>
          <article><span className="reportKpiIcon amber">↘</span><div><small>Actual trip costs</small><strong>{shortMoney(actual)}</strong><em>{actualCoverage} of {completed.length} costed</em></div></article>
          <article><span className="reportKpiIcon violet">◈</span><div><small>Trip contribution</small><strong>{netKnown?shortMoney(net):"—"}</strong><em>{netKnown?margin.toFixed(1)+"% margin":"Actual cost data incomplete"}</em></div></article>
        </div>

        </>}
        {report==="dayplan"&&<FleetDayPlan rows={rows} fleetVehicles={fleetVehicles}/>}
        {report==="fuel"&&<FuelManagementReport records={fuelRows} bookings={fuelBookings}/>}
        {report==="cashbook"&&<CashBookReport rows={cashBookRows}/>}
        {report==="ledger"&&<LedgerReport rows={ledgerRows} customerNames={customerNames}/>}
        {report==="overview"&&<div className="reportAnalysisGrid">
          <section className="reportCard reportChartCard"><div className="reportCardHead"><div><h3>Revenue trend</h3><p>Completed booking revenue by month</p></div><span>Last 8 active months</span></div>
            {monthRows.length?<div className="reportBarChart">{monthRows.map(m=><div className="reportBarColumn" key={m.month}><div className="reportBarValue">{shortMoney(m.income)}</div><div className="reportBarTrack"><i style={{height:(m.income/maxMonth*100)+"%"}}/></div><small>{m.month}</small></div>)}</div>:<div className="reportEmpty">No completed booking data for this selection.</div>}
          </section>
          <section className="reportCard"><div className="reportCardHead"><div><h3>Top vehicles by revenue</h3><p>Highest earning assigned vehicles</p></div><button onClick={()=>{window.location.href="/reports?view=vehicle";}}>View report →</button></div>
            {vehicleRows.slice(0,6).map(v=><div className="reportRankRow" key={v.name}><div><b>{v.name}</b><small>{v.trips} completed trips</small></div><div className="reportRankMetric"><strong>{shortMoney(v.income)}</strong><span><i style={{width:(v.income/maxVehicle*100)+"%"}}/></span></div></div>)}
            {!vehicleRows.length&&<div className="reportEmpty">No vehicle data available.</div>}
          </section>
          <section className="reportCard reportWideCard"><div className="reportCardHead"><div><h3>Recent completed trips</h3><p>Latest activity in the selected reporting scope</p></div><button onClick={()=>{window.location.href="/reports?view=trips";}}>Open trip register →</button></div><BookingTable rows={completed.slice(0,7)} expanded={expanded} setExpanded={setExpanded}/></section>
        </div>}
        {report==="vehicle"&&<ReportAggregate rows={vehicleRows} label="Vehicle" expanded={expanded} setExpanded={setExpanded} />}
        {report==="driver"&&<ReportAggregate rows={driverRows} label="Driver" expanded={expanded} setExpanded={setExpanded} />}
        {report==="customer"&&<ReportAggregate rows={customerRows} label="Customer" expanded={expanded} setExpanded={setExpanded} />}
        {report==="commissions"&&<CommissionReport rows={commissionRows}/ >}
        {report==="commissions"&&<CommissionReport rows={commissionRows}/>}
        {report==="trips"&&<section className="reportCard reportTableCard"><div className="reportCardHead"><div><h3>Booking / trip register</h3><p>Transaction-level listing. Select a row to inspect its details.</p></div><span>{filtered.length} records</span></div><div className="reportSearch"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search reference, customer, vehicle, driver or route…"/></div><BookingTable rows={filtered} expanded={expanded} setExpanded={setExpanded}/></section>}
        <div className="reportFootnote"><span>ⓘ</span><p><b>Data definitions:</b> Revenue comes from booking revenue. Actual and estimated costs are shown separately. Trip contribution is only calculated when every completed trip in the selection has an actual cost. General ledger expenses, fuel-card transactions and maintenance bills are not yet allocated to trips; driver commissions are shown separately in the Driver commission report.</p></div>
      </section>
    </div>
  </div>;
}

function ReportAggregate({rows,label,expanded,setExpanded}:{rows:{name:string;trips:number;income:number;actual:number;estimated:number;actualCount:number}[];label:string;expanded:string|null;setExpanded:(v:string|null)=>void}){
  const total=rows.reduce((s,r)=>s+r.income,0);
  return <section className="reportCard reportTableCard"><div className="reportCardHead"><div><h3>{label} profitability analysis</h3><p>Ranked by booking revenue · completed trips only</p></div><span>{rows.length} {label.toLowerCase()} records</span></div><div className="reportTableWrap"><table className="reportTable"><thead><tr><th>{label.toUpperCase()}</th><th>TRIPS</th><th>REVENUE</th><th>ACTUAL COST</th><th>ESTIMATED COST</th><th>CONTRIBUTION</th><th>REVENUE SHARE</th></tr></thead><tbody>{rows.map(r=><tr key={r.name} onClick={()=>setExpanded(expanded===r.name?null:r.name)}><td><b>{r.name}</b></td><td>{r.trips}</td><td>{fmt(r.income)}</td><td>{fmt(r.actual)}</td><td>{fmt(r.estimated)}</td><td>{r.actualCount===r.trips?fmt(r.income-r.actual):<span className="reportIncomplete">Incomplete costs</span>}</td><td><div className="reportShare"><i style={{width:(total?r.income/total*100:0)+"%"}}/><span>{total?(r.income/total*100).toFixed(1):"0.0"}%</span></div></td></tr>)}</tbody><tfoot><tr><th>TOTAL</th><th>{rows.reduce((s,r)=>s+r.trips,0)}</th><th>{fmt(total)}</th><th>{fmt(rows.reduce((s,r)=>s+r.actual,0))}</th><th>{fmt(rows.reduce((s,r)=>s+r.estimated,0))}</th><th>—</th><th>100%</th></tr></tfoot></table></div>{!rows.length&&<div className="reportEmpty">No {label.toLowerCase()} results for the selected filters.</div>}<div className="reportTableHint">Click any row to select it. Use Export CSV to download this report.</div></section>;
}
function BookingTable({rows,expanded,setExpanded}:{rows:BookingRow[];expanded:string|null;setExpanded:(v:string|null)=>void}){
  return <div className="reportTableWrap"><table className="reportTable"><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>VEHICLE / DRIVER</th><th>ROUTE</th><th>PICKUP</th><th>REVENUE</th><th>STATUS</th></tr></thead><tbody>{rows.map(r=><><tr key={r.id} className="reportClickableRow" onClick={()=>setExpanded(expanded===r.id?null:r.id)}><td><b className="reportRef">{r.reference}</b></td><td>{r.customer}</td><td>{r.vehicle}<small className="reportCellSub">{r.driver}</small></td><td>{r.origin} → {r.destination}</td><td>{dateText(r.pickupAt)}</td><td>{fmt(r.revenue)}</td><td><span className={"reportStatus "+r.status.toLowerCase()}>{r.status}</span></td></tr>{expanded===r.id&&<tr key={r.id+"-detail"}><td colSpan={7}><div className="reportTripDetail"><span><small>Booking reference</small><b>{r.reference}</b></span><span><small>Passengers</small><b>{r.passengers}</b></span><span><small>Actual cost</small><b>{r.actualCost===null?"Not recorded":fmt(r.actualCost)}</b></span><span><small>Estimated cost</small><b>{r.estimatedCost===null?"Not recorded":fmt(r.estimatedCost)}</b></span><span><small>Return date</small><b>{r.returnAt?dateText(r.returnAt):"Not set"}</b></span></div></td></tr>}</>)}</tbody></table>{!rows.length&&<div className="reportEmpty">No booking records match these filters.</div>}</div>;
}



function LedgerReport({rows,customerNames}:{rows:LedgerRow[];customerNames:string[]}){
 const [kind,setKind]=useState<"ACCOUNT"|"CUSTOMER"|"VENDOR">("ACCOUNT");
 const [accountId,setAccountId]=useState("ALL");
 const [party,setParty]=useState("ALL");
 const [from,setFrom]=useState("");const [to,setTo]=useState("");
 const accounts=[...new Map(rows.map(r=>[r.accountId,{id:r.accountId,code:r.accountCode,name:r.accountName,type:r.accountType}])).values()].sort((a,b)=>a.code.localeCompare(b.code));
 const vendors=[...new Set(rows.map(r=>{const m=r.description.match(/^Payment to (.+?) — /);return m?.[1]||"";}).filter(Boolean))].sort();
 const selectedAccount=accounts.find(a=>a.id===accountId);
 const matches=rows.filter(r=>{
  if(kind==="ACCOUNT")return accountId==="ALL"||r.accountId===accountId;
  if(kind==="CUSTOMER")return r.accountCode==="1100"&&party!=="ALL"&&r.description.toLowerCase().includes(party.toLowerCase());
  return party!=="ALL"&&r.description.startsWith("Payment to "+party+" — ")&&r.accountCode!=="1000"&&r.accountCode!=="1010";
 });
 const opening=matches.filter(r=>from&&r.date.slice(0,10)<from).reduce((s,r)=>s+r.debit-r.credit,0);
 const scoped=matches.filter(r=>(!from||r.date.slice(0,10)>=from)&&(!to||r.date.slice(0,10)<=to));
 let running=opening;
 const data=scoped.map(r=>{running+=r.debit-r.credit;return {...r,balance:running};});
 const debit=data.reduce((s,r)=>s+r.debit,0),credit=data.reduce((s,r)=>s+r.credit,0);
 const accountOptions=accounts;
 const title=kind==="ACCOUNT"?(selectedAccount?selectedAccount.code+" · "+selectedAccount.name:"All account transactions"):kind==="CUSTOMER"?"Customer statement · "+party:"Vendor payment statement · "+party;
 const exportCsv=()=>{const header=["Date","Voucher","Account Code","Account","Description","Debit","Credit","Running Balance"];const body=data.map(r=>[dateText(r.date),r.reference,r.accountCode,r.accountName,r.lineDescription||r.description,r.debit.toFixed(2),r.credit.toFixed(2),r.balance.toFixed(2)]);const csv=[header,...body].map(row=>row.map(csvCell).join(",")).join("\\r\\n");const blob=new Blob(["\\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="howdage-ledger-statement.csv";a.click();URL.revokeObjectURL(url);};
 return <section className="reportCard reportTableCard">
  <div className="reportCardHead"><div><h3>General ledger & party statements</h3><p>Posted journal transactions only · opening balance is calculated from earlier posted entries.</p></div><button onClick={exportCsv}>↓ Export statement</button></div>
  <div className="reportFilterBar">
   <label>Statement type<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setParty("ALL");setAccountId("ALL");}}><option value="ACCOUNT">Account ledger</option><option value="CUSTOMER">Customer statement</option><option value="VENDOR">Vendor payments</option></select></label>
   {kind==="ACCOUNT"&&<label>Ledger account<select value={accountId} onChange={e=>setAccountId(e.target.value)}><option value="ALL">All accounts</option>{accountOptions.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name} ({a.type})</option>)}</select></label>}
   {kind==="CUSTOMER"&&<label>Customer<select value={party} onChange={e=>setParty(e.target.value)}><option value="ALL">Select customer</option>{customerNames.map(n=><option key={n} value={n}>{n}</option>)}</select></label>}
   {kind==="VENDOR"&&<label>Vendor / payee<select value={party} onChange={e=>setParty(e.target.value)}><option value="ALL">Select vendor</option>{vendors.map(n=><option key={n} value={n}>{n}</option>)}</select></label>}
   <label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
   <button className="reportReset" onClick={()=>{setFrom("");setTo("");setAccountId("ALL");setParty("ALL");}}>Reset</button>
  </div>
  <div className="reportKpis"><article><div><small>Debit total</small><strong>{fmt(debit)}</strong></div></article><article><div><small>Credit total</small><strong>{fmt(credit)}</strong></div></article><article><div><small>Opening balance</small><strong>{fmt(opening)}</strong></div></article><article><div><small>Transactions</small><strong>{data.length}</strong></div></article></div>
  <div className="reportViewHead"><div><h3>{title}</h3><p>{kind==="VENDOR"?"Payment vouchers only. Supplier bills and vendor opening balances are not yet recorded in this ERP.":kind==="CUSTOMER"?"Accounts receivable movements matched by customer name in posted journal descriptions.":"Account-level debit and credit movements from posted journals."}</p></div></div>
  <div className="reportTableWrap"><table className="reportTable"><thead><tr><th>DATE</th><th>VOUCHER</th><th>ACCOUNT</th><th>DESCRIPTION</th><th>DEBIT</th><th>CREDIT</th><th>RUNNING BALANCE</th></tr></thead><tbody>{data.map(r=><tr key={r.id}><td>{dateText(r.date)}</td><td><b className="reportRef">{r.reference}</b></td><td>{r.accountCode} · {r.accountName}</td><td>{r.lineDescription||r.description}</td><td>{r.debit?fmt(r.debit):"—"}</td><td>{r.credit?fmt(r.credit):"—"}</td><td>{fmt(r.balance)}</td></tr>)}</tbody><tfoot><tr><th colSpan={4}>TOTAL MOVEMENT</th><th>{fmt(debit)}</th><th>{fmt(credit)}</th><th>{fmt(running)}</th></tr></tfoot></table>{!data.length&&<div className="reportEmpty">{kind==="CUSTOMER"&&party==="ALL"?"Select a customer to generate the statement.":kind==="VENDOR"&&party==="ALL"?"Select a vendor/payee to generate the payment statement.":"No posted ledger transactions match these filters."}</div>}</div>
 </section>;
}

function CashBookReport({rows}:{rows:CashBookRow[]}){
 const [account,setAccount]=useState("ALL");const [from,setFrom]=useState("");const [to,setTo]=useState("");
 const scoped=rows.filter(r=>(account==="ALL"||r.cashAccountCode===account));
 const before=scoped.filter(r=>from&&r.date.slice(0,10)<from);
 const opening=before.reduce((s,r)=>s+r.debit-r.credit,0);
 const period=scoped.filter(r=>(!from||r.date.slice(0,10)>=from)&&(!to||r.date.slice(0,10)<=to));
 let running=opening;const data=period.map(r=>{running+=r.debit-r.credit;return {...r,balance:running};});
 const receipts=period.reduce((s,r)=>s+r.debit,0),payments=period.reduce((s,r)=>s+r.credit,0),closing=opening+receipts-payments;
 const money=(n:number)=>"SAR "+n.toLocaleString("en-SA",{minimumFractionDigits:2,maximumFractionDigits:2});
 const exportCsv=()=>{const header=["Date","Voucher","Cash/Bank account","Counter account","Description","Receipt","Payment","Running balance"];const body=data.map(r=>[dateText(r.date),r.reference,r.cashAccountName,r.counterAccounts,r.description,r.debit.toFixed(2),r.credit.toFixed(2),r.balance.toFixed(2)]);const csv=[header,...body].map(row=>row.map(csvCell).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}));const a=document.createElement("a");a.href=url;a.download="howdage-cash-book.csv";a.click();URL.revokeObjectURL(url);};
 return <div className="reportAnalysisGrid">
  <section className="reportCard reportWideCard"><div className="reportCardHead"><div><h3>Cash and bank position</h3><p>Balances are calculated from posted general-ledger entries only. Draft journals are excluded.</p></div><button onClick={exportCsv}>Export Cash Book</button></div>
   <div className="reportFilterBar"><label>Ledger<select value={account} onChange={e=>setAccount(e.target.value)}><option value="ALL">Cash + Bank</option><option value="1000">Cash on hand</option><option value="1010">Bank accounts</option></select></label><label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button className="reportReset" onClick={()=>{setAccount("ALL");setFrom("");setTo("");}}>Reset</button></div>
   <div className="reportKpis"><article><div><small>Opening balance</small><strong>{money(opening)}</strong><em>Before selected period</em></div></article><article><div><small>Total receipts</small><strong>{money(receipts)}</strong><em>Debit to cash / bank</em></div></article><article><div><small>Total payments</small><strong>{money(payments)}</strong><em>Credit to cash / bank</em></div></article><article><div><small>Closing cash position</small><strong>{money(closing)}</strong><em>Opening + receipts − payments</em></div></article></div>
  </section>
  <section className="reportCard reportWideCard"><div className="reportCardHead"><div><h3>Cash Book transactions</h3><p>Chronological ledger movement with a running balance.</p></div><span>{data.length} transactions</span></div>
   <div className="reportTableWrap"><table className="reportTable"><thead><tr><th>DATE</th><th>VOUCHER / JOURNAL</th><th>CASH / BANK</th><th>COUNTER ACCOUNT</th><th>NARRATION</th><th>RECEIPTS</th><th>PAYMENTS</th><th>RUNNING BALANCE</th></tr></thead><tbody><tr><td colSpan={7}><b>Opening balance</b></td><td><b>{money(opening)}</b></td></tr>{data.map(r=><tr key={r.id}><td>{dateText(r.date)}</td><td><b className="reportRef">{r.reference}</b></td><td>{r.cashAccountName}</td><td>{r.counterAccounts||"—"}</td><td>{r.description}</td><td>{r.debit?money(r.debit):"—"}</td><td>{r.credit?money(r.credit):"—"}</td><td><b>{money(r.balance)}</b></td></tr>)}</tbody><tfoot><tr><th colSpan={5}>CLOSING POSITION</th><th>{money(receipts)}</th><th>{money(payments)}</th><th>{money(closing)}</th></tr></tfoot></table></div>
   {!data.length&&<div className="reportEmpty">No posted cash or bank transactions exist for the selected ledger and period. Opening balance is based on prior posted entries.</div>}
  </section>
  <div className="reportFootnote"><span>ⓘ</span><p><b>Reconciliation note:</b> The Cash Book reflects only transactions posted to ledger codes 1000 (Cash on hand) and 1010 (Bank accounts). Enter opening balances and all receipts, transfers, deposits and payments through balanced journals or the relevant voucher workflows. Reconcile bank balances to the bank statement before treating them as confirmed available funds.</p></div>
 </div>;
}

function CommissionReport({rows}:{rows:CommissionRow[]}){const earned=rows.reduce((s,r)=>s+r.amount,0);const paid=rows.reduce((s,r)=>s+r.paid,0);return <section className="reportCard reportTableCard"><div className="reportCardHead"><div><h3>Driver commission report</h3><p>Booking-level commission, payments and outstanding driver balances.</p></div><span>{rows.length} records</span></div><div className="reportKpis"><article><div><small>Total earned</small><strong>{fmt(earned)}</strong></div></article><article><div><small>Total paid</small><strong>{fmt(paid)}</strong></div></article><article><div><small>Outstanding</small><strong>{fmt(Math.max(0,earned-paid))}</strong></div></article></div><div className="reportTableWrap"><table className="reportTable"><thead><tr><th>COMMISSION REF.</th><th>BOOKING</th><th>CUSTOMER</th><th>DRIVER</th><th>TRIP DATE</th><th>COMMISSION</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b className="reportRef">{r.reference}</b></td><td>{r.bookingReference}</td><td>{r.customer}</td><td>{r.driver}</td><td>{dateText(r.tripDate)}</td><td>{fmt(r.amount)}</td><td>{fmt(r.paid)}</td><td><b>{fmt(Math.max(0,r.amount-r.paid))}</b></td><td><span className={"reportStatus "+r.status.toLowerCase()}>{r.status.replace("_"," ")}</span></td></tr>)}</tbody></table></div>{!rows.length&&<div className="reportEmpty">No driver commission has been entered on a booking yet.</div>}</section>;}


const cityKey=(value:string)=>{const x=value.toLowerCase().replace(/[^a-z]/g,"");if(["jeddah","jed","kaia","jeddahairport","kingabdulazizinternationalairport"].includes(x))return "jeddah";if(["makkah","mecca","mka"].includes(x))return "makkah";if(["madinah","madina","medina","med"].includes(x))return "madinah";return x;};
const repositionMinutes=(from:string,to:string)=>{const a=cityKey(from),b=cityKey(to);if(!a||!b)return 120;if(a===b)return 30;const pair=[a,b].sort().join("-");if(pair==="jeddah-makkah")return 90;if(pair==="makkah-madinah")return 270;if(pair==="jeddah-madinah")return 300;return 150;};
const estimatedTripMinutes=(from:string,to:string)=>cityKey(from)===cityKey(to)?60:repositionMinutes(from,to);
function FleetDayPlan({rows,fleetVehicles}:{rows:BookingRow[];fleetVehicles:FleetVehicle[]}){
  const [day,setDay]=useState("");
  useEffect(()=>{const now=new Date();const local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);setDay(local);},[]);
  const plan=useMemo(()=>{
    if(!day)return null;
    const start=new Date(day+"T00:00:00");
    const end=new Date(start.getTime()+24*60*60*1000);
    const interval=(r:BookingRow)=>({start:new Date(r.pickupAt),end:r.returnAt?new Date(r.returnAt):new Date(new Date(r.pickupAt).getTime()+estimatedTripMinutes(r.origin,r.destination)*60*1000)});
    const overlaps=(a:{start:Date;end:Date},b:{start:Date;end:Date})=>a.start<b.end&&a.end>b.start;
    const dayRows=rows.filter(r=>r.status!=="CANCELLED"&&overlaps(interval(r),{start,end})).sort((a,b)=>a.pickupAt.localeCompare(b.pickupAt));
    const assigned=dayRows.filter(r=>r.vehicle!=="Not assigned");
    const unassigned=dayRows.filter(r=>r.vehicle==="Not assigned");
    const vehicleRows=fleetVehicles.map(v=>{
      const trips=assigned.filter(r=>r.vehicle===v.registration).sort((a,b)=>a.pickupAt.localeCompare(b.pickupAt));
      return {vehicle:v,trips,revenue:trips.reduce((s,r)=>s+r.revenue,0)};
    });
    const reserved=new Map<string,{start:Date;end:Date;booking:BookingRow}[]>();
    const recommendations=unassigned.map(booking=>{
      const slot=interval(booking);
      const candidates=fleetVehicles.filter(v=>v.capacity>=booking.passengers).filter(v=>{
        const existing=rows.filter(r=>r.vehicle===v.registration&&r.status!=="CANCELLED").map(r=>({...interval(r),booking:r}));
        const schedule=[...existing,...(reserved.get(v.id)||[])].sort((a,b)=>a.start.getTime()-b.start.getTime());
        if(schedule.some(x=>overlaps(x,slot)))return false;
        const before=schedule.filter(x=>x.end<=slot.start).sort((a,b)=>b.end.getTime()-a.end.getTime())[0];
        const after=schedule.filter(x=>x.start>=slot.end).sort((a,b)=>a.start.getTime()-b.start.getTime())[0];
        if(before&&before.end.getTime()+repositionMinutes(before.booking.destination,booking.origin)*60000>slot.start.getTime())return false;
        if(after&&slot.end.getTime()+repositionMinutes(booking.destination,after.booking.origin)*60000>after.start.getTime())return false;
        return true;
      }).sort((a,b)=>a.capacity-b.capacity);
      const selected=candidates[0];
      if(selected)reserved.set(selected.id,[...(reserved.get(selected.id)||[]),{...slot,booking}]);
      return {booking,candidates,selected};
    });
    const returnConnections=recommendations.flatMap(({booking,selected})=>{
      if(!selected)return [];
      const slot=interval(booking);
      const previous=assigned.filter(r=>r.vehicle===selected.registration&&cityKey(r.destination)===cityKey(booking.origin)&&interval(r).end<=slot.start)
        .sort((a,b)=>interval(b).end.getTime()-interval(a).end.getTime())[0];
      if(!previous)return [];
      const gap=Math.round((slot.start.getTime()-interval(previous).end.getTime())/60000);
      const reposition=repositionMinutes(previous.destination,booking.origin);
      if(gap<reposition||gap>18*60)return [];
      return [{vehicle:selected.registration,from:previous,to:booking,gap,reposition}];
    });
    const idle=vehicleRows.filter(x=>x.trips.length===0);
    const revenueAtRisk=unassigned.reduce((s,r)=>s+r.revenue,0);
    const scheduledVehicleCount=vehicleRows.filter(x=>x.trips.length>0).length;
    return {dayRows,assigned,unassigned,vehicleRows,idle,recommendations,returnConnections,revenueAtRisk,scheduledVehicleCount};
  },[rows,fleetVehicles,day]);
  const time=(s:string)=>new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",hour12:true}).format(new Date(s));
  const exportPlan=()=>{
    if(!plan)return;
    const data=[["Vehicle","Type","Capacity","Trips","Planned revenue","Schedule"],...plan.vehicleRows.map(v=>[v.vehicle.registration,v.vehicle.type,String(v.vehicle.capacity),String(v.trips.length),v.revenue.toFixed(2),v.trips.map(t=>time(t.pickupAt)+" "+t.origin+" to "+t.destination).join(" | ")])];
    const csv=data.map(row=>row.map(csvCell).join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob(["\\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}));const a=document.createElement("a");a.href=url;a.download="howdage-fleet-day-plan-"+day+".csv";a.click();URL.revokeObjectURL(url);
  };
  if(!plan)return <section className="reportCard"><div className="reportEmpty">Preparing daily fleet plan…</div></section>;
  return <div className="reportAnalysisGrid">
    <section className="reportCard reportWideCard">
      <div className="reportCardHead"><div><h3>Daily dispatch planning</h3><p>Review fleet demand, vehicle availability and suggested allocations for the selected day.</p></div><div style={{display:"flex",gap:8,alignItems:"center"}}><label style={{fontSize:12,fontWeight:600}}>Plan date <input type="date" value={day} onChange={e=>setDay(e.target.value)} style={{marginLeft:8,padding:8,border:"1px solid #d7e0ea",borderRadius:6}}/></label><button onClick={exportPlan}>Export day plan</button></div></div>
      <div className="reportKpis">
        <article><div><small>Active vehicles</small><strong>{fleetVehicles.length}</strong><em>Available fleet master</em></div></article>
        <article><div><small>Vehicles scheduled</small><strong>{plan.scheduledVehicleCount}</strong><em>With at least one trip</em></div></article>
        <article><div><small>Idle vehicles</small><strong>{plan.idle.length}</strong><em>No trips scheduled that day</em></div></article>
        <article><div><small>Bookings unassigned</small><strong>{plan.unassigned.length}</strong><em>{fmt(plan.revenueAtRisk)} booking value unallocated</em></div></article><article><div><small>Return-trip matches</small><strong>{plan.returnConnections.length}</strong><em>Drop-off linked to next pickup</em></div></article>
      </div>
    </section>
    <section className="reportCard reportWideCard">
      <div className="reportCardHead"><div><h3>Unassigned bookings — allocation opportunities</h3><p>Suggested vehicles are matched by passenger capacity and booking-time availability. Suggestions are not automatic assignments.</p></div><span>{plan.unassigned.length} bookings</span></div>
      {plan.recommendations.length?<div className="reportTableWrap"><table className="reportTable"><thead><tr><th>BOOKING / CUSTOMER</th><th>ROUTE</th><th>PICKUP</th><th>PASSENGERS</th><th>REVENUE</th><th>VEHICLE SUGGESTION</th></tr></thead><tbody>{plan.recommendations.map(({booking,candidates,selected})=><tr key={booking.id}><td><b className="reportRef">{booking.reference}</b><small className="reportCellSub">{booking.customer} · {booking.status}</small></td><td>{booking.origin} → {booking.destination}</td><td>{dateText(booking.pickupAt)}<small className="reportCellSub">{time(booking.pickupAt)}</small></td><td>{booking.passengers}</td><td>{fmt(booking.revenue)}</td><td>{selected?<><b>{selected.registration}</b><small className="reportCellSub">{selected.type} · capacity {selected.capacity}</small></>:<span className="reportIncomplete">{candidates.length===0?"No compatible free vehicle":"No vehicle match"}</span>}</td></tr>)}</tbody></table></div>:<div className="reportEmpty">No unassigned bookings for this date. All recorded trips have a vehicle or there is no booking demand.</div>}
    </section>
    <section className="reportCard reportWideCard">
      <div className="reportCardHead"><div><h3>Drop-off to next-pickup connections</h3><p>Potential backhaul matches where an assigned vehicle can finish a drop-off and serve a later unassigned pickup.</p></div><span>{plan.returnConnections.length} connections</span></div>
      {plan.returnConnections.length?<div className="reportTableWrap"><table className="reportTable"><thead><tr><th>VEHICLE</th><th>FIRST TRIP / DROP-OFF</th><th>NEXT PICKUP</th><th>AVAILABLE GAP</th><th>REPOSITION BUFFER</th><th>ADDITIONAL REVENUE</th></tr></thead><tbody>{plan.returnConnections.map(c=><tr key={c.vehicle+"-"+c.from.id+"-"+c.to.id}><td><b>{c.vehicle}</b></td><td>{c.from.origin} → {c.from.destination}<small className="reportCellSub">{c.from.reference} · {time(c.from.pickupAt)}</small></td><td>{c.to.origin} → {c.to.destination}<small className="reportCellSub">{c.to.reference} · {time(c.to.pickupAt)}</small></td><td>{Math.floor(c.gap/60)}h {c.gap%60}m</td><td>{c.reposition} min</td><td><b>{fmt(c.to.revenue)}</b></td></tr>)}</tbody></table></div>:<div className="reportEmpty">No confirmed drop-off-to-pickup links found for this date. Check unassigned bookings, pickup times and route locations.</div>}
    </section>
    <section className="reportCard reportWideCard">
      <div className="reportCardHead"><div><h3>Vehicle deployment schedule</h3><p>Vehicles with bookings are listed first; idle vehicles are highlighted for dispatch and sales follow-up.</p></div><span>{plan.vehicleRows.length} active vehicles</span></div>
      <div className="reportTableWrap"><table className="reportTable"><thead><tr><th>VEHICLE</th><th>TYPE / CAPACITY</th><th>TRIPS</th><th>PLANNED REVENUE</th><th>DAY PLAN / UTILISATION</th></tr></thead><tbody>{plan.vehicleRows.map(v=><tr key={v.vehicle.id}><td><b>{v.vehicle.registration}</b></td><td>{v.vehicle.type}<small className="reportCellSub">Capacity {v.vehicle.capacity}</small></td><td>{v.trips.length}</td><td>{fmt(v.revenue)}</td><td>{v.trips.length?v.trips.map(t=><div key={t.id} style={{marginBottom:6}}><b>{time(t.pickupAt)}</b> · {t.origin} → {t.destination}<small className="reportCellSub">{t.reference} · {t.status}</small></div>):<span className="reportIncomplete">Idle — no trip scheduled</span>}</td></tr>)}</tbody></table></div>
      {!fleetVehicles.length&&<div className="reportEmpty">No active vehicles found. Add vehicles in Master Data to build the dispatch plan.</div>}
    </section>
    <section className="reportCard reportWideCard"><div className="reportCardHead"><div><h3>Daily control actions</h3><p>Suggested checks to improve fleet utilisation and protect revenue.</p></div></div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}><div><b>1. Cover unassigned demand</b><p className="reportTableHint">Contact customers or dispatch partners for bookings without a compatible free vehicle.</p></div><div><b>2. Sell idle capacity</b><p className="reportTableHint">Prioritise idle vehicles for airport transfers, hotel contracts, Ziyarat and return-trip enquiries.</p></div><div><b>3. Reduce empty repositioning</b><p className="reportTableHint">Review destination and next pickup location before sending a vehicle back empty.</p></div><div><b>4. Confirm driver readiness</b><p className="reportTableHint">Check driver availability, rest time and vehicle condition before confirming each suggested allocation.</p></div></div></section>
    <div className="reportFootnote"><span>ⓘ</span><p><b>Planning basis:</b> Vehicle availability is estimated from saved booking pickup/return times; a booking without a return time is treated as a one-hour slot. Suggested vehicles respect recorded passenger capacity and overlapping vehicle bookings. This is a planning aid, not live GPS, driver-duty or maintenance availability. Booking value shown as unallocated is not a forecast of lost revenue.</p></div>
  </div>;
}
