"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
type AccountOption={id:string;code:string;name:string;type:string};
export default function ReceiptVoucherForm({accounts,canPost}:{accounts:AccountOption[];canPost:boolean}){
 const router=useRouter();const [method,setMethod]=useState<"CASH"|"BANK">("CASH");const [kind,setKind]=useState<"CUSTOMER_PAYMENT"|"ADVANCE"|"OTHER">("CUSTOMER_PAYMENT");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 const cashBank=accounts.filter(a=>method==="CASH"?a.code==="1000":a.code==="1010");const credits=accounts.filter(a=>["ASSET","LIABILITY","REVENUE"].includes(a.type)&&a.code!=="1000"&&a.code!=="1010");
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");setSuccess("");const form=e.currentTarget,fd=new FormData(form);
 try{const res=await fetch("/api/accounts/receipt-vouchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({receiptDate:String(fd.get("receiptDate")),method,party:String(fd.get("party")||""),cashBankAccountId:String(fd.get("cashBankAccountId")||""),creditAccountId:String(fd.get("creditAccountId")||""),amount:Number(fd.get("amount")),description:String(fd.get("description")||""),receiptReference:String(fd.get("receiptReference")||""),receiptKind:kind})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Unable to post receipt voucher.");setSuccess("Receipt voucher "+data.reference+" posted.");form.reset();router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to post receipt voucher.");}finally{setBusy(false);}}
 return <form className="journalForm" onSubmit={submit}><div className="formGrid">
 <label className="field">Voucher date<input name="receiptDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
 <label className="field">Voucher book<select value={method} onChange={e=>setMethod(e.target.value as "CASH"|"BANK")}><option value="CASH">Cash Receipt</option><option value="BANK">Bank Receipt</option></select></label>
 <label className="field">Received from / party<input name="party" required maxLength={120} placeholder="Customer or payer"/></label>
 <label className="field">Bank / cash A/C<select name="cashBankAccountId" required>{cashBank.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
 <label className="field">Receipt type<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="CUSTOMER_PAYMENT">Against customer balance</option><option value="ADVANCE">Customer advance</option><option value="OTHER">Other receipt</option></select></label>
 <label className="field">Credit account<select name="creditAccountId" required value={kind==="CUSTOMER_PAYMENT"?"1100":kind==="ADVANCE"?"2300":"4100"}>{credits.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
 <label className="field">Amount received (SAR)<input name="amount" type="number" min="0.01" max="9999999999" step="0.01" required placeholder="0.00"/></label>
 <label className="field">Receipt / bank reference<input name="receiptReference" maxLength={100} placeholder="Transfer or cheque reference"/></label>
 <label className="field">Narration<input name="description" required minLength={3} maxLength={240} placeholder="Purpose / invoice reference"/></label>
 </div><div className="formAlert" style={{background:"#f3f6f3",color:"#536b5d",border:"1px solid #dfe8e1"}}>Entry: debit cash/bank and credit the selected receivable, customer advance or income account. Invoice-by-invoice Get O/S matching requires a customer invoice subledger, which is not yet in Howdage.</div>
 {error&&<div className="formAlert errorAlert">{error}</div>}{success&&<div className="formAlert successAlert">{success}</div>}
 {!canPost&&<div className="formAlert errorAlert">Finance, Admin or Super Admin access is required.</div>}
 <div className="formActions"><span>Posted receipts update the general ledger and Cash Book.</span><button type="submit" disabled={busy||!canPost||cashBank.length===0}>{busy?"Posting…":"Save & Post Receipt Voucher"}</button></div></form>;
}