import Link from "next/link";

type Props={active:string;email:string;role:string};
const workspace=[
  {label:"Dashboard",href:"/",icon:"▦",key:"dashboard"},
  {label:"Bookings",href:"/bookings",icon:"▤",key:"bookings"},
  {label:"Dispatch",href:"/dispatch",icon:"⇄",key:"dispatch"},
  {label:"Vehicle tracking",href:"/tracking",icon:"⌖",key:"tracking"},
  {label:"Accounts",href:"/accounts",icon:"▧",key:"accounts"}
];
const master=[
  {label:"Customers",href:"/customers",icon:"♙",key:"customers"},
  {label:"Vehicles",href:"/vehicles",icon:"▣",key:"vehicles"},
  {label:"Drivers",href:"/drivers",icon:"♧",key:"drivers"}
];
export default function AppSidebar({active,email,role}:Props){
 return <aside className="sidebar">
  <Link className="brandLink" href="/"><span className="brandMark">H</span><span><b>Howdage</b><small>FLEET MANAGEMENT</small></span></Link>
  <div className="sideDivider"/>
  <div className="navGroup"><div className="navTitle">WORKSPACE</div>
   {workspace.map(item=><Link key={item.key} className={"navItem "+(active===item.key?"active":"")} href={item.href}><span className="navIcon">{item.icon}</span>{item.label}</Link>)}
   <details className="reportsNavDropdown" open={active==="reports"}>
    <summary className={"navItem "+(active==="reports"?"active":"")}><span className="navIcon">▥</span>Reports<span className="reportsNavChevron">⌄</span></summary>
    <div className="reportSidebarSubnav" aria-label="Reports submenu">
     <Link href="/reports?view=overview">Management overview</Link><Link href="/reports?view=vehicle">Vehicle profitability</Link><Link href="/reports?view=driver">Driver performance</Link><Link href="/reports?view=customer">Customer revenue</Link><Link href="/reports?view=trips">Trip register</Link>
    </div>
   </details>
  </div>
  <div className="navGroup"><div className="navTitle">MASTER DATA</div>{master.map(item=><Link key={item.key} className={"navItem "+(active===item.key?"active":"")} href={item.href}><span className="navIcon">{item.icon}</span>{item.label}</Link>)}</div>
  <div className="sideBottom"><div className="userAvatar">{email.slice(0,1).toUpperCase()}</div><div className="userInfo"><b>{email}</b><small>{role.replace("_"," ")}</small></div><form action="/api/auth/logout" method="post"><button className="logoutBtn" aria-label="Sign out">↪</button></form></div>
 </aside>;
}
