"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type AccountOption={id:string;code:string;name:string;type:string};
type Detail={accountId:string;amount:string;narration:string};
const blankLine=():Detail=>({accountId:"",amount:"",narration:""});

export default function PaymentVoucherForm({accounts,canPost}:{accounts:AccountOption[];canPost:boolean}){
 const router=useRouter();
 const [method,setMethod]=useState<"CASH"|"BANK">("CASH");
 const [lines,setLines]=useState<Detail[]>([blankLine()]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 const cashBank=accounts.filter(a=>method==="CASH"?a.code==="1000":a.code==="1010");
 const detailAccounts=accounts.filter(a=>["EXPENSE","LIABILITY","ASSET"].includes(a.type)&&a.code!=="1000"&&a.code!=="1010");
 const total=lines.reduce((s,l)=>s+(Number(l.amount)||0),0);
 function update(i:number,key:keyof Detail,value:string){setLines(old=>old.map((l,n)=>n===i?{...l,[key]:value}:l));}
 function addLine(){setLines(old=>[...old,blankLine()]);}
 function removeLine(i:number){setLines(old=>old.length>1?old.filter((_,n)=>n!==i):old);}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError("");setSuccess("");
  const form=e.currentTarget,fd=new FormData(form);
  try{
   const res=await fetch("/api/accounts/payment-vouchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    paymentDate:String(fd.get("paymentDate")),method,payee:String(fd.get("payee")||""),
    cashBankAccountId:String(fd.get("cashBankAccountId")||""),description:String(fd.get("description")||""),
    paymentReference:String(fd.get("paymentReference")||""),
    lines:lines.map(l=>({...l,amount:Number(l.amount)}))
   })});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||"Unable to post payment voucher.");
   setSuccess("Payment voucher "+data.reference+" posted successfully.");
   setLines([blankLine()]);form.reset();router.refresh();
  }catch(err){setError(err instanceof Error?err.message:"Unable to post payment voucher.");}
  finally{setBusy(false);}
 }
 return <form className="journalForm" onSubmit={submit}>
  <div className="formGrid">
   <label className="field">Date<input name="paymentDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
   <label className="field">Payment from<select value={method} onChange={e=>setMethod(e.target.value as "CASH"|"BANK")}><option value="CASH">Cash</option><option value="BANK">Bank</option></select></label>
   <label className="field">Paid to<input name="payee" required maxLength={120} placeholder="Supplier, driver or other recipient"/></label>
   <label className="field">{method==="CASH"?"Cash account":"Bank account"}<select name="cashBankAccountId" required disabled={!cashBank.length}>{cashBank.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
   {method==="BANK"&&<label className="field">Cheque / transfer reference<input name="paymentReference" maxLength={100} placeholder="Optional bank reference"/></label>}
   <label className="field">Purpose of payment<input name="description" required minLength={3} maxLength={240} placeholder="e.g. Vehicle fuel payment"/></label>
  </div>

  <div className="panelHead" style={{marginTop:24,alignItems:"center"}}>
   <div><h3>Payment accounts</h3><p>Add one or more accounts to explain how the payment is allocated.</p></div>
   <button type="button" className="secondaryButton" onClick={addLine}>+ Add another account</button>
  </div>
  <div className="tableWrap">
   <table>
    <thead><tr><th style={{width:"42px"}}>#</th><th>Account to debit</th><th>Amount (SAR)</th><th>Line note (optional)</th><th style={{width:"50px"}}></th></tr></thead>
    <tbody>{lines.map((line,i)=><tr key={i}>
     <td>{i+1}</td>
     <td><select aria-label={`Account ${i+1}`} value={line.accountId} onChange={e=>update(i,"accountId",e.target.value)} required><option value="">Choose account</option>{detailAccounts.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></td>
     <td><input aria-label={`Amount for account ${i+1}`} type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={line.amount} onChange={e=>update(i,"amount",e.target.value)} required/></td>
     <td><input aria-label={`Note for account ${i+1}`} value={line.narration} onChange={e=>update(i,"narration",e.target.value)} placeholder="Optional details"/></td>
     <td><button type="button" className="iconButton" disabled={lines.length===1} onClick={()=>removeLine(i)} aria-label={`Remove account ${i+1}`}>×</button></td>
    </tr>)}</tbody>
   </table>
  </div>
  <div className="voucherTotal"><span>Total payment</span><b>SAR {total.toLocaleString("en-SA",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>
  <p style={{fontSize:13,color:"var(--muted,#64748b)",marginTop:8}}>The selected expense, payable or asset accounts are debited. The {method==="CASH"?"cash":"bank"} account is credited automatically.</p>
  {error&&<div className="formAlert errorAlert">{error}</div>}
  {success&&<div className="formAlert successAlert">{success}</div>}
  {!canPost&&<div className="formAlert errorAlert">Finance, Admin or Super Admin access is required.</div>}
  <div className="formActions"><span>{lines.length} account {lines.length===1?"line":"lines"}</span><button type="submit" disabled={busy||!canPost||cashBank.length===0||detailAccounts.length===0}>{busy?"Saving…":"Save payment voucher"}</button></div>
 </form>;
}
