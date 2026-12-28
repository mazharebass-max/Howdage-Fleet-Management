"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
type AccountOption={id:string;code:string;name:string;type:string};
type CustomerOption={id:string;name:string};
type InvoiceOption={id:string;invoiceNumber:string;invoiceDate:string;total:number;paidAmount:number;outstanding:number;status:string};
export default function ReceiptVoucherForm({accounts,customers,canPost}:{accounts:AccountOption[];customers:CustomerOption[];canPost:boolean}){
 const router=useRouter();const [method,setMethod]=useState<"CASH"|"BANK">("CASH");const [kind,setKind]=useState<"CUSTOMER_PAYMENT"|"ADVANCE"|"OTHER">("CUSTOMER_PAYMENT");
 const [customerId,setCustomerId]=useState("");const [invoiceId,setInvoiceId]=useState("");const [invoices,setInvoices]=useState<InvoiceOption[]>([]);
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 const cashBank=accounts.filter(a=>method==="CASH"?a.code==="1000":a.code==="1010");const credits=accounts.filter(a=>["ASSET","LIABILITY","REVENUE"].includes(a.type)&&a.code!=="1000"&&a.code!=="1010");
 const selectedCustomer=customers.find(c=>c.id===customerId);const selectedInvoice=invoices.find(i=>i.id===invoiceId);
 useEffect(()=>{let live=true;setInvoiceId("");setInvoices([]);if(customerId){fetch("/api/accounts/receipt-vouchers?customerId="+encodeURIComponent(customerId)).then(r=>r.json()).then(d=>{if(live)setInvoices(d.invoices||[]);}).catch(()=>{if(live)setInvoices([]);});}return()=>{live=false;};},[customerId]);
 const defaultCredit=kind==="CUSTOMER_PAYMENT"?"1100":kind==="ADVANCE"?"2300":"4100";
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");setSuccess("");const form=e.currentTarget,fd=new FormData(form);
 try{const res=await fetch("/api/accounts/receipt-vouchers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({receiptDate:String(fd.get("receiptDate")),method,party:selectedCustomer?.name||String(fd.get("party")||""),cashBankAccountId:String(fd.get("cashBankAccountId")||""),creditAccountId:String(fd.get("creditAccountId")||""),amount:Number(fd.get("amount")),description:String(fd.get("description")||""),receiptReference:String(fd.get("receiptReference")||""),receiptKind:kind,customerId:customerId||undefined,invoiceId:kind==="CUSTOMER_PAYMENT"?invoiceId||undefined:undefined})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Unable to post receipt voucher.");setSuccess("Receipt voucher "+data.reference+" posted.");form.reset();setCustomerId("");setInvoiceId("");setInvoices([]);router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to post receipt voucher.");}finally{setBusy(false);}}
 return <form className="journalForm" onSubmit={submit}><div className="formGrid">
 <label className="field">Voucher date<input name="receiptDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
 <label className="field">Voucher book<select value={method} onChange={e=>setMethod(e.target.value as "CASH"|"BANK")}><option value="CASH">Cash Receipt</option><option value="BANK">Bank Receipt</option></select></label>
 <label className="field">Receipt type<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setInvoiceId("");setCustomerId("");}}><option value="CUSTOMER_PAYMENT">Customer payment</option><option value="ADVANCE">Customer advance</option><option value="OTHER">Other receipt</option></select></label>
 {kind!=="OTHER"&&<label className="field">Customer<select value={customerId} onChange={e=>setCustomerId(e.target.value)} required={kind!=="OTHER"}><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
 {kind==="OTHER"&&<label className="field">Received from / party<input name="party" required maxLength={120} placeholder="Payer name"/></label>}
 <label className="field">Bank / cash A/C<select name="cashBankAccountId" required>{cashBank.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
 <label className="field">Credit account<select name="creditAccountId" required value={defaultCredit} onChange={()=>{}}>{credits.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
 {kind==="CUSTOMER_PAYMENT"&&<label className="field full">Allocate against invoice<select value={invoiceId} onChange={e=>setInvoiceId(e.target.value)} disabled={!customerId||invoices.length===0}><option value="">{!customerId?"Select a customer first":invoices.length===0?"No outstanding invoices":"Select pending invoice"}</option>{invoices.map(i=><option key={i.id} value={i.id}>{i.invoiceNumber} · Outstanding SAR {i.outstanding.toFixed(2)}</option>)}</select>{selectedInvoice&&<span className="fieldHint">Invoice total SAR {selectedInvoice.total.toFixed(2)} · Paid SAR {selectedInvoice.paidAmount.toFixed(2)} · Due SAR {selectedInvoice.outstanding.toFixed(2)}</span>}</label>}
 <label className="field">Amount received (SAR)<input name="amount" type="number" min="0.01" max={selectedInvoice?selectedInvoice.outstanding:9999999999} step="0.01" required placeholder="0.00"/></label>
 <label className="field">Receipt / bank reference<input name="receiptReference" maxLength={100} placeholder="Transfer or cheque reference"/></label>
 <label className="field full">Narration<input name="description" required minLength={3} maxLength={240} placeholder={selectedInvoice?"Payment against "+selectedInvoice.invoiceNumber:"Purpose of receipt"}/></label>
 </div><div className="formAlert" style={{background:"#f3f6f3",color:"#536b5d",border:"1px solid #dfe8e1"}}>{invoiceId&&selectedInvoice?("This receipt will reduce "+selectedInvoice.invoiceNumber+" outstanding balance by the amount received."):"Select a customer and pending invoice to allocate a customer payment. Partial settlement is supported."} Cash/bank is debited and Accounts Receivable is credited for invoice payments.</div>
 {error&&<div className="formAlert errorAlert">{error}</div>}{success&&<div className="formAlert successAlert">{success}</div>}
 {!canPost&&<div className="formAlert errorAlert">Finance, Admin or Super Admin access is required.</div>}
 <div className="formActions"><span>Posted receipts update the general ledger and invoice balance.</span><button type="submit" disabled={busy||!canPost||cashBank.length===0||(kind==="CUSTOMER_PAYMENT"&&(!customerId||!invoiceId))}>{busy?"Posting…":"Save & Post Receipt Voucher"}</button></div></form>;
}
