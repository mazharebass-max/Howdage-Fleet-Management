"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function AddAccountForm({canManage}:{canManage:boolean}){
 const router=useRouter();
 const [open,setOpen]=useState(false),[code,setCode]=useState(""),[name,setName]=useState(""),[type,setType]=useState("EXPENSE"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState("");
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError("");setSuccess("");
  try{
   const response=await fetch("/api/accounts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:code.trim(),name:name.trim(),type})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to add account.");
   setSuccess("Account "+data.account.code+" · "+data.account.name+" created.");setCode("");setName("");setType("EXPENSE");setOpen(false);router.refresh();
  }catch(err){setError(err instanceof Error?err.message:"Unable to add account.");}finally{setBusy(false);}
 }
 return <div>
  {canManage&&<button type="button" className="secondaryButton" onClick={()=>{setOpen(v=>!v);setError("");}}>{open?"Cancel":"+ Add New Account"}</button>}
  {success&&<div className="formAlert successAlert" style={{marginTop:12}}>{success}</div>}
  {error&&<div className="formAlert errorAlert" style={{marginTop:12}}>{error}</div>}
  {open&&<form className="journalForm" onSubmit={submit} style={{marginTop:18}}>
   <div className="formGrid">
    <label className="field">Account code<input value={code} onChange={e=>setCode(e.target.value)} placeholder="e.g. 6500" maxLength={20} required/></label>
    <label className="field">Account name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Vehicle insurance expense" maxLength={100} required/></label>
    <label className="field">Account classification<select value={type} onChange={e=>setType(e.target.value)}><option value="ASSET">Asset</option><option value="LIABILITY">Liability</option><option value="EQUITY">Equity</option><option value="REVENUE">Revenue</option><option value="EXPENSE">Expense</option></select></label>
   </div>
   <div className="formActions"><span>New accounts become active and available in voucher account lists.</span><button type="submit" disabled={busy}>{busy?"Adding…":"Save Account"}</button></div>
  </form>}
  {!canManage&&<p style={{fontSize:13,color:"var(--muted,#64748b)"}}>Finance, Admin or Super Admin access is required to add accounts.</p>}
 </div>;
}
