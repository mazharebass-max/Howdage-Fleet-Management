import Link from "next/link";

type Props={active:string;email:string;role:string};

function NavIcon({name}:{name:string}){
  const paths:Record<string,string>={
    dashboard:"M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
    bookings:"M7 3h10l3 3v15H4V3h3z M8 3v5h8V3 M8 13h8 M8 17h8",
    tracking:"M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z M12 10a2.5 2.5 0 1 0 0-.01",
    accounts:"M3 6h18v14H3z M3 9h18 M7 15h4 M7 3h10",
    commission:"M12 2v20 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
    reports:"M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
    customers:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    vehicles:"M5 11l1.5-5h11L19 11 M3 11h18v8H3z M6 19v2 M18 19v2 M6 15h.01 M18 15h.01",
    drivers:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0 M12 12v4 M8 16h8"
  };
  return <svg className="navSvg" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]||paths.dashboard}/></svg>;
}

const groups=[
  {title:"WORKSPACE",items:[{label:"Dashboard",href:"/",key:"dashboard",icon:"dashboard"}]},
  {title:"OPERATIONS",items:[{label:"Bookings",href:"/bookings",key:"bookings",icon:"bookings"},{label:"Vehicle tracking",href:"/tracking",key:"tracking",icon:"tracking"}]},
  {title:"FINANCE",items:[{label:"Accounts",href:"/accounts",key:"accounts",icon:"accounts"},{label:"Driver commission",href:"/driver-commissions",key:"commission",icon:"commission"}]},
  {title:"MASTER DATA",items:[{label:"Customers",href:"/customers",key:"customers",icon:"customers"},{label:"Vehicles",href:"/vehicles",key:"vehicles",icon:"vehicles"},{label:"Drivers",href:"/drivers",key:"drivers",icon:"drivers"}]}
];

export default function AppSidebar({active,email,role}:Props){
 return <aside className="sidebar fresaSidebar">
  <Link className="brandLink" href="/"><span className="brandMark">H</span><span className="brandText"><b>HOWDAGE</b><small>FLEET MANAGEMENT</small></span></Link>
  <div className="sideDivider"/>
  <nav className="fresaNav" aria-label="Main navigation">
   {groups.slice(0,2).map(group=><div className="navGroup" key={group.title}><div className="navTitle">{group.title}</div>{group.items.map(item=><Link key={item.key} className={"navItem "+(active===item.key?"active":"")} href={item.href}><NavIcon name={item.icon}/><span>{item.label}</span></Link>)}</div>)}
   <div className="navGroup"><div className="navTitle">MANAGEMENT</div><details className="reportsNavDropdown" open={active==="reports"}><summary className={"navItem "+(active==="reports"?"active":"")}><NavIcon name="reports"/><span>Reports</span><span className="reportsNavChevron">⌄</span></summary><div className="reportSidebarSubnav" aria-label="Reports submenu"><Link href="/reports?view=overview">Management overview</Link><Link href="/reports?view=vehicle">Vehicle profitability</Link><Link href="/reports?view=driver">Driver performance</Link><Link href="/reports?view=customer">Customer revenue</Link><Link href="/reports?view=trips">Trip register</Link></div></details></div>
   {groups.slice(2).map(group=><div className="navGroup" key={group.title}><div className="navTitle">{group.title}</div>{group.items.map(item=><Link key={item.key} className={"navItem "+(active===item.key?"active":"")} href={item.href}><NavIcon name={item.icon}/><span>{item.label}</span></Link>)}</div>)}
  </nav>
  <div className="sideBottom"><div className="userAvatar">{email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{email}</b><small>{role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
 </aside>;
}
