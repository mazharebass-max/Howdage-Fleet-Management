"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type Props={active:string;email:string;role:string};
type NavItem={label:string;href:string;key:string;icon:string};
type NavGroup={title:string;items:NavItem[]};

function NavIcon({name}:{name:string}){
  const paths:Record<string,string>={
    dashboard:"M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
    bookings:"M7 3h10l3 3v15H4V3h3z M8 3v5h8V3 M8 13h8 M8 17h8",
    tracking:"M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z M12 10a2.5 2.5 0 1 0 0-.01",
    accounts:"M3 6h18v14H3z M3 9h18 M7 15h4 M7 3h10",
    reports:"M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
    customers:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    vehicles:"M5 11l1.5-5h11L19 11 M3 11h18v8H3z M6 19v2 M18 19v2 M6 15h.01 M18 15h.01",
    drivers:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0 M12 12v4 M8 16h8",
    master:"M3 7h18 M5 3h14v18H5z M8 11h8 M8 15h5",
    vendors:"M3 8h18l-2 13H5L3 8z M8 8l4-5 4 5 M9 12h6",
    search:"M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16z M17 17l4 4"
  };
  return <svg className="navSvg" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]||paths.dashboard}/></svg>;
}

const groups:NavGroup[]=[
  {title:"WORKSPACE",items:[{label:"Dashboard",href:"/",key:"dashboard",icon:"dashboard"}]},
  {title:"OPERATIONS",items:[{label:"Bookings",href:"/bookings",key:"bookings",icon:"bookings"},{label:"Vehicle tracking",href:"/tracking",key:"tracking",icon:"tracking"}]},
  {title:"FINANCE",items:[{label:"Accounts",href:"/accounts",key:"accounts",icon:"accounts"}]}
];
const masterItems:NavItem[]=[
 {label:"Customers",href:"/customers",key:"customers",icon:"customers"},
 {label:"Drivers",href:"/drivers",key:"drivers",icon:"drivers"},
 {label:"Vendors",href:"/vendors",key:"vendors",icon:"vendors"},
 {label:"Vehicles",href:"/vehicles",key:"vehicles",icon:"vehicles"}
];
const reportItems=[
  {label:"Management overview",href:"/reports?view=overview"},
  {label:"Fleet day plan",href:"/reports?view=dayplan"},
  {label:"Vehicle profitability",href:"/reports?view=vehicle"},
  {label:"Driver performance",href:"/reports?view=driver"},
  {label:"Customer revenue",href:"/reports?view=customer"},
  {label:"Trip register report",href:"/reports?view=trips"},
  {label:"Driver commission",href:"/reports?view=commissions"},
  {label:"Cash Book",href:"/reports?view=cashbook"}
];

