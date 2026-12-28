"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type BookingOption = { id:string; reference:string; origin:string; destination:string; pickupAt:string; driver:{name:string}|null; customer:{name:string}; vehicle:{registration:string}|null };
type CommissionOption = { id:string; reference:string; amount:number; status:string; paid:number; outstanding:number; driver:{name:string}; booking:{reference:string} };
export default function DriverCommissionActions({ bookings, commissions, canManage }:{bookings:BookingOption[];commissions:CommissionOption[];canManage:boolean}) {
 const router=useRouter(); const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [success,setSuccess]=useState("");
 async function send(method:"POST"|"PUT",form:HTMLFormElement){
  setBusy(true);setError("");setSuccess("");
  const payload=Object.fromEntries(new FormData(form).entries());
  try{const response=await fetch("/api/driver-commissions",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to save the record.");setSuccess(method==="POST"?`Commission ${data.commission.reference} recorded.`:`Payment ${data.payment.reference} recorded.`);form.reset();router.refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to save the record.");}finally{setBusy(false);}
 }
 if(!canManage)return <p className="commissionPermission">Your role has view-only access to driver commission records.</p>;
 return <div className="commissionActions">
  <form className="commissionForm" onSubmit={e=>{e.preventDefault();void send("POST",e.currentTarget);}}>
   <h3>Record trip commission</h3><p>Only completed trips with an assigned driver are eligible. Enter the approved amount for this trip.</p>
   <label className="field">Completed trip<select name="bookingId" required defaultValue=""><option value="" disabled>Select completed trip</option>{bookings.map(b=><option key={b.id} value={b.id}>{b.reference} · {b.driver?.name||"No driver"} · {b.customer.name}</option>)}</select></label>
   <label className="field">Commission amount (SAR)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00"/></label>
   <label className="field">Notes (optional)<input name="notes" maxLength={500} placeholder="Commission approval reference or details"/></label>
   <button className="primaryBtn" type="submit" disabled={busy||!bookings.length}>{busy?"Saving…":"Record commission"}</button>
  </form>
  <form className="commissionForm" onSubmit={e=>{e.preventDefault();void send("PUT",e.currentTarget);}}>
   <h3>Record commission payment</h3><p>Supports partial payments and updates the driver's outstanding balance automatically.</p>
   <label className="field">Commission record<select name="commissionId" required defaultValue=""><option value="" disabled>Select outstanding commission</option>{commissions.filter(c=>c.outstanding>0).map(c=><option key={c.id} value={c.id}>{c.reference} · {c.driver.name} · Balance SAR {c.outstanding.toFixed(2)}</option>)}</select></label>
   <label className="field">Payment amount (SAR)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00"/></label>
   <label className="field">Payment date<input name="paidAt" type="datetime-local"/></label>
   <label className="field">Payment method<input name="method" maxLength={60} placeholder="Bank transfer / cash"/></label>
   <label className="field">Notes (optional)<input name="notes" maxLength={500} placeholder="Payment reference"/></label>
   <button className="primaryBtn" type="submit" disabled={busy||!commissions.some(c=>c.outstanding>0)}>{busy?"Saving…":"Record payment"}</button>
  </form>
  {error&&<div className="formAlert errorAlert commissionMessage">{error}</div>}
  {success&&<div className="formAlert successAlert commissionMessage">{success}</div>}
 </div>;
}
