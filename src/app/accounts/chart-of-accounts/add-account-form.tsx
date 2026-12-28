"use client";
import { useEffect,useState } from "react";
import { useRouter } from "next/navigation";
type AccountType="ASSET"|"LIABILITY"|"EQUITY"|"REVENUE"|"EXPENSE";
export default function AddAccountForm({canManage}:{canManage:boolean}){
 const router=useRouter();
 const [open,setOpen]=useState(false),[name,setName]=useState(""),[type,setType]=useState<AccountType>("EXPENSE"),[code,setCode]=useState(""),[confidence,setConfidence]=useState("low"),[manualType,setManualType]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState("");
 useEffect(()=>{
  if(!open||name.trim().length<2){setCode("");return;}
  let cancelled=false;
  setLoading(true);
  const timer=setTimeout(async()=>{
   try{const query="/api/accounts?name="+encodeURIComponent(name.trim())+(manualType?"&type="+type:"");const r=await fetch(query);const d=await r.json();if(!cancelled&&r.ok){if(!manualType)setType(d.type);setCode(d.code||"");setConfidence(d.confidence||"low");}}
   catch{if(!cancelled){setCode("");setConfidence("low");}}
   finally{if(!cancelled)setLoading(false);}
  },300);
  return()=>{cancelled=true;clearTimeout(timer);};
 },[name,open,type,manualType]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError("");setSuccess("");
  try{
   const response=await fetch("/api/accounts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name.trim(),type})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to add account.");
   setSuccess("Account "+data.account.code+" · "+data.account.name+" created as "+data.account.type+".");setName("");setCode("");setType("EXPENSE");setManualType(false);setOpen(false);router.refresh();
  }catch(err){setError(err instanceof Error?err.message:"Unable to add account.");}finally{setBusy(false);}
 }
 return <div>
  {canManage&&<button type="button" className="secondaryButton" onClick={()=>{setOpen(v=>!v);setError("");}}>{open?"Cancel":"+ Add New Account"}</button>}
  {success&&<div className="formAlert successAlert" style={{marginTop:12}}>{success}</div>}
  {error&&<div className="formAlert errorAlert" style={{marginTop:12}}>{error}</div>}
  {open&&<form className="journalForm" onSubmit={submit} style={{marginTop:18}}>
   <div className="formGrid">
    <label className="field">Account name<input value={name} onChange={e=>{setManualType(false);setName(e.target.value);}} placeholder="e.g. Vehicle insurance expense" maxLength={100} required/></label>
    <label className="field">Auto-generated account code<input value={loading?"Finding code…":code||"Enter account name to generate"} readOnly aria-readonly="true"/></label>
    <label className="field">Suggested account nature<select value={type} onChange={e=>{setManualType(true);setType(e.target.value as AccountType);}}><option value="ASSET">Asset</option><option value="LIABILITY">Liability</option><option value="EQUITY">Equity</option><option value="REVENUE">Revenue</option><option value="EXPENSE">Expense</option></select></label>
   </div>
   <div className="formActions"><span>{confidence==="low"?"Nature is not clear from the name; please confirm the classification.":"Nature detected from the account name. You can change it if needed."} Code and nature are rechecked when saved.</span><button type="submit" disabled={busy||loading||!name.trim()||!code}>{busy?"Adding…":"Save Account"}</button></div>
  </form>}
  {!canManage&&<p style={{fontSize:13,color:"var(--muted,#64748b)"}}>Finance, Admin or Super Admin access is required to add accounts.</p>}
 </div>;
}
