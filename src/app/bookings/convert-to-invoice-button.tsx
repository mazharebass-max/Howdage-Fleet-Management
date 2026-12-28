"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
type Account={id:string;code:string;name:string};
type Customer={id:string;name:string};
export default function ConvertToInvoiceButton({bookingId,accounts,customers,bookingCustomerId}:{bookingId:string;accounts:Account[];customers:Customer[];bookingCustomerId:string}){
 const router=useRouter();const [open,setOpen]=useState(false);const [saleType,setSaleType]=useState<"CASH"|"CREDIT">("CREDIT");
 const [vatTreatment,setVatTreatment]=useState("STANDARD");const [customerId,setCustomerId]=useState(bookingCustomerId);const [paymentAccountId,setPaymentAccountId]=useState(accounts.find(a=>a.code==="1000")?.id||"");
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 async function submit(){setBusy(true);setError("");setSuccess("");try{
  const response=await fetch("/api/bookings/"+bookingId+"/invoice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({saleType,vatTreatment,customerId:saleType==="CREDIT"?customerId:undefined,paymentAccountId:saleType==="CASH"?paymentAccountId:undefined})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||"Invoice could not be created.");
  setSuccess("Invoice "+data.invoice.invoiceNumber+" created.");setOpen(false);router.refresh();
 }catch(e){setError(e instanceof Error?e.message:"Invoice could not be created.");}finally{setBusy(false);}}
 return <div className="invoiceActionWrap">
  <button type="button" className="secondaryBtn invoiceConvertBtn" onClick={()=>{setOpen(true);setError("");}}>Convert to Sale Invoice</button>
  {open&&<div className="invoiceModalBackdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
   <section className="invoiceModal" role="dialog" aria-modal="true" aria-labelledby="invoiceModalTitle">
    <div className="panelHead"><div><h2 id="invoiceModalTitle">Create sales invoice</h2><p>Convert this completed booking into a posted customer invoice.</p></div><button type="button" className="modalClose" onClick={()=>setOpen(false)}>×</button></div>
    <label className="field">Sale type<select value={saleType} onChange={e=>setSaleType(e.target.value as "CASH"|"CREDIT")}><option value="CREDIT">Credit Sale — customer balance due</option><option value="CASH">Cash Sale — paid immediately</option></select></label>
    {saleType==="CREDIT"&&<label className="field">Credit customer<select value={customerId} onChange={e=>setCustomerId(e.target.value)} required><option value="">Select customer</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}</option>)}</select><span className="fieldHint">The invoice and accounts receivable balance will be assigned to this customer.</span></label>}
    {saleType==="CASH"&&<label className="field">Received into<select value={paymentAccountId} onChange={e=>setPaymentAccountId(e.target.value)}>{accounts.filter(a=>["1000","1010"].includes(a.code)).map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>}
    <label className="field">VAT treatment<select value={vatTreatment} onChange={e=>setVatTreatment(e.target.value)}><option value="STANDARD">Standard rated — 15%</option><option value="ZERO_RATED">Zero rated — 0%</option><option value="EXEMPT">Exempt — 0%</option><option value="OUT_OF_SCOPE">Out of scope — 0%</option></select></label>
    <div className="invoiceVatNote">VAT rate is applied to the booking charge. Review the correct Saudi VAT treatment before posting.</div>
    {error&&<div className="formAlert errorAlert">{error}</div>}
    <div className="formActions"><button type="button" className="secondaryBtn" onClick={()=>setOpen(false)}>Cancel</button><button type="button" disabled={busy||(saleType==="CASH"&&!paymentAccountId)||(saleType==="CREDIT"&&!customerId)} onClick={submit}>{busy?"Creating…":"Create & Post Invoice"}</button></div>
   </section>
  </div>}
  {success&&<span className="mutedCell">{success}</span>}
 </div>;
}
