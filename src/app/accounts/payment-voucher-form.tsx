"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
type AccountOption={id:string;code:string;name:string;type:string};
export default function PaymentVoucherForm({accounts,canPost}:{accounts:AccountOption[];canPost:boolean}){
 const router=useRouter();const [method,setMethod]=useState<"CASH"|"BANK">("CASH");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 const cashBank=accounts.filter(a=>method==="CASH"?a.code==="1000":a.code==="1010");
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");setSuccess("");const form=e.currentTarget;const fd=new FormData(form);
  try{const res=await fetch("/api/accounts/payment-vouchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({paymentDate:String(fd.get("paymentDate")),method,payee:String(fd.get("payee")||""),cashBankAccountId:String(fd.get("cashBankAccountId")||""),debitAccountId:String(fd.get("debitAccountId")||""),amount:Number(fd.get("amount")),description:String(fd.get("description")||""),paymentReference:String(fd.get("paymentReference")||"")})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Unable to post payment voucher.");setSuccess("Payment voucher "+data.reference+" posted successfully.");form.reset();router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to post payment voucher.");}finally{setBusy(false);}
 }
 return <form className="journalForm" onSubmit={submit}><div className="formGrid">
  <label className="field">Voucher date<input name="paymentDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
  <label className="field">Payment method<select value={method} onChange={e=>setMethod(e.target.value as "CASH"|"BANK")}><option value="CASH">Cash</option><option value="BANK">Bank transfer / cheque</option></select></label>
  <label className="field">Payee / recipient<input name="payee" required maxLength={120} placeholder="Supplier, driver or recipient"/></label>
  <label className="field">Cash / bank account<select name="cashBankAccountId" required>{cashBank.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
  <label className="field">Debit account (expense / payable)<select name="debitAccountId" required defaultValue=""><option value="">Select expense or payable account</option>{accounts.filter(a=>a.type==="EXPENSE"||a.type==="LIABILITY").map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
  <label className="field">Amount (SAR)<input name="amount" type="number" min="0.01" max="9999999999" step="0.01" required placeholder="0.00"/></label>
  <label className="field">Bank / cheque / transfer reference<input name="paymentReference" maxLength={100} placeholder="Optional transaction reference"/></label>
  <label className="field">Narration<input name="description" required minLength={3} maxLength={240} placeholder="Reason for payment"/></label>
 </div><div className="formAlert" style={{background:"#f3f6f3",color:"#536b5d",border:"1px solid #dfe8e1"}}>Entry: debit the selected expense/payable account and credit the selected {method==="CASH"?"cash":"bank"} account. The voucher posts immediately after validation.</div>
 {error&&<div className="formAlert errorAlert">{error}</div>}{success&&<div className="formAlert successAlert">{success}</div>}
 {!canPost&&<div className="formAlert errorAlert">Finance, Admin or Super Admin access is required to post vouchers.</div>}
 <div className="formActions"><span>Posted vouchers update the general ledger and Cash Book.</span><button type="submit" disabled={busy||!canPost||cashBank.length===0}>{busy?"Posting…":"Post payment voucher"}</button></div></form>;
}