export default function AppSidebar({active,email,role}:Props){
 const [query,setQuery]=useState("");
 const [masterOpen,setMasterOpen]=useState(active==="customers"||active==="drivers"||active==="vendors"||active==="vehicles");
 const [accountsOpen,setAccountsOpen]=useState(active==="accounts"||active==="payment-voucher"||active==="receipt-voucher"||active==="chart-of-accounts"||active==="sales-invoices");
 const [reportsOpen,setReportsOpen]=useState(active==="reports");
 const searchRef=useRef<HTMLInputElement>(null);
 const normalized=query.trim().toLowerCase();
 const visibleGroups=useMemo(()=>groups.map(group=>({...group,items:group.items.filter(item=>!normalized||item.label.toLowerCase().includes(normalized))})).filter(group=>group.items.length>0),[normalized]);
 const visibleMasterItems=masterItems.filter(item=>!normalized||item.label.toLowerCase().includes(normalized)||"master master data".includes(normalized));
 const showMaster=visibleMasterItems.length>0;
 const visibleReports=reportItems.filter(item=>!normalized||item.label.toLowerCase().includes(normalized));
 const showReports=!normalized||"reports".includes(normalized)||visibleReports.length>0;
 useEffect(()=>{if(active==="customers"||active==="drivers"||active==="vendors"||active==="vehicles")setMasterOpen(true);if(active==="reports")setReportsOpen(true);if(active==="accounts"||active==="payment-voucher"||active==="receipt-voucher"||active==="chart-of-accounts"||active==="sales-invoices")setAccountsOpen(true);},[active]);
 useEffect(()=>{
  const onShortcut=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();searchRef.current?.focus();}};
  window.addEventListener("keydown",onShortcut);
  return ()=>window.removeEventListener("keydown",onShortcut);
 },[]);
 return <aside className="sidebar fresaSidebar">
  <Link className="brandLink" href="/"><span className="brandMark">H</span><span className="brandText"><b>HOWDAGE</b><small>FLEET MANAGEMENT</small></span></Link>
  <div className="sideDivider"/>
  <div className="navSearchWrap">
   <NavIcon name="search"/>
   <input ref={searchRef} className="navSearchInput" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find a module or report…" aria-label="Search navigation"/>
   {query?<button type="button" className="navSearchClear" onClick={()=>{setQuery("");searchRef.current?.focus();}} aria-label="Clear navigation search">×</button>:<kbd>Ctrl K</kbd>}
  </div>
  <nav className="fresaNav" aria-label="Main navigation">
   {visibleGroups.map(group=><div className="navGroup" key={group.title}><div className="navTitle">{group.title}</div>{group.items.map(item=>item.key==="accounts"?<div className="reportsNavDropdown" key={item.key}><button type="button" className={"navItem "+(["accounts","payment-voucher","receipt-voucher","chart-of-accounts","sales-invoices"].includes(active)?"active":"")} aria-expanded={accountsOpen} onClick={()=>setAccountsOpen(value=>!value)}><NavIcon name={item.icon}/><span>{item.label}</span><span className="reportsNavChevron">⌄</span></button>{accountsOpen&&<div className="reportSidebarSubnav" aria-label="Accounts submenu"><Link className={active==="accounts"?"active":""} href="/accounts">Accounts Dashboard</Link><Link className={active==="payment-voucher"?"active":""} href="/accounts?view=payment-voucher">Payment Voucher</Link><Link className={active==="receipt-voucher"?"active":""} href="/accounts?view=receipt-voucher">Receipt Voucher</Link><Link className={active==="sales-invoices"?"active":""} href="/accounts/sales-invoices">Sales Invoices</Link><Link className={active==="chart-of-accounts"?"active":""} href="/accounts/chart-of-accounts">Chart of Accounts</Link></div>}</div>:<Link key={item.key} className={"navItem "+(active===item.key?"active":"")} href={item.href}><NavIcon name={item.icon}/><span>{item.label}</span></Link>)}</div>)}
   {showMaster&&<div className="navGroup"><div className="navTitle">MASTER DATA</div><div className="reportsNavDropdown masterNavDropdown"><button type="button" className={"navItem "+(visibleMasterItems.some(item=>active===item.key)?"active":"")} aria-expanded={masterOpen||!!normalized} onClick={()=>setMasterOpen(value=>!value)}><NavIcon name="master"/><span>Master</span><span className="reportsNavChevron">⌄</span></button>{(masterOpen||!!normalized)&&<div className="reportSidebarSubnav" aria-label="Master data submenu">{visibleMasterItems.map(item=><Link key={item.key} className={active===item.key?"active":""} href={item.href}><NavIcon name={item.icon}/><span>{item.label}</span></Link>)}</div>}</div></div>}
   {showReports&&<div className="navGroup"><div className="navTitle">REPORTS</div><div className="reportsNavDropdown"><button type="button" className={"navItem "+(active==="reports"?"active":"")} aria-expanded={reportsOpen||!!normalized} onClick={()=>setReportsOpen(value=>!value)}><NavIcon name="reports"/><span>Reports</span><span className="reportsNavChevron">⌄</span></button>{(reportsOpen||!!normalized)&&<div className="reportSidebarSubnav" aria-label="Reports submenu">{visibleReports.map(item=><Link key={item.href} href={item.href}>{item.label}</Link>)}{visibleReports.length===0&&<span className="navNoMatches">No matching reports</span>}</div>}</div></div>}
   {visibleGroups.length===0&&!showMaster&&!showReports&&<div className="navNoResults">No modules or reports match “{query}”.</div>}
  </nav>
  <div className="sideBottom"><div className="userAvatar">{email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{email}</b><small>{role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
 </aside>;
}
